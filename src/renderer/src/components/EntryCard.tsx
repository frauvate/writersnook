import type { ReactNode } from 'react'
import type { EntrySummary } from '../../../shared/types'
import { titleOf } from '../entries'
import { Portrait } from './Portrait'

/** Karakter ve mekan galerisindeki öğe. Görsel öndedir, ad altındadır. */
export function EntryCard({ entry, onOpen, children }: { entry: EntrySummary; onOpen: () => void; children?: ReactNode }) {
  return (
    <button className="contents-main gallery-item" onClick={onOpen}>
      <Portrait entry={entry} />
      <span className="contents-title">{titleOf(entry)}</span>
      {entry.tagline && <span className="muted clamp">{entry.tagline}</span>}
      {children}
    </button>
  )
}
