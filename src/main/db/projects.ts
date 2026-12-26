import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { EntryInput, Project } from '../../shared/types'
import { cleanEntry as clean } from './input'
import { pictureColumns, readPicture } from './picture'

const COLUMNS =
  'id, title, description, image, image_crop AS imageCrop, created_at AS createdAt, updated_at AS updatedAt'

function toProject({ imageCrop, ...row }: Record<string, unknown>): Project {
  return { ...row, image: readPicture({ ...row, imageCrop }) } as unknown as Project
}

export function projectStore(db: DatabaseSync): Stores['projects'] {
  function get(id: string): Project {
    const row = db
      .prepare(`SELECT ${COLUMNS} FROM projects WHERE id = ? AND deleted_at IS NULL`)
      .get(id)
    if (!row) throw new Error('Project not found.')
    return toProject(row)
  }

  return {
    list(): Project[] {
      const rows = db
        .prepare(`SELECT ${COLUMNS} FROM projects WHERE deleted_at IS NULL ORDER BY created_at, rowid`)
        .all()
      return rows.map(toProject)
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

    setImage(id, image) {
      const [name, crop] = pictureColumns(image)
      db.prepare('UPDATE projects SET image = ?, image_crop = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(name, crop, new Date().toISOString(), id)
      return get(id)
    },

    /** Satır silinmez, işaretlenir; içerik geri getirilebilir kalır. */
    remove(id: string): null {
      const { changes } = db
        .prepare('UPDATE projects SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(new Date().toISOString(), id)
      if (Number(changes) === 0) throw new Error('Project not found.')
      return null
    }
  }
}
