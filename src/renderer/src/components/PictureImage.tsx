import type { CSSProperties } from 'react'
import { IMAGE_SCHEME } from '../../../shared/api'
import type { Picture } from '../../../shared/types'

export const pictureUrl = (name: string): string => `${IMAGE_SCHEME}://local/${name}`

/** Özgün dosyanın yalnızca seçilen alanını gösterir; dosya değişmez. */
export function PictureImage({ picture, onError }: { picture: Picture; onError: () => void }) {
  const { name, crop } = picture
  const percent = (value: number) => `${Math.max(0, value * 100)}%`
  const style = crop && {
    objectViewBox: `inset(${[crop.y, 1 - crop.x - crop.width, 1 - crop.y - crop.height, crop.x].map(percent).join(' ')})`
  }
  return <img src={pictureUrl(name)} style={style as CSSProperties} alt="" draggable={false} onError={onError} />
}
