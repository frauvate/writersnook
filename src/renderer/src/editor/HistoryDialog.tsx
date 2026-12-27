import { useCallback, useState } from 'react'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { Dialog } from '../components/Dialog'
import { LoadError } from '../components/LoadError'
import { UNTITLED_CHAPTER, words } from '../format'
import { ReadOnlyProse } from './ReadOnlyProse'

const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' })

interface Props {
  chapterId: string
  onClose: () => void
  /** Bölüm eski haline döndü, editör yeniden kurulmalı. */
  onRestored: () => Promise<void>
}

/** Bölümün eski sürümleri. Açılmadan önce bekleyen yazı kaydedilmiş olmalı. */
export function HistoryDialog({ chapterId, onClose, onRestored }: Props) {
  const versions = useLoad(useCallback(() => api.versions.list(chapterId), [chapterId]))
  const [chosen, setChosen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selected = chosen ?? versions.data?.[0]?.id

  async function restore(id: string) {
    setBusy(true)
    try {
      await unwrap(api.versions.restore(id))
      await onRestored()
    } catch (cause) {
      setError(errorMessage(cause))
      setBusy(false)
    }
  }

  return (
    <Dialog title="Version history" className="history-dialog" onClose={onClose}>
      {versions.error && <LoadError message={versions.error} onRetry={versions.reload} />}
      {versions.data?.length === 0 && (
        <p className="muted">No earlier versions yet. As you write, the app keeps a copy of this chapter about every ten minutes.</p>
      )}
      {selected && (
        <div className="history">
          <ul className="history-list" aria-label="Versions">
            {versions.data?.map((version) => (
              <li key={version.id}>
                <button
                  className="nav-item nav-leaf"
                  aria-current={version.id === selected || undefined}
                  onClick={() => setChosen(version.id)}
                >
                  <span className="nav-name">{date.format(new Date(version.savedAt))}</span>
                  <span className="nav-note">{words(version.wordCount)}</span>
                </button>
              </li>
            ))}
          </ul>
          <VersionText key={selected} id={selected} />
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        {selected && <p className="muted history-note">Your current text stays in this list when you restore.</p>}
        <button className="button" onClick={onClose}>Close</button>
        {selected && (
          <button className="button button-primary" disabled={busy} onClick={() => restore(selected)}>Restore this version</button>
        )}
      </div>
    </Dialog>
  )
}

function VersionText({ id }: { id: string }) {
  const { data: version, error, reload } = useLoad(useCallback(() => api.versions.get(id), [id]))
  return (
    <div className="history-text" aria-busy={!version && !error}>
      {error && <LoadError message={error} onRetry={reload} />}
      {version && (
        <>
          <h3>{version.title || UNTITLED_CHAPTER}</h3>
          <ReadOnlyProse content={version.content} label="Text of this version" />
        </>
      )}
    </div>
  )
}
