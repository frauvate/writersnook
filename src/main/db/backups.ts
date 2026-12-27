import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Backup, BackupProject } from '../../shared/types'
import { openDatabase, transaction } from './database'
import { migrations } from './migrations'
import { keepVersion } from './versions'

const STAMP = '(\\d{4}-\\d{2}-\\d{2})T(\\d{2})-(\\d{2})-(\\d{2})-(\\d{3})Z'
const NAMES: [Backup['kind'], RegExp][] = [
  ['daily', /^gunluk-(\d{4}-\d{2}-\d{2})\.db$/],
  ['update', new RegExp(`^v\\d+-${STAMP}\\.db$`)],
  ['replace', new RegExp(`^before-replace-${STAMP}\\.db$`)],
  ['restore', new RegExp(`^before-restore-${STAMP}\\.db$`)]
]
const KEEP_REPLACE = 5

/** Yalnızca uygulamanın kendi verdiği adlar tanınır. */
function describe(name: string): Pick<Backup, 'kind' | 'date'> | null {
  for (const [kind, pattern] of NAMES) {
    const [, day, h, m, s, ms] = pattern.exec(name) ?? []
    if (day) return { kind, date: h ? `${day}T${h}:${m}:${s}.${ms}Z` : day }
  }
  return null
}

export const isBackup = (name: string): boolean => describe(name) !== null

/** Yarım kalan bir kopya tam yedek sanılmasın diye önce geçici ada yazılır. */
export function copyDatabase(db: DatabaseSync, target: string): void {
  mkdirSync(dirname(target), { recursive: true })
  const temporary = `${target}.tmp`
  rmSync(temporary, { force: true })
  db.prepare('VACUUM INTO ?').run(temporary)
  renameSync(temporary, target)
}

/** Geri dönmeden önceki kopyalar hiç silinmez, değiştirmeden öncekilerin en yenileri kalır. */
export function safetyBackup(db: DatabaseSync, dir: string, reason: 'replace' | 'restore', now = new Date()): void {
  copyDatabase(db, join(dir, `before-${reason}-${now.toISOString().replace(/[:.]/g, '-')}.db`))
  if (reason !== 'replace') return
  const old = readdirSync(dir).filter((name) => describe(name)?.kind === 'replace').sort().slice(0, -KEEP_REPLACE)
  for (const name of old) rmSync(join(dir, name))
}

/** Yeniden eskiye. Aynı ad iki klasörde de varsa ilk klasördeki geçerlidir. */
export function listBackups(dirs: string[]): Backup[] {
  const found = new Map<string, string>()
  for (const dir of dirs.filter(existsSync)) {
    for (const name of readdirSync(dir)) if (!found.has(name)) found.set(name, dir)
  }
  return [...found]
    .flatMap(([name, dir]) => {
      const known = describe(name)
      if (!known) return []
      const { size, mtimeMs } = statSync(join(dir, name))
      // Günlük kopyanın adında saat yok.
      return [{ name, ...known, size, order: known.kind === 'daily' ? mtimeMs : Date.parse(known.date) }]
    })
    .sort((a, b) => b.order - a.order)
    .map(({ order: _, ...backup }) => backup)
}

export function locate(dirs: string[], name: string): string {
  const path = dirs.map((dir) => join(dir, String(name))).find(existsSync)
  if (!describe(String(name)) || !path) throw new Error('This backup no longer exists.')
  return path
}

