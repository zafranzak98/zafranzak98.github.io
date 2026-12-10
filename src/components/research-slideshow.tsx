import { useEffect, useRef, useState } from 'react'
import { imageProps, photoSize, type Img } from '#/lib/site'
import { Rich } from '#/components/rich'

// Research slides (for example 16:9 R&D presentations) as a carousel on a project page (Beyond Binary
// and AF-Binary, Zafran 10 Dec 18:08). Each slide is shown whole at its own shape, with no frame, crease or
// page turn. Left and right buttons sit on the slide; arrow keys, swiping and dots also move it, and the
// row of slides slides sideways (at once with reduced motion). Clicking a slide opens it full size in an on-page
// viewer styled like the moodboard viewer (mbv- classes). Separate from the Publications flipbook, the spread
// flipbook and the Full gallery: it shares no code with them, and its own rules are rsl-.

function Arrow({ dir, enabled, onClick }: { dir: 'l' | 'r'; enabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`rsl-arrow rsl-arrow-${dir}`} aria-label={dir === 'l' ? 'Previous slide' : 'Next slide'} disabled={!enabled} onClick={onClick}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d={dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  )
}

function Viewer({ slides, index, onIndex, onClose }: { slides: Img[]; index: number; onIndex: (n: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const n = slides.length
  const s = slides[index]
  const size = photoSize(s.image)
  useEffect(() => { ref.current?.showModal() }, [])
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' && index < n - 1) { e.preventDefault(); onIndex(index + 1) }
    else if (e.key === 'ArrowLeft' && index > 0) { e.preventDefault(); onIndex(index - 1) }
  }
  return (
    <dialog ref={ref} className="mbv" aria-label={`Slide ${index + 1} of ${n}, enlarged`} onClose={onClose} onCancel={(e) => { e.preventDefault(); ref.current?.close() }} onKeyDown={onKey}
      onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className="mbv-bar">
        <span className="mbv-title">{s.caption ? <Rich text={s.caption} /> : 'Slide'} <span className="mbv-of">{index + 1} of {n}</span></span>
        {n > 1 && (
          <span className="mbv-group">
            <button type="button" className="fb-btn" onClick={() => onIndex(index - 1)} disabled={index === 0} aria-label="Previous slide"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></button>
            <button type="button" className="fb-btn" onClick={() => onIndex(index + 1)} disabled={index === n - 1} aria-label="Next slide"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></button>
          </span>
        )}
        <button type="button" className="fb-btn mbv-close" onClick={() => ref.current?.close()} aria-label="Close" autoFocus><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></button>
      </div>
      <div className="mbv-view">
        <img key={s.image} {...imageProps(s.image, '100vw')} alt={s.alt ?? ''} width={size?.width} height={size?.height} draggable={false} decoding="async" />
      </div>
      <p className="mbv-foot"><a href={s.image} target="_blank" rel="noreferrer" className="text-link">Open original (new tab)</a></p>
    </dialog>
  )
}

export default function ResearchSlideshow({ slides, note, title = 'Research slides' }: { slides: Img[]; note?: string; title?: string }) {
  const shown = slides.filter((s) => s.image)
  const n = shown.length
  const [at, setAt] = useState(0)
  const [said, setSaid] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => { if (at > n - 1) setAt(Math.max(n - 1, 0)) }, [n, at])
  if (!n) return null

  const go = (to: number) => {
    if (to < 0 || to >= n || to === at) return
    setAt(to)
    setSaid(`Slide ${to + 1} of ${n}${shown[to].caption ? `: ${shown[to].caption}` : ''}`)
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1) }
  }
  const onPointerDown = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY } }
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current; swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? at + 1 : at - 1)
  }
  const cur = shown[at]

  return (
    <section className="rsl" aria-roledescription="carousel" aria-label={title} onKeyDown={onKeyDown}>
      <div className="rsl-head">
        <span className="lab">{title} · {n} slides</span>
        <span className="cap rsl-count" aria-hidden="true">{at + 1} / {n}</span>
      </div>
      {note && <p className="rsl-note"><Rich text={note} /></p>}
      <div className="rsl-stage" ref={stage} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (swipe.current = null)}>
        <div className="rsl-viewport">
          <div className="rsl-track" style={{ transform: `translateX(${-100 * at}%)` }}>
            {shown.map((s, k) => (
              <figure key={s.image} className="rsl-slide" aria-hidden={k !== at} aria-roledescription="slide" aria-label={`${k + 1} of ${n}`}>
                <button type="button" tabIndex={k === at ? 0 : -1} className="rsl-link" aria-label={`Open slide ${k + 1} full size`} onClick={() => setOpen(k)}>
                  <img {...imageProps(s.image, '(max-width: 899px) 100vw, 70vw')} alt={s.alt ?? ''} draggable={false} loading={Math.abs(k - at) <= 1 ? 'eager' : 'lazy'} />
                </button>
              </figure>
            ))}
          </div>
        </div>
        {n > 1 && <Arrow dir="l" enabled={at > 0} onClick={() => go(at - 1)} />}
        {n > 1 && <Arrow dir="r" enabled={at < n - 1} onClick={() => go(at + 1)} />}
      </div>
      {cur.caption && <p className="cap rsl-cap"><Rich text={cur.caption} /></p>}
      {n > 1 && (
        <div className="dots" role="group" aria-label="Choose a slide">
          {shown.map((s, k) => <button key={k} type="button" aria-label={`Show slide ${k + 1}${s.caption ? `: ${s.caption}` : ''}`} aria-current={k === at} className={k === at ? 'dot dot-on' : 'dot'} onClick={() => go(k)} />)}
        </div>
      )}
      <p className="cap rsl-tip">Tap a slide to view it full size.</p>
      <span className="visually-hidden" aria-live="polite">{said}</span>
      {open !== null && <Viewer slides={shown} index={open} onIndex={(k) => { setOpen(k); setAt(k) }} onClose={() => {
        // The dialog gives focus back to the slide that opened it, which may now be hidden: move it to the slide on show.
        setOpen(null)
        requestAnimationFrame(() => stage.current?.querySelectorAll<HTMLElement>('.rsl-link')[at]?.focus({ preventScroll: true }))
      }} />}
    </section>
  )
}
