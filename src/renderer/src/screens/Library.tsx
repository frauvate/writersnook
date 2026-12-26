import { useState } from 'react'
import type { Project } from '../../../shared/types'
import { api, unwrap, useLoad } from '../api'
import { ConfirmDelete, EntryForm } from '../components/EntryDialogs'
import { LoadError } from '../components/LoadError'

type Open = { kind: 'create' } | { kind: 'edit' | 'delete'; project: Project } | null

interface Props {
  onOpen: (project: Project) => void
  onTrash: () => void
}

export function Library({ onOpen, onTrash }: Props) {
  const { data: projects, error, reload } = useLoad(api.projects.list)
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)

  return (
    <main className="library">
      <header className="library-header">
        <h1 className="wordmark">WritersNook</h1>
        <div className="header-actions">
          <button className="link" onClick={onTrash}>Çöp kutusu</button>
          {!!projects?.length && (
            <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
              Yeni proje
            </button>
          )}
        </div>
      </header>

      {error && <LoadError message={`Projeler okunamadı: ${error}`} onRetry={reload} />}

      {projects?.length === 0 && !error && (
        <section className="empty">
          <h2>Kitaplığın boş</h2>
          <p>
            Her proje kendi dünyasıdır: hikayeleri, karakterleri, mekanları ve wikisi bir arada
            durur.
          </p>
          <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
            İlk projeni oluştur
          </button>
        </section>
      )}

      {!!projects?.length && (
        <ul className="shelf">
          {projects.map((project) => (
            <li key={project.id}>
              <button className="volume" onClick={() => onOpen(project)}>
                <span className="volume-initial" aria-hidden="true">
                  {[...project.title][0]?.toLocaleUpperCase('tr')}
                </span>
                <span className="volume-title">{project.title}</span>
              </button>
              {project.description && <p className="volume-description">{project.description}</p>}
              <div className="volume-actions">
                <button
                  className="link"
                  aria-label={`Düzenle: ${project.title}`}
                  onClick={() => setOpen({ kind: 'edit', project })}
                >
                  Düzenle
                </button>
                <button
                  className="link"
                  aria-label={`Sil: ${project.title}`}
                  onClick={() => setOpen({ kind: 'delete', project })}
                >
                  Sil
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open?.kind === 'create' && (
        <EntryForm
          heading="Yeni proje"
          submitLabel="Projeyi oluştur"
          descriptionLabel="Kısa açıklama"
          onClose={close}
          onSubmit={(input) => unwrap(api.projects.create(input)).then(reload)}
        />
      )}
      {open?.kind === 'edit' && (
        <EntryForm
          heading="Projeyi düzenle"
          submitLabel="Kaydet"
          descriptionLabel="Kısa açıklama"
          initial={open.project}
          onClose={close}
          onSubmit={(input) => unwrap(api.projects.update(open.project.id, input)).then(reload)}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDelete
          heading="Projeyi sil"
          title={open.project.title}
          onClose={close}
          onConfirm={() => unwrap(api.projects.remove(open.project.id)).then(reload)}
        />
      )}
    </main>
  )
}
