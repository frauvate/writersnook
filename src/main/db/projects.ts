import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { EntryInput, Project } from '../../shared/types'
import { cleanEntry as clean } from './input'

const COLUMNS =
  'id, title, description, created_at AS createdAt, updated_at AS updatedAt'

export function projectStore(db: DatabaseSync): Stores['projects'] {
  function get(id: string): Project {
    const row = db
      .prepare(`SELECT ${COLUMNS} FROM projects WHERE id = ? AND deleted_at IS NULL`)
      .get(id)
    if (!row) throw new Error('Proje bulunamadı.')
    return { ...row } as unknown as Project
  }

  return {
    list(): Project[] {
      const rows = db
        .prepare(`SELECT ${COLUMNS} FROM projects WHERE deleted_at IS NULL ORDER BY created_at, rowid`)
        .all()
      return rows.map((row) => ({ ...row }) as unknown as Project)
    },

    create(input: EntryInput): Project {
      const { title, description } = clean(input)
      const id = randomUUID()
      const now = new Date().toISOString()
      db.prepare(
        'INSERT INTO projects (id, title, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      ).run(id, title, description, now, now)
      return get(id)
    },

    update(id: string, input: EntryInput): Project {
      const { title, description } = clean(input)
      db.prepare(
        'UPDATE projects SET title = ?, description = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL'
      ).run(title, description, new Date().toISOString(), id)
      return get(id)
    },

    /** Satır silinmez, işaretlenir; içerik geri getirilebilir kalır. */
    remove(id: string): null {
      const { changes } = db
        .prepare('UPDATE projects SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(new Date().toISOString(), id)
      if (Number(changes) === 0) throw new Error('Proje bulunamadı.')
      return null
    }
  }
}
