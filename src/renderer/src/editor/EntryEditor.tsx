import type { Node } from '@tiptap/pm/model'
import { EditorContent } from '@tiptap/react'
import { useId, useRef, useState } from 'react'
import type { Result } from '../../../shared/api'
import type { DocNode, Entry, EntrySummary, Story } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { ConfirmDelete } from '../components/EntryDialogs'
import { Icon } from '../components/Icon'
import { Portrait } from '../components/Portrait'
import { kinds, titleOf, withDescendants } from '../entries'
import { Autosave, flushActive, type SaveState } from './autosave'
import { DeskError, focusStart, SaveLabel, Toolbar, useAutosave, useProse } from './prose'

interface Props {
  entry: Entry
  siblings: EntrySummary[]
  stories: Story[]
  onOpen: (id: string | null) => void
}

type Fields = { title: string; tagline: string; category: string }
type Draft = Fields & { doc: Node }

export function EntryEditor({ entry, siblings, stories, onOpen }: Props) {
  const text = kinds[entry.kind]
  const listId = useId()
  const [fields, setFields] = useState<Fields>({ title: entry.title, tagline: entry.tagline, category: entry.category })
  const latest = useRef(fields)
  // Metin dışındaki bağlar (görsel, üst sayfa, hikayeler) hemen kaydedilir.
  const [links, setLinks] = useState<EntrySummary>(entry)
  const storyIds = useRef(entry.storyIds)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [state, setState] = useState<SaveState>({ kind: 'saved' })
  const [autosave] = useState(
    () =>
      new Autosave<Draft>(async ({ doc, ...rest }) => {
        await unwrap(api.entries.save(entry.id, { ...rest, content: doc.toJSON() as DocNode }))
      }, setState)
  )

  const editor = useProse({
    content: entry.content,
    label: 'Sayfa metni',
    autofocus: false,
    onChange: (doc) => autosave.change({ ...latest.current, doc })
  })
  useAutosave(autosave)

  function change(part: Partial<Fields>) {
    latest.current = { ...latest.current, ...part }
    setFields(latest.current)
    autosave.change({ ...latest.current, doc: editor.state.doc })
  }

  async function link(key: 'image' | 'parentId', action: Promise<Result<EntrySummary | null>>) {
    try {
      const next = await unwrap(action)
      if (next) setLinks((current) => ({ ...current, [key]: next[key] }))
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
      <div className="desk-bar">
        <Toolbar editor={editor} />
        <div className="desk-meta">
          <button className="link" onClick={() => setDeleting(true)}>Sil</button>
          <SaveLabel state={state} />
        </div>
      </div>
      <DeskError state={state} other={linkError} />

      <div className="desk-scroll">
        <div className="entry">
          <article className="entry-body">
            <button className="link" onClick={() => onOpen(null)}><Icon name="back" />{text.plural}</button>
            <textarea
              className="page-title entry-title"
              rows={1}
              aria-label="Ad"
              placeholder={text.untitled}
              value={fields.title}
              autoFocus={!entry.title}
              onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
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
              aria-label="Kısa tanım"
              placeholder={text.tagline}
              value={fields.tagline}
              onChange={(e) => change({ tagline: e.target.value.replace(/\n/g, ' ') })}
            />
            <EditorContent editor={editor} className="page-body" />
          </article>

          <aside className="entry-side" aria-label="Bilgiler">
            {(entry.kind !== 'wiki' || links.image) && <Portrait entry={shown} />}
            <div className="row-actions">
              <button className="link" onClick={() => link('image', api.images.choose(entry.id))}>
                {links.image ? 'Görseli değiştir' : 'Görsel ekle'}
              </button>
              {links.image && (
                <button className="link" onClick={() => link('image', api.images.clear(entry.id))}>Görseli kaldır</button>
              )}
            </div>

            <label className="field">
              {text.category}
              <input list={listId} value={fields.category} placeholder="Seç veya yaz" onChange={(e) => change({ category: e.target.value })} />
              <datalist id={listId}>
                {[...categories].map((category) => <option key={category} value={category} />)}
              </datalist>
            </label>

            {text.parent && (
              <div className="field">
                <label className="field">
                  {text.parent}
                  <select value={links.parentId ?? ''} onChange={(e) => link('parentId', api.entries.setParent(entry.id, e.target.value || null))}>
                    <option value="">Yok</option>
                    {siblings.filter((other) => !blocked.has(other.id)).map((other) => (
                      <option key={other.id} value={other.id}>{titleOf(other)}</option>
                    ))}
                  </select>
                </label>
                {parent && <button className="link" onClick={() => onOpen(parent.id)}>{titleOf(parent)} sayfasını aç</button>}
              </div>
            )}

            {children.length > 0 && (
              <div className="field">
                <h2>{entry.kind === 'location' ? 'İçindeki yerler' : 'Alt sayfalar'}</h2>
                {children.map((child) => (
                  <button key={child.id} className="link" onClick={() => onOpen(child.id)}>{titleOf(child)}</button>
                ))}
              </div>
            )}

            {stories.length > 0 && (
              <fieldset className="field">
                <legend>Yer aldığı hikayeler</legend>
                {stories.map((story) => (
                  <label key={story.id} className="check">
                    <input
                      type="checkbox"
                      checked={links.storyIds.includes(story.id)}
                      onChange={(e) => toggleStory(story.id, e.target.checked)}
                    />
                    {story.title}
                  </label>
                ))}
              </fieldset>
            )}
          </aside>
        </div>
      </div>

      {deleting && (
        <ConfirmDelete
          heading={text.remove}
          title={titleOf(shown)}
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await flushActive()
            await unwrap(api.entries.remove(entry.id))
            onOpen(null)
          }}
        />
      )}
    </main>
  )
}
