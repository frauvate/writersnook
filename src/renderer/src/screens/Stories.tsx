import { useCallback, useState } from 'react'
import type { Project, Story } from '../../../shared/types'
import { api, unwrap, useLoad } from '../api'
import { ConfirmDelete, EntryForm } from '../components/EntryDialogs'
import { LoadError } from '../components/LoadError'
import { plural, words } from '../format'

type Open = { kind: 'create' } | { kind: 'edit' | 'delete'; story: Story } | null

export function Stories({ project, onOpen }: { project: Project; onOpen: (story: Story) => void }) {
  const { data: stories, error, reload } = useLoad(
    useCallback(() => api.stories.list(project.id), [project.id])
  )
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)

  return (
    <>
      <header className="page-header">
        <h1>Stories</h1>
        {!!stories?.length && (
          <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
            New story
          </button>
        )}
      </header>

      {error && <LoadError message={`Stories could not be loaded: ${error}`} onRetry={reload} />}

      {stories?.length === 0 && (
        <section className="empty">
          <p>This project has no stories yet. It could be a novel, a short story or the first book of a series.</p>
          <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
            Create your first story
          </button>
        </section>
      )}

      <ul className="contents">
        {stories?.map((story) => (
          <li key={story.id} className="contents-row">
            <button className="contents-main" onClick={() => onOpen(story)}>
              <span className="contents-title contents-title-large">{story.title}</span>
              {story.description && <span className="muted clamp">{story.description}</span>}
              <span className="muted">{plural(story.chapterCount, 'chapter')}, {words(story.wordCount)}</span>
            </button>
            <div className="row-actions">
              <button className="link" aria-label={`Edit: ${story.title}`} onClick={() => setOpen({ kind: 'edit', story })}>
                Edit
              </button>
              <button className="link" aria-label={`Delete: ${story.title}`} onClick={() => setOpen({ kind: 'delete', story })}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {open?.kind === 'create' && (
        <EntryForm
          heading="New story"
          submitLabel="Create story"
          descriptionLabel="Summary"
          onClose={close}
          onSubmit={(input) => unwrap(api.stories.create(project.id, input)).then(reload)}
        />
      )}
      {open?.kind === 'edit' && (
        <EntryForm
          heading="Edit story"
          submitLabel="Save"
          descriptionLabel="Summary"
          initial={open.story}
          onClose={close}
          onSubmit={(input) => unwrap(api.stories.update(open.story.id, input)).then(reload)}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDelete
          heading="Delete story"
          title={open.story.title}
          onClose={close}
          onConfirm={() => unwrap(api.stories.remove(open.story.id)).then(reload)}
        />
      )}
    </>
  )
}
