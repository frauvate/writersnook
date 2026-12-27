import { useCallback, useState, type FormEvent } from 'react'
import type { Backup, BackupProject } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { Dialog } from '../components/Dialog'
import { LoadError } from '../components/LoadError'
import { renameOffer } from '../editor/rename-offer'
import { plural, words } from '../format'

const labels: Record<Backup['kind'], string> = {
  daily: 'Daily backup',
  update: 'Before an app update',
  replace: 'Before replacing text',
  restore: 'Before restoring a project'
}
const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' })
const moment = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23' })
const dateOf = ({ date }: Backup) => (date.length === 10 ? day : moment).format(new Date(date))
const sizeOf = ({ size }: Backup) => `${(size / 1024 / 1024).toLocaleString('en', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`

/** Bu ekrandayken açık editör yoktur; bekleyen yazılar gelirken kaydedilmiştir. */
export function Backups() {
  const { data: backups, error, reload } = useLoad(api.backups.list)
  const [chosen, setChosen] = useState<Backup | null>(null)
  const [restored, setRestored] = useState<{ title: string; backup: Backup } | null>(null)

  return (
    <main className="library">
      <h1>Backups</h1>
      <div className="backup-intro">
        <p className="muted">
          The app copies your writing once a day and before anything risky. You can bring back one project at a time.
          Images are not in these copies, but the app never deletes them, so they come back too.
        </p>
        <button className="link" onClick={() => void api.backups.reveal()}>Show in folder</button>
      </div>
      {restored && (
        <p role="status" className="backup-intro">
          “{restored.title}” is back to how it was on {dateOf(restored.backup)}. To undo this, restore it from the backup at the top of the list.
        </p>
      )}
      {error && <LoadError message={error} onRetry={reload} />}
      {backups?.length === 0 && <p className="muted">No backups yet.</p>}
      <ul className="contents">
        {backups?.map((backup) => (
          <li key={backup.name} className="contents-row">
            <div className="contents-main">
              <span className="contents-title">{dateOf(backup)}</span>
              <span className="muted">{labels[backup.kind]}, {sizeOf(backup)}</span>
            </div>
            <button className="button" aria-label={`Restore: ${dateOf(backup)}`} onClick={() => setChosen(backup)}>Restore</button>
          </li>
        ))}
      </ul>
      {chosen && (
        <RestoreDialog
          backup={chosen}
          onClose={() => setChosen(null)}
          onRestored={async ({ title }) => {
            // Öneri, projenin geri dönmeden önceki metnine göreydi.
            renameOffer.set(null)
            setRestored({ title, backup: chosen })
            setChosen(null)
            await reload()
          }}
        />
      )}
    </main>
  )
}

const size = ({ stories, chapters, words: count }: Pick<BackupProject, 'stories' | 'chapters' | 'words'>) =>
  `${stories === 1 ? '1 story' : `${stories} stories`}, ${plural(chapters, 'chapter')}, ${words(count)}`

function RestoreDialog({ backup, onClose, onRestored }: {
  backup: Backup
  onClose: () => void
  onRestored: (project: BackupProject) => Promise<void>
}) {
  const { data: projects, error: loadError } = useLoad(useCallback(() => api.backups.inspect(backup.name), [backup.name]))
  const [chosen, setChosen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const project = projects?.length === 1 ? projects[0] : projects?.find((item) => item.id === chosen)

  async function restore(event: FormEvent) {
    event.preventDefault()
    if (!project) return
    setBusy(true)
    try {
      await unwrap(api.backups.restore(backup.name, project.id))
      await onRestored(project)
    } catch (cause) {
      setError(errorMessage(cause))
      setBusy(false)
    }
  }

  return (
    <Dialog title="Restore a project" onClose={onClose}>
      <form onSubmit={restore}>
        <p>
          The project you choose goes back to how it was on {dateOf(backup)}. Your other projects stay as they are.
        </p>
        {loadError && <p className="error" role="alert">{loadError}</p>}
        {projects?.length === 0 && <p className="muted">This backup has no projects in it.</p>}
        {!!projects?.length && (
          <fieldset className="choices">
            <legend>Projects in this backup</legend>
            <div className="choice-list backup-projects">
              {projects.map((item) => (
                <label key={item.id} className="check">
                  <input type="radio" name="project" checked={item === project} onChange={() => setChosen(item.id)} />
                  <span>
                    {item.title}
                    <span className="muted choice-note">In the backup: {size(item)}</span>
                    <span className="muted choice-note">{item.now ? `Now: ${size(item.now)}` : 'Not in your library now'}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <p className="muted choice-note">
          Chapters and pages you added since then move to the trash, and each chapter keeps its current text in History.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={busy || !project}>Restore project</button>
        </div>
      </form>
    </Dialog>
  )
}
