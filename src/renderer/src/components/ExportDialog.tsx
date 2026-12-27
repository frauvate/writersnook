import { useState, type FormEvent } from 'react'
import type { ChapterSummary, ExportFormat, ExportInput, ExportResult, NoteTarget } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { flushActive } from '../editor/autosave'
import { roman, UNTITLED_CHAPTER } from '../format'
import { Dialog } from './Dialog'

const formats: { value: ExportFormat; label: string; note: string }[] = [
  { value: 'docx', label: 'Word', note: 'To keep editing or send to someone' },
  { value: 'pdf', label: 'PDF', note: 'To read and print, typeset like a book' },
  { value: 'md', label: 'Markdown', note: 'Plain text for other writing apps' }
]

interface Props {
  source: NoteTarget
  /** Hikayede hangi bölümlerin aktarılacağı seçilir. */
  chapters?: ChapterSummary[]
  onClose: () => void
}

export function ExportDialog({ source, chapters, onClose }: Props) {
  const [format, setFormat] = useState<ExportFormat>('docx')
  const [pageSize, setPageSize] = useState<ExportInput['pageSize']>('A4')
  const [pictures, setPictures] = useState(true)
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set(chapters?.map((chapter) => chapter.id)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ExportResult | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await flushActive()
      const chapterIds = chapters && { chapterIds: [...chosen] }
      setResult(await unwrap(api.exporter.run({ source, format, pageSize, pictures, ...chapterIds })))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  function toggle(id: string) {
    const next = new Set(chosen)
    if (!next.delete(id)) next.add(id)
    setChosen(next)
  }

  if (result) {
    return (
      <Dialog title="Exported" onClose={onClose}>
        <p className="export-path">{result.path}</p>
        {result.missingPictures > 0 && (
          <p className="error" role="alert">{result.missingPictures} image files could not be opened and were left out.</p>
        )}
        <div className="actions">
          <button type="button" className="button" onClick={() => void api.exporter.reveal()}>Show in folder</button>
          <button type="button" className="button button-primary" autoFocus onClick={onClose}>Close</button>
        </div>
      </Dialog>
    )
  }

  const all = chapters && chosen.size === chapters.length
  return (
    <Dialog title="Export" onClose={onClose}>
      <form onSubmit={submit}>
        <fieldset className="choices">
          <legend>File type</legend>
          {formats.map(({ value, label, note }) => (
            <label key={value} className="check">
              <input type="radio" name="format" checked={format === value} onChange={() => setFormat(value)} />
              <span>{label}<span className="muted choice-note">{note}</span></span>
            </label>
          ))}
        </fieldset>
        {chapters && (
          <fieldset className="choices">
            <legend>Chapters</legend>
            <button type="button" className="link" onClick={() => setChosen(new Set(all ? [] : chapters.map((chapter) => chapter.id)))}>
              {all ? 'Select none' : 'Select all'}
            </button>
            <div className="choice-list">
              {chapters.map((chapter, index) => (
                <label key={chapter.id} className="check">
                  <input type="checkbox" checked={chosen.has(chapter.id)} onChange={() => toggle(chapter.id)} />
                  <span>{roman(index + 1)}. {chapter.title || UNTITLED_CHAPTER}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {format !== 'md' && <label>
          Page size
          <select value={pageSize} onChange={(event) => setPageSize(event.target.value as ExportInput['pageSize'])}>
            <option value="A4">A4</option>
            <option value="A5">A5, book size</option>
          </select>
        </label>}
        <label className="check">
          <input type="checkbox" checked={pictures} onChange={(event) => setPictures(event.target.checked)} />
          <span>
            Include images
            {format === 'md' && <span className="muted choice-note">Saved in a folder next to the file</span>}
          </span>
        </label>
        <p className="muted choice-note">Your margin notes are not included.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={busy || chosen.size === 0 && !!chapters}>
            {busy ? 'Preparing' : 'Choose location and export'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
