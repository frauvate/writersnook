import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { backupContents, listBackups, restoreProject, safetyBackup } from '../../src/main/db/backups'
import { chapterStore } from '../../src/main/db/chapters'
import { dailyBackup } from '../../src/main/db/daily-backup'
import { openDatabase } from '../../src/main/db/database'
import { entryStore } from '../../src/main/db/entries'
import { migrations } from '../../src/main/db/migrations'
import { noteStore } from '../../src/main/db/notes'
import { projectStore } from '../../src/main/db/projects'
import { relationStore } from '../../src/main/db/relations'
import { storyStore } from '../../src/main/db/stories'
import { trashStore } from '../../src/main/db/trash'
import { versionStore } from '../../src/main/db/versions'
import type { DocNode } from '../../src/shared/types'

let dir: string
let file: string
let dirs: string[]
let db: DatabaseSync
const titles = () => projectStore(db).list().map((project) => project.title)
const add = (title: string) => projectStore(db).create({ title, description: '' })

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'writersnook-'))
  file = join(dir, 'test.db')
  dirs = [join(dir, 'backups')]
  db = openDatabase(file)
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const doc = (text: string, entryId?: string): DocNode => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text, ...(entryId && { marks: [{ type: 'entryLink', attrs: { entryId } }] }) }] }]
})
/** Projenin çöp kutusunda olmayan bütün satırları */
const dump = (project: string) => {
  const stories = `SELECT id FROM stories WHERE project_id = '${project}' AND deleted_at IS NULL`
  const chapters = `SELECT id FROM chapters WHERE story_id IN (${stories}) AND deleted_at IS NULL`
  const entries = `SELECT id FROM entries WHERE project_id = '${project}' AND deleted_at IS NULL`
  return Object.fromEntries(Object.entries({
    projects: `id = '${project}'`,
    stories: `project_id = '${project}' AND deleted_at IS NULL`,
    chapters: `story_id IN (${stories}) AND deleted_at IS NULL`,
    entries: `project_id = '${project}' AND deleted_at IS NULL`,
    relations: `from_id IN (${entries}) AND to_id IN (${entries}) AND deleted_at IS NULL`,
    notes: `(chapter_id IN (${chapters}) OR entry_id IN (${entries}) OR story_id IN (${stories})) AND deleted_at IS NULL`,
    story_entries: `story_id IN (${stories})`,
    chapter_mentions: `chapter_id IN (${chapters})`,
    entry_mentions: `source_id IN (${entries})`
  }).map(([table, where]) => [table, db.prepare(`SELECT * FROM ${table} WHERE ${where} ORDER BY 1, 2`).all()]))
}

function world(title: string) {
  const project = add(title)
  const story = storyStore(db).create(project.id, { title: 'Roman', description: '' })
  const entries = entryStore(db)
  // Üst sayfa alttakinden sonra yaratılır.
  const [room, house, itir] = [entries.create(project.id, 'location'), entries.create(project.id, 'location'), entries.create(project.id, 'character')]
  entries.setParent(room.id, house.id)
  entries.setStories(room.id, [story.id])
  entries.save(itir.id, { title: 'Itır', tagline: '', category: '', content: doc('kule', house.id) })
  const relation = relationStore(db).create(itir.id, { otherId: house.id, label: 'evi', reverseLabel: 'sahibi' })[0]!
  const chapter = chapterStore(db).create(story.id)
  chapterStore(db).save(chapter.id, { title: 'Bir', content: doc('Itır geldi gitti', itir.id) })
  const note = noteStore(db).create({ kind: 'chapter', id: chapter.id }, 'Itır')
  noteStore(db).save(note.id, 'neden?')
  return { project, story, room, house, itir, relation, chapter, note }
}

