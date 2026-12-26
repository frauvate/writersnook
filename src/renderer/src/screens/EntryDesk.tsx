import { useCallback } from 'react'
import type { EntrySummary, Story } from '../../../shared/types'
import { api, useLoad } from '../api'
import { LoadError } from '../components/LoadError'
import { EntryEditor } from '../editor/EntryEditor'
import { contentProblem } from '../editor/extensions'

interface Props {
  projectId: string
  entryId: string
  /** Bölümden gelindiyse oraya, yoksa listeye döner */
  back: { label: string; go: () => void }
  onEntry: (entry: EntrySummary) => void
  onChapter: (story: Story, chapterId: string) => void
  onDeleted: () => void
}

export function EntryDesk({ projectId, entryId, ...actions }: Props) {
  const opened = useLoad(useCallback(() => api.entries.get(entryId), [entryId]))
  const entries = useLoad(useCallback(() => api.entries.list(projectId), [projectId]))
  const mentions = useLoad(useCallback(() => api.entries.mentions(entryId), [entryId]))
  const stories = useLoad(useCallback(() => api.stories.list(projectId), [projectId]))
  const error = opened.error ?? entries.error ?? mentions.error ?? stories.error
  const entry = opened.data?.id === entryId ? opened.data : null
  const problem = entry && contentProblem(entry.content)

  if (error) {
    return (
      <main className="workspace">
        <LoadError message={error} onRetry={() => [opened, entries, mentions, stories].forEach((item) => void item.reload())} />
      </main>
    )
  }
  if (problem) {
    return (
      <main className="workspace">
        <h1>Bu sayfa açılamadı</h1>
        <p>Yazın veritabanında duruyor ve değiştirilmedi, ama uygulama biçimini tanımıyor.</p>
        <p className="muted">{problem}</p>
      </main>
    )
  }
  if (!entry || !entries.data || !mentions.data || !stories.data) return <main className="workspace" aria-busy="true" />
  return (
    <EntryEditor
      key={entry.id}
      entry={entry}
      entries={entries.data}
      mentions={mentions.data}
      stories={stories.data}
      {...actions}
    />
  )
}
