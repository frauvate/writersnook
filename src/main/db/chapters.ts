import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import { countWords, linkedEntryIds, plainText } from '../../shared/text'
import type { ChapterSummary, DocNode } from '../../shared/types'
import { CHAPTER_DOC } from './input'
import { pictureColumns, readPicture } from './picture'
import { transaction } from './database'

const SUMMARY = 'id, story_id AS storyId, title, status, word_count AS wordCount'
const MISSING = 'Chapter not found.'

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
      const row = db.prepare('SELECT content, image, image_crop AS imageCrop FROM chapters WHERE id = ? AND deleted_at IS NULL').get(id)
      if (!row) throw new Error(MISSING)
      return { ...summary(id), image: readPicture(row), content: JSON.parse(row['content'] as string) as DocNode }
    },

    create(storyId) {
      const id = randomUUID()
      const now = new Date().toISOString()
      db.prepare(
        `INSERT INTO chapters (id, story_id, position, content, created_at, updated_at)
         SELECT ?, ?, COALESCE(MAX(position), 0) + 1, ?, ?, ? FROM chapters WHERE story_id = ?`
      ).run(id, storyId, JSON.stringify(CHAPTER_DOC), now, now, storyId)
      return summary(id)
    },

    save(id, draft) {
      if (typeof draft?.title !== 'string' || draft.content?.type !== 'doc') {
        throw new Error('The chapter content is invalid and was not saved.')
      }
      const { storyId } = summary(id)
      const text = plainText(draft.content)
      const write = () => {
        update.run(
          draft.title.trim(), JSON.stringify(draft.content), text, countWords(text), new Date().toISOString(), id
        )
        db.prepare('DELETE FROM chapter_mentions WHERE chapter_id = ?').run(id)
        // Başka projeden yapıştırılan bağlar metinde kalır ama burada sayılmaz.
        const link = db.prepare(
          `INSERT INTO chapter_mentions (chapter_id, entry_id)
           SELECT ?, e.id FROM entries e JOIN stories s ON s.project_id = e.project_id
           WHERE e.id = ? AND s.id = ?`
        )
        for (const entryId of linkedEntryIds(draft.content)) link.run(id, entryId, storyId)
      }
      const update = db.prepare(
        `UPDATE chapters SET title = ?, content = ?, plain_text = ?, word_count = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`
      )
      transaction(db, write)
      return summary(id)
    },

    setStatus(id, status) {
      db.prepare('UPDATE chapters SET status = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(status, new Date().toISOString(), id)
      return summary(id)
    },

    setImage(id, image) {
      summary(id)
      const [name, crop] = pictureColumns(image)
      db.prepare('UPDATE chapters SET image = ?, image_crop = ?, updated_at = ? WHERE id = ?')
        .run(name, crop, new Date().toISOString(), id)
      return image
    },

    reorder(storyId, ids) {
      const current = new Set(this.list(storyId).map((chapter) => chapter.id))
      if (new Set(ids).size !== ids.length || ids.length !== current.size || ids.some((id) => !current.has(id))) {
        throw new Error('The chapter list has changed. Reopen the page and try again.')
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
