import { useState } from 'react'
import type { Picture, Project } from '../../../shared/types'
import { api, errorMessage, unwrap, useLoad } from '../api'
import { ConfirmDelete, EntryForm } from '../components/EntryDialogs'
import { Initial } from '../components/Initial'
import { LoadError } from '../components/LoadError'
import { PictureDialog } from '../components/PictureDialog'
import { PictureImage } from '../components/PictureImage'
import { pickPicture, shapes } from '../pictures'

type Open = { kind: 'create' } | { kind: 'edit' | 'delete'; project: Project } | { kind: 'cover'; project: Project; picture: Picture } | null

interface Props {
  onOpen: (project: Project) => void
}

export function Library({ onOpen }: Props) {
  const { data: projects, error, reload } = useLoad(api.projects.list)
  const [open, setOpen] = useState<Open>(null)
  const [coverError, setCoverError] = useState<string | null>(null)
  const close = () => setOpen(null)

  async function editCover(project: Project) {
    try {
      const picture = project.image ?? (await pickPicture())
      if (picture) setOpen({ kind: 'cover', project, picture })
      setCoverError(null)
    } catch (cause) {
      setCoverError(errorMessage(cause))
    }
  }

  return (
    <main className="library">
      <header className="library-header">
        <h1 className="wordmark">WritersNook</h1>
        <div className="header-actions">
          {!!projects?.length && (
            <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
              Yeni proje
            </button>
          )}
        </div>
      </header>

      {error && <LoadError message={`Projeler okunamadı: ${error}`} onRetry={reload} />}

      {coverError && <p className="error cover-error" role="alert">{coverError}</p>}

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
              <Volume project={project} onOpen={() => onOpen(project)} />
              {project.description && <p className="volume-description">{project.description}</p>}
              <div className="volume-actions">
                <button
                  className="link"
                  aria-label={`Düzenle: ${project.title}`}
                  onClick={() => setOpen({ kind: 'edit', project })}
                >
                  Düzenle
                </button>
                <button className="link" aria-label={`Kapak: ${project.title}`} onClick={() => editCover(project)}>
                  Kapak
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
      {open?.kind === 'cover' && (
        <PictureDialog
          heading={open.project.image ? 'Kapağı düzenle' : 'Kapak ekle'}
          saveLabel="Kapağı kaydet"
          removeLabel="Kapağı kaldır"
          shape={shapes.cover}
          picture={open.picture}
          removable={open.project.image !== null}
          onSave={(picture) => unwrap(api.projects.setImage(open.project.id, picture)).then(reload)}
          onClose={close}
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

/** Görsel varsa kapağı kaplar ve ad altına iner; yoksa bez cilt gösterilir. */
function Volume({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const [failed, setFailed] = useState<string | null>(null)
  const { image, title } = project
  if (image && failed !== image.name) {
    return (
      <button className="volume-button" onClick={onOpen}>
        <span className="volume volume-picture">
          <PictureImage picture={image} onError={() => setFailed(image.name)} />
        </span>
        <span className="volume-caption">{title}</span>
      </button>
    )
  }
  return (
    <button className="volume-button" onClick={onOpen}>
      <span className="volume">
        <Initial className="volume-initial" title={title} />
        <span className="volume-title">{title}</span>
      </span>
      {image && <span className="muted">Kapak dosyası bulunamadı</span>}
    </button>
  )
}
