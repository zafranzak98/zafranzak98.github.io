import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { asset } from '#/lib/site'
import './bin-board.css'

// The Bin's investigation board (Zafran approved the design for staging, 10 Dec 2026, 23:55).
//
// One large image of a pinned board with numbered exhibits. It fills the Bin window with no borders; the
// visitor drags to move, zooms with the buttons, the wheel or a pinch, and clicks an exhibit to bring it
// up close with its label. The category bar lights the exhibits of one category.
//
// The image is not in this repository: the build fetches it from the private repository and hands the
// board over as __BIN_BOARD__ (scripts/staging-board.mjs explains why). On staging since 10 Dec 2026 and
// on the live website since Zafran's "Publish it as is" (11 Dec 2026, 09:59). In a build without it
// this is null and the Bin shows its list.
export type BoardRect = [x: number, y: number, w: number, h: number] // in the image's own pixels
export type BoardExhibit = { n: number; creator: string; work: string; year: string; medium: string; category: string; rects: BoardRect[] }
export type BoardData = { v: string; width: number; height: number; small: string; large: string; alt: string; categories: string[]; exhibits: BoardExhibit[] }

export const binBoard: BoardData | null = __BIN_BOARD__

const BAR = 28 // the window's title bar
const CHIPS = 42 // the category bar
// The Bin window sized to the board's own proportions, so the whole board shows with no borders.
export function boardWindowSize(board: BoardData) {
  const h = Math.min(780, window.innerHeight - 144)
  return { w: Math.min(Math.round((h - BAR - CHIPS) * (board.width / board.height)), window.innerWidth - 24), h }
}

