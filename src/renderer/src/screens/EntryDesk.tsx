import { useCallback } from 'react'
import type { EntryKind } from '../../../shared/types'
import { api, useLoad } from '../api'
import { LoadError } from '../components/LoadError'
import { EntryEditor } from '../editor/EntryEditor'
import { contentProblem } from '../editor/extensions'

interface Props {
  projectId: string
  kind: EntryKind
  entryId: string
  onOpen: (id: string | null) => void
}

export function EntryDesk({ projectId, kind, entryId, onOpen }: Props) {
  const opened = useLoad(useCallback(() => api.entries.get(entryId), [entryId]))
  const siblings = useLoad(useCallback(() => api.entries.list(projectId, kind), [projectId, kind]))
  const stories = useLoad(useCallback(() => api.stories.list(projectId), [projectId]))
  const error = opened.error ?? siblings.error ?? stories.error
  const entry = opened.data?.id === entryId ? opened.data : null
  const problem = entry && contentProblem(entry.content)

  if (error) {
    return (
      <main className="workspace">
        <LoadError message={error} onRetry={() => [opened, siblings, stories].forEach((item) => void item.reload())} />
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
  if (!entry || !siblings.data || !stories.data) return <main className="workspace" aria-busy="true" />
  return (
    <EntryEditor
      key={entry.id}
      entry={entry}
      siblings={siblings.data}
      stories={stories.data}
      onOpen={onOpen}
    />
  )
}
