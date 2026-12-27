import { EditorContent } from '@tiptap/react'
import type { Node } from '@tiptap/pm/model'
import { useRef, useState } from 'react'
import type { Chapter, ChapterStatus, DocNode, EntrySummary, Picture } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { Banner } from '../components/Banner'
import { ExportDialog } from '../components/ExportDialog'
import { Icon } from '../components/Icon'
import { PictureDialog } from '../components/PictureDialog'
import { Topbar } from '../components/Topbar'
import { statusLabels } from '../format'
import type { Focus } from '../nav'
import { NotesPanel, NotesToggle } from '../notes/NotesPanel'
import { useNotes } from '../notes/useNotes'
import { pickPicture, shapes } from '../pictures'
import { Autosave, flushActive, type SaveState } from './autosave'
import { EntryOverlay } from './EntryOverlay'
import { FocusExit, useFocusMode } from './focus-mode'
import { HistoryDialog } from './HistoryDialog'
import { DeskError, focusStart, ProseStats, SaveLabel, Toolbar, useAutosave, useProse } from './prose'
import { SidePage, useSidePage } from './SidePage'

interface Props {
  projectId: string
  chapter: Chapter
  numeral: string
  entries: EntrySummary[]
  onEntry: (entry: EntrySummary) => void
  /** Bölüm eski bir sürümüne döndü, yeniden yüklenmeli. */
  onRestored: () => Promise<void>
  focus: Focus | undefined
}

/** `doc` değişmez bir nesnedir; JSON'a ancak kaydederken çevrilir. */
type Draft = { title: string; doc: Node }

export function ChapterEditor({ projectId, chapter, numeral, entries, onEntry, onRestored, focus }: Props) {
  const [title, setTitle] = useState(chapter.title)
  const [status, setStatus] = useState(chapter.status)
  const [image, setImage] = useState(chapter.image)
  const [cropping, setCropping] = useState<Picture | null>(null)
  const [otherError, setOtherError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [history, setHistory] = useState(false)
  const [state, setState] = useState<SaveState>({ kind: 'saved' })
  const titleRef = useRef(chapter.title)
  const [autosave] = useState(
    () =>
      new Autosave<Draft>(async (draft) => {
        const content = draft.doc.toJSON() as DocNode
        await unwrap(api.chapters.save(chapter.id, { title: draft.title, content }))
      }, setState)
  )

  const { editor, overlay, hover } = useProse({
    content: chapter.content,
    label: 'Chapter text',
    autofocus: !!chapter.title && !focus,
    entries,
    onEntry,
    onChange: (doc) => autosave.change({ title: titleRef.current, doc })
  })
  useAutosave(autosave)
  const notes = useNotes({ kind: 'chapter', id: chapter.id }, editor, focus?.noteId)
  const focusMode = useFocusMode(editor, overlay)
  const side = useSidePage(projectId)

  function changeTitle(value: string) {
    const next = value.replace(/\n/g, ' ')
    titleRef.current = next
    setTitle(next)
    autosave.change({ title: next, doc: editor.state.doc })
  }

  const imageLabel = image ? 'Edit image' : 'Add image'
  async function editImage() {
    try {
      setCropping(image ?? (await pickPicture()))
      setOtherError(null)
    } catch (cause) {
      setOtherError(errorMessage(cause))
    }
  }

  /** Kaydedilemeyen yazı varken sürüme dönülmez; hatayı üstteki şerit gösterir. */
  async function openHistory() {
    try {
      await flushActive()
      setHistory(true)
    } catch {
      return
    }
  }

  async function changeStatus(next: ChapterStatus) {
    try {
      await unwrap(api.chapters.setStatus(chapter.id, next))
      setStatus(next)
      setOtherError(null)
    } catch (cause) {
      setOtherError(`Status could not be changed: ${errorMessage(cause)}`)
    }
  }

  return (
    <main className="desk">
      <Topbar>
        <Toolbar editor={editor} overlay={overlay} onNote={notes.add} />
        <div className="desk-meta">
          <NotesToggle notes={notes} />
          <button className="link" onClick={openHistory}>History</button>
          <button className="link" onClick={() => setExporting(true)}>Export</button>
          <select aria-label="Chapter status" value={status} onChange={(e) => changeStatus(e.target.value as ChapterStatus)}>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <SaveLabel state={state} />
          {/* Basmak odağı metinden almaz. */}
          <div className="pane-toggles" onMouseDown={(e) => e.preventDefault()}>
            <button className="icon-button" aria-label="Focus mode" title="Focus mode (F11)" onClick={() => focusMode.setOn(true)}>
              <Icon name="focus" />
            </button>
            <button
              className="icon-button"
              aria-label="Side page"
              title="Side page (Ctrl+3)"
              aria-expanded={side.open}
              onClick={() => side.setOpen(!side.open)}
            >
              <Icon name="side" />
            </button>
          </div>
        </div>
      </Topbar>

      <DeskError state={state} other={otherError ?? notes.error} />

      <div className="desk-scroll">
        <article className="page">
          <Banner picture={image} label={imageLabel} onEdit={editImage} />
          <span className="page-numeral" aria-hidden="true">{numeral.toLowerCase()}</span>
          <textarea
            className="page-title"
            rows={1}
            aria-label="Chapter title"
            placeholder="Chapter title"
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
          <EntryOverlay editor={editor} overlay={overlay} hover={hover} entries={entries} onEntry={onEntry} onBeside={(entry) => side.show(entry.id)} />
        </article>
      </div>
      <ProseStats editor={editor} query={focus?.find} />
      <div className="desk-side">
        {side.open && <SidePage page={side} entries={entries} onOpen={onEntry} />}
        <NotesPanel notes={notes} />
      </div>
      {focusMode.on && <FocusExit onExit={() => focusMode.setOn(false)} />}
      {history && <HistoryDialog chapterId={chapter.id} onClose={() => setHistory(false)} onRestored={onRestored} />}
      {exporting && <ExportDialog source={{ kind: 'chapter', id: chapter.id }} onClose={() => setExporting(false)} />}
      {cropping && (
        <PictureDialog
          heading={imageLabel}
          saveLabel="Save image"
          removeLabel="Remove image"
          shape={shapes.chapter}
          picture={cropping}
          removable={image !== null}
          onSave={async (picture) => setImage(await unwrap(api.chapters.setImage(chapter.id, picture)))}
          onClose={() => setCropping(null)}
        />
      )}
    </main>
  )
}
