import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import { linkedEntryIds, plainText } from '../../shared/text'
import type { DocNode, EntryDraft, EntrySummary, Mentions } from '../../shared/types'
import { transaction } from './database'
import { EMPTY_DOC } from './input'
import { pictureColumns, readPicture } from './picture'

const SELECT = `
  SELECT e.id, e.project_id AS projectId, e.kind, e.title, e.tagline, e.category, e.image, e.image_crop AS imageCrop,
         substr(e.plain_text, 1, 280) AS excerpt,
         p.id AS parentId,
         (SELECT json_group_array(se.story_id) FROM story_entries se
            JOIN stories s ON s.id = se.story_id AND s.deleted_at IS NULL
            WHERE se.entry_id = e.id) AS storyIds,
         (SELECT json_group_array(DISTINCT c.story_id) FROM chapter_mentions cm
            JOIN chapters c ON c.id = cm.chapter_id AND c.deleted_at IS NULL
            JOIN stories s ON s.id = c.story_id AND s.deleted_at IS NULL
            WHERE cm.entry_id = e.id) AS mentionedStoryIds
  FROM entries e
  LEFT JOIN entries p ON p.id = e.parent_id AND p.deleted_at IS NULL
  WHERE e.deleted_at IS NULL`

const MISSING = 'Page not found.'

function toSummary({ imageCrop, ...row }: Record<string, unknown>): EntrySummary {
  return {
    ...row,
    image: readPicture({ ...row, imageCrop }),
    storyIds: JSON.parse(row['storyIds'] as string),
    mentionedStoryIds: JSON.parse(row['mentionedStoryIds'] as string)
  } as unknown as EntrySummary
}

/** Bir işlem (transaction) içinde çağrılmalı. */
export function writeEntry(db: DatabaseSync, id: string, draft: EntryDraft): void {
  const { changes } = db
    .prepare(
      `UPDATE entries SET title = ?, tagline = ?, category = ?, content = ?, plain_text = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`
    )
    .run(
      draft.title.trim(), draft.tagline.trim(), draft.category.trim(),
      JSON.stringify(draft.content), plainText(draft.content), new Date().toISOString(), id
    )
  if (Number(changes) === 0) throw new Error(MISSING)
  db.prepare('DELETE FROM entry_mentions WHERE source_id = ?').run(id)
  const link = db.prepare(
    `INSERT INTO entry_mentions (source_id, entry_id)
     SELECT source.id, e.id FROM entries e JOIN entries source ON source.project_id = e.project_id
     WHERE source.id = ? AND e.id = ? AND e.id <> source.id`
  )
  for (const entryId of linkedEntryIds(draft.content)) link.run(id, entryId)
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
        throw new Error('The page content is invalid and was not saved.')
      }
      transaction(db, () => writeEntry(db, id, draft))
      return summary(id)
    },

    setImage(id, image) {
      const [name, crop] = pictureColumns(image)
      db.prepare('UPDATE entries SET image = ?, image_crop = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(name, crop, new Date().toISOString(), id)
      return summary(id)
    },

    mentions(id) {
      const chapters = db
        .prepare(
          `SELECT c.id, c.title, c.story_id AS storyId FROM chapter_mentions m
             JOIN chapters c ON c.id = m.chapter_id AND c.deleted_at IS NULL
             JOIN stories s ON s.id = c.story_id AND s.deleted_at IS NULL
           WHERE m.entry_id = ? ORDER BY s.created_at, s.rowid, c.position`
        )
        .all(id)
      const entries = db
        .prepare(
          `SELECT e.id, e.title, e.kind FROM entry_mentions m
             JOIN entries e ON e.id = m.source_id AND e.deleted_at IS NULL
           WHERE m.entry_id = ?`
        )
        .all(id)
      const mentions = {
        chapters: chapters.map((row) => ({ ...row })),
        entries: entries.map((row) => ({ ...row }))
      } as unknown as Mentions
      mentions.entries.sort((a, b) => a.title.localeCompare(b.title, 'tr'))
      return mentions
    },

    setParent(id, parentId) {
      const entry = summary(id)
      if (parentId !== null) {
        const parent = summary(parentId)
        if (parent.projectId !== entry.projectId || parent.kind !== entry.kind) {
          throw new Error('This page cannot be used as a parent.')
        }
        // Silinmiş kayıtlar da izlenir: geri getirildiklerinde döngü oluşmamalı.
        const loop = db
          .prepare(
            `WITH RECURSIVE up(id) AS (
               SELECT ? UNION SELECT e.parent_id FROM entries e JOIN up ON e.id = up.id WHERE e.parent_id IS NOT NULL
             ) SELECT 1 FROM up WHERE id = ?`
          )
          .get(parentId, id)
        if (loop) throw new Error('A page cannot be moved inside one of its own subpages.')
      }
      db.prepare('UPDATE entries SET parent_id = ?, updated_at = ? WHERE id = ?')
        .run(parentId, new Date().toISOString(), id)
      return summary(id)
    },

    setStories(id, storyIds) {
      const { projectId } = summary(id)
      const valid = db.prepare('SELECT 1 FROM stories WHERE id = ? AND project_id = ? AND deleted_at IS NULL')
      if (storyIds.some((storyId) => !valid.get(storyId, projectId))) throw new Error('Story not found.')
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
