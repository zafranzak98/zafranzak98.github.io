import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Book, Publication } from '#/lib/publications'
import { noteFor, pageImage, pageSize, pageSrcSet } from '#/lib/publications'
import ZoomDialog from './flipbook-zoom'

// The flipbook (approved 25 Nov 2026). Two-page spreads on wide screens, one page on narrow ones.
// Arrows, keyboard (left and right arrows, Page Up and Page Down, Home, End), swiping, a thumbnail
// panel and a zoom view. Turning a spread animates like a page; with reduced motion it changes at once.
// Pages are images made by scripts/publications.mjs; the same text is on the Read as text page.

const WIDE = '(min-width: 900px)'
const DURATION = 650

// Views: groups of pages shown together. Wide: the cover alone, then pairs. Narrow: one page each.
export function viewsFor(count: number, wide: boolean): number[][] {
  if (!wide) return Array.from({ length: count }, (_, i) => [i + 1])
  const views = [[1]]
  for (let n = 2; n <= count; n += 2) views.push(n + 1 <= count ? [n, n + 1] : [n])
  return views
}

const useMedia = (query: string) => {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setMatch(m.matches)
    on(); m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [query])
  return match
}

type Turn = { from: number[]; to: number[]; dir: 1 | -1; kind: 'flip' | 'fade' | 'slide' }

