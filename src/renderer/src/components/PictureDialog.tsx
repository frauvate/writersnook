import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { defaultCrop, moveCrop, refitCrop, widestCrop, zoomCrop } from '../../../shared/crop'
import type { Crop, Picture } from '../../../shared/types'
import { errorMessage } from '../api'
import { pickPicture, type Shape } from '../pictures'
import { Dialog } from './Dialog'
import { pictureUrl } from './PictureImage'

const MAX_ZOOM = 4
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
}

interface Props {
  heading: string
  saveLabel: string
  removeLabel: string
  shape: Shape
  picture: Picture
  /** Kayıtlı bir görsel düzenleniyorsa kaldırılabilir. */
  removable: boolean
  onSave: (picture: Picture | null) => Promise<unknown>
  onClose: () => void
}

/** Görselin, gösterileceği orana göre hangi kısmının görüneceğini seçtirir. */
export function PictureDialog({ heading, saveLabel, removeLabel, shape, picture, removable, onSave, onClose }: Props) {
  const [name, setName] = useState(picture.name)
  const [imageRatio, setImageRatio] = useState<number | null>(null)
  const [crop, setCrop] = useState<Crop | null>(picture.crop)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)

  const ready = imageRatio !== null && crop !== null
  const widest = imageRatio === null ? null : widestCrop(imageRatio, shape.ratio)
  const zoom = widest && crop ? Math.max(1, widest.width / crop.width) : 1

  async function attempt(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(errorMessage(cause))
    }
    setBusy(false)
  }

  const save = (next: Picture | null) => attempt(async () => {
    await onSave(next)
    onClose()
  })

  const pickAnother = () => attempt(async () => {
    const next = await pickPicture()
    if (!next) return
    setImageRatio(null)
    setCrop(null)
    setName(next.name)
  })

  const setZoom = (value: number) => {
    if (crop && widest) setCrop(zoomCrop(crop, widest, Math.max(1, Math.min(value, MAX_ZOOM))))
  }

  function onPointerMove(event: PointerEvent) {
    const box = frame.current
    if (!drag.current || !box) return
    const dx = (drag.current.x - event.clientX) / box.clientWidth
    const dy = (drag.current.y - event.clientY) / box.clientHeight
    drag.current = { x: event.clientX, y: event.clientY }
    setCrop((current) => current && moveCrop(current, dx * current.width, dy * current.height))
  }

  function onKeyDown(event: KeyboardEvent) {
    const arrow = ARROWS[event.key]
    if (!arrow) return
    event.preventDefault()
    // Fareyle sürüklemek gibi: ok, görseli o yöne iter.
    setCrop((current) => current && moveCrop(current, -arrow[0] * 0.03 * current.width, -arrow[1] * 0.03 * current.height))
  }

  return (
    <Dialog title={heading} onClose={onClose}>
      <div
        className="crop-stage"
        style={{ '--ratio': shape.ratio } as CSSProperties}
        tabIndex={0}
        role="group"
        aria-label="Crop area. Use the arrow keys to move the image."
        onKeyDown={onKeyDown}
        onWheel={(event) => setZoom(zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08))}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="crop-frame" ref={frame}>
          <img
            key={name}
            src={pictureUrl(name)}
            alt=""
            draggable={false}
            style={ready ? {
              left: `${(-crop.x / crop.width) * 100}%`,
              top: `${(-crop.y / crop.height) * 100}%`,
              width: `${100 / crop.width}%`,
              height: `${100 / crop.height}%`
            } : { visibility: 'hidden' }}
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
              const ratio = naturalWidth / naturalHeight
              setImageRatio(ratio)
              setCrop((current) =>
                current ? refitCrop(current, ratio, shape.ratio) : defaultCrop(ratio, shape.ratio, shape.anchorY)
              )
            }}
            onError={() => setError('The image file could not be opened. Choose another image.')}
          />
        </div>
      </div>

      <label className="crop-zoom">
        Zoom
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          disabled={!ready}
          onChange={(event) => setZoom(Number(event.target.value))}
        />
      </label>
      <div className="row-actions">
        <button type="button" className="link" disabled={busy} onClick={pickAnother}>Choose another image</button>
        {removable && <button type="button" className="link" disabled={busy} onClick={() => save(null)}>{removeLabel}</button>}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button type="button" className="button button-primary" disabled={busy || !ready} onClick={() => crop && save({ name, crop })}>
          {saveLabel}
        </button>
      </div>
    </Dialog>
  )
}
