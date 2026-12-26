import { Extension, getMarkRange, Mark, mergeAttributes, type Editor, type Range } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import { ENTRY_LINK, matchTitles } from '../../../shared/text'
import type { EntrySummary } from '../../../shared/types'

/**
 * Bir kayda bağlı metin. Ad düz yazı olarak kalır: ek alabilir, değiştirilebilir.
 * `inclusive: false` sayesinde arkasına yazılan "'ın" gibi ekler bağa girmez.
 */
export const EntryLink = Mark.create({
  name: ENTRY_LINK,
  inclusive: false,
  addAttributes() {
    return {
      entryId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-entry-id'),
        renderHTML: (attributes) => ({ 'data-entry-id': attributes['entryId'] as string })
      }
    }
  },
  parseHTML: () => [{ tag: 'span[data-entry-id]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes({ class: 'entry-link' }, HTMLAttributes), 0]
})

type Rect = () => DOMRect | null

export type Overlay =
  /** Metinde @ yazılınca açılan liste. Odak metinde kalır. */
  | { type: 'suggest'; rect: Rect; items: EntrySummary[]; index: number; pick: (entry: EntrySummary) => void }
  /** Seçili metni bağlamak için arama kutulu liste */
  | { type: 'picker'; rect: Rect; range: Range }
  /** Üzerine gelinen veya tıklanan bağın önizlemesi */
  | { type: 'peek'; rect: Rect; range: Range; entryId: string }

export class OverlayStore {
  private value: Overlay | null = null
  private readonly listeners = new Set<() => void>()
  get = (): Overlay | null => this.value
  set = (value: Overlay | null): void => {
    if (value === this.value) return
    this.value = value
    this.listeners.forEach((listener) => listener())
  }
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}

export const rectAt = (editor: Editor, range: Range): Rect => () => {
  if (editor.isDestroyed || range.to > editor.state.doc.content.size) return null
  const start = editor.view.coordsAtPos(range.from)
  const end = editor.view.coordsAtPos(range.to, -1)
  const width = end.top === start.top ? Math.max(0, end.left - start.left) : 0
  return new DOMRect(start.left, start.top, width, start.bottom - start.top)
}

/** Verilen konumdaki bağın önizlemesini açar. Orada bağ yoksa false döner. */
export function peekAt(editor: Editor, overlay: OverlayStore, pos: number): boolean {
  const { doc, schema } = editor.state
  const type = schema.marks[ENTRY_LINK]!
  const range = getMarkRange(doc.resolve(pos), type)
  const entryId = range && doc.nodeAt(range.from)?.marks.find((mark) => mark.type === type)?.attrs['entryId']
  if (!range || typeof entryId !== 'string') return false
  const current = overlay.get()
  if (current?.type !== 'peek' || current.entryId !== entryId || current.range.from !== range.from) {
    overlay.set({ type: 'peek', range, entryId, rect: rectAt(editor, range) })
  }
  return true
}

const OPEN_DELAY = 350
const CLOSE_DELAY = 220

/**
 * Fareyle üzerine gelmeyi yönetir. Kısa gecikme, metnin üzerinden geçerken kart açılmasını önler;
 * kapanma gecikmesi kelimeden karta geçmeye zaman tanır.
 */
export class PeekHover {
  private timer: ReturnType<typeof setTimeout> | undefined
  private closing = false
  private link: Element | null = null
  private last = { x: -1, y: -1 }

  constructor(private readonly overlay: OverlayStore) {}

  keep = (): void => {
    clearTimeout(this.timer)
    this.closing = false
  }

  /** Fare hareket ettikçe kapanma süresi baştan başlamaz. */
  leave = (): void => {
    this.link = null
    if (this.closing) return
    this.keep()
    if (this.overlay.get()?.type !== 'peek') return
    this.closing = true
    this.timer = setTimeout(() => {
      this.closing = false
      if (this.overlay.get()?.type === 'peek') this.overlay.set(null)
    }, CLOSE_DELAY)
  }

  /** Beklerken metin yeniden çizilmiş olabilir, bu yüzden farenin altındaki bağa yeniden bakılır. */
  private open(editor: Editor): void {
    const link = document.elementFromPoint(this.last.x, this.last.y)?.closest('.entry-link')
    const type = this.overlay.get()?.type
    if (!link || editor.isDestroyed || !editor.view.dom.contains(link) || type === 'suggest' || type === 'picker') return
    peekAt(editor, this.overlay, editor.view.posAtDOM(link, 0))
  }

  move(editor: Editor, event: MouseEvent): void {
    // Yazarken metin kayınca tarayıcı, fare durduğu halde olay üretir.
    if (event.clientX === this.last.x && event.clientY === this.last.y) return
    this.last = { x: event.clientX, y: event.clientY }

    const link = event.buttons === 0 && event.target instanceof Element ? event.target.closest('.entry-link') : null
    if (link === this.link && link) return
    if (!link) {
      this.leave()
      return
    }
    this.keep()
    this.link = link
    // Bir kart açıkken yanındaki bağa geçince beklenmez.
    if (this.overlay.get()?.type === 'peek') this.open(editor)
    else this.timer = setTimeout(() => this.open(editor), OPEN_DELAY)
  }
}

/** @ ile yazılan sorguyu kaydın adıyla değiştirir; kalın ve italik korunur. */
function insertEntry(editor: Editor, range: Range, entry: EntrySummary): void {
  editor.commands.command(({ tr, state }) => {
    const marks = state.doc.resolve(range.to).marks()
    const link = state.schema.marks[ENTRY_LINK]!.create({ entryId: entry.id })
    tr.replaceWith(range.from, range.to, state.schema.text(entry.title, link.addToSet(marks)))
    return true
  })
}

export function linkRange(editor: Editor, range: Range, entryId: string): void {
  editor.commands.command(({ tr, state }) => {
    tr.addMark(range.from, range.to, state.schema.marks[ENTRY_LINK]!.create({ entryId }))
    return true
  })
}

export function unlinkRange(editor: Editor, range: Range): void {
  editor.commands.command(({ tr, state }) => {
    tr.removeMark(range.from, range.to, state.schema.marks[ENTRY_LINK]!)
    return true
  })
}

export function entrySuggestion(overlay: OverlayStore, entries: () => EntrySummary[]) {
  return Extension.create({
    name: 'entrySuggestion',
    addProseMirrorPlugins() {
      return [
        Suggestion<EntrySummary, EntrySummary>({
          editor: this.editor,
          char: '@',
          allowedPrefixes: [' ', '\u00a0', '(', '"', "'", '“', '‘', '«', '—', '–', '-', '/'],
          items: ({ query }) => matchTitles(entries().filter((entry) => entry.title), query),
          command: ({ editor, range, props }) => insertEntry(editor, range, props),
          render: () => {
            const show = (props: { items: EntrySummary[]; clientRect?: Rect | null; command: (entry: EntrySummary) => void }) =>
              overlay.set({
                type: 'suggest',
                rect: () => props.clientRect?.() ?? null,
                items: props.items,
                index: 0,
                pick: props.command
              })
            return {
              onStart: show,
              onUpdate: show,
              onExit: () => {
                if (overlay.get()?.type === 'suggest') overlay.set(null)
              },
              onKeyDown: ({ event }) => {
                const current = overlay.get()
                if (current?.type !== 'suggest') return false
                const { items, index } = current
                if (event.key === 'Escape') {
                  overlay.set(null)
                  return true
                }
                if (items.length === 0) return false
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  const step = event.key === 'ArrowDown' ? 1 : items.length - 1
                  overlay.set({ ...current, index: (index + step) % items.length })
                  return true
                }
                if (event.key === 'Enter' || event.key === 'Tab') {
                  current.pick(items[index]!)
                  return true
                }
                return false
              }
            }
          }
        })
      ]
    }
  })
}
