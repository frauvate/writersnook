import { useEditorState, type Editor } from '@tiptap/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Note, NoteTarget } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { Autosave, type SaveState } from '../editor/autosave'
import { useAutosave } from '../editor/prose'
import { attachNote, noteElement, noteOrder, showNotes } from './note-mark'

const OPEN_KEY = 'notes'

/** Bir sayfanın notları. `editor` yoksa (hikaye sayfası) notlar yalnızca sayfaya aittir. */
export function useNotes({ kind, id }: NoteTarget, editor: Editor | null, focusId?: string) {
  const { data: notes, error: loadError, reload, setData } = useLoad(
    useCallback(() => api.notes.list({ kind, id }), [kind, id])
  )
  const [active, setActive] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [removed, setRemoved] = useState<Note | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpenState] = useState(() => localStorage.getItem(OPEN_KEY) !== 'closed')
  const [state, setState] = useState<SaveState>({ kind: 'saved' })
  const [dirty] = useState(() => new Map<string, string>())
  const [autosave] = useState(
    () =>
      new Autosave<Map<string, string>>(async (bodies) => {
        for (const [noteId, body] of [...bodies]) {
          await unwrap(api.notes.save(noteId, body))
          if (bodies.get(noteId) === body) bodies.delete(noteId)
        }
      }, setState)
  )
  useAutosave(autosave)

  const known = useMemo(() => new Set(notes?.map((note) => note.id)), [notes?.map((note) => note.id).join()])
  useEffect(() => {
    if (editor) showNotes(editor, { known, active })
  }, [editor, known, active])

  function setOpen(next: boolean) {
    localStorage.setItem(OPEN_KEY, next ? 'open' : 'closed')
    setOpenState(next)
  }

  /** Notun metindeki yerini gösterir. */
  const reveal = useCallback((noteId: string) => {
    setActive(noteId)
    if (editor) noteElement(editor, noteId)?.scrollIntoView({ block: 'center' })
  }, [editor])

  // Aramadan gelindi.
  const loaded = notes !== null
  useEffect(() => {
    if (!focusId || !loaded) return
    setOpenState(true)
    reveal(focusId)
  }, [focusId, loaded, reveal])

  // Metindeki vurguya tıklamak notunu açar.
  useEffect(() => {
    const dom = editor?.view.dom
    if (!dom) return
    function onClick(event: MouseEvent) {
      let element = event.target instanceof Element ? event.target.closest('[data-note-id]') : null
      while (element && !known.has(element.getAttribute('data-note-id')!)) {
        element = element.parentElement?.closest('[data-note-id]') ?? null
      }
      setActive(element?.getAttribute('data-note-id') ?? null)
      if (element) setOpenState(true)
    }
    dom.addEventListener('click', onClick)
    return () => dom.removeEventListener('click', onClick)
  }, [editor, known])

  async function attempt(action: () => Promise<unknown>) {
    try {
      await action()
      setError(null)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  /** Seçim varsa ona, yoksa bütün sayfaya not ekler. */
  const add = () => attempt(async () => {
    if (!notes) return
    const doc = editor?.state.doc
    const { from, to } = editor?.state.selection ?? { from: 0, to: 0 }
    const quote = doc && from < to ? doc.textBetween(from, to, ' ', ' ').trim() : ''
    const note = await unwrap(api.notes.create({ kind, id }, quote))
    if (editor && quote && editor.state.doc === doc) attachNote(editor, { from, to }, note.id)
    setData((current) => [...(current ?? []), note])
    setRemoved(null)
    setOpenState(true)
    setActive(note.id)
    setFresh(note.id)
  })
  const latestAdd = useRef(add)
  latestAdd.current = add
  useEffect(() => {
    if (!editor) return
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || !event.shiftKey || event.altKey || event.key.toLowerCase() !== 'm') return
      event.preventDefault()
      void latestAdd.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editor])

  function change(noteId: string, body: string) {
    setData((current) => current && current.map((note) => (note.id === noteId ? { ...note, body } : note)))
    dirty.set(noteId, body)
    autosave.change(dirty)
  }

  const remove = (note: Note) => attempt(async () => {
    await autosave.flush()
    await unwrap(api.notes.remove(note.id))
    setData((current) => current && current.filter((item) => item.id !== note.id))
    setRemoved(note.body.trim() ? note : null)
  })

  const restore = (note: Note) => attempt(async () => {
    await unwrap(api.notes.restore(note.id))
    setData((current) => [...(current ?? []), note])
    setRemoved(null)
  })

  // Metindeki sırayla, sonra sayfaya ait olanlar.
  const order = useEditorState({ editor, selector: ({ editor }) => (editor ? noteOrder(editor).join(' ') : '') }) ?? ''
  const anchored = useMemo(() => new Map(order.split(' ').map((noteId, index) => [noteId, index])), [order])
  const place = (note: Note) => anchored.get(note.id) ?? Infinity
  const sorted = [...(notes ?? [])].sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)))

  const saveError = state.kind === 'error' ? `Note could not be saved: ${state.message} Your text is still here, trying again.` : null
  return {
    notes: sorted, anchored, active, fresh, removed, loadError, reload,
    error: saveError ?? error,
    open: open && (sorted.length > 0 || removed !== null || loadError !== null),
    setOpen, setActive, reveal, add, change, remove, restore,
    leave: () => editor?.view.focus()
  }
}

export type Notes = ReturnType<typeof useNotes>
