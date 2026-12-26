import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'

const DAILY = /^gunluk-\d{4}-\d{2}-\d{2}\.db$/

/** Günde bir kopya alır, en yeni `keep` tanesini tutar. Diğer yedeklere dokunmaz. */
export function dailyBackup(db: DatabaseSync, file: string, now = new Date(), keep = 14): void {
  const dir = join(dirname(file), 'backups')
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const target = join(dir, `gunluk-${day}.db`)
  if (existsSync(target)) return

  mkdirSync(dir, { recursive: true })
  // Yarım kalan bir kopya tam yedek sanılmasın diye önce geçici ada yazılır.
  const temporary = `${target}.tmp`
  rmSync(temporary, { force: true })
  db.prepare('VACUUM INTO ?').run(temporary)
  renameSync(temporary, target)

  const old = readdirSync(dir).filter((name) => DAILY.test(name)).sort().slice(0, -keep)
  for (const name of old) rmSync(join(dir, name))
}
