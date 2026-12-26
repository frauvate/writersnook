import { useState, type FormEvent } from 'react'
import type { EntryInput } from '../../../shared/types'
import { errorMessage } from '../api'
import { Dialog } from './Dialog'

interface FormProps {
  heading: string
  submitLabel: string
  descriptionLabel: string
  initial?: EntryInput
  onSubmit: (input: EntryInput) => Promise<unknown>
  onClose: () => void
}

/** Proje ve hikaye için ortak form. Başarılı kayıttan sonra kendisi kapanır. */
export function EntryForm({ heading, submitLabel, descriptionLabel, initial, onSubmit, onClose }: FormProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ title, description })
      onClose()
    } catch (cause) {
      setError(errorMessage(cause))
      setBusy(false)
    }
  }

  return (
    <Dialog title={heading} onClose={onClose}>
      <form onSubmit={submit}>
        <label>
          Name
          <input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </label>
        <label>
          {descriptionLabel}
          <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={busy}>{submitLabel}</button>
        </div>
      </form>
    </Dialog>
  )
}

interface DeleteProps {
  heading: string
  title: string
  onConfirm: () => Promise<unknown>
  onClose: () => void
}

export function ConfirmDelete({ heading, title, onConfirm, onClose }: DeleteProps) {
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    try {
      await onConfirm()
      onClose()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  return (
    <Dialog title={heading} onClose={onClose}>
      <p>“{title}” will be moved to the trash. You can restore it from there.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="button" onClick={onClose} autoFocus>Cancel</button>
        <button type="button" className="button button-primary" onClick={confirm}>{heading}</button>
      </div>
    </Dialog>
  )
}
