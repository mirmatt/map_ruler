import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { centroid, dist, polygonArea, polylineLength } from '../lib/geometry'
import { formatArea, formatLength, formatNumber } from '../lib/units'
import { DRAFT_COLOR, SCALE_COLOR } from '../lib/colors'

const MIN_ZOOM = 0.02
const MAX_ZOOM = 40
const DRAG_THRESHOLD = 4 // screen px before a press becomes a pan
const SNAP_RADIUS = 10 // screen px for snapping to first/last point

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const toPointsAttr = (pts) => pts.map((p) => `${p.x},${p.y}`).join(' ')

export default function Viewer({
  image,
  tool,
  draft,
  measurements,
  scale,
  pendingScale,
  unit,
  hoveredId,
  onPoint,
  onFinish,
}) {
  const containerRef = useRef(null)
  const drag = useRef(null)
  const [view, setView] = useState({ x: 0, y: 0, z: 1 })
  const [cursor, setCursor] = useState(null)
  const [panning, setPanning] = useState(false)

  const fit = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    const z = Math.min(width / image.width, height / image.height) * 0.95
    setView({ z, x: (width - image.width * z) / 2, y: (height - image.height * z) / 2 })
  }, [image])

  useLayoutEffect(() => {
    fit()
  }, [fit])

  const zoomAt = useCallback((factor, mx, my) => {
    setView((v) => {
      const z = clamp(v.z * factor, MIN_ZOOM, MAX_ZOOM)
      const k = z / v.z
      return { z, x: mx - (mx - v.x) * k, y: my - (my - v.y) * k }
    })
  }, [])

  // Wheel needs a non-passive listener so we can preventDefault page scroll.
  useEffect(() => {
    const el = containerRef.current
    const onWheel = (e) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoomAt(Math.exp(clamp(-delta, -200, 200) * 0.0015), e.clientX - rect.left, e.clientY - rect.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const zoomCenter = (factor) => {
    const { width, height } = containerRef.current.getBoundingClientRect()
    zoomAt(factor, width / 2, height / 2)
  }

  const toImage = (e) => {
    const rect = containerRef.current.getBoundingClientRect()
    return {
      x: clamp((e.clientX - rect.left - view.x) / view.z, 0, image.width),
      y: clamp((e.clientY - rect.top - view.y) / view.z, 0, image.height),
    }
  }

  const onPointerDown = (e) => {
    if (e.button === 2) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      sx: e.clientX,
      sy: e.clientY,
      vx: view.x,
      vy: view.y,
      button: e.button,
      moved: tool === 'pan' || e.button === 1,
    }
    if (drag.current.moved) setPanning(true)
  }

  const onPointerMove = (e) => {
    setCursor(toImage(e))
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.sx
    const dy = e.clientY - d.sy
    if (!d.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      d.moved = true
      setPanning(true)
    }
    if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }))
  }

  const onPointerUp = (e) => {
    const d = drag.current
    drag.current = null
    setPanning(false)
    if (!d || d.moved || d.button !== 0 || tool === 'pan') return
    const p = toImage(e)
    const snap = SNAP_RADIUS / view.z
    onPoint(p, {
      nearFirst: draft.length >= 3 && dist(p, draft[0]) < snap,
      nearLast: draft.length >= 1 && dist(p, draft[draft.length - 1]) < snap,
    })
  }

  const z = view.z
  const cursorStyle = panning ? 'grabbing' : tool === 'pan' ? 'grab' : 'crosshair'

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-none overflow-hidden select-none"
      style={{ cursor: cursorStyle }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null
        setPanning(false)
      }}
      onPointerLeave={() => setCursor(null)}
      onContextMenu={(e) => {
        e.preventDefault()
        onFinish()
      }}
    >
      <div
        className="absolute top-0 left-0"
        style={{
          width: image.width,
          height: image.height,
          transform: `translate(${view.x}px, ${view.y}px) scale(${z})`,
          transformOrigin: '0 0',
        }}
      >
        <img
          src={image.url}
          alt={image.name}
          draggable={false}
          className="block max-w-none shadow-2xl"
          style={{ width: image.width, height: image.height }}
        />
        <svg
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={image.width}
          height={image.height}
          viewBox={`0 0 ${image.width} ${image.height}`}
        >
          {scale && !pendingScale && (
            <ScaleLine points={scale.points} z={z} label={`${formatNumber(scale.realLength)} ${scale.unit}`} />
          )}
          {pendingScale && <ScaleLine points={pendingScale} z={z} label="?" />}

          {measurements.map((m) => (
            <MeasurementShape
              key={m.id}
              m={m}
              z={z}
              scale={scale}
              unit={unit}
              highlighted={m.id === hoveredId}
            />
          ))}

          <DraftShape tool={tool} draft={draft} cursor={cursor} z={z} scale={scale} unit={unit} />
        </svg>
      </div>

      <div
        className="absolute right-3 bottom-3 flex items-center gap-1 rounded-lg bg-white/95 p-1 text-sm shadow-lg"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        style={{ cursor: 'default' }}
      >
        <ZoomButton onClick={() => zoomCenter(1 / 1.25)} title="Zoom out">−</ZoomButton>
        <span className="w-14 text-center text-slate-600 tabular-nums">{Math.round(z * 100)}%</span>
        <ZoomButton onClick={() => zoomCenter(1.25)} title="Zoom in">+</ZoomButton>
        <ZoomButton onClick={fit} title="Fit image to view" wide>
          Fit
        </ZoomButton>
      </div>
    </div>
  )
}

