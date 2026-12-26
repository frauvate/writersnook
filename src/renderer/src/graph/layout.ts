import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'
import type { Graph } from './model'

export interface Point {
  x: number
  y: number
}
export type Positions = Record<string, Point>

interface Body extends SimulationNodeDatum {
  id: string
  radius: number
}

interface Link {
  source: string
  target: string
  long: boolean
}

/** Yerleşim tek seferde hesaplanır ve aynı veride hep aynı çıkar. `pinned` elle taşınanlardır. */
export function layout(graph: Graph, pinned: Positions): Positions {
  const bodies: Body[] = graph.nodes.map(({ id, kind }) => {
    const pin = pinned[id]
    return { id, radius: kind === 'character' || kind === 'location' ? 72 : 56, ...(pin && { x: pin.x, y: pin.y, fx: pin.x, fy: pin.y }) }
  })
  // İlişkinin adı çizginin üzerine yazılır, yer bırakılır.
  const links = graph.edges.map(({ a, b, kind }): Link => ({ source: a, target: b, long: kind === 'relation' }))
  forceSimulation(bodies)
    .force('link', forceLink<Body, Link>(links).id((body) => body.id).distance(({ long }) => (long ? 230 : 170)))
    .force('charge', forceManyBody().strength(-700).distanceMax(900))
    .force('collide', forceCollide<Body>((body) => body.radius))
    .force('x', forceX(0).strength(0.06))
    .force('y', forceY(0).strength(0.09))
    .stop()
    .tick(300)
  return Object.fromEntries(bodies.map(({ id, x, y }) => [id, { x: x ?? 0, y: y ?? 0 }]))
}

const key = (projectId: string) => `graph:${projectId}`

export function loadPinned(projectId: string): Positions {
  try {
    return JSON.parse(localStorage.getItem(key(projectId)) ?? '{}') as Positions
  } catch {
    // Yalnızca yerleşim tercihi; bozuksa baştan dizilir.
    return {}
  }
}

export const savePinned = (projectId: string, pinned: Positions): void =>
  localStorage.setItem(key(projectId), JSON.stringify(pinned))

export interface Camera extends Point {
  scale: number
}

const MIN_SCALE = 0.15
const MAX_SCALE = 2

/** Ekrandaki `at` noktası yerinde kalarak yakınlaşır. */
export function zoomAt(camera: Camera, at: Point, factor: number): Camera {
  const scale = Math.max(MIN_SCALE, Math.min(camera.scale * factor, MAX_SCALE))
  const ratio = scale / camera.scale
  return { scale, x: at.x - (at.x - camera.x) * ratio, y: at.y - (at.y - camera.y) * ratio }
}

/** Verilen noktaların hepsini ekrana sığdırır. */
export function fit(points: Point[], width: number, height: number, maxScale = 1.2): Camera {
  if (points.length === 0) return { x: width / 2, y: height / 2, scale: 1 }
  const margin = 80
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)]
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const scale = Math.max(MIN_SCALE, Math.min(width / (right - left + 2 * margin), height / (bottom - top + 2 * margin), maxScale))
  return { scale, x: width / 2 - ((left + right) / 2) * scale, y: height / 2 - ((top + bottom) / 2) * scale }
}
