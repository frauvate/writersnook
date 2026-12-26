import { useEffect, useState } from 'react'
import type { Project } from '../../shared/types'
import { api } from './api'
import { flushActive } from './editor/autosave'
import { Library } from './screens/Library'
import { ProjectShell } from './screens/ProjectShell'
import { Trash } from './screens/Trash'

export function App() {
  const [view, setView] = useState<'library' | 'trash' | Project>('library')

  useEffect(() => api.onBeforeClose(flushActive), [])

  if (view === 'library') return <Library onOpen={setView} onTrash={() => setView('trash')} />
  if (view === 'trash') return <Trash onBack={() => setView('library')} />
  return <ProjectShell project={view} onClose={() => setView('library')} />
}
