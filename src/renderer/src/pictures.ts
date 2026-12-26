import type { EntryKind } from '../../shared/types'
import { api, unwrap } from './api'

export interface Shape {
  /** en / boy */
  ratio: number
  /** Kırpma penceresi ilk açıldığında dikey konum: 0 üst, 1 alt */
  anchorY: number
}

/** app.css içindeki .volume, .portrait, .banner ve .peek-image oranlarıyla aynı olmalı. */
export const shapes: Record<EntryKind | 'cover' | 'chapter', Shape> = {
  cover: { ratio: 5 / 7, anchorY: 0.5 },
  character: { ratio: 3 / 4, anchorY: 0.2 },
  chapter: { ratio: 16 / 9, anchorY: 0.5 },
  location: { ratio: 16 / 9, anchorY: 0.5 },
  wiki: { ratio: 4 / 3, anchorY: 0.5 }
}

/** Dosya seçtirir. Vazgeçilirse null. */
export async function pickPicture() {
  const name = await unwrap(api.images.pick())
  return name === null ? null : { name, crop: null }
}
