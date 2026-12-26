import type { Picture } from '../../shared/types'
import { isImageName } from '../image-type'

/** `image` ve `image_crop` sütunlarından */
export function readPicture(row: Record<string, unknown>): Picture | null {
  const name = row['image'] as string | null
  const crop = row['imageCrop'] as string | null
  return name ? { name, crop: crop ? JSON.parse(crop) : null } : null
}

/** Sütunlara yazılacak iki değer. Kırpma alanı görselin dışına taşamaz. */
export function pictureColumns(picture: Picture | null): [string | null, string | null] {
  if (picture === null) return [null, null]
  if (typeof picture?.name !== 'string' || !isImageName(picture.name)) throw new Error('Geçersiz görsel.')
  if (!picture.crop) return [picture.name, null]
  const { x, y, width, height } = picture.crop
  const inside = (start: number, size: number) =>
    Number.isFinite(start) && Number.isFinite(size) && start >= 0 && size > 0 && start + size <= 1.0001
  if (!inside(x, width) || !inside(y, height)) throw new Error('Geçersiz kırpma alanı.')
  return [picture.name, JSON.stringify({ x, y, width, height })]
}
