import { useEditorState, type Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { closeFind, find, findState, step } from './find'

/** Ctrl+F ile açılır; aramadan gelindiyse sorguyla birlikte açık gelir. */
export function FindBar({ editor, query }: { editor: Editor; query?: string }) {
  const [open, setOpen] = useState(!!query)
  const [text, setText] = useState(query ?? '')
  const input = useRef<HTMLInputElement>(null)
  const { count, index } = useEditorState({
    editor,
    selector: ({ editor }) => {
      const { matches, index } = findState(editor)
      return { count: matches.length, index }
    }
  })

  useEffect(() => {
    if (!query) return
    setOpen(true)
    setText(query)
    find(editor, query, 0)
  }, [editor, query])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'f') return
      event.preventDefault()
      if (document.querySelector('dialog[open]')) return
      setOpen(true)
      requestAnimationFrame(() => input.current?.select())
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (!open) return <span />
  const close = () => {
    setOpen(false)
    closeFind(editor)
  }
  return (
    <search className="find">
      <input
        ref={input}
        aria-label="Find on this page"
        placeholder="Find on this page"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          find(editor, event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') step(editor, event.shiftKey ? -1 : 1)
          else if (event.key === 'Escape') close()
          else return
          event.preventDefault()
        }}
      />
      <span className="find-count" role="status">{text.trim() && (count ? `${index + 1} / ${count}` : 'Not found')}</span>
      <button className="icon-button" aria-label="Previous" title="Previous (Shift+Enter)" disabled={!count} onClick={() => step(editor, -1)}><Icon name="up" /></button>
      <button className="icon-button" aria-label="Next" title="Next (Enter)" disabled={!count} onClick={() => step(editor, 1)}><Icon name="down" /></button>
      <button className="icon-button" aria-label="Close find" title="Close find (Esc)" onClick={close}><Icon name="close" /></button>
    </search>
  )
}
