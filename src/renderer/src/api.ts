import { useCallback, useEffect, useState } from 'react'
import type { Bridge, Result } from '../../shared/api'

declare global {
  interface Window {
    api: Bridge
  }
}

export const api = window.api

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
