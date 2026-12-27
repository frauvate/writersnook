import { useEffect } from 'react'
import { App } from './App'
import { api, useLoad } from './api'
import { LoadError } from './components/LoadError'
import { flushActive } from './editor/autosave'
import { Setup } from './screens/Setup'

/** Kitaplık açılmadan uygulama çizilmez. */
export function Root() {
  const { data: storage, error, reload } = useLoad(api.storage.status)
  useEffect(() => api.onBeforeClose(flushActive), [])

  if (error) return <main className="setup"><LoadError message={error} onRetry={reload} /></main>
  if (!storage) return null
  return storage.state === 'ready' ? <App /> : <Setup storage={storage} onChanged={reload} />
}
