import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { DocNode, Version, VersionSummary } from '../../shared/types'
import { writeChapter } from './chapters'
import { transaction } from './database'

const INTERVAL = 10 * 60 * 1000
const CUT_WORDS = 50
const DETAILED = 7 * 24 * 60 * 60 * 1000

/** Eski sürümlerden her günün yalnızca sonuncusu kalır; yoksa dosya ve günlük yedekler şişer. */
const THIN = `
  DELETE FROM chapter_versions AS old
  WHERE chapter_id = ? AND kept = 0 AND saved_at < ? AND EXISTS (
    SELECT 1 FROM chapter_versions newer
    WHERE newer.chapter_id = old.chapter_id AND newer.kept = 0
      AND date(newer.saved_at, 'localtime') = date(old.saved_at, 'localtime')
      AND (newer.taken_at, newer.rowid) > (old.taken_at, old.rowid))`

type Text = { title: string; content: string; wordCount: number }

/**
 * Bölümün üzerine yazılmadan önce eski halini saklar: en çok 10 dakikada bir, büyük bir parça silinince
 * veya `force` verilince hemen. Yazmayla aynı işlemin (transaction) içinde çağrılmalı.
 */
export function keepVersion(db: DatabaseSync, chapterId: string, next: Text, force: boolean): void {
  const old = db
    .prepare('SELECT title, content, word_count AS wordCount, updated_at AS savedAt FROM chapters WHERE id = ? AND deleted_at IS NULL')
    .get(chapterId) as unknown as (Text & { savedAt: string }) | undefined
  if (!old || old.wordCount === 0 || (old.title === next.title && old.content === next.content)) return

  const last = db
    .prepare('SELECT title, content, taken_at AS takenAt FROM chapter_versions WHERE chapter_id = ? ORDER BY taken_at DESC, rowid DESC LIMIT 1')
    .get(chapterId) as { title: string; content: string; takenAt: string } | undefined
  if (last && last.title === old.title && last.content === old.content) return

  const now = Date.now()
  const kept = force || old.wordCount - next.wordCount >= CUT_WORDS
  if (!kept && last && Math.abs(now - Date.parse(last.takenAt)) < INTERVAL) return

  db.prepare(
    `INSERT INTO chapter_versions (id, chapter_id, title, content, word_count, saved_at, taken_at, kept)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(randomUUID(), chapterId, old.title, old.content, old.wordCount, old.savedAt, new Date(now).toISOString(), kept ? 1 : 0)
  db.prepare(THIN).run(chapterId, new Date(now - DETAILED).toISOString())
}

export function versionStore(db: DatabaseSync): Stores['versions'] {
  function find(id: string): Version & { chapterId: string } {
    const row = db
      .prepare(
        `SELECT id, chapter_id AS chapterId, title, content, word_count AS wordCount, saved_at AS savedAt
         FROM chapter_versions WHERE id = ?`
      )
      .get(id)
    if (!row) throw new Error('Version not found.')
    return { ...row, content: JSON.parse(row['content'] as string) as DocNode } as unknown as Version & { chapterId: string }
  }

  return {
    list: (chapterId) =>
      db
        .prepare(
          `SELECT id, title, word_count AS wordCount, saved_at AS savedAt
           FROM chapter_versions WHERE chapter_id = ? ORDER BY taken_at DESC, rowid DESC`
        )
        .all(chapterId)
        .map((row) => ({ ...row }) as unknown as VersionSummary),

    get(id) {
      const { chapterId: _, ...version } = find(id)
      return version
    },

    restore(id) {
      const { chapterId, title, content } = find(id)
      transaction(db, () => writeChapter(db, chapterId, { title, content }, true))
      return null
    }
  }
}
