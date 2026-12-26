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
  const [creating, setCreating] = useState(false)
  const open = (project: Project) => onGo({ at: 'project', project, view: { section: 'stories' } })

  return (
    <>
      <nav aria-label="Projeler">
        <NavItem current={place.at === 'library'} onClick={() => onGo({ at: 'library' })}>Kitaplık</NavItem>
        <div className="pane-heading">
          <h2>Projeler</h2>
          <button className="icon-button" aria-label="Yeni proje" title="Yeni proje" onClick={() => setCreating(true)}>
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
      <NavItem className="pane-foot" current={place.at === 'trash'} onClick={() => onGo({ at: 'trash' })}>Çöp kutusu</NavItem>

      {creating && (
        <EntryForm
          heading="Yeni proje"
          submitLabel="Projeyi oluştur"
          descriptionLabel="Kısa açıklama"
          onClose={() => setCreating(false)}
          onSubmit={async (input) => open(await unwrap(api.projects.create(input)))}
        />
      )}
    </>
  )
}
