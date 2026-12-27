import { useState } from 'react'
import type { Project } from '../../../shared/types'
import { api, unwrap, useLive } from '../api'
import type { Place } from '../nav'
import { EntryForm } from './EntryDialogs'
import { Icon } from './Icon'
import { LoadError } from './LoadError'
import { NavItem } from './NavItem'

/** En soldaki menü: kitaplık, projeler ve çöp kutusu */
export function ProjectsPane({ place, onGo }: { place: Place; onGo: (place: Place) => void }) {
  const { data: projects, error, reload } = useLive(api.projects.list)
  const { data: storage } = useLive(api.storage.status)
  const [creating, setCreating] = useState(false)
  const open = (project: Project) => onGo({ at: 'project', project, view: { section: 'stories' } })

  return (
    <>
      <nav aria-label="Projects">
        <NavItem current={place.at === 'library'} onClick={() => onGo({ at: 'library' })}>Library</NavItem>
        <div className="pane-heading">
          <h2>Projects</h2>
          <button className="icon-button" aria-label="New project" title="New project" onClick={() => setCreating(true)}>
            <Icon name="add" />
          </button>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        {projects?.map((project) => (
          <NavItem
            key={project.id}
            current={place.at === 'project' && place.project.id === project.id}
            onClick={() => open(project)}
          >
            {project.title}
          </NavItem>
        ))}
      </nav>
      <NavItem className="pane-foot" current={place.at === 'backups'} onClick={() => onGo({ at: 'backups' })}>Backups</NavItem>
      <NavItem className="nav-leaf" current={place.at === 'storage'} onClick={() => onGo({ at: 'storage' })}>
        Storage
        {storage?.backupsMissing && <span className="nav-note">Backup disk not found</span>}
      </NavItem>
      <NavItem current={place.at === 'trash'} onClick={() => onGo({ at: 'trash' })}>Trash</NavItem>

      {creating && (
        <EntryForm
          heading="New project"
          submitLabel="Create project"
          descriptionLabel="Short description"
          onClose={() => setCreating(false)}
          onSubmit={async (input) => open(await unwrap(api.projects.create(input)))}
        />
      )}
    </>
  )
}
