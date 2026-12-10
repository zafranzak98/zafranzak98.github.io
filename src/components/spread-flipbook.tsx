import { useEffect, useRef, useState } from 'react'
import { imageProps, type Img } from '#/lib/site'
import { Rich } from '#/components/rich'

// A small, separate flipbook for research spreads on a project page (FC Yeah!, Zafran 10 Dec 08:48).
// It is NOT the Publications flipbook (src/components/flipbook.tsx) and shares no code or styles with it.
// Pages come in pairs (left, right) and always stay together as one spread, on phones too: a phone shows
// the whole spread small, and Zoom opens it at screen size to pan and pinch. Arrows, keyboard (left and
// right arrows), swiping, dots and a page-turn animation; with reduced motion the spread changes at once.
// There is no full-size link: the page images are the only, screen-size copies.

const DURATION = 600

type Turn = { to: number; dir: 1 | -1 }

// `ratio` (width / height of a whole spread, for example '16 / 9') sizes the frame to the pages; without it the frame stays
// A4 landscape, as for FC Yeah! (Beyond Binary R&D slides are 16:9, Zafran 10 Dec 17:53).
export default function SpreadFlipbook({ pages, note, title = 'Research spreads', ratio }: { pages: Img[]; note?: string; title?: string; ratio?: string }) {
  const shown = pages.filter((p) => p.image)
  const spreads: Img[][] = []
  for (let k = 0; k < shown.length; k += 2) spreads.push(shown.slice(k, k + 2))
  const n = spreads.length
  const [at, setAt] = useState(0)
  const [turn, setTurn] = useState<Turn | null>(null)
  const [said, setSaid] = useState('')
  const zoomRef = useRef<HTMLDialogElement>(null)
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (!turn) return
    const t = window.setTimeout(() => { setAt(turn.to); setTurn(null) }, DURATION)
    return () => window.clearTimeout(t)
  }, [turn])

  const go = (to: number) => {
    if (to < 0 || to >= n || to === at || turn) return
    setSaid(`Spread ${to + 1} of ${n}`)
    if (still) setAt(to)
    else setTurn({ to, dir: to > at ? 1 : -1 })
  }

  const swipe = useRef<{ x: number; y: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY } }
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current; swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? at + 1 : at - 1)
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1) }
  }

  if (!n) return null
  const sizes = '(max-width: 899px) 50vw, 40vw'
  const page = (p: Img | undefined, side: 'l' | 'r') => p
    ? <img {...imageProps(p.image, sizes)} alt={p.alt ?? ''} className={`sfb-img sfb-${side}`} draggable={false} />
    : <span className={`sfb-img sfb-${side} sfb-blank`} />
  const cur = spreads[at]
  const next = turn ? spreads[turn.to] : undefined
  // While turning forwards, the right page flips over to show the next left page; backwards, the left page flips.
  const under = turn && next ? (turn.dir === 1 ? [cur[0], next[1]] : [next[0], cur[1]]) : cur
  const cap = cur[0]?.caption || cur[1]?.caption

  return (
    <section className="gallery sfb" aria-roledescription="flipbook" aria-label={title} onKeyDown={onKeyDown}>
      <div className="gallery-head">
        <span className="lab">{title} · {n} spreads</span>
        {n > 1 && (
          <div className="gallery-arrows">
            <button type="button" className="chev" aria-label="Previous spread" disabled={at === 0 || !!turn} onClick={() => go(at - 1)}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" className="chev" aria-label="Next spread" disabled={at === n - 1 || !!turn} onClick={() => go(at + 1)}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
        )}
      </div>
      {note && <p className="gallery-note"><Rich text={note} /></p>}
      <div className="sfb-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (swipe.current = null)}>
        <div className="sfb-spread" style={ratio ? { aspectRatio: ratio } : undefined}>
          {page(under[0], 'l')}
          {page(under[1], 'r')}
          {turn && next && (
            <div className={`sfb-leaf ${turn.dir === 1 ? 'sfb-leaf-fwd' : 'sfb-leaf-back'}`} style={{ animationDuration: `${DURATION}ms` }} aria-hidden="true">
              <div className="sfb-face sfb-front">{page(turn.dir === 1 ? cur[1] : cur[0], turn.dir === 1 ? 'r' : 'l')}</div>
              <div className="sfb-face sfb-back">{page(turn.dir === 1 ? next[0] : next[1], turn.dir === 1 ? 'l' : 'r')}</div>
            </div>
          )}
        </div>
      </div>
      {cap && <p className="cap gallery-cap"><Rich text={cap} /></p>}
      <div className="sfb-foot">
        <span className="cap" aria-hidden="true">Spread {at + 1} of {n}</span>
        <button type="button" className="sfb-zoom text-link" onClick={() => zoomRef.current?.showModal()}>Zoom</button>
      </div>
      <p className="sfb-tip cap">Swipe to turn the page. Turn your phone sideways or tap Zoom to read.</p>
      {n > 1 && (
        <div className="dots" role="group" aria-label="Choose a spread">
          {spreads.map((_, k) => <button key={k} type="button" aria-label={`Show spread ${k + 1}`} aria-current={k === at} className={k === at ? 'dot dot-on' : 'dot'} onClick={() => go(k)} />)}
        </div>
      )}
      <span className="visually-hidden" aria-live="polite">{said}</span>
      <dialog ref={zoomRef} className="sfb-dialog" aria-label={`${title}: spread ${at + 1} of ${n}, enlarged`} onClick={(e) => { if (e.target === zoomRef.current) zoomRef.current?.close() }}>
        <div className="sfb-dialog-bar">
          <span className="lab">Spread {at + 1} of {n}</span>
          <button type="button" className="text-link" onClick={() => zoomRef.current?.close()}>Close</button>
        </div>
        <div className="sfb-dialog-scroll">
          <div className="sfb-dialog-spread">
            {cur.map((p, k) => <img key={p.image} src={imageProps(p.image).src} alt={p.alt ?? ''} className={k ? 'sfb-r' : 'sfb-l'} />)}
          </div>
        </div>
      </dialog>
    </section>
  )
}
