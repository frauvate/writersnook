import { useCallback, useState } from 'react'
import type { EntrySummary, Story } from '../../../shared/types'
import { api, useLive, useLoad } from '../api'
import { LoadError } from '../components/LoadError'
import { ChapterEditor } from '../editor/ChapterEditor'
import { contentProblem } from '../editor/extensions'
import { roman } from '../format'
import type { Focus } from '../nav'

interface Props {
  story: Story
  chapterId: string
  onEntry: (entry: EntrySummary) => void
  focus: Focus | undefined
}

export function ChapterDesk({ story, chapterId, onEntry, focus }: Props) {
  const list = useLive(useCallback(() => api.chapters.list(story.id), [story.id]))
  const entries = useLoad(useCallback(() => api.entries.list(story.projectId), [story.projectId]))
  const opened = useLoad(useCallback(() => api.chapters.get(chapterId), [chapterId]))
  const [revision, setRevision] = useState(0)
  const chapter = opened.data?.id === chapterId ? opened.data : null
  const problem = chapter && contentProblem(chapter.content)
  // Menü listesi yenilenemezse açık editör kapatılmaz.
  const error = opened.error ?? entries.error ?? (list.data ? null : list.error)

  if (error) {
    return (
      <main className="workspace">
        <LoadError message={error} onRetry={() => [opened, list, entries].forEach((item) => void item.reload())} />
      </main>
    )
  }
  if (problem) {
    return (
      <main className="workspace">
        <h1>This chapter could not be opened</h1>
        <p>Your writing is still in the database, unchanged, but the app does not recognise its format.</p>
        <p className="muted">{problem}</p>
      </main>
    )
  }
  if (!chapter || !list.data || !entries.data) return <main className="workspace" aria-busy="true" />
  return (
    <ChapterEditor
      key={`${chapter.id} ${revision}`}
      projectId={story.projectId}
      chapter={chapter}
      numeral={roman(list.data.findIndex((item) => item.id === chapter.id) + 1)}
      entries={entries.data}
      onEntry={onEntry}
      onRestored={async () => {
        await opened.reload()
        setRevision((current) => current + 1)
      }}
      focus={focus}
    />
  )
}
