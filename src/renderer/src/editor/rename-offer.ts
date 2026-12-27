import { renamedPart } from '../../../shared/replace'
import type { EntryKind } from '../../../shared/types'
import { api, unwrap } from '../api'
import { flushActive } from './autosave'

export interface Rename {
  projectId: string
  entryId: string
  kind: EntryKind
  from: string
  to: string
}
export interface Offer extends Rename {
  find: string
  replacement: string
  count: number
}

/** Ad değişikliğinde kullanılan kurallar: "Deniz" değişince "deniz" değişmesin. */
export const renameRules = { matchCase: true, wholeWord: true }

let offer: Offer | null = null
let latest = 0
const listeners = new Set<() => void>()

/** Öneri sayfaya değil pencereye aittir: addan çıkmak çoğu zaman başka sayfaya geçmektir. */
export const renameOffer = {
  get: (): Offer | null => offer,
  set(next: Offer | null): void {
    latest++
    offer = next
    listeners.forEach((listener) => listener())
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
}

/** Eski ad hâlâ bir yerde geçiyorsa değiştirmeyi önerir. */
export async function offerRename(rename: Rename): Promise<void> {
  // Ad üst üste değiştiyse metinlerde hâlâ ilk ad yazar.
  const from = offer?.entryId === rename.entryId ? offer.from : rename.from
  renameOffer.set(null)
  if (from === rename.to) return
  const mine = latest
  const words = renamedPart(from, rename.to, rename.kind === 'character')
  try {
    await flushActive()
    const { total } = await unwrap(api.replace.preview({ projectId: rename.projectId, page: null, ...words, ...renameRules }))
    if (total > 0 && mine === latest) renameOffer.set({ ...rename, from, ...words, count: total })
  } catch (error) {
    // Yalnızca bir öneridir; kayıt hatasını editör gösterir, Ctrl+H ile her zaman yapılabilir.
    console.warn('rename offer', error)
  }
}
