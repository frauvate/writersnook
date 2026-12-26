import { useEffect, useRef, useState } from 'react'
import type { SearchHit } from '../../shared/types'
import { api, unwrap } from './api'
import { Icon } from './components/Icon'
import { Outline } from './components/Outline'
import { usePanes } from './components/panes'
import { SearchDialog } from './components/SearchDialog'
import { ProjectsPane } from './components/ProjectsPane'
import { TopbarSlot } from './components/Topbar'
import { flushActive } from './editor/autosave'
import type { Place, View } from './nav'
import { Library } from './screens/Library'
import { ProjectView } from './screens/ProjectView'
import { Trash } from './screens/Trash'

const paneButtons = [
  { id: 'projects', label: 'Projects menu', keys: 'Ctrl+1' },
  { id: 'contents', label: 'Contents menu', keys: 'Ctrl+2' }
] as const

export function App() {
  const [place, setPlace] = useState<Place>({ at: 'library' })
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const { shown, toggle } = usePanes(place.at === 'project')

  const [searching, setSearching] = useState(false)
  const lastQuery = useRef('')

  useEffect(() => api.onBeforeClose(flushActive), [])
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || !event.shiftKey || event.altKey || event.key.toLowerCase() !== 'f') return
      event.preventDefault()
      if (!document.querySelector('dialog[open]')) setSearching(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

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

  /** Sonuç silinmiş veya taşınmış olabilir, bu yüzden projesi ve hikayesi yeniden okunur. */
  async function openHit(hit: SearchHit, query: string) {
    const project = (await unwrap(api.projects.list())).find((item) => item.id === hit.projectId)
    const story = hit.storyId ? (await unwrap(api.stories.list(hit.projectId))).find((item) => item.id === hit.storyId) : undefined
    if (!project || (hit.storyId && !story)) throw new Error('This page no longer exists.')
    const { kind, id } = hit.target ?? (hit as { kind: Exclude<SearchHit['kind'], 'note'>; id: string })
    const focus = hit.kind === 'note' ? { noteId: hit.id } : hit.count > 0 ? { find: query } : undefined
    const view: View =
      kind === 'chapter' ? { section: 'stories', story, chapterId: id, focus }
      : kind === 'story' ? { section: 'stories', story, focus }
      : { section: kind, entryId: id, focus }
    setSearching(false)
    await go({ at: 'project', project, view })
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
          <button className="icon-button" aria-label="Search" title="Search (Ctrl+Shift+F)" onClick={() => setSearching(true)}>
            <Icon name="search" />
          </button>
        </div>
        <div className="topbar-slot" ref={setSlot} />
      </header>

      <div className="panes">
        <aside id="pane-projects" className="pane pane-projects" aria-label="Projects menu" hidden={!shown.projects}>
          <ProjectsPane place={place} onGo={go} />
        </aside>
        <aside id="pane-contents" className="pane pane-contents" aria-label="Contents menu" hidden={!shown.contents}>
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

      {searching && (
        <SearchDialog
          project={place.at === 'project' ? place.project : null}
          initial={lastQuery.current}
          onQuery={(query) => (lastQuery.current = query)}
          onOpen={openHit}
          onClose={() => setSearching(false)}
        />
      )}
    </div>
  )
}
