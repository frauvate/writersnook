import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import { countWords, plainText } from '../../shared/text'
import type { ChapterSummary, DocNode } from '../../shared/types'
import { EMPTY_DOC } from './input'
import { transaction } from './database'

const SUMMARY = 'id, story_id AS storyId, title, status, word_count AS wordCount'
const MISSING = 'Bölüm bulunamadı.'

export function chapterStore(db: DatabaseSync): Stores['chapters'] {
  function summary(id: string): ChapterSummary {
    const row = db.prepare(`SELECT ${SUMMARY} FROM chapters WHERE id = ? AND deleted_at IS NULL`).get(id)
    if (!row) throw new Error(MISSING)
    return { ...row } as unknown as ChapterSummary
  }

  return {
    list(storyId) {
      const rows = db
        .prepare(`SELECT ${SUMMARY} FROM chapters WHERE story_id = ? AND deleted_at IS NULL ORDER BY position`)
        .all(storyId)
      return rows.map((row) => ({ ...row }) as unknown as ChapterSummary)
    },

    get(id) {
      const row = db.prepare('SELECT content FROM chapters WHERE id = ? AND deleted_at IS NULL').get(id)
      if (!row) throw new Error(MISSING)
      return { ...summary(id), content: JSON.parse(row['content'] as string) as DocNode }
    },

    create(storyId) {
      const id = randomUUID()
      const now = new Date().toISOString()
      db.prepare(
        `INSERT INTO chapters (id, story_id, position, content, created_at, updated_at)
         SELECT ?, ?, COALESCE(MAX(position), 0) + 1, ?, ?, ? FROM chapters WHERE story_id = ?`
      ).run(id, storyId, JSON.stringify(EMPTY_DOC), now, now, storyId)
      return summary(id)
    },

    save(id, draft) {
      if (typeof draft?.title !== 'string' || draft.content?.type !== 'doc') {
        throw new Error('Bölüm içeriği geçersiz, kaydedilmedi.')
      }
      const text = plainText(draft.content)
      db.prepare(
        `UPDATE chapters SET title = ?, content = ?, plain_text = ?, word_count = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`
      ).run(draft.title.trim(), JSON.stringify(draft.content), text, countWords(text), new Date().toISOString(), id)
      return summary(id)
    },

    setStatus(id, status) {
      db.prepare('UPDATE chapters SET status = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(status, new Date().toISOString(), id)
      return summary(id)
    },

    reorder(storyId, ids) {
      const current = new Set(this.list(storyId).map((chapter) => chapter.id))
      if (new Set(ids).size !== ids.length || ids.length !== current.size || ids.some((id) => !current.has(id))) {
        throw new Error('Bölüm listesi değişmiş. Sayfayı yeniden açıp tekrar dene.')
      }
      const move = db.prepare('UPDATE chapters SET position = ? WHERE id = ?')
      transaction(db, () => ids.forEach((id, index) => move.run(index + 1, id)))
      return null
    },

    remove(id) {
      const { changes } = db
        .prepare('UPDATE chapters SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(new Date().toISOString(), id)
      if (Number(changes) === 0) throw new Error(MISSING)
      return null
    }
  }
}
