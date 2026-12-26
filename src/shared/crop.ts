import type { Crop, EntryKind } from './types'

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

const clamp = (value: number, max: number) => Math.max(0, Math.min(value, max))

/** İstenen orana (en / boy) uyan en geniş alan */
export function widestCrop(imageRatio: number, ratio: number): { width: number; height: number } {
  return imageRatio > ratio ? { width: ratio / imageRatio, height: 1 } : { width: 1, height: imageRatio / ratio }
}

/** `anchorY` 0 üst, 1 alt: portrelerde yüz üstte kaldığı için ortadan başlanmaz. */
export function defaultCrop(imageRatio: number, ratio: number, anchorY: number): Crop {
  const { width, height } = widestCrop(imageRatio, ratio)
  return { x: (1 - width) / 2, y: (1 - height) * anchorY, width, height }
}

export function moveCrop(crop: Crop, dx: number, dy: number): Crop {
  return { ...crop, x: clamp(crop.x + dx, 1 - crop.width), y: clamp(crop.y + dy, 1 - crop.height) }
}

/** Ortası yerinde kalarak yakınlaşır. 1 en geniş haldir. */
export function zoomCrop(crop: Crop, widest: { width: number; height: number }, zoom: number): Crop {
  const width = widest.width / zoom
  const height = widest.height / zoom
  return {
    x: clamp(crop.x + (crop.width - width) / 2, 1 - width),
    y: clamp(crop.y + (crop.height - height) / 2, 1 - height),
    width,
    height
  }
}

/** Kayıtlı alanın oranı artık farklıysa (ölçü değiştiyse) ortasını koruyarak yeni orana uydurur. */
export function refitCrop(crop: Crop, imageRatio: number, ratio: number): Crop {
  if (Math.abs((crop.width * imageRatio) / crop.height - ratio) < 0.01) return crop
  const height = Math.min(1, (crop.width * imageRatio) / ratio)
  const width = (height * ratio) / imageRatio
  return {
    x: clamp(crop.x + (crop.width - width) / 2, 1 - width),
    y: clamp(crop.y + (crop.height - height) / 2, 1 - height),
    width,
    height
  }
}
