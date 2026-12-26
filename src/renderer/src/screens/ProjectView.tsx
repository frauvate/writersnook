import type { EntrySummary, Project } from '../../../shared/types'
import { sectionLabel, type View } from '../nav'
import { ChapterDesk } from './ChapterDesk'
import { Entries } from './Entries'
import { EntryDesk } from './EntryDesk'
import { GraphView } from './GraphView'
import { Stories } from './Stories'
import { StoryContents } from './StoryContents'

interface Props {
  project: Project
  view: View
  onGo: (view: View) => void
}

/** Sağdaki geniş alan: menüde seçilen sayfa */
export function ProjectView({ project, view, onGo }: Props) {
  const openEntry = (entry: EntrySummary) => onGo({ section: entry.kind, entryId: entry.id })

  if (view.section === 'stories' && view.story && view.chapterId) {
    const { story, chapterId, focus } = view
    return (
      <ChapterDesk
        key={story.id}
        story={story}
        chapterId={chapterId}
        onEntry={(entry) => onGo({ section: entry.kind, entryId: entry.id, from: { section: 'stories', story, chapterId } })}
        focus={focus}
      />
    )
  }

  if (view.section === 'graph') {
    return (
      <GraphView
        key={project.id}
        project={project}
        onEntry={(entry) => onGo({ section: entry.kind, entryId: entry.id, from: view })}
        onChapter={(story, chapterId) => onGo({ section: 'stories', story, chapterId })}
      />
    )
  }

  if (view.section !== 'stories' && view.entryId) {
    const { section, from } = view
    return (
      <EntryDesk
        key={view.entryId}
        projectId={project.id}
        entryId={view.entryId}
        back={
          from
            ? { label: from.section === 'graph' ? 'Back to graph' : 'Back to chapter', go: () => onGo(from) }
            : { label: sectionLabel(section), go: () => onGo({ section }) }
        }
        onEntry={openEntry}
        onChapter={(story, chapterId) => onGo({ section: 'stories', story, chapterId })}
        onDeleted={() => onGo({ section })}
        focus={view.focus}
      />
    )
  }

  return (
    <main className="workspace">
      {view.section !== 'stories' ? (
        <Entries
          key={project.id + view.section}
          projectId={project.id}
          kind={view.section}
          onOpen={(entryId) => onGo({ section: view.section, entryId } as View)}
        />
      ) : view.story ? (
        <StoryContents
          key={view.story.id}
          story={view.story}
          onBack={() => onGo({ section: 'stories' })}
          onChapter={(chapterId) => onGo({ section: 'stories', story: view.story, chapterId })}
          onEntry={openEntry}
          focus={view.focus}
        />
      ) : (
        <Stories key={project.id} project={project} onOpen={(story) => onGo({ section: 'stories', story })} />
      )}
    </main>
  )
}
