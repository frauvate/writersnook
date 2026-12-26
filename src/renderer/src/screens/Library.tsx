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
              New project
            </button>
          )}
        </div>
      </header>

      {error && <LoadError message={`Projects could not be loaded: ${error}`} onRetry={reload} />}

      {coverError && <p className="error cover-error" role="alert">{coverError}</p>}

      {projects?.length === 0 && !error && (
        <section className="empty">
          <h2>Your library is empty</h2>
          <p>
            Each project is its own world: its stories, characters, places and wiki live
            together.
          </p>
          <button className="button button-primary" onClick={() => setOpen({ kind: 'create' })}>
            Create your first project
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
                  aria-label={`Edit: ${project.title}`}
                  onClick={() => setOpen({ kind: 'edit', project })}
                >
                  Edit
                </button>
                <button className="link" aria-label={`Cover: ${project.title}`} onClick={() => editCover(project)}>
                  Cover
                </button>
                <button
                  className="link"
                  aria-label={`Delete: ${project.title}`}
                  onClick={() => setOpen({ kind: 'delete', project })}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open?.kind === 'create' && (
        <EntryForm
          heading="New project"
          submitLabel="Create project"
          descriptionLabel="Short description"
          onClose={close}
          onSubmit={(input) => unwrap(api.projects.create(input)).then(reload)}
        />
      )}
      {open?.kind === 'edit' && (
        <EntryForm
          heading="Edit project"
          submitLabel="Save"
          descriptionLabel="Short description"
          initial={open.project}
          onClose={close}
          onSubmit={(input) => unwrap(api.projects.update(open.project.id, input)).then(reload)}
        />
      )}
      {open?.kind === 'cover' && (
        <PictureDialog
          heading={open.project.image ? 'Edit cover' : 'Add cover'}
          saveLabel="Save cover"
          removeLabel="Remove cover"
          shape={shapes.cover}
          picture={open.picture}
          removable={open.project.image !== null}
          onSave={(picture) => unwrap(api.projects.setImage(open.project.id, picture)).then(reload)}
          onClose={close}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDelete
          heading="Delete project"
          title={open.project.title}
          onClose={close}
          onConfirm={() => unwrap(api.projects.remove(open.project.id)).then(reload)}
        />
      )}
    </main>
  )
}

/** Kapağa büyük yazıyla sığmayan ad */
const isLong = (title: string) => title.length > 24 || title.split(/\s+/).some((word) => word.length > 10)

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
    <button className="volume-button" title={title} onClick={onOpen}>
      <span className="volume">
        <Initial className="volume-initial" title={title} />
        <span className="volume-title" data-long={isLong(title) || undefined}>{title}</span>
      </span>
      {image && <span className="muted">Cover file not found</span>}
    </button>
  )
}