/** Dosyayı değiştirmeden açar ve sağlam olduğunu denetler. */
export function inspect<T>(path: string, read: (db: DatabaseSync, version: number) => T, what = 'This backup'): T {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    const { quick_check: state } = db.prepare('PRAGMA quick_check(1)').get() as { quick_check: string }
    if (state !== 'ok') throw new Error(state)
    const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
    if (version < 1) throw new Error('It is empty.')
    if (version > migrations.length) throw new Error('It was made by a newer version of the app.')
    return read(db, version)
  } catch (error) {
    throw new Error(`${what} cannot be used. ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    db.close()
  }
}

const COUNTS = `
  SELECT p.id, p.title, COUNT(DISTINCT s.id) AS stories, COUNT(c.id) AS chapters, COALESCE(SUM(c.word_count), 0) AS words
  FROM projects p
  LEFT JOIN stories s ON s.project_id = p.id AND s.deleted_at IS NULL
  LEFT JOIN chapters c ON c.story_id = s.id AND c.deleted_at IS NULL
  WHERE p.deleted_at IS NULL GROUP BY p.id ORDER BY p.created_at, p.rowid`
// İlk sürümde yalnızca projeler vardı.
const OLDEST_COUNTS =
  'SELECT id, title, 0 AS stories, 0 AS chapters, 0 AS words FROM projects WHERE deleted_at IS NULL ORDER BY created_at, rowid'

const counts = (db: DatabaseSync, sql = COUNTS) =>
  db.prepare(sql).all().map((row) => ({ ...row })) as unknown as Omit<BackupProject, 'now'>[]

/** Yedekteki projeler ve şu anki halleri */
export function backupContents(db: DatabaseSync, dirs: string[], name: string): BackupProject[] {
  const saved = inspect(locate(dirs, name), (backup, version) => counts(backup, version < 2 ? OLDEST_COUNTS : COUNTS))
  const current = new Map(counts(db).map((project) => [project.id, project]))
  return saved.map((project) => ({ ...project, now: current.get(project.id) ?? null }))
}

/** Projenin yedekteki satırları. Üst öğeler önce gelir. */
const STORIES = 'SELECT id FROM saved.stories WHERE project_id = :project'
const CHAPTERS = `SELECT id FROM saved.chapters WHERE story_id IN (${STORIES})`
const ENTRIES = 'SELECT id FROM saved.entries WHERE project_id = :project'
const ON_PAGES = `(chapter_id IN (${CHAPTERS}) OR entry_id IN (${ENTRIES}) OR story_id IN (${STORIES}))`
const ROWS: [table: string, where: string][] = [
  ['projects', 'id = :project'],
  ['stories', 'project_id = :project'],
  ['chapters', `story_id IN (${STORIES})`],
  ['entries', 'project_id = :project'],
  ['relations', `from_id IN (${ENTRIES}) AND to_id IN (${ENTRIES})`],
  ['notes', ON_PAGES]
]
/** Metinden türetilen veya kendi kimliği olmayan bağlar */
const LINKS: [table: string, where: string][] = [
  ['story_entries', `story_id IN (${STORIES}) AND entry_id IN (${ENTRIES})`],
  ['chapter_mentions', `chapter_id IN (${CHAPTERS})`],
  ['entry_mentions', `source_id IN (${ENTRIES})`]
]

/** `saved` adıyla bağlanmış yedekten tek projeyi alır. Hiçbir satır silinmez, yalnızca bağlar yenilenir. */
function copyProject(db: DatabaseSync, project: string): void {
  if (!db.prepare('SELECT 1 FROM saved.projects WHERE id = ? AND deleted_at IS NULL').get(project)) {
    throw new Error('This project is not in the backup.')
  }
  // Alt sayfa üst sayfasından önce gelebilir.
  db.exec('PRAGMA defer_foreign_keys = ON')
  const now = new Date().toISOString()

  // Şu anki bölüm metinleri sürüm geçmişinde kalır.
  const chapters = db
    .prepare(`SELECT id, title, content, word_count AS wordCount FROM saved.chapters WHERE story_id IN (${STORIES})`)
    .all({ project }) as unknown as { id: string; title: string; content: string; wordCount: number }[]
  for (const { id, ...text } of chapters) keepVersion(db, id, text, true)

  for (const [table, where] of ROWS) {
    // Yedekten sonra eklenenler çöp kutusuna gider.
    if (table !== 'projects') {
      db.prepare(
        `UPDATE main.${table} SET deleted_at = :now
         WHERE ${where} AND deleted_at IS NULL AND id NOT IN (SELECT id FROM saved.${table})`
      ).run({ project, now })
    }
    const columns = db.prepare(`PRAGMA main.table_info(${table})`).all().map((column) => column['name'] as string)
    const updates = columns.filter((column) => column !== 'id').map((column) => `${column} = excluded.${column}`)
    db.prepare(
      `INSERT INTO main.${table} (${columns.join()}) SELECT ${columns.join()} FROM saved.${table} WHERE ${where}
       ON CONFLICT(id) DO UPDATE SET ${updates.join()}`
    ).run({ project })
  }
  for (const [table, where] of LINKS) {
    db.prepare(`DELETE FROM main.${table} WHERE ${where}`).run({ project })
    db.prepare(`INSERT INTO main.${table} SELECT * FROM saved.${table} WHERE ${where}`).run({ project })
  }
  db.prepare(`INSERT OR IGNORE INTO main.chapter_versions SELECT * FROM saved.chapter_versions WHERE chapter_id IN (${CHAPTERS})`)
    .run({ project })
}

/**
 * Tek bir projeyi yedekteki haline döndürür, öbürlerine dokunmaz. Yedeğin kendisi değişmez: bir kopyası
 * güncel şemaya getirilip bağlanır. Şu anki veritabanı önce yedeklenir. Hata olursa hiçbir şey değişmez.
 */
export function restoreProject(db: DatabaseSync, file: string, dirs: string[], name: string, project: string): void {
  const source = locate(dirs, name)
  inspect(source, () => undefined)
  const copy = `${file}.restoring`
  const clear = () => ['', '-wal', '-shm'].forEach((end) => rmSync(copy + end, { force: true }))
  clear()
  try {
    copyFileSync(source, copy)
    openDatabase(copy, migrations, null).close()
    db.prepare('ATTACH DATABASE ? AS saved').run(copy)
    try {
      safetyBackup(db, dirs[0]!, 'restore')
      transaction(db, () => copyProject(db, project))
    } finally {
      db.exec('DETACH DATABASE saved')
    }
  } finally {
    clear()
  }
}
