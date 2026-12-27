import { useState } from 'react'
import type { EntrySummary } from '../../../shared/types'
import { PictureImage } from '../components/PictureImage'
import { kinds, titleOf } from '../entries'

interface Props {
  entry: EntrySummary | undefined
  onOpen: (entry: EntrySummary) => void
  /** Sayfayı yazının yanında açar (yalnızca bölümde) */
  onBeside?: (entry: EntrySummary) => void
  onUnlink: () => void
}

/** Bağlı kelimenin üzerine gelince açılan önizleme */
export function PeekCard({ entry, onOpen, onBeside, onUnlink }: Props) {
  const [failed, setFailed] = useState(false)

  return (
    <div className="peek" role="group" aria-label="Linked page">
      {entry?.image && !failed && (
        <button className="peek-image" data-kind={entry.kind} tabIndex={-1} aria-hidden="true" onClick={() => onOpen(entry)}>
          <PictureImage picture={entry.image} onError={() => setFailed(true)} />
        </button>
      )}
      <div className="peek-text">
        {entry ? (
          <>
            <span className="peek-title">{titleOf(entry)}</span>
            {entry.tagline && <span className="peek-tagline">{entry.tagline}</span>}
            <span className="muted">
              {kinds[entry.kind].singular}{entry.category && `, ${entry.category}`}
            </span>
            {entry.excerpt && <p className="peek-excerpt">{entry.excerpt}</p>}
          </>
        ) : (
          <span className="muted">This page was deleted or is in another project.</span>
        )}
        <div className="row-actions">
          {entry && <button className="link" onClick={() => onOpen(entry)}>Open page</button>}
          {entry && onBeside && <button className="link" onClick={() => onBeside(entry)}>Show beside</button>}
          <button className="link" onClick={onUnlink}>Remove link</button>
        </div>
      </div>
    </div>
  )
}
