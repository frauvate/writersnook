import { useState } from 'react'
import type { EntryKind, Project, Story } from '../../../shared/types'
import { Icon } from '../components/Icon'
import { flushActive } from '../editor/autosave'
import { kinds } from '../entries'
import { ChapterDesk } from './ChapterDesk'
import { Entries } from './Entries'
import { EntryDesk } from './EntryDesk'
import { Stories } from './Stories'
import { StoryContents } from './StoryContents'

type View =
  | { section: 'stories'; story?: Story; chapterId?: string }
  | { section: EntryKind; entryId?: string }

const sections: { id: View['section']; label: string }[] = [
  { id: 'stories', label: 'Hikayeler' },
  { id: 'character', label: kinds.character.plural },
  { id: 'location', label: kinds.location.plural },
  { id: 'wiki', label: kinds.wiki.plural }
]

export function ProjectShell({ project, onClose }: { project: Project; onClose: () => void }) {
  const [view, setView] = useState<View>({ section: 'stories' })

  /** Yazı kaydedilmeden açık sayfadan çıkılmaz. Hata editörde gösterilir ve kayıt yeniden denenir. */
  async function leave(action: () => void) {
    try {
      await flushActive()
    } catch {
      return
    }
    action()
  }
  const go = (next: View) => void leave(() => setView(next))

  if (view.section === 'stories' && view.story && view.chapterId) {
    const { story } = view
    return (
      <ChapterDesk
        story={story}
        chapterId={view.chapterId}
        onChapter={(id) => go({ section: 'stories', story, chapterId: id ?? undefined })}
      />
    )
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <button className="link" onClick={() => leave(onClose)}><Icon name="back" />Kitaplık</button>
        <p className="sidebar-title">{project.title}</p>
        <nav aria-label="Proje bölümleri">
          {sections.map(({ id, label }) => (
            <button
              key={id}
              className="nav-item"
              aria-current={id === view.section ? 'page' : undefined}
              onClick={() => go({ section: id })}
            >
              {label}
            </button>
          ))}
        </nav>
      </aside>

      {view.section !== 'stories' && view.entryId ? (
        <EntryDesk
          key={view.entryId}
          projectId={project.id}
          kind={view.section}
          entryId={view.entryId}
          onOpen={(id) => go({ section: view.section, entryId: id ?? undefined } as View)}
        />
      ) : (
        <main className="workspace">
          {view.section !== 'stories' ? (
            <Entries
              key={view.section}
              projectId={project.id}
              kind={view.section}
              onOpen={(entryId) => go({ section: view.section, entryId } as View)}
            />
          ) : view.story ? (
            <StoryContents
              story={view.story}
              onBack={() => go({ section: 'stories' })}
              onChapter={(chapterId) => go({ section: 'stories', story: view.story, chapterId })}
              onEntry={(entry) => go({ section: entry.kind, entryId: entry.id })}
            />
          ) : (
            <Stories project={project} onOpen={(story) => go({ section: 'stories', story })} />
          )}
        </main>
      )}
    </div>
  )
}
