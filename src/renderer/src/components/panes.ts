import { useCallback, useEffect, useState } from 'react'

export type PaneId = 'projects' | 'contents'
type Panes = Record<PaneId, boolean>

const KEY = 'panes'
const NARROW = '(max-width: 1100px)'

function stored(): Panes {
  const value = localStorage.getItem(KEY)
  return value !== null ? { projects: value.includes('projects'), contents: value.includes('contents') } : { projects: true, contents: true }
}

/** Menülerin açık olup olmadığı. Dar pencerede yazıya yer kalsın diye aynı anda yalnızca biri görünür. */
export function usePanes(hasContents: boolean) {
  const [wanted, setWanted] = useState(stored)
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)

  useEffect(() => {
    const query = matchMedia(NARROW)
    const update = () => setNarrow(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const contents = hasContents && wanted.contents
  const shown: Panes = { contents, projects: wanted.projects && !(narrow && contents) }

  const toggle = useCallback(
    (id: PaneId) => {
      if (id === 'contents' && !hasContents) return
      const next = { ...wanted, [id]: !shown[id] }
      if (narrow && next[id]) next[id === 'projects' ? 'contents' : 'projects'] = false
      // Kapanan menüdeki odak kaybolmasın, düğmesine geçsin.
      if (!next[id] && document.getElementById(`pane-${id}`)?.contains(document.activeElement)) {
        document.getElementById(`toggle-${id}`)?.focus()
      }
      localStorage.setItem(KEY, Object.entries(next).filter(([, open]) => open).map(([name]) => name).join())
      setWanted(next)
    },
    [wanted, narrow, hasContents, shown.projects, shown.contents]
  )

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || event.altKey || event.shiftKey || (event.key !== '1' && event.key !== '2')) return
      event.preventDefault()
      toggle(event.key === '1' ? 'projects' : 'contents')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggle])

  return { shown, toggle }
}
