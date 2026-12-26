import { useCallback, useState, type FormEvent } from 'react'
import type { EntrySummary, Relation } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { kinds, titleOf } from '../entries'

interface Props {
  entry: EntrySummary
  entries: EntrySummary[]
  onEntry: (entry: EntrySummary) => void
}

/** Karakter-karakter ve karakter-mekan ilişkileri */
export function Relations({ entry, entries, onEntry }: Props) {
  const { data, error, setData, setError, reload } = useLoad(useCallback(() => api.relations.list(entry.id), [entry.id]))
  const [adding, setAdding] = useState(false)
  const [removed, setRemoved] = useState<Relation | null>(null)
  const options = entries.filter(
    (other) => other.id !== entry.id && (other.kind === 'character' || (entry.kind === 'character' && other.kind === 'location'))
  )

  async function attempt(action: () => Promise<void>) {
    try {
      await action()
      setError(null)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  return (
    <section className="field">
      <h2>Relationships</h2>
      {data?.map((relation) => {
        const target = entries.find((other) => other.id === relation.entry.id)
        const title = titleOf(relation.entry)
        return (
          <div key={relation.id} className="relation">
            <span>
              <button className="link relation-name" disabled={!target} onClick={() => target && onEntry(target)}>{title}</button>
              <span>{relation.label}</span>
            </span>
            <button
              className="link"
              aria-label={`Remove relationship: ${title}, ${relation.label}`}
              onClick={() => attempt(async () => {
                await unwrap(api.relations.remove(relation.id))
                setRemoved(relation)
                await reload()
              })}
            >
              Remove
            </button>
          </div>
        )
      })}
      {removed && (
        <p role="status">
          Relationship removed.{' '}
          <button
            className="link link-inline"
            onClick={() => attempt(async () => {
              await unwrap(api.relations.restore(removed.id))
              setRemoved(null)
              await reload()
            })}
          >
            Undo
          </button>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {adding ? (
        <RelationForm
          entry={entry}
          options={options}
          onCancel={() => setAdding(false)}
          onSubmit={(input) => attempt(async () => {
            setData(await unwrap(api.relations.create(entry.id, input)))
            setAdding(false)
            setRemoved(null)
          })}
        />
      ) : options.length > 0 ? (
        <button className="link" onClick={() => setAdding(true)}>Add relationship</button>
      ) : (
        <p>Add another character to the project to create a relationship.</p>
      )}
    </section>
  )
}

function RelationForm({ entry, options, onSubmit, onCancel }: {
  entry: EntrySummary
  options: EntrySummary[]
  onSubmit: (input: { otherId: string; label: string; reverseLabel: string }) => void
  onCancel: () => void
}) {
  const [otherId, setOtherId] = useState('')
  const [label, setLabel] = useState('')
  const [reverseLabel, setReverseLabel] = useState('')
  const other = options.find((option) => option.id === otherId)
  const both = entry.kind === 'character' && other?.kind === 'character'

  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit({ otherId, label, reverseLabel: both ? reverseLabel : '' })
  }

  return (
    <form className="relation-form" onSubmit={submit}>
      <label className="field">
        With whom{entry.kind === 'character' && ' or where'}
        <select value={otherId} required autoFocus onChange={(e) => setOtherId(e.target.value)}>
          <option value="" disabled>Choose</option>
          {(['character', 'location'] as const).map((kind) => {
            const group = options.filter((option) => option.kind === kind)
            return group.length > 0 && (
              <optgroup key={kind} label={kinds[kind].plural}>
                {group.map((option) => <option key={option.id} value={option.id}>{titleOf(option)}</option>)}
              </optgroup>
            )
          })}
        </select>
      </label>
      {other && (
        <label className="field">
          {both ? `Who is ${titleOf(other)} to ${titleOf(entry)}?` : 'How they are connected'}
          <input value={label} required placeholder={both ? 'e.g. father' : 'e.g. lives here'} onChange={(e) => setLabel(e.target.value)} />
        </label>
      )}
      {both && (
        <label className="field">
          Who is {titleOf(entry)} to {titleOf(other)}?
          <input value={reverseLabel} placeholder="Leave empty to use the same" onChange={(e) => setReverseLabel(e.target.value)} />
        </label>
      )}
      <div className="row-actions">
        <button type="submit" className="button" disabled={!other}>Save relationship</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
