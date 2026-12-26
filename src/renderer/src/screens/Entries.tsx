import { useCallback } from 'react'
import type { EntryKind, EntrySummary } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { EntryCard } from '../components/EntryCard'
import { LoadError } from '../components/LoadError'
import { Portrait } from '../components/Portrait'
import { groupByCategory, kinds, titleOf } from '../entries'

interface Props {
  projectId: string
  kind: EntryKind
  onOpen: (id: string) => void
}

export function Entries({ projectId, kind, onOpen }: Props) {
  const text = kinds[kind]
  const { data: entries, error, reload, setError } = useLoad(
    useCallback(() => api.entries.list(projectId, kind), [projectId, kind])
  )

  async function create() {
    try {
      onOpen((await unwrap(api.entries.create(projectId, kind))).id)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  const groups = entries ? groupByCategory(kind, entries) : []
  const parentOf = (entry: EntrySummary) => entries?.find((other) => other.id === entry.parentId)

  return (
    <>
      <header className="page-header">
        <h1>{text.plural}</h1>
        {!!entries?.length && <button className="button button-primary" onClick={create}>{text.create}</button>}
      </header>

      {error && <LoadError message={error} onRetry={reload} />}

      {entries?.length === 0 && (
        <section className="empty">
          <p>{text.empty}</p>
          <button className="button button-primary" onClick={create}>{text.createFirst}</button>
        </section>
      )}

      {groups.map(([category, items]) => (
        <section key={category} className="group">
          {(category || groups.length > 1) && <h2>{category || 'Diğer'}</h2>}
          <ul className={kind === 'wiki' ? 'contents' : 'gallery'} data-kind={kind}>
            {items.map((entry) => {
              const parent = parentOf(entry)
              const place = parent && <span className="muted">Üst: {titleOf(parent)}</span>
              if (kind !== 'wiki') {
                return (
                  <li key={entry.id}>
                    <EntryCard entry={entry} onOpen={() => onOpen(entry.id)}>{place}</EntryCard>
                  </li>
                )
              }
              return (
                <li key={entry.id} className="contents-row">
                  <button className="contents-main" onClick={() => onOpen(entry.id)}>
                    <span className="contents-title">{titleOf(entry)}</span>
                    {entry.tagline && <span className="muted clamp">{entry.tagline}</span>}
                    {place}
                  </button>
                  {entry.image && <div className="thumb"><Portrait entry={entry} /></div>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}