export default function Flipbook({ pub, book }: { pub: Publication; book: Book }) {
  const slug = pub.slug
  const count = book.pages.length
  const wide = useMedia(WIDE)
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const views = useMemo(() => viewsFor(count, wide), [count, wide])
  const [page, setPage] = useState(1) // the first page of the current view
  const view = views.find((v) => v.includes(page)) ?? views[0]
  const at = views.indexOf(view)
  const [turn, setTurn] = useState<Turn | null>(null)
  const [thumbs, setThumbs] = useState(false)
  const [zoom, setZoom] = useState<number | null>(null)
  const [said, setSaid] = useState('')
  const stageRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

  // Space for the pages: the stage's width, and a height that leaves the controls in view.
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: Math.max(260, Math.min(window.innerHeight - 150, 1100)) })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el); window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  // One page height for the whole book, so the controls never move: the height at which the widest
  // view still fits.
  const ratio = (n: number) => book.pages[n - 1][0] / book.pages[n - 1][1]
  const widest = Math.max(...views.map((v) => v.reduce((s, n) => s + ratio(n), 0)))
  const height = box.w ? Math.floor(Math.min(box.h, box.w / widest)) : 0
  const widthOf = (n: number) => Math.round(height * ratio(n))
  const sizesOf = (n: number) => `${widthOf(n)}px`

  const label = (v: number[]) => (v.length > 1 ? `Pages ${v[0]} and ${v[1]} of ${count}` : `Page ${v[0]} of ${count}`)

  const go = useCallback((target: number[], dir: 1 | -1) => {
    if (target === view && !turn) return
    const from = turn ? turn.to : view
    if (target[0] === from[0]) return
    const adjacent = Math.abs(views.indexOf(target) - views.indexOf(from)) === 1
    const kind: Turn['kind'] = !wide ? 'slide' : adjacent && from.length === 2 && target.length === 2 ? 'flip' : 'fade'
    setPage(target[0])
    setSaid(label(target))
    // Bring the whole book into view if part of it is off screen.
    const r = stageRef.current?.getBoundingClientRect()
    if (r && (r.top < 0 || r.bottom > window.innerHeight - 64)) stageRef.current!.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
    setTurn(still ? null : { from, to: target, dir, kind })
  }, [view, turn, views, wide, still])
  const next = () => at < views.length - 1 && go(views[at + 1], 1)
  const prev = () => at > 0 && go(views[at - 1], -1)
  const jump = (n: number) => { const v = views.find((x) => x.includes(n))!; go(v, n >= page ? 1 : -1) }

  // The animation ends on its own; a safety timer covers a browser that never reports the end.
  useEffect(() => {
    if (!turn) return
    const t = window.setTimeout(() => setTurn(null), (turn.kind === 'flip' ? DURATION : 300) + 120)
    return () => window.clearTimeout(t)
  }, [turn])

  // Keyboard: works while focus is in the flipbook, or nowhere in particular: the page itself, or something
  // around the book such as the desktop window it opens in (which takes focus when the page loads).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (zoom !== null || e.altKey || e.ctrlKey || e.metaKey) return
      const t = e.target as HTMLElement
      const root = rootRef.current
      const inside = !!root && (root.contains(t) || t.contains(root))
      if (!inside || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      const actions: Record<string, () => void> = {
        ArrowRight: next, PageDown: next, ArrowLeft: prev, PageUp: prev,
        Home: () => go(views[0], -1), End: () => go(views[views.length - 1], 1),
      }
      if (actions[e.key]) { e.preventDefault(); actions[e.key]() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // The next and previous views load in the background, so turning shows them at once. They wait until
  // the pages on screen have arrived (so they never compete with them on a slow connection) and until the
  // page size is known (before that the browser would pick the wrong image size and fetch a page twice).
  useEffect(() => {
    if (!height) return
    let cancelled = false
    const shown = [...(stageRef.current?.querySelectorAll('img') ?? [])]
    Promise.all(shown.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }) })))).then(() => {
      if (cancelled) return
      for (const v of [views[at + 1], views[at - 1]]) for (const n of v ?? []) {
        const img = new Image(); img.sizes = sizesOf(n); img.srcset = pageSrcSet(slug, book, n)
      }
    })
    return () => { cancelled = true }
  }, [at, views, height]) // eslint-disable-line react-hooks/exhaustive-deps

  // Swiping on touch screens.
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY } }
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current; swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : prev)()
  }

  const alt = (n: number) => noteFor(pub, n)?.description || `Page ${n} of ${pub.title}`
  const img = (n: number, eager: boolean) => {
    const { width, height: h } = { width: widthOf(n), height }
    return (
      <img
        src={pageImage(slug, book, n, 'read')} srcSet={pageSrcSet(slug, book, n)} sizes={sizesOf(n)}
        width={width} height={h} alt={alt(n)} draggable={false}
        loading={eager ? 'eager' : 'lazy'} decoding="async"
        fetchPriority={eager && n === view[0] ? 'high' : undefined}
      />
    )
  }
  const pageButton = (n: number, side: 'left' | 'right' | 'single', eager = true) => (
    <button key={n} type="button" className={`fb-page fb-${side}`} style={{ width: widthOf(n), height }} onClick={() => setZoom(n)} aria-label={`Zoom into page ${n}`}>
      {img(n, eager)}
    </button>
  )
  const spread = (v: number[], cls = '') => (
    <div className={`fb-spread ${cls}`}>
      {v.length === 2 ? [pageButton(v[0], 'left'), pageButton(v[1], 'right')] : pageButton(v[0], 'single')}
    </div>
  )

  // What is on screen during a turn. Flip: the page underneath shows the next spread's far page while
  // the turning leaf carries the old page on its front and the new page on its back.
  let stage: React.ReactNode
  if (turn?.kind === 'flip') {
    const [a, b] = turn.from, [c, d] = turn.to
    const fwd = turn.dir === 1
    const under = fwd ? [a, d] : [c, b]
    const [front, back] = fwd ? [b, c] : [a, d]
    stage = (
      <div className="fb-spread">
        {pageButton(under[0], 'left')}
        {pageButton(under[1], 'right')}
        <div className={`fb-leaf ${fwd ? 'fb-leaf-fwd' : 'fb-leaf-back'}`} style={{ width: widthOf(fwd ? b : a), height, animationDuration: `${DURATION}ms` }} onAnimationEnd={() => setTurn(null)} aria-hidden="true">
          <div className="fb-face fb-front">{img(front, true)}</div>
          <div className="fb-face fb-backface">{img(back, true)}</div>
        </div>
      </div>
    )
  } else if (turn) {
    stage = <div key={view[0]} className={`fb-enter fb-${turn.kind} ${turn.dir === 1 ? 'fb-fwd' : 'fb-back'}`} onAnimationEnd={() => setTurn(null)}>{spread(view)}</div>
  } else stage = spread(view)

  return (
    <section ref={rootRef} className="fb" aria-label={`${pub.title}, flipbook`} aria-roledescription="flipbook">
      <div ref={stageRef} className="fb-stage" style={{ height: height || undefined }} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (swipe.current = null)}>
        {height > 0 && stage}
      </div>
      <div className="fb-controls">
        <button type="button" className="fb-btn" onClick={prev} disabled={at === 0} aria-label={wide ? 'Previous pages' : 'Previous page'}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
        <span className="fb-count">{view.length > 1 ? `${view[0]}–${view[1]}` : view[0]} <span className="fb-of">of {count}</span></span>
        <button type="button" className="fb-btn" onClick={next} disabled={at === views.length - 1} aria-label={wide ? 'Next pages' : 'Next page'}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
        <span className="fb-tools">
          <button type="button" className="fb-text-btn" aria-expanded={thumbs} aria-controls="fb-thumbs" onClick={() => setThumbs(!thumbs)}>All pages</button>
          <button type="button" className="fb-text-btn" onClick={() => setZoom(view[0])}>Zoom</button>
        </span>
      </div>
      <p className="visually-hidden" aria-live="polite">{said}</p>
      {thumbs && (
        <ol id="fb-thumbs" className="fb-thumbs" aria-label="All pages">
          {book.pages.map((_, i) => {
            const n = i + 1
            const t = pageSize(book, n, 'thumb')
            return (
              <li key={n}>
                <button type="button" onClick={() => jump(n)} aria-current={view.includes(n) ? 'page' : undefined} aria-label={`Go to page ${n}`}>
                  <img src={pageImage(slug, book, n, 'thumb')} width={t.width} height={t.height} alt="" loading="lazy" decoding="async" />
                  <span aria-hidden="true">{n}</span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {zoom !== null && (
        <ZoomDialog pub={pub} book={book} page={zoom} onPage={setZoom}
          onClose={(n) => { setZoom(null); const v = views.find((x) => x.includes(n))!; if (v[0] !== view[0]) { setPage(v[0]); setSaid(label(v)) } }} />
      )}
    </section>
  )
}
