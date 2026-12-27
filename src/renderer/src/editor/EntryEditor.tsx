import type { Node } from '@tiptap/pm/model'
import { EditorContent } from '@tiptap/react'
import { useId, useRef, useState } from 'react'
import type { Result } from '../../../shared/api'
import type { DocNode, Entry, EntrySummary, Mentions, Picture, Story } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { Banner } from '../components/Banner'
import { ConfirmDelete } from '../components/EntryDialogs'
import { ExportDialog } from '../components/ExportDialog'
import { Icon } from '../components/Icon'
import { PictureDialog } from '../components/PictureDialog'
import { Portrait } from '../components/Portrait'
import { Topbar } from '../components/Topbar'
import { kinds, titleOf, withDescendants } from '../entries'
import { UNTITLED_CHAPTER } from '../format'
import type { Focus } from '../nav'
import { NotesPanel, NotesToggle } from '../notes/NotesPanel'
import { useNotes } from '../notes/useNotes'
import { pickPicture, shapes } from '../pictures'
import { Autosave, flushActive, type SaveState } from './autosave'
import { EntryOverlay } from './EntryOverlay'
import { offerRename } from './rename-offer'
import { DeskError, focusStart, ProseStats, SaveLabel, Toolbar, useAutosave, useProse } from './prose'
import { Relations } from './Relations'

interface Props {
  entry: Entry
  entries: EntrySummary[]
  mentions: Mentions
  stories: Story[]
  back: { label: string; go: () => void }
  onEntry: (entry: EntrySummary) => void
  onChapter: (story: Story, chapterId: string) => void
  onDeleted: () => void
  focus: Focus | undefined
}

type Fields = { title: string; tagline: string; category: string }
type Draft = Fields & { doc: Node }

