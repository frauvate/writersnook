import { useSyncExternalStore } from 'react'
import { renameOffer, renameRules } from '../editor/rename-offer'
import { plural } from '../format'
import type { ReplaceStart } from './ReplaceDialog'

/** Bir karakterin, mekanın veya sayfanın adı değişince eski adı metinlerde de değiştirmeyi önerir. */
export function RenameOffer({ projectId, onReview }: { projectId: string; onReview: (start: ReplaceStart) => void }) {
  const offer = useSyncExternalStore(renameOffer.subscribe, renameOffer.get)
  if (offer?.projectId !== projectId) return null
  const { find, replacement, count, from, to } = offer
  return (
    <div className="rename-offer" role="status">
      <span>“{from}” is now “{to}”, but “{find}” is still written in {plural(count, 'place')}.</span>
      <button className="link" onClick={() => onReview({ find, replacement, ...renameRules, onDone: () => renameOffer.set(null) })}>
        Review and replace
      </button>
      <button className="link" onClick={() => renameOffer.set(null)}>Keep the old name in the text</button>
    </div>
  )
}
