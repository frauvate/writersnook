import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { EntryKind, Relation } from '../../shared/types'

export function relationStore(db: DatabaseSync): Stores['relations'] {
  function setDeleted(id: string, value: string | null): null {
    const { changes } = db.prepare('UPDATE relations SET deleted_at = ? WHERE id = ?').run(value, id)
    if (Number(changes) === 0) throw new Error('Relationship not found.')
    return null
  }

  return {
    list(entryId) {
      const rows = db
        .prepare(
          `SELECT r.id, e.id AS entryId, e.title, e.kind,
                  CASE WHEN r.from_id = :id THEN r.to_label ELSE r.from_label END AS label
           FROM relations r
           JOIN entries e ON e.id = CASE WHEN r.from_id = :id THEN r.to_id ELSE r.from_id END
           WHERE (r.from_id = :id OR r.to_id = :id) AND r.deleted_at IS NULL AND e.deleted_at IS NULL
           ORDER BY r.created_at, r.rowid`
        )
        .all({ id: entryId })
      return rows.map((row): Relation => ({
        id: row['id'] as string,
        label: row['label'] as string,
        entry: { id: row['entryId'] as string, title: row['title'] as string, kind: row['kind'] as EntryKind }
      }))
    },

    create(entryId, input) {
      const label = input.label.trim()
      if (!label) throw new Error('Describe the relationship.')
      if (entryId === input.otherId) throw new Error('A page cannot have a relationship with itself.')
      const pair = db
        .prepare('SELECT kind, project_id AS projectId FROM entries WHERE id IN (?, ?) AND deleted_at IS NULL')
        .all(entryId, input.otherId)
      const kinds = pair.map((row) => row['kind'])
      if (
        pair.length !== 2 || pair[0]!['projectId'] !== pair[1]!['projectId'] ||
        !kinds.includes('character') || kinds.includes('wiki')
      ) {
        throw new Error('These two pages cannot have a relationship.')
      }
      db.prepare(
        'INSERT INTO relations (id, from_id, to_id, to_label, from_label, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(randomUUID(), entryId, input.otherId, label, input.reverseLabel.trim() || label, new Date().toISOString())
      return this.list(entryId)
    },

    remove: (id) => setDeleted(id, new Date().toISOString()),
    restore: (id) => setDeleted(id, null)
  }
}
