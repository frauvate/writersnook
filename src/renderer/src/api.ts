import { useCallback, useEffect, useState } from 'react'
import type { Bridge, Result } from '../../shared/api'

declare global {
  interface Window {
    api: Bridge
  }
}

const listeners = new Set<() => void>()
const READS = new Set(['list', 'get', 'mentions', 'pick', 'query', 'run', 'reveal', 'setFullScreen', 'preview', 'inspect', 'status'])

/** Veriyi değiştiren her başarılı çağrıyı duyurur ki menüler kendini tazelesin. */
function announcing(bridge: Bridge): Bridge {
  type Call = (...args: unknown[]) => Promise<Result<unknown>>
  const announced = (call: Call): Call => async (...args) => {
    const result = await call(...args)
    if (result.ok) listeners.forEach((listener) => listener())
    return result
  }
  return Object.fromEntries(
    Object.entries(bridge).map(([store, calls]) => [
      store,
      typeof calls === 'function'
        ? calls
        : Object.fromEntries(Object.entries(calls as Record<string, Call>).map(
            ([name, call]) => [name, READS.has(name) ? call : announced(call)]
          ))
    ])
  ) as unknown as Bridge
}

export const api = announcing(window.api)

/** Başarısız sonucu hataya çevirir; hata hiçbir zaman boş veri gibi görünmez. */
export async function unwrap<T>(result: Promise<Result<T>>): Promise<T> {
  const settled = await result
  if (!settled.ok) throw new Error(settled.error)
  return settled.value
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** `fetch` sabit bir referans olmalı (useCallback). `data` yüklenene kadar null kalır. */
export function useLoad<T>(fetch: () => Promise<Result<T>>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setData(await unwrap(fetch()))
      setError(null)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }, [fetch])

  useEffect(() => void reload(), [reload])
  return { data, error, reload, setData, setError }
}

/** Veri değiştikçe kendini yeniler. Editöre verilen içerik için kullanma: yazılanın üzerine gelir. */
export function useLive<T>(fetch: () => Promise<Result<T>>) {
  const loaded = useLoad(fetch)
  const { reload } = loaded
  useEffect(() => {
    const listener = () => void reload()
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }, [reload])
  return loaded
}
