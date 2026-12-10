import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import Viewer from './components/Viewer'
import { PALETTE } from './lib/colors'

const MIN_POINTS = { distance: 2, area: 3 }

export default function App() {
  const [image, setImage] = useState(null)
  const [tool, setToolState] = useState('distance')
  // In-progress points plus a redo stack of points removed by undo.
  const [draftState, setDraftState] = useState({ points: [], redo: [] })
  const draft = draftState.points
  const [measurements, setMeasurements] = useState([])
  const [scale, setScale] = useState(null)
  const [pendingScale, setPendingScale] = useState(null)
  const [unit, setUnit] = useState('m')
  const [hoveredId, setHoveredId] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef(null)
  const imageUrlRef = useRef(null)
  const nextId = useRef(1)
  const counters = useRef({ distance: 0, area: 0 })

  // Setting points directly (adding, clearing) invalidates the redo stack.
  const setDraft = useCallback((points) => setDraftState({ points, redo: [] }), [])
  const undoPoint = () =>
    setDraftState((s) =>
      s.points.length ? { points: s.points.slice(0, -1), redo: [...s.redo, s.points.at(-1)] } : s,
    )
  const redoPoint = () =>
    setDraftState((s) =>
      s.redo.length ? { points: [...s.points, s.redo.at(-1)], redo: s.redo.slice(0, -1) } : s,
    )

  const setTool = useCallback((t) => {
    setToolState(t)
    setDraft([])
    if (t === 'scale') setPendingScale(null)
  }, [setDraft])

  const loadFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current)
      imageUrlRef.current = url
      setImage({
        url,
        name: file.name,
        width: img.naturalWidth || 1000,
        height: img.naturalHeight || 1000,
      })
      setMeasurements([])
      setScale(null)
      setPendingScale(null)
      setDraft([])
      counters.current = { distance: 0, area: 0 }
      setToolState('scale')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      alert('Could not load that image.')
    }
    img.src = url
  }, [setDraft])

  const finishDraft = () => {
    if (!(tool in MIN_POINTS) || draft.length < MIN_POINTS[tool]) return
    const n = ++counters.current[tool]
    const id = nextId.current++
    setMeasurements((ms) => [
      ...ms,
      {
        id,
        type: tool,
        name: `${tool === 'distance' ? 'Distance' : 'Area'} ${n}`,
        points: draft,
        color: PALETTE[(id - 1) % PALETTE.length],
      },
    ])
    setDraft([])
  }

  const handlePoint = (p, { nearFirst, nearLast }) => {
    if (tool === 'scale') {
      if (pendingScale || nearLast) return
      const next = [...draft, p]
      if (next.length === 2) {
        setPendingScale(next)
        setDraft([])
      } else {
        setDraft(next)
      }
      return
    }
    if (tool === 'area' && nearFirst) return finishDraft()
    // Clicking the last point again (i.e. a double-click) finishes the shape.
    if (nearLast) return finishDraft()
    setDraft([...draft, p])
  }

  const applyScale = (s) => {
    setScale(s)
    setUnit(s.unit)
    setPendingScale(null)
    setToolState('distance')
  }

  const cancelScale = () => {
    setPendingScale(null)
    setDraft([])
  }

  // Keyboard shortcuts. useEffectEvent keeps the listener stable while seeing fresh state.
  const onKeyDown = useEffectEvent((e) => {
    if (e.target.closest?.('input, select, textarea') || e.altKey) return
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase()
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undoPoint()
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault()
        redoPoint()
      }
      return
    }
    switch (e.key) {
      case 'Escape':
        if (draft.length) setDraft([])
        else if (pendingScale) setPendingScale(null)
        break
      case 'Enter':
        finishDraft()
        break
      case 'Backspace':
      case 'Delete':
        e.preventDefault()
        undoPoint()
        break
      default: {
        if (!image) return
        const t = { v: 'pan', h: 'pan', d: 'distance', a: 'area', s: 'scale' }[e.key.toLowerCase()]
        if (t) setTool(t)
      }
    }
  })
  useEffect(() => {
    const onKey = (e) => onKeyDown(e)
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'))
      if (item) loadFile(item.getAsFile())
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('paste', onPaste)
    }
  }, [loadFile])

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xl">📏</span>
          <h1 className="text-lg font-semibold">Map Ruler</h1>
          {image && <span className="ml-2 max-w-xs truncate text-sm text-slate-500">{image.name}</span>}
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current.click()}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          {image ? 'Change image' : 'Upload image'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            loadFile(e.target.files[0])
            e.target.value = ''
          }}
        />
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar
          image={image}
          tool={tool}
          setTool={setTool}
          draft={draft}
          scale={scale}
          pendingScale={pendingScale}
          onApplyScale={applyScale}
          onCancelScale={cancelScale}
          unit={unit}
          setUnit={setUnit}
          measurements={measurements}
          onDelete={(id) => setMeasurements((ms) => ms.filter((m) => m.id !== id))}
          onClearAll={() => setMeasurements([])}
          onHover={setHoveredId}
          onFinish={finishDraft}
          onUndoPoint={undoPoint}
          onRedoPoint={redoPoint}
          canRedo={draftState.redo.length > 0}
          onCancelDraft={() => setDraft([])}
        />

        <main
          className={`relative min-w-0 flex-1 bg-slate-800 ${dragOver ? 'ring-4 ring-cyan-400 ring-inset' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            loadFile(e.dataTransfer.files[0])
          }}
        >
          {image ? (
            <Viewer
              image={image}
              tool={tool}
              draft={draft}
              measurements={measurements}
              scale={scale}
              pendingScale={pendingScale}
              unit={unit}
              hoveredId={hoveredId}
              onPoint={handlePoint}
              onFinish={finishDraft}
            />
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current.click()}
              className="absolute inset-8 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-500 text-slate-300 hover:border-slate-300 hover:text-white"
            >
              <span className="text-4xl">🗺️</span>
              <span className="text-lg font-medium">Drop an image here, paste it, or click to browse</span>
              <span className="text-sm text-slate-400">Maps, floor plans, drawings… anything with a known length</span>
            </button>
          )}
        </main>
      </div>
    </div>
  )
}
