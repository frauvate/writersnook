import { useEffect, useState, type FormEvent } from 'react'
import type { NoteTarget, ReplaceInput, ReplacePage, ReplacePreview, ReplaceResult, ReplaceRules } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { flushActive } from '../editor/autosave'
import { kinds } from '../entries'
import { plural, UNTITLED_CHAPTER } from '../format'
import { Dialog } from './Dialog'

/** Pencerenin açılırken dolu gelen alanları */
export interface ReplaceStart extends Partial<ReplaceRules> {
  onDone?: () => void
}

interface Props {
  projectId: string
  /** Açık sayfa */
  page: NoteTarget | null
  start: ReplaceStart
  /** Metinler değişti, açık sayfa yeniden kurulmalı. */
  onChanged: () => Promise<void>
  onClose: () => void
}

const pageKey = ({ kind, id }: ReplacePage) => `${kind} ${id}`

function nameOf({ title, kind, targetKind }: ReplacePage): string {
  const page = targetKind ?? kind
  if (title || page === 'story' || page === 'note') return title
  return page === 'chapter' ? UNTITLED_CHAPTER : kinds[page].untitled
}
const kindOf = ({ kind }: ReplacePage) =>
  kind === 'chapter' ? 'Chapter' : kind === 'story' ? 'Story' : kind === 'note' ? 'Note' : kinds[kind].singular

/** Projenin bütün metinlerinde değiştirme. Önce her yer gösterilir, yalnızca işaretli olanlar değişir. */
export function ReplaceDialog({ projectId, page, start, onChanged, onClose }: Props) {
  const [rules, setRules] = useState<ReplaceRules>({ find: '', replacement: '', matchCase: false, wholeWord: false, ...start })
  const [onlyPage, setOnlyPage] = useState(false)
  // Önizleme, hangi alanlarla yapıldığıyla birlikte tutulur: yazarken eskisiyle değiştirilmesin.
  const [found, setFound] = useState<{ input: ReplaceInput; preview: ReplacePreview } | null>(null)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const [result, setResult] = useState<ReplaceResult | null>(null)
  const [undone, setUndone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { find, replacement, matchCase, wholeWord } = rules

  useEffect(() => {
    setFound(null)
    setSkipped(new Set())
    if (!find.trim()) return
    let stale = false
    const timer = setTimeout(async () => {
      const input = { projectId, page: onlyPage ? page : null, find, replacement, matchCase, wholeWord }
      try {
        await flushActive()
        const preview = await unwrap(api.replace.preview(input))
        if (stale) return
        setFound({ input, preview })
        setError(null)
      } catch (cause) {
        if (!stale) setError(errorMessage(cause))
      }
    }, 200)
    return () => {
      stale = true
      clearTimeout(timer)
    }
    // `page` pencere açıkken değişmez, nesnesi her çizimde yenidir.
  }, [projectId, onlyPage, find, replacement, matchCase, wholeWord])

  const pages = found?.preview.pages ?? []
  const key = (item: ReplacePage, index: number) => `${pageKey(item)} ${index}`
  const chosen = pages.map((item) => item.matches.flatMap((_, index) => (skipped.has(key(item, index)) ? [] : [index])))
  const count = chosen.reduce((sum, indexes) => sum + indexes.length, 0)

  function toggle(keys: string[], on: boolean) {
    const next = new Set(skipped)
    for (const item of keys) if (on) next.delete(item); else next.add(item)
    setSkipped(next)
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!found || count === 0 || busy) return
    void run(async () => {
      // Kaydedilemeyen yazı varken değiştirilmez.
      await flushActive()
      const choices = pages.map(({ kind, id, matches }, i) => ({ kind, id, count: matches.length, indexes: chosen[i]! }))
      const done = await unwrap(api.replace.apply(found.input, choices))
      // Açık editörde hâlâ eski metin var: başka her şeyden önce yenilenir.
      await onChanged()
      setResult(done)
      start.onDone?.()
    })
  }

  if (result) {
    return (
      <Dialog key="done" title={undone ? 'Undone' : 'Replaced'} onClose={onClose}>
        <p role="status">
          {undone
            ? 'Everything is back to how it was.'
            : `${result.matches === 1 ? '1 match' : `${result.matches.toLocaleString('en')} matches`} replaced on ${plural(result.pages, 'page')}. Chapters also keep their earlier text in History.`}
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          {!undone && (
            <button
              className="button"
              disabled={busy}
              onClick={() => run(async () => {
                await unwrap(api.replace.undo())
                await onChanged()
                setUndone(true)
              })}
            >
              Undo
            </button>
          )}
          <button className="button button-primary" autoFocus onClick={onClose}>Close</button>
        </div>
      </Dialog>
    )
  }

  const total = found?.preview.total ?? 0
  const tooMany = total > 0 && pages.length === 0
  return (
    <Dialog key="form" title="Replace" className="replace-dialog" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="replace-fields">
          <label>
            Find
            <input value={find} autoFocus={!start.replacement} onChange={(e) => setRules({ ...rules, find: e.target.value })} />
          </label>
          <label>
            Replace with
            <input value={replacement} autoFocus={!!start.replacement} onChange={(e) => setRules({ ...rules, replacement: e.target.value })} />
          </label>
        </div>
        <div className="replace-options">
          <label className="check">
            <input type="checkbox" checked={wholeWord} onChange={(e) => setRules({ ...rules, wholeWord: e.target.checked })} />
            Whole words only
          </label>
          <label className="check">
            <input type="checkbox" checked={matchCase} onChange={(e) => setRules({ ...rules, matchCase: e.target.checked })} />
            Match upper and lower case
          </label>
          {page && (
            <label className="check">
              <input type="checkbox" checked={onlyPage} onChange={(e) => setOnlyPage(e.target.checked)} />
              Only the open page
            </label>
          )}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="muted search-count" role="status">
          {found && (
            total === 0 ? 'No matches found.'
            : tooMany ? `${total.toLocaleString('en')} matches are too many to review. Try a longer text.`
            : `${count} of ${total} selected.${found.preview.endings > 0 ? ' Turkish endings after an apostrophe stay as they are, so check that they fit.' : ''}`
          )}
        </p>
        {pages.length > 0 && (
          <ul className="replace-pages">
            {pages.map((item, i) => {
              const keys = item.matches.map((_, index) => key(item, index))
              const on = chosen[i]!.length
              return (
                <li key={pageKey(item)}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={on === keys.length}
                      ref={(box) => { if (box) box.indeterminate = on > 0 && on < keys.length }}
                      onChange={(e) => toggle(keys, e.target.checked)}
                    />
                    <span>
                      {nameOf(item)}
                      <span className="muted choice-note">{[kindOf(item), item.storyTitle].filter(Boolean).join(', ')}</span>
                    </span>
                  </label>
                  <ul>
                    {item.matches.map((match, index) => (
                      <li key={index}>
                        <label className="check replace-match">
                          <input type="checkbox" checked={!skipped.has(keys[index]!)} onChange={(e) => toggle([keys[index]!], e.target.checked)} />
                          <span>{match.before}<del>{match.match}</del>{match.result && <> <ins>{match.result}</ins></>}{match.after}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
        )}
        <div className="actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={busy || count === 0}>
            {count === 0 ? 'Replace' : `Replace ${count}`}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
