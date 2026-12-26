import { useState } from 'react'
import { IMAGE_SCHEME } from '../../../shared/api'
import type { EntrySummary } from '../../../shared/types'
import { titleOf } from '../entries'

/** Görsel yoksa yerini adın gotik baş harfi tutar. */
export function Portrait({ entry }: { entry: EntrySummary }) {
  const [failed, setFailed] = useState<string | null>(null)
  const missing = entry.image !== null && failed === entry.image

  return (
    <span className="portrait" data-kind={entry.kind}>
      {entry.image && !missing ? (
        <img src={`${IMAGE_SCHEME}://local/${entry.image}`} alt="" draggable={false} onError={() => setFailed(entry.image)} />
      ) : (
        <span className="portrait-initial" aria-hidden="true">
          {[...titleOf(entry)][0]?.toLocaleUpperCase('tr')}
        </span>
      )}
      {missing && <span className="portrait-missing">Görsel dosyası bulunamadı</span>}
    </span>
  )
}
