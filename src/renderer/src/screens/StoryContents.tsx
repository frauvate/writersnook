import { useCallback, useState } from 'react'
import type { ChapterSummary, EntryKind, EntrySummary, Story } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { EntryCard } from '../components/EntryCard'
import { ConfirmDelete } from '../components/EntryDialogs'
import { ExportDialog } from '../components/ExportDialog'
import { Icon } from '../components/Icon'
import { LoadError } from '../components/LoadError'
import { kinds, titleOf } from '../entries'
import { roman, statusLabels, UNTITLED_CHAPTER, words } from '../format'
import type { Focus } from '../nav'
import { NoteList } from '../notes/NotesPanel'
import { useNotes } from '../notes/useNotes'

interface Props {
  story: Story
  onBack: () => void
  onChapter: (id: string) => void
  onEntry: (entry: EntrySummary) => void
  focus: Focus | undefined
}

export function StoryContents({ story, onBack, onChapter, onEntry, focus }: Props) {
  const { data: chapters, error, reload, setData, setError } = useLoad(
    useCallback(() => api.chapters.list(story.id), [story.id])
  )
  const entries = useLoad(useCallback(() => api.entries.list(story.projectId), [story.projectId]))
  const linked = (kind: EntryKind) =>
    entries.data?.filter((entry) => entry.kind === kind && (entry.storyIds.includes(story.id) || entry.mentionedStoryIds.includes(story.id))) ?? []
  const notes = useNotes({ kind: 'story', id: story.id }, null, focus?.noteId)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState<ChapterSummary | null>(null)
  const [dragged, setDragged] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)

  async function create() {
    try {
      onChapter((await unwrap(api.chapters.create(story.id))).id)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function move(id: string, to: number) {
    if (!chapters) return
    const from = chapters.findIndex((chapter) => chapter.id === id)
    const next = [...chapters]
    const [moved] = next.splice(from, 1)
    if (!moved || from === to) return
    next.splice(to, 0, moved)
    setData(next)
    try {
      await unwrap(api.chapters.reorder(story.id, next.map((chapter) => chapter.id)))
    } catch (cause) {
      await reload()
      setError(errorMessage(cause))
    }
  }

  return (
    <>
      <button className="link" onClick={onBack}><Icon name="back" />Stories</button>
      <header className="page-header">
        <h1>{story.title}</h1>
        {!!chapters?.length && (
          <div className="header-actions">
            <button className="link" onClick={() => setExporting(true)}>Export</button>
            <button className="button button-primary" onClick={create}>New chapter</button>
          </div>
        )}
      </header>
      {story.description && <p className="muted summary">{story.description}</p>}

      {error && <LoadError message={error} onRetry={reload} />}

      {chapters?.length === 0 && (
        <section className="empty">
          <p>No chapters yet. Open the first one and start writing right away.</p>
          <button className="button button-primary" onClick={create}>Write the first chapter</button>
        </section>
      )}

      <ol className="contents">
        {chapters?.map((chapter, index) => {
          const title = chapter.title || UNTITLED_CHAPTER
          return (
            <li
              key={chapter.id}
              className="contents-row"
              data-dragged={dragged === chapter.id || undefined}
              data-target={target === chapter.id && dragged !== chapter.id ? (chapters.findIndex((c) => c.id === dragged) < index ? 'after' : 'before') : undefined}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                setDragged(chapter.id)
              }}
              onDragOver={(event) => {
                if (!dragged) return
                event.preventDefault()
                setTarget(chapter.id)
              }}
              onDrop={(event) => {
                event.preventDefault()
                if (dragged) void move(dragged, index)
              }}
              onDragEnd={() => {
                setDragged(null)
                setTarget(null)
              }}
            >
              <span className="numeral" aria-hidden="true">{roman(index + 1)}</span>
              <button className="contents-main" onClick={() => onChapter(chapter.id)}>
                <span className="contents-title">{title}</span>
                <span className="muted">{statusLabels[chapter.status]}, {words(chapter.wordCount)}</span>
              </button>
              <div className="row-actions">
                <button className="link" aria-label={`Move up: ${title}`} disabled={index === 0} onClick={() => move(chapter.id, index - 1)}>
                  <Icon name="up" />
                </button>
                <button className="link" aria-label={`Move down: ${title}`} disabled={index === chapters.length - 1} onClick={() => move(chapter.id, index + 1)}>
                  <Icon name="down" />
                </button>
                <button className="link" aria-label={`Delete: ${title}`} onClick={() => setDeleting(chapter)}>Delete</button>
              </div>
            </li>
          )
        })}
      </ol>

      {entries.error && <LoadError message={entries.error} onRetry={entries.reload} />}
      {(['character', 'location', 'wiki'] as const).map((kind) => {
        const items = linked(kind)
        return items.length > 0 && (
          <section key={kind} className="linked">
            <h2>{kinds[kind].plural}</h2>
            <ul className={kind === 'wiki' ? undefined : 'gallery gallery-small'} data-kind={kind}>
              {items.map((entry) => (
                <li key={entry.id}>
                  {kind === 'wiki'
                    ? <button className="link" onClick={() => onEntry(entry)}>{titleOf(entry)}</button>
                    : <EntryCard entry={entry} onOpen={() => onEntry(entry)} />}
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      <section className="linked story-notes" aria-label="Notes">
        <h2>Notes</h2>
        {notes.error && <p className="error" role="alert">{notes.error}</p>}
        <NoteList notes={notes} />
        <button className="link" onClick={notes.add}>Add note</button>
      </section>

      {exporting && chapters && (
        <ExportDialog source={{ kind: 'story', id: story.id }} chapters={chapters} onClose={() => setExporting(false)} />
      )}
      {deleting && (
        <ConfirmDelete
          heading="Delete chapter"
          title={deleting.title || UNTITLED_CHAPTER}
          onClose={() => setDeleting(null)}
          onConfirm={() => unwrap(api.chapters.remove(deleting.id)).then(reload)}
        />
      )}
    </>
  )
}
