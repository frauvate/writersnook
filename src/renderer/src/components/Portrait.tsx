import { useState } from 'react'
import type { EntrySummary } from '../../../shared/types'
import { titleOf } from '../entries'
import { Initial } from './Initial'
import { PictureImage } from './PictureImage'

/** Görsel yoksa yerini adın gotik baş harfi tutar. */
export function Portrait({ entry }: { entry: EntrySummary }) {
  const [failed, setFailed] = useState<string | null>(null)
  const missing = entry.image !== null && failed === entry.image.name

  return (
    <span className="portrait" data-kind={entry.kind}>
      {entry.image && !missing ? (
        <PictureImage picture={entry.image} onError={() => setFailed(entry.image?.name ?? null)} />
      ) : (
        <Initial className="portrait-initial" title={titleOf(entry)} />
      )}
      {missing && <span className="portrait-missing">Görsel dosyası bulunamadı</span>}
    </span>
  )
}
