import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { DayPage, PlacedSticker, Stroke, Tool } from '../lib/store'
import { STICKERS } from '../lib/stickers'
import { Sticker } from './Sticker'

export const PAGE_W = 800
export const PAGE_H = 1040

type Mode = 'type' | 'draw' | 'sticker'
type DrawTool = Tool | 'eraser'

const INKS = ['#3b3330', '#5b4a8b', '#2f6f8f', '#3d7a52', '#c0605a', '#d88a2f', '#d46a93', '#8a6a4f']
const HIGHLIGHTS = ['#f6e27a', '#f7b8c6', '#b8e3c4', '#b9d8f2', '#d9c7f0']

type Snapshot = Pick<DayPage, 'strokes' | 'stickers'>

/**
 * A paper page you can type on, write on with the Apple Pencil, and decorate with stickers.
 * With children, the page shows a template (boxes, checklists, time slots) instead of the free text area,
 * and Pencil ink and stickers go on top of it.
 */
export function JournalPage({ page, onChange, children }: { page: DayPage; onChange: (p: DayPage) => void; children?: ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [scale, setScale] = useState(1)
  const [mode, setMode] = useState<Mode>('type')
  const [tool, setTool] = useState<DrawTool>('pen')
  const [color, setColor] = useState(INKS[0])
  const [width, setWidth] = useState(3)
  const [selected, setSelected] = useState<string | null>(null)
  const [trayOpen, setTrayOpen] = useState(false)
  const undoStack = useRef<Snapshot[]>([])
  const redoStack = useRef<Snapshot[]>([])
  const [, force] = useState(0)
  const penSeen = useRef(false)
  const live = useRef<Stroke | null>(null)
  const pageRef = useRef(page)
  pageRef.current = page

  // Fit the fixed-size page to the available width.
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(Math.min(1.4, el.clientWidth / PAGE_W)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const commit = useCallback((next: Partial<DayPage>) => {
    const cur = pageRef.current
    undoStack.current.push({ strokes: cur.strokes, stickers: cur.stickers })
    if (undoStack.current.length > 100) undoStack.current.shift()
    redoStack.current = []
    onChange({ ...cur, ...next })
    force((n) => n + 1)
  }, [onChange])

  const undo = () => {
    const prev = undoStack.current.pop()
    if (!prev) return
    const cur = pageRef.current
    redoStack.current.push({ strokes: cur.strokes, stickers: cur.stickers })
    onChange({ ...cur, ...prev })
    force((n) => n + 1)
  }
  const redo = () => {
    const next = redoStack.current.pop()
    if (!next) return
    const cur = pageRef.current
    undoStack.current.push({ strokes: cur.strokes, stickers: cur.stickers })
    onChange({ ...cur, ...next })
    force((n) => n + 1)
  }

  // ---------- ink ----------

  const redraw = useCallback(() => {
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    const k = c.width / PAGE_W
    ctx.setTransform(k, 0, 0, k, 0, 0)
    for (const s of pageRef.current.strokes) drawStroke(ctx, s)
    if (live.current) drawStroke(ctx, live.current)
  }, [])

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    const k = Math.max(1, scale) * dpr
    c.width = Math.round(PAGE_W * k)
    c.height = Math.round(PAGE_H * k)
    redraw()
  }, [scale, redraw])

  useEffect(() => { redraw() }, [page.strokes, redraw])

  const toPage = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * PAGE_W, y: ((e.clientY - r.top) / r.height) * PAGE_H }
  }

  const pressureOf = (e: PointerEvent | React.PointerEvent) =>
    e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5

  const eraseAt = (x: number, y: number) => {
    const r2 = 14 * 14
    const cur = pageRef.current
    const keep = cur.strokes.filter((s) => {
      for (let i = 0; i < s.points.length; i += 3) {
        const dx = s.points[i] - x, dy = s.points[i + 1] - y
        if (dx * dx + dy * dy < r2 + (s.width * s.width) / 4) return false
      }
      return true
    })
    if (keep.length !== cur.strokes.length) {
      if (!erasing.current) { commit({ strokes: keep }); erasing.current = true }
      else onChange({ ...cur, strokes: keep })
    }
  }
  const erasing = useRef(false)

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'pen') penSeen.current = true
    // With an Apple Pencil around, fingers and palms don't draw.
    if (penSeen.current && e.pointerType === 'touch') return
    e.currentTarget.setPointerCapture(e.pointerId)
    const { x, y } = toPage(e)
    if (tool === 'eraser') {
      erasing.current = false
      eraseAt(x, y)
      return
    }
    live.current = {
      tool,
      color,
      width: tool === 'highlighter' ? width * 5 : tool === 'marker' ? width * 2 : width,
      points: [x, y, pressureOf(e)],
    }
    redraw()
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (penSeen.current && e.pointerType === 'touch') return
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const native = e.nativeEvent
    const evs = native.getCoalescedEvents ? native.getCoalescedEvents() : [native]
    for (const ev of evs.length ? evs : [native]) {
      const { x, y } = toPage(ev)
      if (tool === 'eraser') eraseAt(x, y)
      else live.current?.points.push(x, y, pressureOf(ev))
    }
    if (tool !== 'eraser') redraw()
  }

  const onPointerUp = () => {
    erasing.current = false
    const s = live.current
    live.current = null
    if (s) commit({ strokes: [...pageRef.current.strokes, s] })
  }

  // ---------- stickers ----------

  const addSticker = (id: string) => {
    const wrap = wrapRef.current!
    const r = wrap.getBoundingClientRect()
    // Drop it near the middle of what is on screen.
    const visibleTop = Math.max(0, -r.top) / scale
    const visibleH = Math.min(window.innerHeight, r.bottom) / scale - Math.max(0, r.top) / scale
    const y = Math.min(PAGE_H - 80, visibleTop + Math.max(120, visibleH / 2))
    const st: PlacedSticker = {
      uid: Math.random().toString(36).slice(2),
      sticker: id,
      x: PAGE_W / 2 + (Math.random() - 0.5) * 160,
      y,
      scale: id.startsWith('w-') || id.startsWith('tape') ? 1.6 : 1.1,
      rotate: (Math.random() - 0.5) * 16,
    }
    commit({ stickers: [...pageRef.current.stickers, st] })
    setSelected(st.uid)
    setMode('sticker')
  }

  const dragSticker = (uid: string, e: React.PointerEvent, kind: 'move' | 'resize') => {
    e.stopPropagation()
    e.preventDefault()
    setSelected(uid)
    const start = pageRef.current
    const st = start.stickers.find((s) => s.uid === uid)!
    const p0 = toPage(e)
    let moved = false
    const startAngle = Math.atan2(p0.y - st.y, p0.x - st.x)
    const startDist = Math.hypot(p0.x - st.x, p0.y - st.y) || 1
    const move = (ev: PointerEvent) => {
      const p = toPage(ev)
      let next: PlacedSticker
      if (kind === 'move') {
        next = { ...st, x: clamp(st.x + p.x - p0.x, 0, PAGE_W), y: clamp(st.y + p.y - p0.y, 0, PAGE_H) }
      } else {
        const ang = Math.atan2(p.y - st.y, p.x - st.x)
        const dist = Math.hypot(p.x - st.x, p.y - st.y)
        next = { ...st, scale: clamp((st.scale * dist) / startDist, 0.4, 5), rotate: st.rotate + ((ang - startAngle) * 180) / Math.PI }
      }
      if (!moved) {
        moved = true
        undoStack.current.push({ strokes: start.strokes, stickers: start.stickers })
        redoStack.current = []
      }
      onChange({ ...pageRef.current, stickers: pageRef.current.stickers.map((s) => (s.uid === uid ? next : s)) })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      force((n) => n + 1)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const removeSticker = (uid: string) => {
    commit({ stickers: pageRef.current.stickers.filter((s) => s.uid !== uid) })
    setSelected(null)
  }

  const toFront = (uid: string) => {
    const list = pageRef.current.stickers
    const s = list.find((x) => x.uid === uid)
    if (s) commit({ stickers: [...list.filter((x) => x.uid !== uid), s] })
  }

  const isInk = mode === 'draw'
  const palette = tool === 'highlighter' ? HIGHLIGHTS : INKS

  return (
    <div className="journal">
      <div className="toolbar" role="toolbar">
        <div className="seg">
          <button className={mode === 'type' ? 'on' : ''} onClick={() => setMode('type')}>Aa Type</button>
          <button className={mode === 'draw' ? 'on' : ''} onClick={() => { setMode('draw'); setSelected(null) }}>✎ {children ? 'Write over' : 'Draw'}</button>
          <button className={mode === 'sticker' ? 'on' : ''} onClick={() => { setMode('sticker'); setTrayOpen(true) }}>✿ Stickers</button>
        </div>
        {isInk && (
          <>
            <div className="seg">
              {(['pen', 'marker', 'highlighter', 'eraser'] as DrawTool[]).map((t) => (
                <button
                  key={t}
                  className={tool === t ? 'on' : ''}
                  onClick={() => {
                    setTool(t)
                    if (t === 'highlighter' && !HIGHLIGHTS.includes(color)) setColor(HIGHLIGHTS[0])
                    if (t !== 'highlighter' && t !== 'eraser' && HIGHLIGHTS.includes(color)) setColor(INKS[0])
                  }}
                >{t}</button>
              ))}
            </div>
            {tool !== 'eraser' && (
              <>
                <div className="swatches">
                  {palette.map((c) => (
                    <button key={c} className={`swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Color ${c}`} />
                  ))}
                </div>
                <label className="width">
                  <span>size</span>
                  <input type="range" min={1} max={8} step={0.5} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
                </label>
              </>
            )}
          </>
        )}
        {mode === 'sticker' && (
          <button className="plain" onClick={() => setTrayOpen((o) => !o)}>{trayOpen ? 'Hide sticker book' : 'Open sticker book'}</button>
        )}
        <span className="grow" />
        <button className="icon" onClick={undo} disabled={!undoStack.current.length} aria-label="Undo">↶</button>
        <button className="icon" onClick={redo} disabled={!redoStack.current.length} aria-label="Redo">↷</button>
      </div>

      {mode === 'sticker' && trayOpen && (
        <div className="tray">
          {(['doodles', 'words', 'planner'] as const).map((g) => (
            <div key={g} className="tray-group">
              <h4>{g}</h4>
              <div className="tray-items">
                {STICKERS.filter((s) => s.group === g).map((s) => (
                  <button key={s.id} className="tray-item" onClick={() => addSticker(s.id)} aria-label={`Add ${s.name}`}>
                    <Sticker id={s.id} size={g === 'words' ? 64 : 48} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div ref={wrapRef} className="page-wrap" style={{ height: PAGE_H * scale }}>
        <div
          className={`page paper-${children ? "template" : page.paper} mode-${mode}`}
          style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})` }}
          onPointerDown={() => mode === 'sticker' && setSelected(null)}
        >
          {children ? (
            <div className="page-template" inert={mode !== 'type' || undefined}>{children}</div>
          ) : (
          <textarea
            className="page-text"
            value={page.text}
            placeholder="Dear diary…  (tap Draw to write with your Apple Pencil)"
            onChange={(e) => onChange({ ...pageRef.current, text: e.target.value })}
            readOnly={mode !== 'type'}
            tabIndex={mode === 'type' ? 0 : -1}
          />
          )}
          <div className="sticker-layer">
            {page.stickers.map((s) => (
              <div
                key={s.uid}
                className={`placed ${selected === s.uid && mode === 'sticker' ? 'selected' : ''}`}
                style={{ left: s.x, top: s.y, transform: `translate(-50%, -50%) rotate(${s.rotate}deg) scale(${s.scale})` }}
                onPointerDown={(e) => mode === 'sticker' && dragSticker(s.uid, e, 'move')}
                onDoubleClick={() => mode === 'sticker' && toFront(s.uid)}
              >
                <Sticker id={s.sticker} size={70} />
                {selected === s.uid && mode === 'sticker' && (
                  <>
                    <button
                      className="handle del"
                      style={{ transform: `scale(${1 / s.scale})` }}
                      onPointerDown={(e) => { e.stopPropagation(); removeSticker(s.uid) }}
                      aria-label="Remove sticker"
                    >×</button>
                    <span
                      className="handle grip"
                      style={{ transform: `scale(${1 / s.scale})` }}
                      onPointerDown={(e) => dragSticker(s.uid, e, 'resize')}
                      aria-label="Resize or rotate"
                    >⤡</span>
                  </>
                )}
              </div>
            ))}
          </div>
          <canvas
            ref={canvasRef}
            className="ink"
            style={{ width: PAGE_W, height: PAGE_H }}
            onPointerDown={isInk ? onPointerDown : undefined}
            onPointerMove={isInk ? onPointerMove : undefined}
            onPointerUp={isInk ? onPointerUp : undefined}
            onPointerCancel={isInk ? onPointerUp : undefined}
          />
        </div>
      </div>
    </div>
  )
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n))
}

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke) {
  const p = s.points
  const n = p.length / 3
  if (!n) return
  ctx.save()
  ctx.strokeStyle = s.color
  ctx.fillStyle = s.color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (s.tool === 'highlighter') {
    ctx.globalAlpha = 0.4
    ctx.globalCompositeOperation = 'multiply'
  }
  if (n === 1) {
    ctx.beginPath()
    ctx.arc(p[0], p[1], s.width / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    return
  }
  if (s.tool === 'pen') {
    // Pressure changes the line width, segment by segment, with smoothing through midpoints.
    let mx = p[0], my = p[1]
    for (let i = 1; i < n; i++) {
      const x0 = p[(i - 1) * 3], y0 = p[(i - 1) * 3 + 1]
      const x1 = p[i * 3], y1 = p[i * 3 + 1], pr = p[i * 3 + 2]
      const nx = (x0 + x1) / 2, ny = (y0 + y1) / 2
      ctx.lineWidth = s.width * (0.35 + pr * 1.3)
      ctx.beginPath()
      ctx.moveTo(mx, my)
      ctx.quadraticCurveTo(x0, y0, nx, ny)
      ctx.stroke()
      mx = nx
      my = ny
    }
    ctx.beginPath()
    ctx.moveTo(mx, my)
    ctx.lineTo(p[(n - 1) * 3], p[(n - 1) * 3 + 1])
    ctx.stroke()
  } else {
    ctx.lineWidth = s.width
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    for (let i = 1; i < n - 1; i++) {
      const x0 = p[i * 3], y0 = p[i * 3 + 1]
      const x1 = p[(i + 1) * 3], y1 = p[(i + 1) * 3 + 1]
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
    }
    ctx.lineTo(p[(n - 1) * 3], p[(n - 1) * 3 + 1])
    ctx.stroke()
  }
  ctx.restore()
}
