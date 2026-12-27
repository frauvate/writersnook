import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { migrations as allMigrations } from './migrations'

function schemaVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number }
  return row.user_version
}

export function transaction(db: DatabaseSync, work: () => void): void {
  db.exec('BEGIN IMMEDIATE')
  try {
    work()
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function backup(db: DatabaseSync, dir: string, version: number): void {
  mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  db.prepare('VACUUM INTO ?').run(join(dir, `v${version}-${stamp}.db`))
}

/** Veritabanını açar, `backups` klasörüne yedekleyip günceller. Sorun varsa hata fırlatır, dosyayı asla sıfırlamaz. */
export function openDatabase(
  file: string,
  migrations: string[] = allMigrations,
  backups: string | null = join(dirname(file), 'backups')
): DatabaseSync {
  const existed = existsSync(file)
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  try {
    const version = schemaVersion(db)
    if (version > migrations.length) {
      throw new Error('This database was created by a newer version of the app.')
    }
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;')

    if (backups && existed && version > 0 && version < migrations.length) backup(db, backups, version)

    for (const [index, sql] of migrations.entries()) {
      if (index < version) continue
      transaction(db, () => {
        db.exec(sql)
        db.exec(`PRAGMA user_version = ${index + 1}`)
      })
    }
    return db
  } catch (error) {
    db.close()
    throw error
  }
}
