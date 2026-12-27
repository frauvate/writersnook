import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import { findExact, languageFor, replaceInDoc, replaceInText, replacementFor, textBlocks } from '../../shared/replace'
import type { DocNode, NoteTarget, ReplaceInput, ReplacePage, SearchKind } from '../../shared/types'
import { writeChapter } from './chapters'
import { transaction } from './database'
import { writeEntry } from './entries'
import { around } from './search'

const LIMIT = 3000

/** Değiştirilebilen alanlar, önizlemedeki sırayla. `content` TipTap belgesidir. */
const FIELDS: Record<'chapter' | 'entry' | 'story' | 'note', string[]> = {
  chapter: ['title', 'content'],
  entry: ['title', 'tagline', 'content'],
  story: ['title', 'description'],
  note: ['body']
}

const SQL = {
  entry: `
    SELECT e.id, e.kind, e.title AS pageTitle, NULL AS storyTitle, NULL AS targetKind, e.title, e.tagline, e.category, e.content
    FROM entries e WHERE e.project_id = :project AND e.deleted_at IS NULL
      AND (:pageKind IS NULL OR (:pageKind = 'entry' AND e.id = :pageId))
    ORDER BY e.kind, e.created_at, e.rowid`,
  story: `
    SELECT s.id, 'story' AS kind, s.title AS pageTitle, NULL AS storyTitle, NULL AS targetKind, s.title, s.description
    FROM stories s WHERE s.project_id = :project AND s.deleted_at IS NULL
      AND (:pageKind IS NULL OR (:pageKind = 'story' AND s.id = :pageId))
    ORDER BY s.created_at, s.rowid`,
  chapter: `
    SELECT c.id, 'chapter' AS kind, c.title AS pageTitle, s.title AS storyTitle, NULL AS targetKind, c.title, c.content
    FROM chapters c JOIN stories s ON s.id = c.story_id AND s.deleted_at IS NULL
    WHERE s.project_id = :project AND c.deleted_at IS NULL
      AND (:pageKind IS NULL OR (:pageKind = 'chapter' AND c.id = :pageId))
    ORDER BY s.created_at, s.rowid, c.position`,
  note: `
    SELECT n.id, 'note' AS kind, COALESCE(c.title, e.title, s.title) AS pageTitle, NULL AS storyTitle,
           CASE WHEN c.id IS NOT NULL THEN 'chapter' WHEN e.id IS NOT NULL THEN e.kind ELSE 'story' END AS targetKind, n.body
    FROM notes n
    LEFT JOIN chapters c ON c.id = n.chapter_id
    LEFT JOIN entries e ON e.id = n.entry_id
    LEFT JOIN stories s ON s.id = COALESCE(n.story_id, c.story_id)
    WHERE COALESCE(e.project_id, s.project_id) = :project
      AND n.deleted_at IS NULL AND c.deleted_at IS NULL AND e.deleted_at IS NULL AND s.deleted_at IS NULL
      AND (:pageKind IS NULL OR (:pageKind = 'chapter' AND c.id = :pageId) OR (:pageKind = 'entry' AND e.id = :pageId)
           OR (:pageKind = 'story' AND n.story_id = :pageId))
    ORDER BY n.created_at, n.rowid`
}
type Table = keyof typeof SQL

interface Page {
  table: Table
  id: string
  kind: SearchKind
  title: string
  storyTitle: string | null
  targetKind: ReplacePage['targetKind']
  values: Record<string, string>
}

/** Son değişiklik, geri alınabilsin diye */
interface Change {
  page: Page
  after: string
  quotes: { id: string; before: string; after: string }[]
}

const parse = (page: Page) => JSON.parse(page.values['content']!) as DocNode
const blocksOf = (page: Page) =>
  FIELDS[page.table].flatMap((name) => (name === 'content' ? textBlocks(parse(page)) : [page.values[name]!]))

function check(input: ReplaceInput): void {
  if (typeof input?.find !== 'string' || typeof input.replacement !== 'string' || typeof input.projectId !== 'string') {
    throw new Error('Invalid replace settings.')
  }
}

