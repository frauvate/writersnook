import { useState, type FormEvent } from 'react'
import type { FolderChoice, StartFrom, StorageStatus } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { FolderRow, SameDriveNote, SyncedNote } from '../components/FolderRow'
import { dateOf, listed } from '../format'

const headings = {
  new: 'Where should your writing live?',
  missing: 'Your writing is not where it was',
  broken: 'Your writing could not be opened'
}

/** İlk açılış ve kitaplığın bulunamadığı durumlar. Kullanıcı istemeden boş kitaplık açılmaz. */
export function Setup({ storage, onChanged }: { storage: StorageStatus; onChanged: () => Promise<void> }) {
  const { state, earlier } = storage
  const first = state === 'new'
  const [data, setData] = useState<FolderChoice | null>(null)
  const [backups, setBackups] = useState<FolderChoice | null>(null)
  const [chosen, setChosen] = useState<StartFrom | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dataPath = data?.path ?? (first ? storage.data : null)
  const backupPath = backups?.path ?? storage.backups
  const latest = backups?.latest ?? storage.latest

  const sources: { from: StartFrom; label: string; note?: string }[] = []
  if (earlier) sources.push({ from: 'earlier', label: 'Bring in what I wrote with the source code version', note: listed(earlier) })
  if (latest) sources.push({ from: 'backup', label: `Start from the backup of ${dateOf(latest)}`, note: listed(latest.projects) })
  if (sources.length) sources.push({ from: 'empty', label: 'Start with an empty library' })
  const from: StartFrom = data?.projects ? 'existing' : (sources.find((item) => item.from === chosen) ?? sources[0])?.from ?? 'empty'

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

  const pick = (what: 'data' | 'backups') =>
    attempt(async () => {
      const choice = await unwrap(api.storage.pick(what))
      if (choice) (what === 'data' ? setData : setBackups)(choice)
    })

  function start(event: FormEvent) {
    event.preventDefault()
    if (dataPath) void attempt(() => unwrap(api.storage.start({ data: dataPath, backups: backupPath, from })))
  }

  const label = from === 'existing' ? 'Open this library' : from === 'empty' ? 'Start writing' : 'Copy and start writing'

  return (
    <main className="setup">
      <form className="setup-page" onSubmit={start}>
        <p className="wordmark">WritersNook</p>
        <h1>{headings[state as keyof typeof headings]}</h1>
        {first && (
          <p className="muted">
            Everything stays on this computer, in the folder you choose. You can move it later under Storage.
          </p>
        )}
        {state === 'missing' && (
          <p>
            The app looked in <span className="folder-path">{storage.data}</span>. If it is on a disk that is not connected,
            connect it and try again. Nothing has been deleted.
          </p>
        )}
        {state === 'broken' && (
          <p>
            Nothing was changed{storage.data && <> in <span className="folder-path">{storage.data}</span></>}. {storage.error}
          </p>
        )}
        {!first && (
          <button
            type="button"
            className="button button-primary"
            disabled={busy}
            onClick={() => void attempt(async () => {
              await unwrap(api.storage.retry())
              await onChanged()
            })}
          >
            Try again
          </button>
        )}

        {!first && <h2>Or use another folder</h2>}
        <ul className="contents">
          <FolderRow
            title="Your writing"
            path={dataPath ?? 'No folder chosen'}
            actions={<button type="button" className="button" aria-label="Choose folder: Your writing" disabled={busy} onClick={() => void pick('data')}>Choose folder</button>}
          >
            {data?.projects && <span className="muted">There is a library here already. It will be opened as it is: {listed(data.projects)}</span>}
            {data?.synced && <SyncedNote />}
          </FolderRow>
          <FolderRow
            title="Backups"
            path={backupPath ?? 'Next to your writing'}
            actions={<button type="button" className="button" aria-label="Choose folder: Backups" disabled={busy} onClick={() => void pick('backups')}>Choose folder</button>}
          >
            {backupPath && dataPath
              ? <SameDriveNote data={dataPath} backups={backupPath} />
              : <span className="muted">If you have a second disk, choose it here. Backups there survive if the first one fails.</span>}
          </FolderRow>
        </ul>

        {sources.length > 0 && !data?.projects && (first || data) && (
          <fieldset className="choices">
            <legend>Begin with</legend>
            {sources.map((source) => (
              <label key={source.from} className="check">
                <input type="radio" name="from" checked={from === source.from} onChange={() => setChosen(source.from)} />
                <span>
                  {source.label}
                  {source.note && <span className="muted choice-note">{source.note}</span>}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {error && <p className="error" role="alert">{error}</p>}
        <div>
          <button type="submit" className={`button ${first ? 'button-primary' : ''}`} disabled={busy || !dataPath}>{label}</button>
        </div>
      </form>
    </main>
  )
}