type View = { s: number; x: number; y: number } // scale (screen px per image px) and the image's top-left corner
type Size = { w: number; h: number }
const MAX_SCALE = 1.5
const two = (n: number) => String(n).padStart(2, '0')
const ease = (t: number) => 1 - (1 - t) ** 3
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function BinBoard({ board }: { board: BoardData }) {
  const { width: W, height: H, exhibits } = board
  const stage = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size | null>(null)
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 })
  const [category, setCategory] = useState<string | null>(null)
  const [focus, setFocus] = useState<number | null>(null) // index in `exhibits` of the one brought up close
  const [dragging, setDragging] = useState(false)
  const [touched, setTouched] = useState(false) // hides the hint after the first move
  const [sharp, setSharp] = useState(false) // the full-size image has arrived
  const viewRef = useRef(view)
  viewRef.current = view
  const sizeRef = useRef<Size | null>(null)
  const frame = useRef(0)
  const before = useRef<View | null>(null) // the view to return to when an exhibit is closed
  const lastSpot = useRef<number | null>(null)

  const url = (name: string) => `${asset(`/bin-board/${name}`)}?v=${board.v}`
  const phone = !!size && size.w < 600
  const captionHeight = phone ? 150 : 84

  // The smallest scale is the one at which the board just covers the window: there are never borders.
  const minScale = useCallback((z: Size) => Math.max(z.w / W, z.h / H), [W, H])
  const clamp = useCallback(
    (v: View, z: Size): View => {
      const min = minScale(z)
      const s = Math.min(Math.max(v.s, min), Math.max(MAX_SCALE, min))
      return { s, x: Math.min(0, Math.max(z.w - W * s, v.x)), y: Math.min(0, Math.max(z.h - H * s, v.y)) }
    },
    [W, H, minScale],
  )
  // The whole board: centred in a window, from its left edge on a phone (where it is swiped sideways).
  const fitted = useCallback(
    (z: Size): View => {
      const s = minScale(z)
      return clamp({ s, x: z.w < 600 ? 0 : (z.w - W * s) / 2, y: (z.h - H * s) / 2 }, z)
    },
    [W, H, minScale, clamp],
  )
  // The view that brings one area of the board up close, clear of the caption when there is one.
  const closeUp = useCallback(
    ([x, y, w, h]: BoardRect, z: Size, bottom: number): View => {
      const pad = z.w < 600 ? 10 : 24
      const aw = z.w - pad * 2
      const ah = Math.max(80, z.h - bottom - pad * 2)
      const s = Math.min(Math.max(Math.min(aw / w, ah / h), minScale(z)), Math.max(MAX_SCALE, minScale(z)))
      return clamp({ s, x: pad + aw / 2 - (x + w / 2) * s, y: pad + ah / 2 - (y + h / 2) * s }, z)
    },
    [minScale, clamp],
  )

  const stop = () => cancelAnimationFrame(frame.current)
  const glide = useCallback((to: View) => {
    stop()
    if (reducedMotion()) return setView(to)
    const from = viewRef.current
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 320)
      const k = ease(t)
      setView({ s: from.s + (to.s - from.s) * k, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k })
      if (t < 1) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }, [])
  useEffect(() => stop, [])

  // Follow the window's size. A board shown whole stays whole; a zoomed one keeps its centre.
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = () => {
      const z = { w: el.clientWidth, h: el.clientHeight }
      if (!z.w || !z.h) return
      const old = sizeRef.current
      sizeRef.current = z
      setSize(z)
      stop()
      setView((v) => {
        if (!old || v.s <= minScale(old) * 1.001) return fitted(z)
        return clamp({ s: v.s, x: v.x + (z.w - old.w) / 2, y: v.y + (z.h - old.h) / 2 }, z)
      })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [clamp, fitted, minScale])

  // The full-size image is fetched once the lighter one is showing, then laid over it.
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (!loaded) return
    let live = true
    const img = new Image()
    img.src = url(board.large)
    img.decode().then(() => live && setSharp(true), () => {})
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, board.large, board.v])

  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number, smooth = false) => {
      const z = sizeRef.current
      if (!z) return
      const v = viewRef.current
      const s = clamp({ ...v, s: v.s * factor }, z).s
      const k = s / v.s
      const to = clamp({ s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }, z)
      if (smooth) glide(to)
      else { stop(); setView(to) }
    },
    [clamp, glide],
  )
  const zoomButton = (factor: number) => { const z = sizeRef.current; if (z) zoomAt(factor, z.w / 2, (z.h - (focus === null ? 0 : captionHeight)) / 2, true) }

  // The wheel zooms towards the pointer (a trackpad pinch arrives as a wheel with Ctrl held).
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      setTouched(true)
      const r = el.getBoundingClientRect()
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1)
      zoomAt(Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [zoomAt])

  // Dragging moves the board; two fingers zoom it. A press that does not move is left alone, so it
  // still reaches the exhibit under it as a click.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ kind: 'pan'; x: number; y: number; view: View; moved: boolean } | { kind: 'pinch'; d: number; mx: number; my: number; view: View } | null>(null)
  const dragEnded = useRef(0)
  const at = (e: { clientX: number; clientY: number }) => { const r = stage.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()]
    gesture.current = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, view: viewRef.current }
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if ((e.target as HTMLElement).closest('.board-zoom, .board-caption')) return
    stop()
    const p = at(e)
    pointers.current.set(e.pointerId, p)
    if (pointers.current.size === 1) gesture.current = { kind: 'pan', x: p.x, y: p.y, view: viewRef.current, moved: false }
    else if (pointers.current.size === 2) {
      for (const id of pointers.current.keys()) stage.current?.setPointerCapture(id)
      setDragging(true)
      setTouched(true)
      startPinch()
    }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const z = sizeRef.current
    const g = gesture.current
    if (!z || !g || !pointers.current.has(e.pointerId)) return
    const p = at(e)
    pointers.current.set(e.pointerId, p)
    if (g.kind === 'pan') {
      const dx = p.x - g.x
      const dy = p.y - g.y
      if (!g.moved) {
        if (Math.hypot(dx, dy) < 6) return
        g.moved = true
        stage.current?.setPointerCapture(e.pointerId)
        setDragging(true)
        setTouched(true)
      }
      setView(clamp({ s: g.view.s, x: g.view.x + dx, y: g.view.y + dy }, z))
    } else if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      const s = clamp({ ...g.view, s: (g.view.s * Math.hypot(a.x - b.x, a.y - b.y)) / g.d }, z).s
      const k = s / g.view.s
      setView(clamp({ s, x: (a.x + b.x) / 2 - (g.mx - g.view.x) * k, y: (a.y + b.y) / 2 - (g.my - g.view.y) * k }, z))
    }
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    const g = gesture.current
    if (g && (g.kind === 'pinch' || g.moved)) dragEnded.current = performance.now()
    if (pointers.current.size === 1) {
      // One finger of a pinch lifted: the other carries on moving the board.
      const [p] = [...pointers.current.values()]
      gesture.current = { kind: 'pan', x: p.x, y: p.y, view: viewRef.current, moved: true }
    } else if (pointers.current.size === 0) {
      gesture.current = null
      setDragging(false)
    } else startPinch()
  }

  const shown = useMemo(() => exhibits.map((e, i) => ({ e, i })).filter(({ e }) => !category || e.category === category), [exhibits, category])

  const open = (i: number) => {
    const z = sizeRef.current
    if (!z) return
    if (focus === null) before.current = viewRef.current
    setTouched(true)
    setFocus(i)
    glide(closeUp(exhibits[i].rects[0], z, captionHeight))
  }
  const close = () => {
    const z = sizeRef.current
    lastSpot.current = focus
    setFocus(null)
    if (z) glide(clamp(before.current ?? fitted(z), z))
    before.current = null
  }
  const step = (d: number) => {
    const order = shown.map(({ i }) => i)
    const here = order.indexOf(focus ?? -1)
    open(order[(here + d + order.length) % order.length] ?? order[0])
  }
  useEffect(() => {
    // Back on the board: keyboard focus returns to the exhibit that was open.
    if (focus === null && lastSpot.current !== null) {
      stage.current?.querySelector<HTMLButtonElement>(`[data-spot="${lastSpot.current}"]`)?.focus({ preventScroll: true })
      lastSpot.current = null
    }
  }, [focus])

  const choose = (name: string | null) => {
    const z = sizeRef.current
    setCategory(name)
    setFocus(null)
    before.current = null
    if (!z) return
    const rects = exhibits.filter((e) => !name || e.category === name).map((e) => e.rects[0])
    if (!name || !rects.length) return glide(fitted(z))
    const x0 = Math.min(...rects.map((r) => r[0]))
    const y0 = Math.min(...rects.map((r) => r[1]))
    const x1 = Math.max(...rects.map((r) => r[0] + r[2]))
    const y1 = Math.max(...rects.map((r) => r[1] + r[3]))
    const all = closeUp([x0, y0, x1 - x0, y1 - y0], z, 0)
    // When the category's exhibits do not fit the window together (a phone), start at its first one.
    const [fx, fy, fw, fh] = rects[0]
    const fits = (x1 - x0) * all.s <= z.w + 1 && (y1 - y0) * all.s <= z.h + 1
    glide(fits ? all : clamp({ s: all.s, x: z.w / 2 - (fx + fw / 2) * all.s, y: z.h / 2 - (fy + fh / 2) * all.s }, z))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const z = sizeRef.current
    if (!z || e.altKey || e.ctrlKey || e.metaKey) return
    if (focus !== null) {
      if (e.key === 'Escape') { e.preventDefault(); close() } // back to the board, not closing the window
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
      return
    }
    if (e.target !== stage.current) return
    const v = viewRef.current
    const move = (dx: number, dy: number) => { e.preventDefault(); setTouched(true); glide(clamp({ s: v.s, x: v.x + dx, y: v.y + dy }, z)) }
    if (e.key === 'ArrowLeft') move(120, 0)
    else if (e.key === 'ArrowRight') move(-120, 0)
    else if (e.key === 'ArrowUp') move(0, 120)
    else if (e.key === 'ArrowDown') move(0, -120)
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomButton(1.5) }
    else if (e.key === '-') { e.preventDefault(); zoomButton(1 / 1.5) }
    else if (e.key === '0') { e.preventDefault(); glide(fitted(z)) }
  }

  // An exhibit reached with the keyboard is brought into view.
  const reveal = (i: number, el: HTMLButtonElement) => {
    const z = sizeRef.current
    if (!z || focus !== null || !el.matches(':focus-visible')) return
    const [x, y, w, h] = exhibits[i].rects[0]
    const v = viewRef.current
    const inView = x * v.s + v.x >= 0 && y * v.s + v.y >= 0 && (x + w) * v.s + v.x <= z.w && (y + h) * v.s + v.y <= z.h
    if (!inView) glide(clamp({ s: v.s, x: z.w / 2 - (x + w / 2) * v.s, y: z.h / 2 - (y + h / 2) * v.s }, z))
  }

  const min = size ? minScale(size) : 1
  const whole = view.s <= min * 1.001
  const lit = focus !== null ? exhibits[focus].rects : category ? shown.flatMap(({ e }) => e.rects) : null
  const current = focus !== null ? exhibits[focus] : null
  const count = (name: string) => exhibits.filter((e) => e.category === name).length
  const categoryLabel = (name: string) => `${two(board.categories.indexOf(name) + 1)} ${name}`

  return (
    <div className={`board-app${phone ? ' narrow' : ''}`} onKeyDown={onKeyDown}>
      <div className="board-chips" role="group" aria-label="Categories">
        <button type="button" className="board-chip" aria-pressed={category === null} onClick={() => choose(null)}>
          All {exhibits.length}
        </button>
        {board.categories.filter(count).map((name) => (
          <button key={name} type="button" className="board-chip" aria-pressed={category === name} onClick={() => choose(name)}>
            {categoryLabel(name)} <span aria-hidden="true">·</span> {count(name)}
          </button>
        ))}
      </div>
      <div
        ref={stage}
        className={`board-stage${dragging ? ' dragging' : ''}`}
        tabIndex={0}
        role="group"
        aria-label="Investigation board. Drag to move it, zoom with the buttons, and choose a numbered exhibit to see it up close."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => { if ((e.target as HTMLElement).classList.contains('board-sheet')) { const p = at(e); zoomAt(2, p.x, p.y, true) } }}
        onScroll={(e) => { e.currentTarget.scrollLeft = 0; e.currentTarget.scrollTop = 0 }}
      >
        {size && (
          <div className="board-sheet" style={{ width: W * view.s, height: H * view.s, transform: `translate(${view.x}px, ${view.y}px)` }}>
            <img className="board-img" src={url(board.small)} alt={board.alt} draggable={false} onLoad={() => setLoaded(true)} />
            {sharp && <img className="board-img" src={url(board.large)} alt="" draggable={false} />}
            {lit && (
              <svg className="board-dim" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                <path fillRule="evenodd" d={`M0 0H${W}V${H}H0Z${lit.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}Z`).join('')}`} />
              </svg>
            )}
            {exhibits.map((e, i) =>
              e.rects.map(([x, y, w, h], r) => (
                <button
                  key={`${e.n}-${r}`}
                  type="button"
                  className={`board-spot${focus === i ? ' on' : ''}`}
                  style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` }}
                  data-spot={r === 0 ? i : undefined}
                  data-tag={`${two(e.n)} ${e.work}`}
                  tabIndex={r === 0 ? 0 : -1}
                  aria-hidden={r === 0 ? undefined : true}
                  aria-label={`Exhibit ${two(e.n)}: ${e.creator}, ${e.work}, ${e.year}, ${e.medium}. ${e.category}.`}
                  aria-pressed={focus === i}
                  onFocus={(ev) => reveal(i, ev.currentTarget)}
                  onClick={() => { if (focus !== i && performance.now() - dragEnded.current > 250) open(i) }}
                />
              )),
            )}
          </div>
        )}
        {!touched && size && <p className="board-hint" aria-hidden="true"><span className="fine">Drag to move · scroll to zoom · click an exhibit</span><span className="coarse">Swipe to move · pinch to zoom · tap an exhibit</span></p>}
        <div className="board-zoom" style={current ? { bottom: captionHeight + 12 } : undefined}>
          <button type="button" aria-label="Zoom out" disabled={whole} onClick={() => zoomButton(1 / 1.6)}>−</button>
          <button type="button" aria-label="Show the whole board" disabled={whole && focus === null} onClick={() => { const z = sizeRef.current; if (z) { setFocus(null); before.current = null; glide(fitted(z)) } }}>Fit</button>
          <button type="button" aria-label="Zoom in" disabled={view.s >= Math.max(MAX_SCALE, min) * 0.999} onClick={() => zoomButton(1.6)}>+</button>
        </div>
        {current && (
          <div className="board-caption" style={{ minHeight: captionHeight }}>
            <div className="board-caption-text" aria-live="polite">
              <p className="board-kicker"><span>Exhibit {two(current.n)}</span><b>{categoryLabel(current.category)}</b></p>
              <h3>{current.work}</h3>
              <p className="board-by">{current.creator} <span aria-hidden="true">/</span> {current.year} <span aria-hidden="true">/</span> {current.medium}</p>
            </div>
            <div className="board-caption-nav">
              {shown.length > 1 && (
                <>
                  <button type="button" aria-label="Previous exhibit" onClick={() => step(-1)}>‹</button>
                  <span>{shown.findIndex(({ i }) => i === focus) + 1} of {shown.length}</span>
                  <button type="button" aria-label="Next exhibit" onClick={() => step(1)}>›</button>
                </>
              )}
              <button type="button" className="board-back" onClick={close}>Back to the board</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