/** `beforeApply` değiştirmeden önce yedek alır; alamazsa hata verir ve hiçbir şey değişmez. */
export function replaceStore(db: DatabaseSync, beforeApply: () => void): Stores['replace'] {
  let last: Change[] = []

  function* pages(projectId: string, page: NoteTarget | null): Generator<Page> {
    for (const table of Object.keys(SQL) as Table[]) {
      const rows = db.prepare(SQL[table]).all({ project: projectId, pageKind: page?.kind ?? null, pageId: page?.id ?? null })
      for (const row of rows) {
        const { id, kind, pageTitle, storyTitle, targetKind, ...values } = row as Record<string, string>
        yield {
          table, id: id!, kind: kind as SearchKind, title: pageTitle!, storyTitle: storyTitle ?? null,
          targetKind: (targetKind ?? null) as Page['targetKind'], values: values as Record<string, string>
        }
      }
    }
  }

  function write(page: Page, values: Record<string, string>): void {
    const { table, id } = page
    const now = new Date().toISOString()
    if (table === 'chapter') {
      writeChapter(db, id, { title: values['title']!, content: JSON.parse(values['content']!) as DocNode }, true)
    } else if (table === 'entry') {
      writeEntry(db, id, {
        title: values['title']!, tagline: values['tagline']!, category: values['category']!,
        content: JSON.parse(values['content']!) as DocNode
      })
    } else if (table === 'story') {
      const title = values['title']!.trim()
      if (!title) throw new Error('This would leave a story without a name. Nothing was changed.')
      db.prepare('UPDATE stories SET title = ?, description = ?, updated_at = ? WHERE id = ?').run(title, values['description']!.trim(), now, id)
    } else {
      db.prepare('UPDATE notes SET body = ?, updated_at = ? WHERE id = ?').run(values['body']!, now, id)
    }
  }

  /** Notun gösterdiği alıntı, bağlandığı metinle birlikte değişir. */
  function changeQuotes(page: Page, input: ReplaceInput): Change['quotes'] {
    if (page.table !== 'chapter' && page.table !== 'entry') return []
    const quotes = db
      .prepare(`SELECT id, quote AS before FROM notes WHERE ${page.table}_id = ?`)
      .all(page.id)
      .map((row) => ({ id: row['id'] as string, before: row['before'] as string }))
      .map((note) => ({ ...note, after: replaceInText(note.before, input, () => true) }))
      .filter((note) => note.after !== note.before)
    for (const { id, after } of quotes) db.prepare('UPDATE notes SET quote = ? WHERE id = ?').run(after, id)
    return quotes
  }

  function current({ table, id }: Page): string {
    const names = [...FIELDS[table], ...(table === 'entry' ? ['category'] : [])]
    const source = { chapter: 'chapters', entry: 'entries', story: 'stories', note: 'notes' }[table]
    return JSON.stringify(db.prepare(`SELECT ${names.join()} FROM ${source} WHERE id = ? AND deleted_at IS NULL`).get(id) ?? null)
  }

  return {
    preview(input) {
      check(input)
      const found: ReplacePage[] = []
      let total = 0
      let endings = 0
      for (const page of pages(input.projectId, input.page)) {
        const matches: ReplacePage['matches'] = []
        for (const text of blocksOf(page)) {
          const places = findExact(text, input)
          total += places.length
          if (places.length === 0 || total > LIMIT) continue
          const language = languageFor(text, input)
          for (const place of places) {
            if (language === 'tr' && /^['’]\p{L}/u.test(text.slice(place.to))) endings++
            matches.push({ ...around(text, place), result: replacementFor(text.slice(place.from, place.to), input, language) })
          }
        }
        const { id, kind, title, storyTitle, targetKind } = page
        if (matches.length) found.push({ id, kind, title, storyTitle, targetKind, matches })
      }
      return total > LIMIT ? { pages: [], total, endings: 0 } : { pages: found, total, endings }
    },

    apply(input, choices) {
      check(input)
      const wanted = new Map(choices.filter(({ indexes }) => indexes.length).map((choice) => [`${choice.kind} ${choice.id}`, choice]))
      if (wanted.size === 0) throw new Error('Nothing is selected.')
      beforeApply()
      const changes: Change[] = []
      let matches = 0
      transaction(db, () => {
        for (const page of [...pages(input.projectId, input.page)]) {
          const choice = wanted.get(`${page.kind} ${page.id}`)
          if (!choice) continue
          wanted.delete(`${page.kind} ${page.id}`)
          const count = blocksOf(page).reduce((sum, text) => sum + findExact(text, input).length, 0)
          if (count !== choice.count) throw new Error('The text has changed since this list was made. Nothing was replaced, search again.')
          const indexes = new Set(choice.indexes)
          let index = 0
          const take = () => indexes.has(index++)
          const values = { ...page.values }
          for (const name of FIELDS[page.table]) {
            values[name] = name === 'content'
              ? JSON.stringify(replaceInDoc(parse(page), input, take))
              : replaceInText(values[name]!, input, take)
          }
          write(page, values)
          matches += indexes.size
          changes.push({ page, after: current(page), quotes: indexes.size === count ? changeQuotes(page, input) : [] })
        }
        if (wanted.size) throw new Error('A page in this list no longer exists. Nothing was replaced, search again.')
      })
      last = changes
      return { matches, pages: changes.length }
    },

    undo() {
      if (last.length === 0) throw new Error('There is nothing to undo.')
      transaction(db, () => {
        for (const { page, after, quotes } of last) {
          if (current(page) !== after) throw new Error('The text has changed since then, so it was left as it is.')
          write(page, page.values)
          for (const { id, before } of quotes) db.prepare('UPDATE notes SET quote = ? WHERE id = ?').run(before, id)
        }
      })
      last = []
      return null
    }
  }
}
