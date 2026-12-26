import type { Node } from '@tiptap/pm/model'
import { useEditor, useEditorState, type Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import { countWords } from '../../../shared/text'
import type { DocNode, EntrySummary } from '../../../shared/types'
import { readingTime, words } from '../format'
import { setActiveAutosave, type Autosave, type SaveState } from './autosave'
import { hasDropCap, toggleDropCap } from './drop-cap'
import { entrySuggestion, OverlayStore, peekAt, PeekHover, rectAt } from './entry-link'
import { extensions } from './extensions'

interface Options {
  content: DocNode
  label: string
  autofocus: boolean
  /** @ ile bağlanabilecek kayıtlar */
  entries: EntrySummary[]
  onEntry: (entry: EntrySummary) => void
  onChange: (doc: Node) => void
}

/** Bölüm ve kayıt sayfalarının ortak metin alanı. İçerik önce contentProblem() ile denetlenmeli. */
export function useProse(options: Options): { editor: Editor; overlay: OverlayStore; hover: PeekHover } {
  const { content, label, autofocus } = options
  const latest = useRef(options)
  latest.current = options
  const [overlay] = useState(() => new OverlayStore())
  const [hover] = useState(() => new PeekHover(overlay))
  useEffect(() => hover.keep, [hover])
  const [all] = useState(() => [...extensions, entrySuggestion(overlay, () => latest.current.entries)])

  const editor = useEditor({
    extensions: all,
    content,
    autofocus: autofocus ? 'start' : false,
    editorProps: {
      attributes: { class: 'prose', 'aria-label': label, role: 'textbox', 'aria-multiline': 'true' },
      handleClick(_view, pos, event) {
        const opened = peekAt(editor, overlay, pos)
        const peek = overlay.get()
        if (!opened) {
          if (peek?.type === 'peek') overlay.set(null)
          return false
        }
        const entry = peek?.type === 'peek' && latest.current.entries.find((item) => item.id === peek.entryId)
        if (entry && (event.ctrlKey || event.metaKey)) {
          latest.current.onEntry(entry)
          return true
        }
        return false
      },
      handleDOMEvents: {
        mousemove(_view, event) {
          hover.move(editor, event)
          return false
        },
        mouseleave() {
          hover.leave()
          return false
        }
      },
      handleKeyDown(_view, event) {
        // Yazmaya dönünce önizleme kapanır.
        if (['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) return false
        hover.keep()
        if (overlay.get()?.type === 'peek') overlay.set(null)
        return false
      }
    },
    onUpdate: ({ editor }) => latest.current.onChange(editor.state.doc)
  })
  return { editor, overlay, hover }
}

/** İmleç bağdaysa önizlemesini, seçim varsa onu bağlamak için arama açar. İkisi de değilse @ yazılmış gibi davranır. */
function startLink(editor: Editor, overlay: OverlayStore): void {
  const { from, to, empty, $from } = editor.state.selection
  if (!empty) {
    overlay.set({ type: 'picker', range: { from, to }, rect: rectAt(editor, { from, to }) })
    return
  }
  if (peekAt(editor, overlay, from)) return
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, ' ')
  editor.view.focus()
  editor.commands.insertContent(before && !/\s$/.test(before) ? ' @' : '@')
}

/** Kaydı çıkışta beklenecek kayıt yapar ve Ctrl+S'e bağlar. */
export function useAutosave<T>(autosave: Autosave<T>): void {
  useEffect(() => setActiveAutosave(autosave), [autosave])
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void autosave.flush().catch(() => undefined)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [autosave])
}

/** commands.focus() bir kare bekler; o arada yazılan harfler önceki alanda kalır. */
export function focusStart(editor: Editor): void {
  editor.commands.setTextSelection(0)
  editor.view.focus()
}

const wordsIn = (doc: Node) => countWords(doc.textBetween(0, doc.content.size, '\n', '\n'))

/** Yazının altında, köşede: kelime sayısı ve tahmini okuma süresi */
export function ProseStats({ editor }: { editor: Editor }) {
  const count = useEditorState({ editor, selector: ({ editor }) => wordsIn(editor.state.doc) })
  return <footer className="desk-foot">{words(count)}{count > 0 && `, ${readingTime(count)}`}</footer>
}

export function SaveLabel({ state }: { state: SaveState }) {
  const label = { saved: 'Kaydedildi', saving: 'Kaydediliyor', error: 'Kaydedilmedi' }[state.kind]
  return <span className="save-state">{label}</span>
}

export function DeskError({ state, other }: { state: SaveState; other: string | null }) {
  if (state.kind !== 'error' && !other) return null
  return (
    <p className="desk-error" role="alert">
      {state.kind === 'error'
        ? `Kaydedilemedi: ${state.message} Yazın ekranda duruyor, yeniden deneniyor.`
        : other}
    </p>
  )
}

export function Toolbar({ editor, overlay }: { editor: Editor; overlay: OverlayStore }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      heading: editor.isActive('heading', { level: 2 }),
      dropCap: hasDropCap(editor),
      quote: editor.isActive('blockquote')
    })
  })
  const tools = [
    { label: 'Kalın', className: 'tool-bold', pressed: active.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: 'İtalik', className: 'tool-italic', pressed: active.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: 'Başlık', pressed: active.heading, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: 'Baş harf', pressed: active.dropCap, run: () => toggleDropCap(editor) },
    { label: 'Alıntı', pressed: active.quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    { label: 'Sahne arası', run: () => editor.chain().focus().setHorizontalRule().run() },
    { label: 'Bağ', run: () => startLink(editor, overlay) }
  ]
  return (
    <div className="toolbar" role="group" aria-label="Biçim">
      {tools.map((tool) => (
        <button
          key={tool.label}
          className={`tool ${tool.className ?? ''}`}
          aria-pressed={tool.pressed}
          onMouseDown={(e) => e.preventDefault()}
          onClick={tool.run}
        >
          {tool.label}
        </button>
      ))}
    </div>
  )
}
