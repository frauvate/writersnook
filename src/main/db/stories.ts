import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { Story } from '../../shared/types'
import { cleanEntry } from './input'

const SELECT = `
  SELECT s.id, s.project_id AS projectId, s.title, s.description,
         s.created_at AS createdAt, s.updated_at AS updatedAt,
         COUNT(c.id) AS chapterCount, COALESCE(SUM(c.word_count), 0) AS wordCount
  FROM stories s
  LEFT JOIN chapters c ON c.story_id = s.id AND c.deleted_at IS NULL
  WHERE s.deleted_at IS NULL`

export function storyStore(db: DatabaseSync): Stores['stories'] {
  function get(id: string): Story {
    const row = db.prepare(`${SELECT} AND s.id = ? GROUP BY s.id`).get(id)
    if (!row) throw new Error('Hikaye bulunamadı.')
    return { ...row } as unknown as Story
  }

  return {
    list(projectId) {
      const rows = db
        .prepare(`${SELECT} AND s.project_id = ? GROUP BY s.id ORDER BY s.created_at, s.rowid`)
        .all(projectId)
      return rows.map((row) => ({ ...row }) as unknown as Story)
    },

    create(projectId, input) {
      const { title, description } = cleanEntry(input)
      const id = randomUUID()
      const now = new Date().toISOString()
      db.prepare(
        `INSERT INTO stories (id, project_id, title, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, projectId, title, description, now, now)
      return get(id)
    },

    update(id, input) {
      const { title, description } = cleanEntry(input)
      db.prepare(
        'UPDATE stories SET title = ?, description = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL'
      ).run(title, description, new Date().toISOString(), id)
      return get(id)
    },

    remove(id) {
      const { changes } = db
        .prepare('UPDATE stories SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(new Date().toISOString(), id)
      if (Number(changes) === 0) throw new Error('Hikaye bulunamadı.')
      return null
    }
  }
}
