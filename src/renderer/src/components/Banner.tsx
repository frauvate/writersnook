import { useState } from 'react'
import type { Picture } from '../../../shared/types'
import { PictureImage } from './PictureImage'

/** Başlığın üstündeki geniş, yatay görsel (bölüm ve mekan). Görsel yoksa yalnızca ekleme bağlantısı durur. */
export function Banner({ picture, label, onEdit }: { picture: Picture | null; label: string; onEdit: () => void }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (picture && failed !== picture.name) {
    return (
      <button className="banner" aria-label={label} title={label} onClick={onEdit}>
        <PictureImage picture={picture} onError={() => setFailed(picture.name)} />
      </button>
    )
  }
  return (
    <div className="banner-empty">
      <button className="link" onClick={onEdit}>{label}</button>
      {picture && <span className="muted">Görsel dosyası bulunamadı</span>}
    </div>
  )
}