test('yalnızca seçilen proje döner, öbürü ve sonradan açılanlar durur', () => {
  const a = world('Şato')
  const b = world('Deniz')
  const savedA = dump(a.project.id)
  dailyBackup(db, dirs[0]!)
  const daily = listBackups(dirs)[0]!.name

  // Sonradan: metin, ad, ilişki, not, üst sayfa değişir; yeni bölüm, hikaye, karakter ve proje eklenir.
  const change = ({ project, story, itir, room, relation, chapter, note }: typeof a) => {
    projectStore(db).update(project.id, { title: `${project.title} 2`, description: 'x' })
    chapterStore(db).save(chapter.id, { title: 'Bir', content: doc('bambaşka bir metin yazıldı') })
    relationStore(db).remove(relation.id)
    noteStore(db).remove(note.id)
    entryStore(db).setParent(room.id, null)
    entryStore(db).setStories(room.id, [])
    const fresh = chapterStore(db).create(story.id)
    chapterStore(db).save(fresh.id, { title: 'Yeni bölüm', content: doc('Itır', itir.id) })
    const second = storyStore(db).create(project.id, { title: 'Yeni hikaye', description: '' })
    chapterStore(db).create(second.id)
    const ada = entryStore(db).create(project.id, 'character')
    entryStore(db).save(ada.id, { title: 'Ada', tagline: '', category: '', content: doc('ada') })
    relationStore(db).create(itir.id, { otherId: ada.id, label: 'dostu', reverseLabel: '' })
    noteStore(db).save(noteStore(db).create({ kind: 'chapter', id: chapter.id }, '').id, 'yeni not')
    return { fresh, second, ada }
  }
  const added = change(a)
  change(b)
  const laterA = dump(a.project.id)
  const laterB = dump(b.project.id)
  add('Sonradan açılan')

  expect(backupContents(db, dirs, daily)).toMatchObject([
    { id: a.project.id, title: 'Şato', stories: 1, chapters: 1, words: 3, now: { stories: 2, chapters: 3, words: 5 } },
    { title: 'Deniz' }
  ])
  restoreProject(db, file, dirs, daily, a.project.id)
  expect(dump(a.project.id)).toEqual(savedA)
  expect(relationStore(db).list(a.itir.id).map((item) => item.label)).toEqual(['evi'])
  expect(entryStore(db).mentions(a.itir.id).chapters.map((item) => item.title)).toEqual(['Bir'])
  expect(dump(b.project.id)).toEqual(laterB)
  expect(titles()).toEqual(['Şato', 'Deniz 2', 'Sonradan açılan'])

  // Hiçbir şey kaybolmaz: eklenenler çöp kutusunda, eski metin sürüm geçmişinde.
  // "neden?" öteki projede silinmişti.
  expect(trashStore(db).list().map((item) => item.title).sort()).toEqual(['Ada', 'neden?', 'Yeni bölüm', 'Yeni hikaye', 'yeni not'].sort())
  const versions = versionStore(db)
  expect(versions.list(a.chapter.id).map((version) => version.wordCount)).toContain(4)
  trashStore(db).restore('chapter', added.fresh.id)
  expect(chapterStore(db).list(a.story.id).map((chapter) => chapter.title)).toEqual(['Bir', 'Yeni bölüm'])
  trashStore(db).restore('story', added.second.id)
  expect(chapterStore(db).list(added.second.id)).toHaveLength(1)

  // Vazgeçince geri dönmeden önceki hal aynen gelir.
  const before = listBackups(dirs).find((backup) => backup.kind === 'restore')!
  restoreProject(db, file, dirs, before.name, a.project.id)
  expect(dump(a.project.id)).toEqual(laterA)
  expect(dump(b.project.id)).toEqual(laterB)
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
  expect(readdirSync(dir).filter((name) => name.includes('restoring'))).toEqual([])
})

test('silinmiş proje geri gelir', () => {
  const { project } = world('Şato')
  add('Öteki')
  dailyBackup(db, dirs[0]!)
  projectStore(db).remove(project.id)
  const [daily] = listBackups(dirs)
  expect(backupContents(db, dirs, daily!.name)[0]).toMatchObject({ title: 'Şato', now: null })
  restoreProject(db, file, dirs, daily!.name, project.id)
  expect(titles()).toEqual(['Şato', 'Öteki'])
})

test('bozuk, yeni sürümden veya tanınmayan yedek hiçbir şeyi değiştirmez', () => {
  const { id } = add('Değerli')
  const backups = join(dir, 'backups')
  mkdirSync(backups)
  writeFileSync(join(backups, 'gunluk-2026-01-01.db'), 'bu bir veritabanı değil '.repeat(100))
  writeFileSync(join(backups, 'gunluk-2026-01-02.db'), '')
  openDatabase(join(backups, 'gunluk-2026-01-03.db'), [...migrations, 'CREATE TABLE future (id TEXT) STRICT;']).close()
  openDatabase(join(backups, 'gunluk-2026-01-04.db')).close()
  writeFileSync(join(backups, 'baska.db'), '')
  expect(listBackups(dirs)).toHaveLength(4)
  const restore = (name: string) => () => restoreProject(db, file, dirs, name, id)
  for (const day of ['01', '02', '03']) expect(restore(`gunluk-2026-01-${day}.db`)).toThrow('cannot be used')
  expect(() => backupContents(db, dirs, 'gunluk-2026-01-01.db')).toThrow('cannot be used')
  for (const name of ['../test.db', 'baska.db', 'gunluk-2026-02-01.db']) expect(restore(name)).toThrow('no longer exists')
  // Proje bu yedekte yok; hatadan sonra yedek yeniden bağlanabilmeli.
  for (let i = 0; i < 2; i++) expect(restore('gunluk-2026-01-04.db')).toThrow('not in the backup')
  expect(titles()).toEqual(['Değerli'])
})

test('eski şemalı yedekten de dönülür, yedeğin kendisi değişmez', () => {
  add('Şimdiki')
  const backups = join(dir, 'backups')
  mkdirSync(backups)
  const name = 'v1-2026-01-01T10-20-30-400Z.db'
  const old = openDatabase(join(backups, name), migrations.slice(0, 1))
  old.prepare("INSERT INTO projects (id, title, created_at, updated_at) VALUES ('a', 'Kadim', '1', '1')").run()
  old.close()
  const bytes = readFileSync(join(backups, name))
  expect(listBackups(dirs)).toMatchObject([{ kind: 'update', date: '2026-01-01T10:20:30.400Z' }])
  expect(backupContents(db, dirs, name)).toEqual([{ id: 'a', title: 'Kadim', stories: 0, chapters: 0, words: 0, now: null }])
  restoreProject(db, file, dirs, name, 'a')
  expect(titles()).toEqual(['Kadim', 'Şimdiki'])
  expect(readFileSync(join(backups, name))).toEqual(bytes)
})

test('değiştirmeden önceki yedeklerin yalnızca son beşi kalır', () => {
  for (let day = 1; day <= 7; day++) safetyBackup(db, dirs[0]!, 'replace', new Date(2026, 0, day))
  safetyBackup(db, dirs[0]!, 'restore', new Date(2025, 0, 1))
  expect(listBackups(dirs).map((backup) => backup.kind)).toEqual([...Array(5).fill('replace'), 'restore'])
})
