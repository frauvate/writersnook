import { plural } from '../format'
import { useEffect, useRef } from 'react'
import type { Note } from '../../../shared/types'
import { Icon } from '../components/Icon'
import { LoadError } from '../components/LoadError'
import type { Notes } from './useNotes'

/** Yazının sağındaki not sütunu */
export function NotesPanel({ notes }: { notes: Notes }) {
  if (!notes.open) return null
  return (
    <aside className="notes-panel" aria-label="Notes">
      <div className="pane-heading">
        <h2>Notes</h2>
        <button className="icon-button" aria-label="Hide notes" title="Hide notes" onClick={() => notes.setOpen(false)}>
          <Icon name="close" />
        </button>
      </div>
      <NoteList notes={notes} />
    </aside>
  )
}

/** Üst çubukta: kaç not olduğu, sütunu açar ve kapatır */
export function NotesToggle({ notes }: { notes: Notes }) {
  const count = notes.notes.length
  if (count === 0) return null
  return (
    <button className="link" aria-expanded={notes.open} onClick={() => notes.setOpen(!notes.open)}>
      {plural(count, 'note')}
    </button>
  )
}

export function NoteList({ notes }: { notes: Notes }) {
  const { removed } = notes
  return (
    <>
      {notes.loadError && <LoadError message={notes.loadError} onRetry={notes.reload} />}
      {removed && (
        <p className="note-removed" role="status">
          Note deleted. <button className="link link-inline" onClick={() => notes.restore(removed)}>Undo</button>
        </p>
      )}
      <ul className="notes">
        {notes.notes.map((note) => <NoteCard key={note.id} note={note} notes={notes} />)}
      </ul>
    </>
  )
}

function NoteCard({ note, notes }: { note: Note; notes: Notes }) {
  const ref = useRef<HTMLLIElement>(null)
  const active = notes.active === note.id
  const anchored = notes.anchored.has(note.id)
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <li ref={ref} className="note" data-active={active || undefined}>
      {!note.quote && <span className="note-label" aria-hidden="true">Page note</span>}
      {note.quote && (
        <button className="note-quote" disabled={!anchored} title="Show its place in the text" onClick={() => notes.reveal(note.id)}>
          <span className="clamp">{note.quote}</span>
        </button>
      )}
      {note.quote && !anchored && <span className="note-label">This passage is no longer in the text.</span>}
      <textarea
        rows={1}
        aria-label={note.quote ? `Note: ${note.quote}` : 'Page note'}
        placeholder="Write your note"
        value={note.body}
        autoFocus={notes.fresh === note.id}
        onFocus={() => notes.setActive(note.id)}
        onChange={(event) => notes.change(note.id, event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && notes.leave()}
        onBlur={() => {
          // Boş bırakılan not kalmaz. Başka bir pencereye geçmek vazgeçmek sayılmaz.
          if (!note.body.trim() && document.hasFocus()) void notes.remove(note)
        }}
      />
      <button className="link" aria-label={`Delete note: ${note.body.slice(0, 40)}`} onClick={() => notes.remove(note)}>Delete</button>
    </li>
  )
}
