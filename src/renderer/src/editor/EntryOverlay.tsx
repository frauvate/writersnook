import type { Editor } from '@tiptap/react'
import { useEffect, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { matchTitles } from '../../../shared/text'
import type { EntrySummary } from '../../../shared/types'
import { kinds } from '../entries'
import { linkRange, unlinkRange, type Overlay, type OverlayStore, type PeekHover } from './entry-link'
import { PeekCard } from './PeekCard'

interface Props {
  editor: Editor
  overlay: OverlayStore
  hover: PeekHover
  entries: EntrySummary[]
  onEntry: (entry: EntrySummary) => void
  onBeside?: (entry: EntrySummary) => void
}

const LIST_ID = 'entry-options'
const optionId = (index: number) => `${LIST_ID}-${index}`

export function EntryOverlay({ editor, overlay, hover, entries, onEntry, onBeside }: Props) {
  const current = useSyncExternalStore(overlay.subscribe, overlay.get)
  const active = current?.type === 'suggest' && current.items.length > 0 ? optionId(current.index) : null

  // Odak metindeyken ekran okuyucu listedeki seçimi buradan öğrenir.
  useEffect(() => {
    const dom = editor.view.dom
    if (!active) return
    dom.setAttribute('aria-controls', LIST_ID)
    dom.setAttribute('aria-activedescendant', active)
    return () => {
      dom.removeAttribute('aria-controls')
      dom.removeAttribute('aria-activedescendant')
    }
  }, [editor, active])

  if (!current) return null
  const close = () => {
    overlay.set(null)
    editor.view.focus()
  }

  if (current.type === 'suggest') {
    return (
      <Floating rect={current.rect}>
        <Options items={current.items} index={current.index} onPick={current.pick} />
      </Floating>
    )
  }
  if (current.type === 'picker') return <Picker current={current} editor={editor} entries={entries} onClose={close} />

  return (
    <Floating rect={current.rect} hover={hover}>
      <PeekCard
        key={current.entryId}
        entry={entries.find((item) => item.id === current.entryId)}
        onOpen={onEntry}
        onBeside={onBeside && ((entry) => {
          onBeside(entry)
          close()
        })}
        onUnlink={() => {
          unlinkRange(editor, current.range)
          close()
        }}
      />
    </Floating>
  )
}

function Picker({ current, editor, entries, onClose }: {
  current: Extract<Overlay, { type: 'picker' }>
  editor: Editor
  entries: EntrySummary[]
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const items = matchTitles(entries.filter((entry) => entry.title), query)

  function pick(entry: EntrySummary) {
    linkRange(editor, current.range, entry.id)
    onClose()
  }

  return (
    <Floating rect={current.rect}>
      <input
        className="picker-input"
        role="combobox"
        aria-expanded="true"
        aria-controls={LIST_ID}
        aria-activedescendant={items.length ? optionId(index) : undefined}
        aria-label="Page to link"
        placeholder="Search characters, places or pages"
        autoFocus
        value={query}
        onChange={(e) => { setQuery(e.target.value); setIndex(0) }}
        onBlur={onClose}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          else if (e.key === 'Enter' && items[index]) pick(items[index])
          else if (e.key === 'ArrowDown' && items.length) setIndex((index + 1) % items.length)
          else if (e.key === 'ArrowUp' && items.length) setIndex((index + items.length - 1) % items.length)
          else return
          e.preventDefault()
        }}
      />
      <Options items={items} index={index} onPick={pick} />
    </Floating>
  )
}

function Options({ items, index, onPick }: { items: EntrySummary[]; index: number; onPick: (entry: EntrySummary) => void }) {
  if (items.length === 0) return <p className="options-empty">No matching pages</p>
  return (
    <ul className="options" role="listbox" id={LIST_ID} aria-label="Pages">
      {items.map((entry, i) => (
        <li
          key={entry.id}
          id={optionId(i)}
          role="option"
          aria-selected={i === index}
          // Tıklama odağı metinden almasın.
          onMouseDown={(e) => { e.preventDefault(); onPick(entry) }}
        >
          <span>{entry.title}</span>
          <span className="muted">{kinds[entry.kind].singular}</span>
        </li>
      ))}
    </ul>
  )
}

/** Metindeki yere tutunur: önce altta, yer yoksa üstte, o da yoksa yanda açılır. */
function Floating({ rect, hover, children }: { rect: () => DOMRect | null; hover?: PeekHover; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [, refresh] = useReducer((count: number) => count + 1, 0)

  useEffect(() => {
    window.addEventListener('scroll', refresh, true)
    window.addEventListener('resize', refresh)
    return () => {
      window.removeEventListener('scroll', refresh, true)
      window.removeEventListener('resize', refresh)
    }
  }, [])

  // React'in onMouseEnter olayı metinden çıkıştan önce gelir ve kart kapanır; tarayıcınınki doğru sıradadır.
  useEffect(() => {
    const box = ref.current
    if (!box || !hover) return
    box.addEventListener('mouseenter', hover.keep)
    box.addEventListener('mouseleave', hover.leave)
    return () => {
      box.removeEventListener('mouseenter', hover.keep)
      box.removeEventListener('mouseleave', hover.leave)
    }
  }, [hover])

  useLayoutEffect(() => {
    const box = ref.current
    const anchor = rect()
    if (!box || !anchor) return
    const gap = 6
    const { offsetWidth: width, offsetHeight: height } = box
    const clamp = (value: number, max: number) => Math.max(gap, Math.min(value, max - gap))
    const below = anchor.bottom + gap + height <= window.innerHeight
    const above = anchor.top - gap - height >= 0
    let left = anchor.left
    let top = below ? anchor.bottom + gap : anchor.top - gap - height
    if (!below && !above) {
      const right = anchor.right + 2 * gap
      left = right + width <= window.innerWidth ? right : anchor.left - 2 * gap - width
      top = anchor.top - height / 2
    }
    box.style.left = `${clamp(left, window.innerWidth - width)}px`
    box.style.top = `${clamp(top, window.innerHeight - height)}px`
  })

  return createPortal(
    <div ref={ref} className="floating">
      {children}
    </div>,
    document.body
  )
}
