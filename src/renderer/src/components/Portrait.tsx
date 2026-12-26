import { useState } from 'react'
import type { EntrySummary } from '../../../shared/types'
import { PictureImage } from './PictureImage'
import { Placeholder } from './Placeholder'

/** Görsel yoksa yerini türüne uygun bir çizim tutar. */
export function Portrait({ entry }: { entry: EntrySummary }) {
  const [failed, setFailed] = useState<string | null>(null)
  const missing = entry.image !== null && failed === entry.image.name

  return (
    <span className="portrait" data-kind={entry.kind}>
      {entry.image && !missing ? (
        <PictureImage picture={entry.image} onError={() => setFailed(entry.image?.name ?? null)} />
      ) : (
        <Placeholder entry={entry} />
      )}
      {missing && <span className="portrait-missing">Image file not found</span>}
    </span>
  )
}
