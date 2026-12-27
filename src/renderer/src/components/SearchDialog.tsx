import { useEffect, useState, type KeyboardEvent } from 'react'
import type { Project, SearchHit, SearchKind, SearchResult } from '../../../shared/types'
import { api, errorMessage, unwrap } from '../api'
import { flushActive } from '../editor/autosave'
import { kinds } from '../entries'
import { plural, UNTITLED_CHAPTER } from '../format'
import { Dialog } from './Dialog'

const labels: Record<SearchKind, string> = {
  chapter: 'Chapter',
  story: 'Story',
  note: 'Note',
  character: kinds.character.singular,
  location: kinds.location.singular,
  wiki: kinds.wiki.singular
}

function titleOf({ kind, title, target }: SearchHit): string {
  const page = target?.kind ?? kind
  if (title || page === 'story' || page === 'note') return title
  return page === 'chapter' ? UNTITLED_CHAPTER : kinds[page].untitled
}

interface Props {
  project: Project | null
  initial: string
  onQuery: (query: string) => void
  onOpen: (hit: SearchHit, query: string) => Promise<void>
  /** Yalnızca bir proje açıkken */
  onReplace?: (query: string) => void
  onClose: () => void
}

/** Bütün bölümlerde, sayfalarda ve notlarda arama */
export function SearchDialog({ project, initial, onQuery, onOpen, onReplace, onClose }: Props) {
  const [query, setQuery] = useState(initial)
  const [everywhere, setEverywhere] = useState(!project)
  const [result, setResult] = useState<SearchResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const wanted = query.trim()
  const projectId = everywhere ? null : (project?.id ?? null)

  useEffect(() => {
    if (wanted.length < 2) {
      setResult(null)
      return
    }
    let stale = false
    const timer = setTimeout(async () => {
      try {
        // Az önce yazılanlar da bulunsun. Kaydedilemezse editör zaten uyarır.
        await flushActive().catch(() => undefined)
        const found = await unwrap(api.search.query(wanted, projectId))
        if (stale) return
        setResult(found)
        setError(null)
      } catch (cause) {
        if (!stale) setError(errorMessage(cause))
      }
    }, 150)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [wanted, projectId])

  const open = (hit: SearchHit) => onOpen(hit, wanted).catch((cause) => setError(errorMessage(cause)))

  /** Oklar arama kutusu ile sonuçlar arasında gezer. */
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const stops = [...(event.currentTarget.querySelectorAll<HTMLElement>('.search-input, .hit') ?? [])]
    const next = stops[stops.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1)]
    if (!next) return
    event.preventDefault()
    next.focus()
  }

  return (
    <Dialog title="Search" className="search-dialog" onClose={onClose}>
      <form
        onKeyDown={onKeyDown}
        onSubmit={(event) => {
          event.preventDefault()
          const first = result?.hits[0]
          if (first) void open(first)
        }}
      >
        <input
          className="search-input"
          aria-label="Search for"
          placeholder="Search chapters, pages and notes"
          value={query}
          autoFocus
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setQuery(event.target.value)
            onQuery(event.target.value)
          }}
        />
        {project && (
          <div className="search-options">
            <label className="check">
              <input type="checkbox" checked={everywhere} onChange={(event) => setEverywhere(event.target.checked)} />
              Search all projects
            </label>
            {onReplace && <button type="button" className="link" title="Ctrl+H" onClick={() => onReplace(wanted)}>Replace</button>}
          </div>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <p className="muted search-count" role="status">
          {result && wanted.length >= 2 && (
            result.total === 0
              ? 'No matches found.'
              : result.total > result.hits.length
                ? `${result.total} results, showing the first ${result.hits.length}`
                : plural(result.total, 'result')
          )}
        </p>
        {!!result?.hits.length && (
          <ul className="hits">
            {result.hits.map((hit) => (
              <li key={hit.kind + hit.id}>
                <button type="button" className="hit" onClick={() => open(hit)}>
                  <span className="hit-title">{titleOf(hit)}</span>
                  <span className="muted hit-place">
                    {[labels[hit.kind], hit.kind !== 'story' && hit.storyTitle, everywhere && hit.projectTitle].filter(Boolean).join(', ')}
                    {hit.count > 1 && ` (${hit.count} matches)`}
                  </span>
                  <span className="hit-text">{hit.before}<mark>{hit.match}</mark>{hit.after}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>
    </Dialog>
  )
}
