import type { ReactNode } from 'react'

interface Props {
  title: string
  path: string
  children?: ReactNode
  actions: ReactNode
}

/** Bir klasörün ne için olduğu, yolu ve onu değiştiren düğmeler */
export function FolderRow({ title, path, children, actions }: Props) {
  return (
    <li className="contents-row folder-row">
      <div className="contents-main">
        <span className="contents-title">{title}</span>
        <span className="folder-path">{path}</span>
        {children}
      </div>
      <div className="folder-actions">{actions}</div>
    </li>
  )
}

const driveOf = (path: string) => /^[a-z]:/i.exec(path)?.[0].toLowerCase()

export function SameDriveNote({ data, backups }: { data: string; backups: string }) {
  if (!driveOf(data) || driveOf(data) !== driveOf(backups)) return null
  return <span className="muted">This is on the same drive as your writing. If that disk fails, both are lost.</span>
}

export const SyncedNote = () => (
  <span className="folder-warning">
    This looks like a synced folder. Syncing while the app is open can damage your writing, so a normal folder is safer.
  </span>
)
