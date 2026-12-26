import { EditorContent, useEditorState, type Editor } from '@tiptap/react'
import type { Node } from '@tiptap/pm/model'
import { useRef, useState } from 'react'
import { countWords } from '../../../shared/text'
import type { Chapter, ChapterStatus, ChapterSummary, DocNode } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { statusLabels, words } from '../format'
import { Autosave, type SaveState } from './autosave'
import { DeskError, focusStart, SaveLabel, Toolbar, useAutosave, useProse } from './prose'

interface Props {
  chapter: Chapter
  numeral: string
  onSummary: (summary: ChapterSummary) => void
}

/** `doc` değişmez bir nesnedir; JSON'a ancak kaydederken çevrilir. */
type Draft = { title: string; doc: Node }

const wordsIn = (doc: Node) => countWords(doc.textBetween(0, doc.content.size, '\n', '\n'))

export function ChapterEditor({ chapter, numeral, onSummary }: Props) {
  const [title, setTitle] = useState(chapter.title)
  const [status, setStatus] = useState(chapter.status)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [state, setState] = useState<SaveState>({ kind: 'saved' })
  const titleRef = useRef(chapter.title)
  const [autosave] = useState(
    () =>
      new Autosave<Draft>(async (draft) => {
        const content = draft.doc.toJSON() as DocNode
        onSummary(await unwrap(api.chapters.save(chapter.id, { title: draft.title, content })))
      }, setState)
  )

  const editor = useProse({
    content: chapter.content,
    label: 'Bölüm metni',
    autofocus: !!chapter.title,
    onChange: (doc) => autosave.change({ title: titleRef.current, doc })
  })
  useAutosave(autosave)

  function changeTitle(value: string) {
    const next = value.replace(/\n/g, ' ')
    titleRef.current = next
    setTitle(next)
    autosave.change({ title: next, doc: editor.state.doc })
  }

  async function changeStatus(next: ChapterStatus) {
    try {
      onSummary(await unwrap(api.chapters.setStatus(chapter.id, next)))
      setStatus(next)
      setStatusError(null)
    } catch (cause) {
      setStatusError(`Durum değiştirilemedi: ${errorMessage(cause)}`)
    }
  }

  return (
    <main className="desk">
      <div className="desk-bar">
        <Toolbar editor={editor} />
        <div className="desk-meta">
          <WordCount editor={editor} />
          <select aria-label="Bölüm durumu" value={status} onChange={(e) => changeStatus(e.target.value as ChapterStatus)}>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <SaveLabel state={state} />
        </div>
      </div>

      <DeskError state={state} other={statusError} />

      <div className="desk-scroll">
        <article className="page">
          <span className="page-numeral" aria-hidden="true">{numeral.toLowerCase()}</span>
          <textarea
            className="page-title"
            rows={1}
            aria-label="Bölüm adı"
            placeholder="Bölümün adı"
            value={title}
            autoFocus={!chapter.title}
            onChange={(e) => changeTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                focusStart(editor)
              }
            }}
          />
          <EditorContent editor={editor} className="page-body" />
        </article>
      </div>
    </main>
  )
}

function WordCount({ editor }: { editor: Editor }) {
  const count = useEditorState({ editor, selector: ({ editor }) => wordsIn(editor.state.doc) })
  return <span className="word-count">{words(count)}</span>
}
