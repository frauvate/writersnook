import type { EntryKind, TrashItem } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { LoadError } from '../components/LoadError'
import { kinds } from '../entries'
import { UNTITLED_CHAPTER } from '../format'

const labels = {
  project: 'Project', story: 'Story', chapter: 'Chapter', note: 'Note',
  character: 'Character', location: 'Place', wiki: 'Wiki page'
}
const nameOf = ({ kind, title }: TrashItem) =>
  title || (kind in kinds ? kinds[kind as EntryKind].untitled : UNTITLED_CHAPTER)
const date = new Intl.DateTimeFormat('en', { dateStyle: 'long' })

export function Trash() {
  const { data: items, error, reload, setError } = useLoad(api.trash.list)

  async function restore(item: TrashItem) {
    try {
      await unwrap(api.trash.restore(item.kind, item.id))
      await reload()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  return (
    <main className="library">
      <h1>Trash</h1>
      {error && <LoadError message={error} onRetry={reload} />}
      {items?.length === 0 && <p className="muted">Trash is empty.</p>}
      <ul className="contents">
        {items?.map((item) => (
          <li key={item.id} className="contents-row">
            <div className="contents-main">
              <span className="contents-title">{nameOf(item)}</span>
              <span className="muted">
                {labels[item.kind]}{item.parent && `, ${item.parent}`}. Deleted {date.format(new Date(item.deletedAt))}.
              </span>
            </div>
            <button
              className="button"
              aria-label={`Restore: ${nameOf(item)}`}
              onClick={() => restore(item)}
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
