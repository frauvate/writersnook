import type { EntryKind, EntrySummary, GraphChapter, GraphData } from '../../../shared/types'
import { kinds, titleOf } from '../entries'
import { UNTITLED_CHAPTER } from '../format'

export type NodeKind = EntryKind | 'chapter'
export type GraphNode = { id: string; title: string } & (
  | { kind: EntryKind; entry: EntrySummary }
  | { kind: 'chapter'; chapter: GraphChapter }
)

export interface GraphEdge {
  a: string
  b: string
  /** Aynı ikili arasında birden çok bağ varsa en güçlüsü çizilir. */
  kind: 'relation' | 'parent' | 'mention'
  /** a'nın gözünden b nedir */
  fromA: string[]
  fromB: string[]
}

export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export function buildGraph(entries: EntrySummary[], data: GraphData): Graph {
  const nodes: GraphNode[] = [
    ...entries.map((entry) => ({ id: entry.id, title: titleOf(entry), kind: entry.kind, entry })),
    ...data.chapters.map((chapter) => ({
      id: chapter.id, title: chapter.title || UNTITLED_CHAPTER, kind: 'chapter' as const, chapter
    }))
  ]
  const known = new Map(nodes.map((node) => [node.id, node]))
  const edges = new Map<string, GraphEdge>()

  function connect(kind: GraphEdge['kind'], from: string, to: string, seenFrom: string, seenTo: string) {
    if (!known.has(from) || !known.has(to) || from === to) return
    const [a, b] = from < to ? [from, to] : [to, from]
    const key = `${a} ${b}`
    const edge = edges.get(key) ?? { a, b, kind, fromA: [], fromB: [] }
    edges.set(key, edge)
    // Güçlü bağ zaten varsa "metinde geçiyor" ayrıca söylenmez.
    if (kind === 'mention' && edge.kind !== 'mention') return
    const [ours, theirs] = a === from ? [edge.fromA, edge.fromB] : [edge.fromB, edge.fromA]
    if (!ours.includes(seenFrom)) ours.push(seenFrom)
    if (!theirs.includes(seenTo)) theirs.push(seenTo)
  }

  for (const { source, target, targetLabel, sourceLabel } of data.relations) {
    connect('relation', source, target, targetLabel, sourceLabel)
  }
  for (const entry of entries) {
    if (entry.parentId) {
      connect('parent', entry.id, entry.parentId, kinds[entry.kind].parent ?? '', entry.kind === 'location' ? 'Place inside' : 'Subpage')
    }
  }
  for (const { source, target } of data.mentions) {
    connect('mention', source, target, known.get(source)?.kind === 'chapter' ? 'Mentioned in this chapter' : 'Mentioned on this page', 'Mentions this')
  }
  return { nodes, edges: [...edges.values()] }
}

export interface Filter {
  hidden: ReadonlySet<NodeKind>
  storyId: string | null
}

export function visibleIds(nodes: GraphNode[], { hidden, storyId }: Filter): Set<string> {
  const inStory = (node: GraphNode) =>
    storyId === null ||
    (node.kind === 'chapter'
      ? node.chapter.storyId === storyId
      : node.entry.storyIds.includes(storyId) || node.entry.mentionedStoryIds.includes(storyId))
  return new Set(nodes.filter((node) => !hidden.has(node.kind) && inStory(node)).map((node) => node.id))
}

export interface Neighbour {
  node: GraphNode
  notes: string[]
}

export function neighbours(graph: Graph, id: string, visible: ReadonlySet<string>): Neighbour[] {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]))
  return graph.edges.flatMap((edge) => {
    const other = edge.a === id ? edge.b : edge.b === id ? edge.a : null
    const node = other && visible.has(other) ? byId.get(other) : undefined
    return node ? [{ node, notes: edge.a === id ? edge.fromA : edge.fromB }] : []
  })
}

export function withNeighbours(graph: Graph, id: string): Set<string> {
  const ids = new Set([id])
  for (const { a, b } of graph.edges) {
    if (a === id) ids.add(b)
    if (b === id) ids.add(a)
  }
  return ids
}
