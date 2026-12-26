import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Icon } from '../components/Icon'
import { PictureImage } from '../components/PictureImage'
import { Placeholder } from '../components/Placeholder'
import { roman } from '../format'
import { fit, zoomAt, type Camera, type Point, type Positions } from './layout'
import { withNeighbours, type Graph, type GraphNode } from './model'

interface Props {
  graph: Graph
  positions: Positions
  visible: ReadonlySet<string>
  selected: string | null
  onSelect: (id: string | null) => void
  onOpen: (id: string) => void
  onMove: (id: string, point: Point) => void
}

const DRAG_THRESHOLD = 4

export function GraphCanvas({ graph, positions, visible, selected, onSelect, onOpen, onMove }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 })
  const latest = useRef({ camera, positions, visible })
  latest.current = { camera, positions, visible }
  /** Yalnızca kendiliğinden kaymada geçiş vardır; elle kaydırma anında izler. */
  const [gliding, setGliding] = useState(false)
  const pan = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  const fitAll = useCallback(() => {
    const size = box.current
    if (!size) return
    const points = Object.entries(latest.current.positions).filter(([id]) => latest.current.visible.has(id)).map(([, point]) => point)
    setGliding(false)
    setCamera(fit(points, size.clientWidth, size.clientHeight))
  }, [])
  // Süzgeç değişince kalanlar ekrana sığdırılır.
  useLayoutEffect(fitAll, [fitAll, visible])

  const zoom = (factor: number) => {
    const size = box.current
    setGliding(false)
    if (size) setCamera((current) => zoomAt(current, { x: size.clientWidth / 2, y: size.clientHeight / 2 }, factor))
  }

  useEffect(() => {
    const element = box.current
    if (!element) return
    function onWheel(event: WheelEvent) {
      event.preventDefault()
      setGliding(false)
      const { left, top } = element!.getBoundingClientRect()
      const at = { x: event.clientX - left, y: event.clientY - top }
      setCamera((current) => zoomAt(current, at, Math.exp(-event.deltaY * 0.0015)))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  /** Verilenlerden biri ekranın dışındaysa hepsini gösterecek kadar kayar, gerekirse uzaklaşır. */
  const reveal = useCallback((ids: Iterable<string>) => {
    const size = box.current
    if (!size) return
    const points = [...ids].filter((id) => latest.current.visible.has(id)).flatMap((id) => latest.current.positions[id] ?? [])
    const { clientWidth: width, clientHeight: height } = size
    const current = latest.current.camera
    const outside = points.some((point) => {
      const x = point.x * current.scale + current.x
      const y = point.y * current.scale + current.y
      return x < 60 || y < 60 || x > width - 60 || y > height - 60
    })
    if (!outside) return
    setGliding(true)
    setCamera(fit(points, width, height, current.scale))
  }, [])

  const near = useMemo(() => (selected ? withNeighbours(graph, selected) : null), [graph, selected])
  useEffect(() => {
    if (!near) return
    // Hemen kaysaydı çift tıklamanın ikincisi başka bir düğüme denk gelirdi.
    const timer = setTimeout(() => reveal(near), 350)
    return () => clearTimeout(timer)
  }, [near, reveal])

  const scaleOf = useCallback(() => latest.current.camera.scale, [])

  function onPointerMove(event: PointerEvent) {
    const start = pan.current
    if (!start) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!start.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    pan.current = { x: event.clientX, y: event.clientY, moved: true }
    setGliding(false)
    setCamera((current) => ({ ...current, x: current.x + dx, y: current.y + dy }))
  }

  return (
    <div
      ref={box}
      className="graph-canvas"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        pan.current = { x: event.clientX, y: event.clientY, moved: false }
      }}
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        if (pan.current && !pan.current.moved) onSelect(null)
        pan.current = null
      }}
      onPointerCancel={() => (pan.current = null)}
    >
      <div className="graph-world" data-gliding={gliding || undefined} style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})` }}>
        <World {...{ graph, positions, visible, selected, near, onSelect, onOpen, onMove, reveal, scaleOf }} />
      </div>
      <div className="graph-zoom" onPointerDown={(event) => event.stopPropagation()}>
        <button className="icon-button" aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1.25)}><Icon name="add" /></button>
        <button className="icon-button" aria-label="Zoom out" title="Zoom out" onClick={() => zoom(0.8)}><Icon name="remove" /></button>
        <button className="link" onClick={fitAll}>Fit</button>
      </div>
    </div>
  )
}

type WorldProps = Props & { near: ReadonlySet<string> | null; reveal: (ids: Iterable<string>) => void; scaleOf: () => number }

/** Kaydırma ve yakınlaştırma sırasında yeniden çizilmez. */
const World = memo(function World({ graph, positions, visible, selected, near, onSelect, onOpen, onMove, reveal, scaleOf }: WorldProps) {
  const edges = graph.edges.flatMap((edge) => {
    const [from, to] = [positions[edge.a], positions[edge.b]]
    if (!from || !to || !visible.has(edge.a) || !visible.has(edge.b)) return []
    return [{ ...edge, key: `${edge.a} ${edge.b}`, from, to, active: edge.a === selected || edge.b === selected }]
  })

  return (
    <>
      <svg className="graph-edges" aria-hidden="true">
        {edges.map(({ key, kind, from, to, active }) => (
          <line key={key} data-kind={kind} data-dim={(selected && !active) || undefined} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
        ))}
      </svg>
      {graph.nodes.map((node) => {
        const point = positions[node.id]
        return point && visible.has(node.id) && (
          <NodeButton
            key={node.id}
            node={node}
            point={point}
            selected={node.id === selected}
            dim={near !== null && !near.has(node.id)}
            {...{ onSelect, onOpen, onMove, reveal, scaleOf }}
          />
        )
      })}
      <svg className="graph-edges" aria-hidden="true">
        {edges.filter(({ kind, active }) => active && kind === 'relation').map(({ key, a, from, to, fromA, fromB }) => (
          <text key={key} x={(from.x + to.x) / 2} y={(from.y + to.y) / 2}>{(a === selected ? fromA : fromB).join(', ')}</text>
        ))}
      </svg>
    </>
  )
})

interface NodeProps extends Pick<WorldProps, 'onSelect' | 'onOpen' | 'onMove' | 'reveal' | 'scaleOf'> {
  node: GraphNode
  point: Point
  selected: boolean
  dim: boolean
}

const NodeButton = memo(function NodeButton({ node, point, selected, dim, onSelect, onOpen, onMove, reveal, scaleOf }: NodeProps) {
  const drag = useRef<{ x: number; y: number; from: Point; moved: boolean } | null>(null)
  const dragged = useRef(false)

  return (
    <button
      className="graph-node"
      data-kind={node.kind}
      data-dim={dim || undefined}
      aria-pressed={selected}
      style={{ left: point.x, top: point.y }}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && reveal([node.id])}
      onPointerDown={(event) => {
        event.stopPropagation()
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        dragged.current = false
        drag.current = { x: event.clientX, y: event.clientY, from: point, moved: false }
      }}
      onPointerMove={(event) => {
        const start = drag.current
        if (!start) return
        const dx = event.clientX - start.x
        const dy = event.clientY - start.y
        if (!start.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
        start.moved = dragged.current = true
        onMove(node.id, { x: start.from.x + dx / scaleOf(), y: start.from.y + dy / scaleOf() })
      }}
      onPointerUp={(event) => {
        event.stopPropagation()
        drag.current = null
      }}
      onPointerCancel={() => (drag.current = null)}
      onClick={() => !dragged.current && onSelect(node.id)}
      onDoubleClick={() => onOpen(node.id)}
    >
      <NodeFace node={node} />
      <span className="graph-name">{node.title}</span>
    </button>
  )
})

function NodeFace({ node }: { node: GraphNode }) {
  const [failed, setFailed] = useState(false)
  if (node.kind === 'chapter') return <span className="graph-face">{roman(node.chapter.number)}</span>
  if (node.entry.image && !failed) {
    return <span className="graph-face"><PictureImage picture={node.entry.image} onError={() => setFailed(true)} /></span>
  }
  return <span className="graph-face"><Placeholder entry={node.entry} /></span>
}
