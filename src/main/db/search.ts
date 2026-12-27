import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import { findMatches } from '../../shared/text'
import type { SearchHit, SearchKind } from '../../shared/types'

const LIMIT = 200
const CONTEXT = 60

/** `label` ad ve kısa tanım, `text` sayfanın metnidir. */
const PAGES = `
  SELECT c.id, 'chapter' AS kind, c.title, c.title AS label, c.plain_text AS text,
         p.id AS projectId, p.title AS projectTitle, s.id AS storyId, s.title AS storyTitle,
         NULL AS targetKind, NULL AS targetId
    FROM chapters c
    JOIN stories s ON s.id = c.story_id AND s.deleted_at IS NULL
    JOIN projects p ON p.id = s.project_id AND p.deleted_at IS NULL
    WHERE c.deleted_at IS NULL AND (:project IS NULL OR p.id = :project)
    ORDER BY p.created_at, s.created_at, s.rowid, c.position`

const ENTRIES = `
  SELECT e.id, e.kind, e.title, e.title || char(10) || e.tagline || char(10) || e.category AS label, e.plain_text AS text,
         p.id AS projectId, p.title AS projectTitle, NULL AS storyId, NULL AS storyTitle,
         NULL AS targetKind, NULL AS targetId
    FROM entries e
    JOIN projects p ON p.id = e.project_id AND p.deleted_at IS NULL
    WHERE e.deleted_at IS NULL AND (:project IS NULL OR p.id = :project)
    ORDER BY p.created_at, e.kind, e.created_at, e.rowid`

const STORIES = `
  SELECT s.id, 'story' AS kind, s.title, s.title || char(10) || s.description AS label, '' AS text,
         p.id AS projectId, p.title AS projectTitle, s.id AS storyId, s.title AS storyTitle,
         NULL AS targetKind, NULL AS targetId
    FROM stories s
    JOIN projects p ON p.id = s.project_id AND p.deleted_at IS NULL
    WHERE s.deleted_at IS NULL AND (:project IS NULL OR p.id = :project)
    ORDER BY p.created_at, s.created_at, s.rowid`

const NOTES = `
  SELECT n.id, 'note' AS kind, COALESCE(c.title, e.title, s.title) AS title, '' AS label, n.body AS text,
         p.id AS projectId, p.title AS projectTitle, s.id AS storyId, s.title AS storyTitle,
         CASE WHEN c.id IS NOT NULL THEN 'chapter' WHEN e.id IS NOT NULL THEN e.kind ELSE 'story' END AS targetKind,
         COALESCE(c.id, e.id, s.id) AS targetId
    FROM notes n
    LEFT JOIN chapters c ON c.id = n.chapter_id
    LEFT JOIN entries e ON e.id = n.entry_id
    LEFT JOIN stories s ON s.id = COALESCE(n.story_id, c.story_id)
    JOIN projects p ON p.id = COALESCE(e.project_id, s.project_id) AND p.deleted_at IS NULL
    WHERE n.deleted_at IS NULL AND c.deleted_at IS NULL AND e.deleted_at IS NULL AND s.deleted_at IS NULL
      AND (:project IS NULL OR p.id = :project)
    ORDER BY n.created_at, n.rowid`

/** Eşleşmenin çevresinden bir parça; sözcük ortasından kesilmez. */
export function around(text: string, { from, to }: { from: number; to: number }) {
  let start = Math.max(0, from - CONTEXT)
  let end = Math.min(text.length, to + CONTEXT)
  while (start > 0 && start < from && !/\s/.test(text[start - 1]!)) start++
  while (end < text.length && end > to && !/\s/.test(text[end]!)) end--
  const clean = (part: string) => part.replace(/\s+/g, ' ')
  return {
    before: (start > 0 ? '…' : '') + clean(text.slice(start, from)).trimStart(),
    match: clean(text.slice(from, to)),
    after: clean(text.slice(to, end)).trimEnd() + (end < text.length ? '…' : '')
  }
}

/**
 * Metinler tek tek taranır: SQLite'ın kendi araması Türkçe büyük/küçük harfi ve işaretleri tanımaz.
 * Adı eşleşenler önce gelir.
 */
export function searchStore(db: DatabaseSync): Stores['search'] {
  return {
    query(text, projectId) {
      if (typeof text !== 'string' || text.trim().length < 2) return { hits: [], total: 0 }
      const named: SearchHit[] = []
      const others: SearchHit[] = []
      for (const sql of [ENTRIES, STORIES, PAGES, NOTES]) {
        for (const row of db.prepare(sql).iterate({ project: projectId })) {
          const { label, text: body, targetKind, targetId, ...page } = row as Record<string, string | null>
          const inText = findMatches(body!, text)
          const inLabel = findMatches(label!, text, 1)
          const first = inText[0] ?? inLabel[0]
          if (!first) continue
          const inTitle = page['kind'] !== 'note' && findMatches(page['title']!, text, 1).length > 0
          const hit = {
            ...page,
            kind: page['kind'] as SearchKind,
            target: targetKind ? { kind: targetKind, id: targetId } : null,
            count: inText.length,
            ...around(inText[0] ? body! : label!, first)
          } as SearchHit
          ;(inTitle ? named : others).push(hit)
        }
      }
      const hits = [...named, ...others]
      return { hits: hits.slice(0, LIMIT), total: hits.length }
    }
  }
}
