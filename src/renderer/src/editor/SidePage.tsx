import { useCallback, useEffect, useState } from 'react'
import type { EntrySummary } from '../../../shared/types'
import { api, useLoad } from '../api'
import { Icon } from '../components/Icon'
import { LoadError } from '../components/LoadError'
import { PictureImage } from '../components/PictureImage'
import { kinds, titleOf } from '../entries'
import { entryKinds } from '../nav'
import { ReadOnlyProse } from './ReadOnlyProse'

const OPEN_KEY = 'side-page'

/** Yazının yanında açık duran sayfa. Seçim projeye göre hatırlanır, bölüm değişince de durur. */
export function useSidePage(projectId: string) {
  const entryKey = `${OPEN_KEY}:${projectId}`
  const [open, setOpenState] = useState(() => localStorage.getItem(OPEN_KEY) === 'open')
  const [entryId, setEntryId] = useState(() => localStorage.getItem(entryKey))

  const setOpen = useCallback((next: boolean) => {
    localStorage.setItem(OPEN_KEY, next ? 'open' : 'closed')
    setOpenState(next)
  }, [])

  function show(id: string) {
    localStorage.setItem(entryKey, id)
    setEntryId(id)
    setOpen(true)
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.key !== '3') return
      event.preventDefault()
      if (!document.querySelector('dialog[open]')) setOpen(!open)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen])

  return { open, setOpen, entryId, show }
}

interface Props {
  page: ReturnType<typeof useSidePage>
  entries: EntrySummary[]
  onOpen: (entry: EntrySummary) => void
}

export function SidePage({ page, entries, onOpen }: Props) {
  const entry = entries.find((item) => item.id === page.entryId)
  const show = (id: string) => {
    if (entries.some((item) => item.id === id)) page.show(id)
  }

  return (
    <aside className="side-page" aria-label="Side page">
      <div className="side-page-head">
        <select aria-label="Page to show" value={entry?.id ?? ''} disabled={entries.length === 0} onChange={(e) => show(e.target.value)}>
          <option value="" disabled>Choose a page</option>
          {entryKinds.map((kind) => {
            const items = entries.filter((item) => item.kind === kind)
            return items.length > 0 && (
              <optgroup key={kind} label={kinds[kind].plural}>
                {items.map((item) => <option key={item.id} value={item.id}>{titleOf(item)}</option>)}
              </optgroup>
            )
          })}
        </select>
        <button className="icon-button" aria-label="Close side page" title="Close side page (Ctrl+3)" onClick={() => page.setOpen(false)}>
          <Icon name="close" />
        </button>
      </div>
      {entry ? (
        <Details key={entry.id} entry={entry} onShow={show} onOpen={() => onOpen(entry)} />
      ) : (
        <p className="side-page-empty">
          {entries.length > 0
            ? 'Keep a character, place or wiki page in view while you write. You can also hover over a linked name and press Show beside.'
            : 'This project has no characters, places or wiki pages yet. Once you add one, you can keep it in view here.'}
        </p>
      )}
    </aside>
  )
}

function Details({ entry, onShow, onOpen }: { entry: EntrySummary; onShow: (id: string) => void; onOpen: () => void }) {
  const full = useLoad(useCallback(() => api.entries.get(entry.id), [entry.id]))
  const relations = useLoad(useCallback(() => api.relations.list(entry.id), [entry.id]))
  const [failed, setFailed] = useState(false)
  const error = full.error ?? relations.error

  return (
    <div className="side-page-body">
      {entry.image && !failed && (
        <div className="peek-image" data-kind={entry.kind}><PictureImage picture={entry.image} onError={() => setFailed(true)} /></div>
      )}
      <div className="peek-text">
        <h2 className="peek-title">{titleOf(entry)}</h2>
        {entry.tagline && <span className="peek-tagline">{entry.tagline}</span>}
        <span className="muted">{kinds[entry.kind].singular}{entry.category && `, ${entry.category}`}</span>
        <button className="link" onClick={onOpen}>Open page</button>
        {error && <LoadError message={error} onRetry={() => { void full.reload(); void relations.reload() }} />}
        {relations.data && relations.data.length > 0 && (
          <ul className="graph-links" aria-label="Relationships">
            {relations.data.map(({ id, entry: other, label }) => (
              <li key={id}>
                <button className="link relation-name" onClick={() => onShow(other.id)}>{titleOf(other)}</button>
                <span className="muted">{label}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {full.data && entry.excerpt && <ReadOnlyProse content={full.data.content} label={titleOf(entry)} onLink={onShow} />}
    </div>
  )
}
