import { useCallback, useState } from 'react'
import type { Project, Story } from '../../../shared/types'
import { api, unwrap, useLoad } from '../api'
import { ConfirmDelete, EntryForm } from '../components/EntryDialogs'
import { LoadError } from '../components/LoadError'
import { words } from '../format'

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
        <h1>Hikayeler</h1>
        {!!stories?.length && (
          <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
            Yeni hikaye
          </button>
        )}
      </header>

      {error && <LoadError message={`Hikayeler okunamadı: ${error}`} onRetry={reload} />}

      {stories?.length === 0 && (
        <section className="empty">
          <p>Bu projede henüz hikaye yok. Bir roman, bir öykü veya serinin ilk kitabı olabilir.</p>
          <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
            İlk hikayeni oluştur
          </button>
        </section>
      )}

      <ul className="contents">
        {stories?.map((story) => (
          <li key={story.id} className="contents-row">
            <button className="contents-main" onClick={() => onOpen(story)}>
              <span className="contents-title contents-title-large">{story.title}</span>
              {story.description && <span className="muted clamp">{story.description}</span>}
              <span className="muted">{story.chapterCount} bölüm, {words(story.wordCount)}</span>
            </button>
            <div className="row-actions">
              <button className="link" aria-label={`Düzenle: ${story.title}`} onClick={() => setOpen({ kind: 'edit', story })}>
                Düzenle
              </button>
              <button className="link" aria-label={`Sil: ${story.title}`} onClick={() => setOpen({ kind: 'delete', story })}>
                Sil
              </button>
            </div>
          </li>
        ))}
      </ul>

      {open?.kind === 'create' && (
        <EntryForm
          heading="Yeni hikaye"
          submitLabel="Hikayeyi oluştur"
          descriptionLabel="Özet"
          onClose={close}
          onSubmit={(input) => unwrap(api.stories.create(project.id, input)).then(reload)}
        />
      )}
      {open?.kind === 'edit' && (
        <EntryForm
          heading="Hikayeyi düzenle"
          submitLabel="Kaydet"
          descriptionLabel="Özet"
          initial={open.story}
          onClose={close}
          onSubmit={(input) => unwrap(api.stories.update(open.story.id, input)).then(reload)}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDelete
          heading="Hikayeyi sil"
          title={open.story.title}
          onClose={close}
          onConfirm={() => unwrap(api.stories.remove(open.story.id)).then(reload)}
        />
      )}
    </>
  )
}
