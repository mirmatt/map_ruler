import { useState } from 'react'
import { dist, polygonArea, polygonPerimeter, polylineLength } from '../lib/geometry'
import { UNITS, formatArea, formatLength, formatNumber, parseDecimal, unitMeters } from '../lib/units'
import { SCALE_COLOR } from '../lib/colors'

const TOOLS = [
  { id: 'pan', label: 'Pan', key: 'V' },
  { id: 'distance', label: 'Distance', key: 'D' },
  { id: 'area', label: 'Area', key: 'A' },
]

const HINTS = {
  pan: 'Drag to move around, scroll to zoom.',
  scale: 'Click two points on something of known length (e.g. the map scale bar).',
  distance: 'Click to add points. Double-click, right-click or press Enter to finish.',
  area: 'Click to add corners. Click the first point, double-click, right-click or press Enter to close the shape.',
}

export default function Sidebar({
  image,
  tool,
  setTool,
  draft,
  scale,
  pendingScale,
  onApplyScale,
  onCancelScale,
  unit,
  setUnit,
  measurements,
  onDelete,
  onClearAll,
  onHover,
  onFinish,
  onUndoPoint,
  onRedoPoint,
  canRedo,
  onCancelDraft,
}) {
  const disabled = !image
  return (
    <aside className="flex w-80 shrink-0 flex-col gap-5 overflow-y-auto border-r border-slate-200 bg-white p-4 text-sm">
      <Section title="1. Scale">
        {pendingScale ? (
          <ScaleForm points={pendingScale} defaultUnit={unit} onApply={onApplyScale} onCancel={onCancelScale} />
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: scale ? SCALE_COLOR : '#cbd5e1' }} />
              {scale ? (
                <span>
                  {formatNumber(dist(...scale.points))} px = {formatNumber(scale.realLength)} {scale.unit}
                </span>
              ) : (
                <span className="text-slate-500">Not set — results shown in pixels</span>
              )}
            </div>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setTool('scale')}
              className={`mt-2 w-full rounded-md border px-3 py-2 font-medium disabled:opacity-40 ${
                tool === 'scale'
                  ? 'border-orange-500 bg-orange-50 text-orange-700'
                  : 'border-slate-300 hover:bg-slate-50'
              }`}
            >
              {scale ? 'Re-set scale' : 'Set scale'} <Kbd>S</Kbd>
            </button>
          </>
        )}
      </Section>

      <Section title="2. Measure">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={disabled}
              onClick={() => setTool(t.id)}
              className={`rounded-md px-2 py-1.5 font-medium disabled:opacity-40 ${
                tool === t.id ? 'bg-white text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label} <Kbd>{t.key}</Kbd>
            </button>
          ))}
        </div>
        {image && <p className="mt-2 text-slate-500">{HINTS[tool]}</p>}
        {(draft.length > 0 || canRedo) && tool !== 'scale' && (
          <DraftPanel
            tool={tool}
            draft={draft}
            scale={scale}
            unit={unit}
            onFinish={onFinish}
            onUndoPoint={onUndoPoint}
            onRedoPoint={onRedoPoint}
            canRedo={canRedo}
            onCancel={onCancelDraft}
          />
        )}
      </Section>

      <Section title="Units">
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2 py-2"
        >
          {UNITS.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label} ({u.id})
            </option>
          ))}
        </select>
      </Section>

      <Section
        title={`Measurements (${measurements.length})`}
        action={
          measurements.length > 0 && (
            <button type="button" onClick={onClearAll} className="text-xs text-slate-500 hover:text-red-600">
              Clear all
            </button>
          )
        }
      >
        {measurements.length === 0 ? (
          <p className="text-slate-400">No measurements yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {measurements.map((m) => (
              <li
                key={m.id}
                onMouseEnter={() => onHover(m.id)}
                onMouseLeave={() => onHover(null)}
                className="group flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-slate-50"
              >
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.color }} />
                <div className="min-w-0 flex-1">
                  <div className="text-slate-500">{m.name}</div>
                  {m.type === 'distance' ? (
                    <div className="font-semibold tabular-nums">{formatLength(polylineLength(m.points), scale, unit)}</div>
                  ) : (
                    <>
                      <div className="font-semibold tabular-nums">{formatArea(polygonArea(m.points), scale, unit)}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        Perimeter {formatLength(polygonPerimeter(m.points), scale, unit)}
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(m.id)}
                  className="rounded px-1.5 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-600"
                  title="Delete"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <div className="mt-auto border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-400">
        Scroll to zoom · drag to pan · <Kbd>Esc</Kbd> cancel · <Kbd>Ctrl+Z</Kbd> undo point · <Kbd>Ctrl+Y</Kbd> redo point · <Kbd>Enter</Kbd> finish.
        <br />
        Nothing is uploaded or saved — everything stays in this tab.
      </div>
    </aside>
  )
}

function Section({ title, action, children }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Kbd({ children }) {
  return (
    <kbd className="ml-0.5 rounded border border-slate-300 bg-slate-50 px-1 font-sans text-[10px] text-slate-500">
      {children}
    </kbd>
  )
}

function ScaleForm({ points, defaultUnit, onApply, onCancel }) {
  const [length, setLength] = useState('')
  const [unit, setUnit] = useState(defaultUnit)
  const pxLength = dist(points[0], points[1])
  const value = parseDecimal(length)
  const valid = value > 0 && pxLength > 0

  const submit = (e) => {
    e.preventDefault()
    if (!valid) return
    onApply({
      points,
      realLength: value,
      unit,
      metersPerPixel: (value * unitMeters(unit)) / pxLength,
    })
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-orange-300 bg-orange-50 p-3">
      <p className="mb-2 text-slate-700">
        The line is <strong>{formatNumber(pxLength)} px</strong> long. How long is it in reality?
      </p>
      <div className="flex gap-2">
        <input
          autoFocus
          inputMode="decimal"
          placeholder="e.g. 100"
          value={length}
          onChange={(e) => setLength(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5"
        />
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1.5"
        >
          {UNITS.map((u) => (
            <option key={u.id} value={u.id}>
              {u.id}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={!valid || pxLength === 0}
          className="flex-1 rounded-md bg-orange-500 px-3 py-1.5 font-medium text-white hover:bg-orange-600 disabled:opacity-40"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

function DraftPanel({ tool, draft, scale, unit, onFinish, onUndoPoint, onRedoPoint, canRedo, onCancel }) {
  const canFinish = tool === 'distance' ? draft.length >= 2 : draft.length >= 3
  return (
    <div className="mt-3 rounded-lg border border-cyan-300 bg-cyan-50 p-3">
      <div className="text-slate-600">
        {draft.length} point{draft.length === 1 ? '' : 's'}
        {tool === 'distance' && draft.length >= 2 && (
          <>
            {' · '}
            <strong>{formatLength(polylineLength(draft), scale, unit)}</strong>
          </>
        )}
        {tool === 'area' && draft.length >= 3 && (
          <>
            {' · '}
            <strong>{formatArea(polygonArea(draft), scale, unit)}</strong>
          </>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={onFinish}
          disabled={!canFinish}
          className="flex-1 rounded-md bg-cyan-600 px-3 py-1.5 font-medium text-white hover:bg-cyan-700 disabled:opacity-40"
        >
          Finish
        </button>
        <button
          type="button"
          onClick={onUndoPoint}
          disabled={draft.length === 0}
          title="Undo point (Ctrl+Z)"
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 hover:bg-slate-50 disabled:opacity-40"
        >
          ↶
        </button>
        <button
          type="button"
          onClick={onRedoPoint}
          disabled={!canRedo}
          title="Redo point (Ctrl+Y)"
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 hover:bg-slate-50 disabled:opacity-40"
        >
          ↷
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
