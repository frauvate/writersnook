import { useCallback, useMemo, useState } from 'react'
import type { EntrySummary, Project, Story } from '../../../shared/types'
import { api, useLoad } from '../api'
import { LoadError } from '../components/LoadError'
import { PictureImage } from '../components/PictureImage'
import { Topbar } from '../components/Topbar'
import { kinds } from '../entries'
import { GraphCanvas } from '../graph/GraphCanvas'
import { layout, loadPinned, savePinned, type Point, type Positions } from '../graph/layout'
import { buildGraph, neighbours, visibleIds, type Graph, type GraphNode, type NodeKind } from '../graph/model'

interface Props {
  project: Project
  onEntry: (entry: EntrySummary) => void
  onChapter: (story: Story, chapterId: string) => void
}

const filters: { kind: NodeKind; label: string }[] = [
  { kind: 'character', label: kinds.character.plural },
  { kind: 'location', label: kinds.location.plural },
  { kind: 'wiki', label: kinds.wiki.plural },
  { kind: 'chapter', label: 'Chapters' }
]

export function GraphView({ project, onEntry, onChapter }: Props) {
  const entries = useLoad(useCallback(() => api.entries.list(project.id), [project.id]))
  const stories = useLoad(useCallback(() => api.stories.list(project.id), [project.id]))
  const links = useLoad(useCallback(() => api.graph.get(project.id), [project.id]))
  const error = entries.error ?? stories.error ?? links.error
  const graph = useMemo(() => entries.data && links.data && buildGraph(entries.data, links.data), [entries.data, links.data])

  if (error) {
    return (
      <main className="workspace">
        <LoadError message={error} onRetry={() => [entries, stories, links].forEach((item) => void item.reload())} />
      </main>
    )
  }
  if (!graph || !stories.data) return <main className="workspace" aria-busy="true" />
  if (graph.nodes.length === 0) {
    return (
      <main className="workspace">
        <h1>Graph</h1>
        <p className="muted summary">
          Characters, places and chapters appear here as you add them. The lines between them come from @ links in your text and relationships on their pages.
        </p>
      </main>
    )
  }
  return <GraphPage graph={graph} stories={stories.data} project={project} onEntry={onEntry} onChapter={onChapter} />
}

function GraphPage({ graph, stories, project, onEntry, onChapter }: Props & { graph: Graph; stories: Story[] }) {
  const [pinned, setPinned] = useState<Positions>(() => loadPinned(project.id))
  const [arranged, setArranged] = useState<Positions>(() => layout(graph, pinned))
  const [hidden, setHidden] = useState<ReadonlySet<NodeKind>>(new Set())
  const [storyId, setStoryId] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const positions = useMemo(() => ({ ...arranged, ...pinned }), [arranged, pinned])
  const visible = useMemo(() => visibleIds(graph.nodes, { hidden, storyId }), [graph, hidden, storyId])
  const byId = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph])
  const node = selected && visible.has(selected) ? byId.get(selected) : undefined

  const move = useCallback((id: string, point: Point) => {
    setPinned((current) => {
      const next = { ...current, [id]: point }
      savePinned(project.id, next)
      return next
    })
  }, [project.id])

  function open(id: string) {
    const target = byId.get(id)
    if (!target) return
    if (target.kind !== 'chapter') return onEntry(target.entry)
    const story = stories.find((item) => item.id === target.chapter.storyId)
    if (story) onChapter(story, id)
  }

  function toggle(kind: NodeKind) {
    const next = new Set(hidden)
    if (!next.delete(kind)) next.add(kind)
    setHidden(next)
  }

  function rearrange() {
    savePinned(project.id, {})
    setPinned({})
    setArranged(layout(graph, {}))
  }

  return (
    <main className="graph" aria-label="Graph">
      <Topbar>
        <div className="toolbar graph-filters" role="group" aria-label="Shown items">
          {filters.map(({ kind, label }) => (
            <button key={kind} className="tool" aria-pressed={!hidden.has(kind)} onClick={() => toggle(kind)}>{label}</button>
          ))}
        </div>
        <div className="desk-meta">
          {stories.length > 1 && (
            <select aria-label="Story" value={storyId ?? ''} onChange={(event) => setStoryId(event.target.value || null)}>
              <option value="">All stories</option>
              {stories.map((story) => <option key={story.id} value={story.id}>{story.title}</option>)}
            </select>
          )}
          {Object.keys(pinned).length > 0 && <button className="link" onClick={rearrange}>Rearrange</button>}
        </div>
      </Topbar>

      <div className="graph-stage">
        <GraphCanvas
          graph={graph}
          positions={positions}
          visible={visible}
          selected={node ? node.id : null}
          onSelect={setSelected}
          onOpen={open}
          onMove={move}
        />
        {visible.size === 0 && <p className="graph-hint">Nothing to show for this selection.</p>}
        {visible.size > 0 && graph.edges.length === 0 && (
          <p className="graph-hint">No links yet. Lines appear when you type @ in your text or add a relationship on a character's page.</p>
        )}
      </div>
      {node && <NodePanel key={node.id} node={node} graph={graph} visible={visible} onSelect={setSelected} onOpen={() => open(node.id)} />}
    </main>
  )
}

function NodePanel({ node, graph, visible, onSelect, onOpen }: {
  node: GraphNode
  graph: Graph
  visible: ReadonlySet<string>
  onSelect: (id: string | null) => void
  onOpen: () => void
}) {
  const [failed, setFailed] = useState(false)
  const links = neighbours(graph, node.id, visible)
  const image = node.kind === 'chapter' ? null : node.entry.image

  return (
    <aside className="graph-panel" aria-label={node.title}>
      {image && !failed && (
        <div className="peek-image" data-kind={node.kind}><PictureImage picture={image} onError={() => setFailed(true)} /></div>
      )}
      <div className="peek-text">
        <h2 className="peek-title">{node.title}</h2>
        {node.kind !== 'chapter' && node.entry.tagline && <span className="peek-tagline">{node.entry.tagline}</span>}
        <span className="muted">{node.kind === 'chapter' ? node.chapter.storyTitle : kinds[node.kind].singular}</span>
        <div className="row-actions">
          <button className="link" onClick={onOpen}>{node.kind === 'chapter' ? 'Open chapter' : 'Open page'}</button>
          <button className="link" onClick={() => onSelect(null)}>Close</button>
        </div>
        {links.length > 0 && (
          <ul className="graph-links">
            {links.map(({ node: other, notes }) => (
              <li key={other.id}>
                <button className="link relation-name" onClick={() => onSelect(other.id)}>{other.title}</button>
                <span className="muted">{notes.join(', ')}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}
