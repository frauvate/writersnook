import type { Node } from '@tiptap/pm/model'
import { useEditor, useEditorState, type Editor } from '@tiptap/react'
import { useEffect } from 'react'
import type { DocNode } from '../../../shared/types'
import { setActiveAutosave, type Autosave, type SaveState } from './autosave'
import { extensions } from './extensions'

interface Options {
  content: DocNode
  label: string
  autofocus: boolean
  onChange: (doc: Node) => void
}

/** Bölüm ve kayıt sayfalarının ortak metin alanı. İçerik önce contentProblem() ile denetlenmeli. */
export function useProse({ content, label, autofocus, onChange }: Options): Editor {
  return useEditor({
    extensions,
    content,
    autofocus: autofocus ? 'start' : false,
    editorProps: { attributes: { class: 'prose', 'aria-label': label, role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor }) => onChange(editor.state.doc)
  })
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

export function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      heading: editor.isActive('heading', { level: 2 }),
      quote: editor.isActive('blockquote')
    })
  })
  const tools = [
    { label: 'Kalın', className: 'tool-bold', pressed: active.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: 'İtalik', className: 'tool-italic', pressed: active.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: 'Başlık', pressed: active.heading, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: 'Alıntı', pressed: active.quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    { label: 'Sahne arası', run: () => editor.chain().focus().setHorizontalRule().run() }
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
