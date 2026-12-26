import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Project, Story } from '../../../shared/types'
import { api, errorMessage, unwrap, useLive } from '../api'
import { kinds, titleOf } from '../entries'
import { roman, statusLabels, UNTITLED_CHAPTER, words } from '../format'
import { entryKinds, sectionLabel, type View } from '../nav'
import { EntryForm } from './EntryDialogs'
import { Icon } from './Icon'
import { LoadError } from './LoadError'
import { NavItem } from './NavItem'

interface Props {
  project: Project
  view: View
  onGo: (view: View) => void
}

/** İkinci menü: açık projenin hikayeleri, bölümleri, karakterleri, mekanları ve wikisi */
export function Outline({ project, view, onGo }: Props) {
  const stories = useLive(useCallback(() => api.stories.list(project.id), [project.id]))
  const entries = useLive(useCallback(() => api.entries.list(project.id), [project.id]))
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set(['stories']))
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { section } = view
  const story = view.section === 'stories' ? view.story : undefined
  const chapterId = view.section === 'stories' ? view.chapterId : undefined
  const entryId = 'entryId' in view ? view.entryId : undefined

  // Açık sayfanın bulunduğu yer menüde görünür olsun.
  useEffect(() => {
    setOpened((current) => new Set([...current, section, ...(story ? [story.id] : [])]))
  }, [section, story?.id])

  const toggle = (id: string) =>
    setOpened((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  async function create(action: () => Promise<View>) {
    try {
      onGo(await action())
      setError(null)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  const loadError = stories.error ?? entries.error
  return (
    <>
      <p className="pane-title">{project.title}</p>
      {loadError && <LoadError message={loadError} onRetry={() => { void stories.reload(); void entries.reload() }} />}
      {error && <p className="error" role="alert">{error}</p>}

      <nav aria-label="Proje içeriği">
        <Branch
          label={sectionLabel('stories')}
          open={opened.has('stories')}
          current={section === 'stories' && !story}
          addLabel="Yeni hikaye"
          onToggle={() => toggle('stories')}
          onOpen={() => onGo({ section: 'stories' })}
          onAdd={() => setCreating(true)}
        >
          {stories.data?.length === 0 && <p className="nav-empty">Henüz hikaye yok</p>}
          {stories.data?.map((item) => (
            <Branch
              key={item.id}
              label={item.title}
              open={opened.has(item.id)}
              current={item.id === story?.id && !chapterId}
              addLabel={`Yeni bölüm: ${item.title}`}
              onToggle={() => toggle(item.id)}
              onOpen={() => onGo({ section: 'stories', story: item })}
              onAdd={() => create(async () => ({
                section: 'stories', story: item, chapterId: (await unwrap(api.chapters.create(item.id))).id
              }))}
            >
              <Chapters story={item} current={chapterId} onGo={onGo} />
            </Branch>
          ))}
        </Branch>

        {entryKinds.map((kind) => {
          const items = entries.data?.filter((entry) => entry.kind === kind)
          return (
            <Branch
              key={kind}
              label={sectionLabel(kind)}
              open={opened.has(kind)}
              current={section === kind && !entryId}
              addLabel={kinds[kind].create}
              onToggle={() => toggle(kind)}
              onOpen={() => onGo({ section: kind })}
              onAdd={() => create(async () => ({
                section: kind, entryId: (await unwrap(api.entries.create(project.id, kind))).id
              }))}
            >
              {items?.length === 0 && <p className="nav-empty">Henüz sayfa yok</p>}
              {items?.map((entry) => (
                <NavItem
                  key={entry.id}
                  className="nav-leaf"
                  current={entry.id === entryId}
                  onClick={() => onGo({ section: kind, entryId: entry.id })}
                >
                  <span className="nav-name">{titleOf(entry)}</span>
                  {entry.tagline && <span className="nav-note">{entry.tagline}</span>}
                </NavItem>
              ))}
            </Branch>
          )
        })}
        <div className="branch-row branch-single">
          <NavItem current={section === 'graph'} onClick={() => onGo({ section: 'graph' })}>{sectionLabel('graph')}</NavItem>
        </div>
      </nav>

      {creating && (
        <EntryForm
          heading="Yeni hikaye"
          submitLabel="Hikayeyi oluştur"
          descriptionLabel="Özet"
          onClose={() => setCreating(false)}
          onSubmit={async (input) => onGo({ section: 'stories', story: await unwrap(api.stories.create(project.id, input)) })}
        />
      )}
    </>
  )
}

function Chapters({ story, current, onGo }: { story: Story; current: string | undefined; onGo: Props['onGo'] }) {
  const { data, error, reload } = useLive(useCallback(() => api.chapters.list(story.id), [story.id]))
  if (error) return <LoadError message={error} onRetry={reload} />
  if (data?.length === 0) return <p className="nav-empty">Henüz bölüm yok</p>
  return data?.map((chapter, index) => (
    <NavItem
      key={chapter.id}
      className="nav-leaf nav-chapter"
      current={chapter.id === current}
      onClick={() => onGo({ section: 'stories', story, chapterId: chapter.id })}
    >
      <span className="nav-numeral" aria-hidden="true">{roman(index + 1)}</span>
      <span className="nav-name">{chapter.title || UNTITLED_CHAPTER}</span>
      <span className="nav-note">{statusLabels[chapter.status]}, {words(chapter.wordCount)}</span>
    </NavItem>
  ))
}

interface BranchProps {
  label: string
  open: boolean
  current: boolean
  addLabel: string
  onToggle: () => void
  onOpen: () => void
  onAdd: () => void
  children: ReactNode
}

/** Ok altındakileri gösterir veya gizler, ad sayfasını açar, artı yenisini ekler. */
function Branch({ label, open, current, addLabel, onToggle, onOpen, onAdd, children }: BranchProps) {
  return (
    <div className="branch">
      <div className="branch-row">
        <button className="icon-button" aria-expanded={open} aria-label={`${label}: altındakiler`} onClick={onToggle}>
          <Icon name={open ? 'down' : 'right'} />
        </button>
        <NavItem current={current} onClick={onOpen}>{label}</NavItem>
        <button className="icon-button" aria-label={addLabel} title={addLabel} onClick={onAdd}><Icon name="add" /></button>
      </div>
      {open && <div className="branch-items">{children}</div>}
    </div>
  )
}
