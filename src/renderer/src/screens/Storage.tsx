import { useState } from 'react'
import type { FolderChoice } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { Dialog } from '../components/Dialog'
import { FolderRow, SameDriveNote, SyncedNote } from '../components/FolderRow'
import { LoadError } from '../components/LoadError'
import { listed } from '../format'

/** Bu ekrandayken açık editör yoktur; bekleyen yazılar gelirken kaydedilmiştir. */
export function Storage() {
  const { data: storage, error: loadError, reload } = useLoad(api.storage.status)
  const [moving, setMoving] = useState<FolderChoice | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function attempt(work: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (cause) {
      setError(errorMessage(cause))
    }
    setBusy(false)
  }

  const pickData = () => attempt(async () => setMoving(await unwrap(api.storage.pick('data'))))
  const pickBackups = () =>
    attempt(async () => {
      const choice = await unwrap(api.storage.pick('backups'))
      if (!choice) return
      await unwrap(api.storage.setBackups(choice.path))
      await reload()
    })
  const resetBackups = () =>
    attempt(async () => {
      await unwrap(api.storage.setBackups(null))
      await reload()
    })
  const show = (what: 'data' | 'backups') => void attempt(() => unwrap(api.storage.reveal(what)))

  return (
    <main className="library">
      <h1>Storage</h1>
      {loadError && <LoadError message={loadError} onRetry={reload} />}
      {!moving && error && <p className="error backup-intro" role="alert">{error}</p>}
      {storage?.data && (
        <ul className="contents">
          <FolderRow
            title="Your writing"
            path={storage.data}
            actions={
              <>
                <button className="link" aria-label="Show in folder: Your writing" onClick={() => show('data')}>Show in folder</button>
                <button className="button" aria-label="Change folder: Your writing" disabled={busy} onClick={() => void pickData()}>Change folder</button>
              </>
            }
          >
            <span className="muted">Everything you write, and your images</span>
          </FolderRow>
          <FolderRow
            title="Backups"
            path={storage.backups ?? 'Next to your writing'}
            actions={
              <>
                {storage.backups && <button className="link" disabled={busy} onClick={() => void resetBackups()}>Keep next to my writing</button>}
                <button className="link" aria-label="Show in folder: Backups" onClick={() => show('backups')}>Show in folder</button>
                <button className="button" aria-label="Change folder: Backups" disabled={busy} onClick={() => void pickBackups()}>Change folder</button>
              </>
            }
          >
            {storage.backupsMissing ? (
              <span className="folder-warning">This folder cannot be found. Until its disk is connected again, backups are kept next to your writing.</span>
            ) : storage.backups ? (
              <>
                <span className="muted">Daily copies of your writing, and your images</span>
                <SameDriveNote data={storage.data} backups={storage.backups} />
              </>
            ) : (
              <span className="muted">If you have a second disk, choose it here. Backups there survive if the first one fails.</span>
            )}
          </FolderRow>
        </ul>
      )}

      {moving && storage?.data && (
        <Dialog title={moving.projects ? 'Open the library in this folder?' : 'Move your writing?'} onClose={() => !busy && setMoving(null)}>
          <div className="folder-dialog">
            <p className="folder-path">{moving.path}</p>
            {moving.projects ? (
              <p>There is a library here already: {listed(moving.projects)}. The app will open it instead of the one you have open now.</p>
            ) : (
              <p>Your writing, images and backups are copied to this folder, and the app uses it from now on.</p>
            )}
            <p className="muted">
              Nothing is deleted from <span className="folder-path">{storage.data}</span>.
              {!moving.projects && ' Once you have seen that everything is in the new place, you can delete the old copy yourself.'}
            </p>
            {moving.synced && <SyncedNote />}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="actions">
              <button className="button" disabled={busy} onClick={() => setMoving(null)}>Cancel</button>
              <button className="button button-primary" disabled={busy} onClick={() => void attempt(() => unwrap(api.storage.move(moving.path)))}>
                {busy ? 'Copying' : moving.projects ? 'Open this library' : 'Copy and use this folder'}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </main>
  )
}