function ZoomButton({ children, wide, ...props }) {
  return (
    <button
      type="button"
      className={`h-8 rounded-md font-medium text-slate-700 hover:bg-slate-100 ${wide ? 'px-3' : 'w-8'}`}
      {...props}
    >
      {children}
    </button>
  )
}

function Label({ x, y, z, children }) {
  return (
    <text
      x={x}
      y={y}
      fontSize={13 / z}
      fontWeight={600}
      fill="#fff"
      stroke="rgba(15,23,42,0.9)"
      strokeWidth={3.5 / z}
      strokeLinejoin="round"
      paintOrder="stroke"
      textAnchor="middle"
      dominantBaseline="middle"
    >
      {children}
    </text>
  )
}

function Dot({ p, z, color, r = 4 }) {
  return <circle cx={p.x} cy={p.y} r={r / z} fill={color} stroke="#fff" strokeWidth={1.5 / z} />
}

/** Line with a dark halo so it stays visible on any background. */
function Stroke({ as: Tag = 'polyline', points, color, width = 2.5, dash, fill = 'none', fillOpacity }) {
  const common = {
    points: toPointsAttr(points),
    vectorEffect: 'non-scaling-stroke',
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
  }
  return (
    <>
      <Tag {...common} fill="none" stroke="rgba(15,23,42,0.55)" strokeWidth={width + 2.5} />
      <Tag
        {...common}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dash}
      />
    </>
  )
}

function ScaleLine({ points, z, label }) {
  const [a, b] = points
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  return (
    <g>
      <Stroke points={points} color={SCALE_COLOR} dash="8 5" />
      <Dot p={a} z={z} color={SCALE_COLOR} />
      <Dot p={b} z={z} color={SCALE_COLOR} />
      <Label x={mid.x} y={mid.y - 14 / z} z={z}>
        {label}
      </Label>
    </g>
  )
}

function MeasurementShape({ m, z, scale, unit, highlighted }) {
  const width = highlighted ? 4.5 : 2.5
  if (m.type === 'distance') {
    const last = m.points[m.points.length - 1]
    return (
      <g>
        <Stroke points={m.points} color={m.color} width={width} />
        {m.points.map((p, i) => (
          <Dot key={i} p={p} z={z} color={m.color} />
        ))}
        <Label x={last.x} y={last.y - 16 / z} z={z}>
          {formatLength(polylineLength(m.points), scale, unit)}
        </Label>
      </g>
    )
  }
  const c = centroid(m.points)
  return (
    <g>
      <Stroke
        as="polygon"
        points={m.points}
        color={m.color}
        width={width}
        fill={m.color}
        fillOpacity={highlighted ? 0.35 : 0.2}
      />
      {m.points.map((p, i) => (
        <Dot key={i} p={p} z={z} color={m.color} r={3} />
      ))}
      <Label x={c.x} y={c.y} z={z}>
        {formatArea(polygonArea(m.points), scale, unit)}
      </Label>
    </g>
  )
}

function DraftShape({ tool, draft, cursor, z, scale, unit }) {
  if (draft.length === 0 || tool === 'pan') return null
  const pts = cursor ? [...draft, cursor] : draft
  const color = tool === 'scale' ? SCALE_COLOR : DRAFT_COLOR
  const snapFirst =
    tool === 'area' && cursor && draft.length >= 3 && dist(cursor, draft[0]) < SNAP_RADIUS / z

  let label = null
  if (tool === 'scale') label = `${formatNumber(polylineLength(pts))} px`
  else if (tool === 'distance') label = formatLength(polylineLength(pts), scale, unit)
  else if (tool === 'area' && pts.length >= 3) label = formatArea(polygonArea(snapFirst ? draft : pts), scale, unit)

  const tip = pts[pts.length - 1]
  return (
    <g>
      {tool === 'area' && pts.length >= 3 ? (
        <Stroke as="polygon" points={snapFirst ? draft : pts} color={color} fill={color} fillOpacity={0.2} dash="6 4" />
      ) : (
        <Stroke points={pts} color={color} dash="6 4" />
      )}
      {draft.map((p, i) => (
        <Dot key={i} p={p} z={z} color={color} r={i === 0 && snapFirst ? 7 : 4} />
      ))}
      {label && (
        <Label x={tip.x} y={tip.y - 18 / z} z={z}>
          {label}
        </Label>
      )}
    </g>
  )
}
