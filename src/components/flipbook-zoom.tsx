import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Book, Publication } from '#/lib/publications'
import { noteFor, pageImage, pageSize } from '#/lib/publications'

// Zoom view of one page: the large image (2,400 px), shown to fit the screen and then magnified up to
// four times. Move around by dragging, scrolling, swiping or the arrow keys; pinch or Ctrl/Cmd and the
// mouse wheel to zoom; + and - keys too. A native modal dialog, so focus stays inside and Escape closes it.
const LEVELS = [1, 1.5, 2, 3, 4]

export default function ZoomDialog({ pub, book, page, onPage, onClose }: {
  pub: Publication; book: Book; page: number; onPage: (n: number) => void; onClose: (n: number) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const count = book.pages.length
  const big = pageSize(book, page, 'zoom')
  const [scale, setScale] = useState(1) // relative to "fit"
  const [fit, setFit] = useState(0)
  const [loaded, setLoaded] = useState(false)
  // Never magnify beyond 1.5 times the large image's own pixels, where it would turn soft.
  const max = fit ? Math.max(1, Math.min(4, (big.width * 1.5) / (big.width * fit))) : 1
  const levels = LEVELS.filter((l) => l <= max + 0.01)

  useEffect(() => { ref.current?.showModal() }, [])
  useEffect(() => { setLoaded(false); setScale(1) }, [page])

  useLayoutEffect(() => {
    const el = view.current
    if (!el) return
    const measure = () => setFit(Math.min(el.clientWidth / big.width, el.clientHeight / big.height))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [big.width, big.height])

  // Zoom around a point (the centre, or where the pointer is), keeping that point still.
  const zoomTo = (s: number, cx?: number, cy?: number) => {
    const el = view.current
    const next = Math.min(max, Math.max(1, s))
    if (!el || next === scale) return
    const rect = el.getBoundingClientRect()
    const px = cx ?? rect.width / 2, py = cy ?? rect.height / 2
    const fx = (el.scrollLeft + px) / el.scrollWidth, fy = (el.scrollTop + py) / el.scrollHeight
    setScale(next)
    requestAnimationFrame(() => { el.scrollLeft = fx * el.scrollWidth - px; el.scrollTop = fy * el.scrollHeight - py })
  }
  const step = (dir: 1 | -1) => {
    const i = levels.findIndex((l) => l >= scale - 0.01)
    const target = dir > 0 ? levels.find((l) => l > scale + 0.01) : [...levels].reverse().find((l) => l < scale - 0.01)
    if (target !== undefined) zoomTo(target); else if (i < 0) zoomTo(1)
  }

  // Dragging with the mouse moves the page; two fingers pinch to zoom.
  const drag = useRef<{ x: number; y: number; l: number; t: number } | null>(null)
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; s: number } | null>(null)
  const distance = () => { const [a, b] = [...touches.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') { if (e.button === 0) drag.current = { x: e.clientX, y: e.clientY, l: view.current!.scrollLeft, t: view.current!.scrollTop }; return }
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.current.size === 2) pinch.current = { d: distance(), s: scale }
  }
  const onMove = (e: React.PointerEvent) => {
    const el = view.current!
    if (drag.current) { el.scrollLeft = drag.current.l - (e.clientX - drag.current.x); el.scrollTop = drag.current.t - (e.clientY - drag.current.y); return }
    if (!touches.current.has(e.pointerId)) return
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && touches.current.size === 2) {
      const [a, b] = [...touches.current.values()]
      const r = el.getBoundingClientRect()
      zoomTo(pinch.current.s * (distance() / pinch.current.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
    }
  }
  const onUp = (e: React.PointerEvent) => { drag.current = null; touches.current.delete(e.pointerId); if (touches.current.size < 2) pinch.current = null }
  // Ctrl or Cmd with the mouse wheel (and a trackpad pinch, which browsers report the same way). A native
  // listener, because React's is passive and could not stop the browser zooming the whole page.
  const wheel = useRef<(e: WheelEvent) => void>(() => {})
  wheel.current = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const r = view.current!.getBoundingClientRect()
    zoomTo(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top)
  }
  useEffect(() => {
    const el = view.current
    const on = (e: WheelEvent) => wheel.current(e)
    el?.addEventListener('wheel', on, { passive: false })
    return () => el?.removeEventListener('wheel', on)
  }, [])
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') { e.preventDefault(); step(1) }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); step(-1) }
    else if (e.key === '0') { e.preventDefault(); zoomTo(1) }
    else if (scale === 1 && (e.key === 'ArrowRight' || e.key === 'PageDown') && page < count) { e.preventDefault(); onPage(page + 1) }
    else if (scale === 1 && (e.key === 'ArrowLeft' || e.key === 'PageUp') && page > 1) { e.preventDefault(); onPage(page - 1) }
  }

  const shown = fit ? { width: Math.round(big.width * fit * scale), height: Math.round(big.height * fit * scale) } : big
  const desc = noteFor(pub, page)?.description
  return (
    <dialog ref={ref} className="fbz" aria-label={`Page ${page} of ${pub.title}, zoomed`} onClose={() => onClose(page)} onCancel={(e) => { e.preventDefault(); ref.current?.close() }} onKeyDown={onKey}>
      <div className="fbz-bar">
        <span className="fbz-title">Page {page} <span className="fb-of">of {count}</span></span>
        <span className="fbz-group">
          <button type="button" className="fb-btn" onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Previous page">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
          <button type="button" className="fb-btn" onClick={() => onPage(page + 1)} disabled={page === count} aria-label="Next page">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
        </span>
        <span className="fbz-group">
          <button type="button" className="fb-btn" onClick={() => step(-1)} disabled={scale <= 1} aria-label="Zoom out">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12h14" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
          <span className="fbz-level" aria-live="polite">{Math.round(scale * 100)}%</span>
          <button type="button" className="fb-btn" onClick={() => step(1)} disabled={scale >= max - 0.01} aria-label="Zoom in">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12h14M12 5v14" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
        </span>
        <button type="button" className="fb-btn fbz-close" onClick={() => ref.current?.close()} aria-label="Close zoom" autoFocus>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
      </div>
      <div ref={view} className={`fbz-view${scale > 1 ? ' fbz-zoomed' : ''}`} tabIndex={0} aria-label="Zoomed page. Use the arrow keys to move around, and + or - to zoom."
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={(e) => e.pointerType === 'mouse' && (drag.current = null)}>
        <img key={page} src={pageImage(pub.slug, book, page, 'zoom')} width={big.width} height={big.height} alt={desc || `Page ${page} of ${pub.title}`} draggable={false}
          onLoad={() => setLoaded(true)} className={loaded ? 'fbz-ready' : undefined}
          style={{ width: shown.width, height: shown.height, backgroundImage: `url(${pageImage(pub.slug, book, page, 'read')})` }} />
      </div>
    </dialog>
  )
}
