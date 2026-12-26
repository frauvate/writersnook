import { EditorContent } from '@tiptap/react'
import type { Node } from '@tiptap/pm/model'
import { useRef, useState } from 'react'
import type { Chapter, ChapterStatus, DocNode, EntrySummary, Picture } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { Banner } from '../components/Banner'
import { PictureDialog } from '../components/PictureDialog'
import { Topbar } from '../components/Topbar'
import { statusLabels } from '../format'
import { pickPicture, shapes } from '../pictures'
import { Autosave, type SaveState } from './autosave'
import { EntryOverlay } from './EntryOverlay'
import { DeskError, focusStart, ProseStats, SaveLabel, Toolbar, useAutosave, useProse } from './prose'

interface Props {
  chapter: Chapter
  numeral: string
  entries: EntrySummary[]
  onEntry: (entry: EntrySummary) => void
}

/** `doc` değişmez bir nesnedir; JSON'a ancak kaydederken çevrilir. */
type Draft = { title: string; doc: Node }

export function ChapterEditor({ chapter, numeral, entries, onEntry }: Props) {
  const [title, setTitle] = useState(chapter.title)
  const [status, setStatus] = useState(chapter.status)
  const [image, setImage] = useState(chapter.image)
  const [cropping, setCropping] = useState<Picture | null>(null)
  const [otherError, setOtherError] = useState<string | null>(null)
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
    label: 'Bölüm metni',
    autofocus: !!chapter.title,
    entries,
    onEntry,
    onChange: (doc) => autosave.change({ title: titleRef.current, doc })
  })
  useAutosave(autosave)

  function changeTitle(value: string) {
    const next = value.replace(/\n/g, ' ')
    titleRef.current = next
    setTitle(next)
    autosave.change({ title: next, doc: editor.state.doc })
  }

  const imageLabel = image ? 'Görseli düzenle' : 'Görsel ekle'
  async function editImage() {
    try {
      setCropping(image ?? (await pickPicture()))
      setOtherError(null)
    } catch (cause) {
      setOtherError(errorMessage(cause))
    }
  }

  async function changeStatus(next: ChapterStatus) {
    try {
      await unwrap(api.chapters.setStatus(chapter.id, next))
      setStatus(next)
      setOtherError(null)
    } catch (cause) {
      setOtherError(`Durum değiştirilemedi: ${errorMessage(cause)}`)
    }
  }

  return (
    <main className="desk">
      <Topbar>
        <Toolbar editor={editor} overlay={overlay} />
        <div className="desk-meta">
          <select aria-label="Bölüm durumu" value={status} onChange={(e) => changeStatus(e.target.value as ChapterStatus)}>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <SaveLabel state={state} />
        </div>
      </Topbar>

      <DeskError state={state} other={otherError} />

      <div className="desk-scroll">
        <article className="page">
          <Banner picture={image} label={imageLabel} onEdit={editImage} />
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
          <EntryOverlay editor={editor} overlay={overlay} hover={hover} entries={entries} onEntry={onEntry} />
        </article>
      </div>
      <ProseStats editor={editor} />
      {cropping && (
        <PictureDialog
          heading={imageLabel}
          saveLabel="Görseli kaydet"
          removeLabel="Görseli kaldır"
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
