import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import { plainText } from '../../shared/text'
import type { DocNode, EntrySummary } from '../../shared/types'
import { transaction } from './database'
import { EMPTY_DOC } from './input'

const SELECT = `
  SELECT e.id, e.project_id AS projectId, e.kind, e.title, e.tagline, e.category, e.image,
         p.id AS parentId,
         (SELECT json_group_array(se.story_id) FROM story_entries se
            JOIN stories s ON s.id = se.story_id AND s.deleted_at IS NULL
            WHERE se.entry_id = e.id) AS storyIds
  FROM entries e
  LEFT JOIN entries p ON p.id = e.parent_id AND p.deleted_at IS NULL
  WHERE e.deleted_at IS NULL`

const MISSING = 'Kayıt bulunamadı.'

function toSummary(row: Record<string, unknown>): EntrySummary {
  return { ...row, storyIds: JSON.parse(row['storyIds'] as string) } as unknown as EntrySummary
}

export function entryStore(db: DatabaseSync): Stores['entries'] {
  function summary(id: string): EntrySummary {
    const row = db.prepare(`${SELECT} AND e.id = ?`).get(id)
    if (!row) throw new Error(MISSING)
    return toSummary(row)
  }

  return {
    list(projectId, kind) {
      const rows = kind
        ? db.prepare(`${SELECT} AND e.project_id = ? AND e.kind = ? ORDER BY e.created_at, e.rowid`).all(projectId, kind)
        : db.prepare(`${SELECT} AND e.project_id = ? ORDER BY e.created_at, e.rowid`).all(projectId)
      return rows.map(toSummary).sort((a, b) => a.title.localeCompare(b.title, 'tr'))
    },

    get(id) {
      const row = db.prepare('SELECT content FROM entries WHERE id = ? AND deleted_at IS NULL').get(id)
      if (!row) throw new Error(MISSING)
      return { ...summary(id), content: JSON.parse(row['content'] as string) as DocNode }
    },

    create(projectId, kind) {
      const id = randomUUID()
      const now = new Date().toISOString()
      db.prepare(
        'INSERT INTO entries (id, project_id, kind, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, projectId, kind, JSON.stringify(EMPTY_DOC), now, now)
      return summary(id)
    },

    save(id, draft) {
      const fields = [draft?.title, draft?.tagline, draft?.category]
      if (fields.some((field) => typeof field !== 'string') || draft.content?.type !== 'doc') {
        throw new Error('Kayıt içeriği geçersiz, kaydedilmedi.')
      }
      db.prepare(
        `UPDATE entries SET title = ?, tagline = ?, category = ?, content = ?, plain_text = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`
      ).run(
        draft.title.trim(), draft.tagline.trim(), draft.category.trim(),
        JSON.stringify(draft.content), plainText(draft.content), new Date().toISOString(), id
      )
      return summary(id)
    },

    setParent(id, parentId) {
      const entry = summary(id)
      if (parentId !== null) {
        const parent = summary(parentId)
        if (parent.projectId !== entry.projectId || parent.kind !== entry.kind) {
          throw new Error('Bu kayıt üst sayfa olarak seçilemez.')
        }
        // Silinmiş kayıtlar da izlenir: geri getirildiklerinde döngü oluşmamalı.
        const loop = db
          .prepare(
            `WITH RECURSIVE up(id) AS (
               SELECT ? UNION SELECT e.parent_id FROM entries e JOIN up ON e.id = up.id WHERE e.parent_id IS NOT NULL
             ) SELECT 1 FROM up WHERE id = ?`
          )
          .get(parentId, id)
        if (loop) throw new Error('Bir kayıt kendi altındaki bir kaydın içine taşınamaz.')
      }
      db.prepare('UPDATE entries SET parent_id = ?, updated_at = ? WHERE id = ?')
        .run(parentId, new Date().toISOString(), id)
      return summary(id)
    },

    setStories(id, storyIds) {
      const { projectId } = summary(id)
      const valid = db.prepare('SELECT 1 FROM stories WHERE id = ? AND project_id = ? AND deleted_at IS NULL')
      if (storyIds.some((storyId) => !valid.get(storyId, projectId))) throw new Error('Hikaye bulunamadı.')
      transaction(db, () => {
        // Çöp kutusundaki hikayelerin bağları korunur.
        db.prepare(
          `DELETE FROM story_entries WHERE entry_id = ?
             AND story_id IN (SELECT id FROM stories WHERE deleted_at IS NULL)`
        ).run(id)
        const link = db.prepare('INSERT OR IGNORE INTO story_entries (story_id, entry_id) VALUES (?, ?)')
        for (const storyId of storyIds) link.run(storyId, id)
      })
      return summary(id)
    },

    remove(id) {
      const { changes } = db
        .prepare('UPDATE entries SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(new Date().toISOString(), id)
      if (Number(changes) === 0) throw new Error(MISSING)
      return null
    }
  }
}