export function EntryEditor({ entry, entries, mentions, stories, back, onEntry, onChapter, onDeleted, focus }: Props) {
  const siblings = entries.filter((other) => other.kind === entry.kind)
  const others = entries.filter((other) => other.id !== entry.id)
  const text = kinds[entry.kind]
  const listId = useId()
  const [fields, setFields] = useState<Fields>({ title: entry.title, tagline: entry.tagline, category: entry.category })
  const latest = useRef(fields)
  /** Metinlerde geçen adı: değişince her yerde değiştirmek önerilir. */
  const knownAs = useRef(entry.title)
  // Metin dışındaki bağlar (görsel, üst sayfa, hikayeler) hemen kaydedilir.
  const [links, setLinks] = useState<EntrySummary>(entry)
  const storyIds = useRef(entry.storyIds)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [cropping, setCropping] = useState<Picture | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [state, setState] = useState<SaveState>({ kind: 'saved' })
  const [autosave] = useState(
    () =>
      new Autosave<Draft>(async ({ doc, ...rest }) => {
        await unwrap(api.entries.save(entry.id, { ...rest, content: doc.toJSON() as DocNode }))
      }, setState)
  )

  const { editor, overlay, hover } = useProse({
    content: entry.content,
    label: 'Page text',
    autofocus: false,
    entries: others,
    onEntry,
    onChange: (doc) => autosave.change({ ...latest.current, doc })
  })
  useAutosave(autosave)
  const notes = useNotes({ kind: 'entry', id: entry.id }, editor, focus?.noteId)

  function change(part: Partial<Fields>) {
    latest.current = { ...latest.current, ...part }
    setFields(latest.current)
    autosave.change({ ...latest.current, doc: editor.state.doc })
  }

  function leaveTitle() {
    const from = knownAs.current
    const to = latest.current.title.trim()
    if (!to || to === from) return
    knownAs.current = to
    if (from) void offerRename({ projectId: entry.projectId, entryId: entry.id, kind: entry.kind, from, to })
  }

  /** Mekan görseli yataydır, yan sütun yerine adın üstünde geniş durur. */
  const wide = entry.kind === 'location'
  const imageLabel = links.image ? 'Edit image' : 'Add image'
  async function editImage() {
    try {
      setCropping(links.image ?? (await pickPicture()))
      setLinkError(null)
    } catch (cause) {
      setLinkError(errorMessage(cause))
    }
  }

  async function saveImage(picture: Picture | null) {
    const { image } = await unwrap(api.entries.setImage(entry.id, picture))
    setLinks((current) => ({ ...current, image }))
  }

  async function link(action: Promise<Result<EntrySummary>>) {
    try {
      const { parentId } = await unwrap(action)
      setLinks((current) => ({ ...current, parentId }))
      setLinkError(null)
    } catch (cause) {
      setLinkError(errorMessage(cause))
    }
  }

  /** Seçim hemen görünür; art arda tıklamalar birbirini ezmesin diye son liste ref'te tutulur. */
  async function toggleStory(id: string, checked: boolean) {
    const others = storyIds.current.filter((other) => other !== id)
    const show = (ids: string[]) => {
      storyIds.current = ids
      setLinks((current) => ({ ...current, storyIds: ids }))
    }
    show(checked ? [...others, id] : others)
    try {
      await unwrap(api.entries.setStories(entry.id, storyIds.current))
      setLinkError(null)
    } catch (cause) {
      const rest = storyIds.current.filter((other) => other !== id)
      show(checked ? rest : [...rest, id])
      setLinkError(errorMessage(cause))
    }
  }

  const shown = { ...links, title: fields.title }
  const blocked = withDescendants(entry.id, siblings)
  const children = siblings.filter((other) => other.parentId === entry.id)
  const parent = siblings.find((other) => other.id === links.parentId)
  const categories = new Set([...text.categories, ...siblings.map((other) => other.category).filter(Boolean)])

  return (
    <main className="desk">
      <Topbar>
        <Toolbar editor={editor} overlay={overlay} onNote={notes.add} />
        <div className="desk-meta">
          <NotesToggle notes={notes} />
          <button className="link" onClick={() => setExporting(true)}>Export</button>
          <button className="link" onClick={() => setDeleting(true)}>Delete</button>
          <SaveLabel state={state} />
        </div>
      </Topbar>
      <DeskError state={state} other={linkError ?? notes.error} />

      <div className="desk-scroll">
        <div className="entry">
          <article className="entry-body">
            <button className="link" onClick={back.go}><Icon name="back" />{back.label}</button>
            {wide && <Banner picture={links.image} label={imageLabel} onEdit={editImage} />}
            <textarea
              className="page-title entry-title"
              rows={1}
              aria-label="Name"
              placeholder={text.untitled}
              value={fields.title}
              autoFocus={!entry.title}
              onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
              onBlur={leaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  focusStart(editor)
                }
              }}
            />
            <textarea
              className="entry-tagline"
              rows={1}
              aria-label="Short description"
              placeholder={text.tagline}
              value={fields.tagline}
              onChange={(e) => change({ tagline: e.target.value.replace(/\n/g, ' ') })}
            />
            <EditorContent editor={editor} className="page-body" />
            <EntryOverlay editor={editor} overlay={overlay} hover={hover} entries={others} onEntry={onEntry} />
          </article>

          <aside className="entry-side" aria-label="Details">
            {!wide && (
              <div className="side-picture">
                <button className="portrait-button" aria-label={imageLabel} title={imageLabel} onClick={editImage}>
                  <Portrait entry={shown} />
                </button>
                {/* Aynı işi yapan görünür yazı; ekran okuyucu yukarıdaki düğmeyi okur. */}
                <button className="link" tabIndex={-1} aria-hidden="true" onClick={editImage}>{imageLabel}</button>
              </div>
            )}

            <label className="field">
              {text.category}
              <input list={listId} value={fields.category} placeholder="Choose or type" onChange={(e) => change({ category: e.target.value })} />
              <datalist id={listId}>
                {[...categories].map((category) => <option key={category} value={category} />)}
              </datalist>
            </label>

            {text.parent && (
              <div className="field">
                <label className="field">
                  {text.parent}
                  <select value={links.parentId ?? ''} onChange={(e) => link(api.entries.setParent(entry.id, e.target.value || null))}>
                    <option value="">None</option>
                    {siblings.filter((other) => !blocked.has(other.id)).map((other) => (
                      <option key={other.id} value={other.id}>{titleOf(other)}</option>
                    ))}
                  </select>
                </label>
                {parent && <button className="link" onClick={() => onEntry(parent)}>Open {titleOf(parent)}</button>}
              </div>
            )}

            {children.length > 0 && (
              <div className="field">
                <h2>{entry.kind === 'location' ? 'Places inside' : 'Subpages'}</h2>
                {children.map((child) => (
                  <button key={child.id} className="link" onClick={() => onEntry(child)}>{titleOf(child)}</button>
                ))}
              </div>
            )}

            {entry.kind !== 'wiki' && <Relations entry={shown} entries={entries} onEntry={onEntry} />}

            {mentions.chapters.length > 0 && (
              <div className="field">
                <h2>Chapters that mention this</h2>
                {stories.map((story) => {
                  const chapters = mentions.chapters.filter((chapter) => chapter.storyId === story.id)
                  return chapters.length > 0 && (
                    <div key={story.id} className="mention-group">
                      <span>{story.title}</span>
                      {chapters.map((chapter) => (
                        <button key={chapter.id} className="link" onClick={() => onChapter(story, chapter.id)}>
                          {chapter.title || UNTITLED_CHAPTER}
                        </button>
                      ))}
                    </div>
                  )
                })}
              </div>
            )}

            {mentions.entries.length > 0 && (
              <div className="field">
                <h2>Pages that mention this</h2>
                {mentions.entries.map((source) => {
                  const target = entries.find((other) => other.id === source.id)
                  return target && (
                    <button key={source.id} className="link" onClick={() => onEntry(target)}>{titleOf(target)}</button>
                  )
                })}
              </div>
            )}

            {stories.length > 0 && (
              <fieldset className="field">
                <legend>Appears in stories</legend>
                {stories.map((story) => {
                  const mentioned = links.mentionedStoryIds.includes(story.id)
                  return (
                  <label key={story.id} className="check">
                    <input
                      type="checkbox"
                      checked={mentioned || links.storyIds.includes(story.id)}
                      disabled={mentioned}
                      onChange={(e) => toggleStory(story.id, e.target.checked)}
                    />
                    <span>{story.title}{mentioned && <span className="muted"> (mentioned in the text)</span>}</span>
                  </label>
                  )
                })}
              </fieldset>
            )}
          </aside>
        </div>
      </div>
      <ProseStats editor={editor} query={focus?.find} />
      <div className="desk-side"><NotesPanel notes={notes} /></div>
      {exporting && <ExportDialog source={{ kind: 'entry', id: entry.id }} onClose={() => setExporting(false)} />}

      {cropping && (
        <PictureDialog
          heading={imageLabel}
          saveLabel="Save image"
          removeLabel="Remove image"
          shape={shapes[entry.kind]}
          picture={cropping}
          removable={links.image !== null}
          onSave={saveImage}
          onClose={() => setCropping(null)}
        />
      )}
      {deleting && (
        <ConfirmDelete
          heading={text.remove}
          title={titleOf(shown)}
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await flushActive()
            await unwrap(api.entries.remove(entry.id))
            onDeleted()
          }}
        />
      )}
    </main>
  )
}
