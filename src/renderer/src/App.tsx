import { useEffect, useState } from 'react'
import { api } from './api'
import { Icon } from './components/Icon'
import { Outline } from './components/Outline'
import { usePanes } from './components/panes'
import { ProjectsPane } from './components/ProjectsPane'
import { TopbarSlot } from './components/Topbar'
import { flushActive } from './editor/autosave'
import type { Place, View } from './nav'
import { Library } from './screens/Library'
import { ProjectView } from './screens/ProjectView'
import { Trash } from './screens/Trash'

const paneButtons = [
  { id: 'projects', label: 'Projeler menüsü', keys: 'Ctrl+1' },
  { id: 'contents', label: 'İçindekiler menüsü', keys: 'Ctrl+2' }
] as const

export function App() {
  const [place, setPlace] = useState<Place>({ at: 'library' })
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const { shown, toggle } = usePanes(place.at === 'project')

  useEffect(() => api.onBeforeClose(flushActive), [])

  /** Yazı kaydedilmeden açık sayfadan çıkılmaz. Hata editörde gösterilir ve kayıt yeniden denenir. */
  async function go(next: Place) {
    try {
      await flushActive()
    } catch {
      return
    }
    setPlace(next)
  }
  const goInside = (view: View) => {
    if (place.at === 'project') void go({ ...place, view })
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="pane-toggles">
          {paneButtons.map(({ id, label, keys }) => (
            <button
              key={id}
              id={`toggle-${id}`}
              className="icon-button"
              aria-label={label}
              title={`${label} (${keys})`}
              aria-expanded={shown[id]}
              aria-controls={`pane-${id}`}
              disabled={id === 'contents' && place.at !== 'project'}
              onClick={() => toggle(id)}
            >
              <Icon name={id} />
            </button>
          ))}
        </div>
        <div className="topbar-slot" ref={setSlot} />
      </header>

      <div className="panes">
        <aside id="pane-projects" className="pane pane-projects" aria-label="Projeler menüsü" hidden={!shown.projects}>
          <ProjectsPane place={place} onGo={go} />
        </aside>
        <aside id="pane-contents" className="pane pane-contents" aria-label="İçindekiler menüsü" hidden={!shown.contents}>
          {place.at === 'project' && (
            <Outline key={place.project.id} project={place.project} view={place.view} onGo={goInside} />
          )}
        </aside>
        <TopbarSlot value={slot}>
          {place.at === 'library' && <Library onOpen={(project) => go({ at: 'project', project, view: { section: 'stories' } })} />}
          {place.at === 'trash' && <Trash />}
          {place.at === 'project' && <ProjectView project={place.project} view={place.view} onGo={goInside} />}
        </TopbarSlot>
      </div>
    </div>
  )
}
