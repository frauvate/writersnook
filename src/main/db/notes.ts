import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { Note, NoteTarget } from '../../shared/types'

/** Tür başına notun sütunu ve sayfanın tablosu */
const PLACES: Record<NoteTarget['kind'], { column: string; table: string }> = {
  chapter: { column: 'chapter_id', table: 'chapters' },
  entry: { column: 'entry_id', table: 'entries' },
  story: { column: 'story_id', table: 'stories' }
}

function placeOf(target: NoteTarget) {
  if (!Object.hasOwn(PLACES, target?.kind)) throw new Error('Invalid page.')
  return PLACES[target.kind]
}

export function noteStore(db: DatabaseSync): Stores['notes'] {
  function change(sql: string, ...values: (string | null)[]): null {
    if (Number(db.prepare(sql).run(...values).changes) === 0) throw new Error('Note not found.')
    return null
  }

  return {
    list(target) {
      const { column } = placeOf(target)
      return db
        .prepare(`SELECT id, quote, body FROM notes WHERE ${column} = ? AND deleted_at IS NULL ORDER BY created_at, rowid`)
        .all(target.id)
        .map((row) => ({ ...row }) as unknown as Note)
    },

    create(target, quote) {
      const { column, table } = placeOf(target)
      if (!db.prepare(`SELECT 1 FROM ${table} WHERE id = ? AND deleted_at IS NULL`).get(target.id)) {
        throw new Error('The page for this note was not found.')
      }
      const note: Note = { id: randomUUID(), quote: quote.trim().slice(0, 300), body: '' }
      const now = new Date().toISOString()
      db.prepare(`INSERT INTO notes (id, ${column}, quote, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`)
        .run(note.id, target.id, note.quote, now, now)
      return note
    },

    // Silinmiş nota da yazılır: silinirken bekleyen son harfler kaybolmaz.
    save(id, body) {
      if (typeof body !== 'string') throw new Error('The note is invalid and was not saved.')
      return change('UPDATE notes SET body = ?, updated_at = ? WHERE id = ?', body, new Date().toISOString(), id)
    },
    remove: (id) => change('UPDATE notes SET deleted_at = ? WHERE id = ?', new Date().toISOString(), id),
    restore: (id) => change('UPDATE notes SET deleted_at = NULL WHERE id = ?', id)
  }
}
