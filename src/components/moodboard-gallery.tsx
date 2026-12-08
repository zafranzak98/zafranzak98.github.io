import { useEffect, useRef, useState, type ReactNode } from 'react'
import { imageProps, photoSize, type Img } from '#/lib/site'
import { Rich } from '#/components/rich'

// A project's moodboards as a compact gallery: same-sized thumbnails in a grid, each board whole
// inside its tile (never cropped), opening in a viewer that shows the full image and steps through
// the set. With layout 'pairs' the boards alternate current, proposed, current, proposed and are
// shown as two matching groups, Current and Proposed, so the k-th board of each sits in the same place.

type Props = { items: Img[]; layout?: 'grid' | 'pairs'; label?: string; wrap?: Record<string, unknown> }

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
)

function Viewer({ items, index, onIndex, onClose }: { items: Img[]; index: number; onIndex: (n: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const n = items.length
  const cur = items[index]
  const size = photoSize(cur.image)
  useEffect(() => { ref.current?.showModal() }, [])
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.key === 'ArrowRight' || e.key === 'PageDown') && index < n - 1) { e.preventDefault(); onIndex(index + 1) }
    else if ((e.key === 'ArrowLeft' || e.key === 'PageUp') && index > 0) { e.preventDefault(); onIndex(index - 1) }
    else if (e.key === 'Home') { e.preventDefault(); onIndex(0) }
    else if (e.key === 'End') { e.preventDefault(); onIndex(n - 1) }
  }
  return (
    <dialog ref={ref} className="mbv" aria-label={`${cur.caption ?? 'Moodboard'}, enlarged`} onClose={onClose} onCancel={(e) => { e.preventDefault(); ref.current?.close() }} onKeyDown={onKey}
      onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className="mbv-bar">
        <span className="mbv-title">{cur.caption ? <Rich text={cur.caption} /> : 'Moodboard'} <span className="mbv-of">{index + 1} of {n}</span></span>
        {n > 1 && (
          <span className="mbv-group">
            <button type="button" className="fb-btn" onClick={() => onIndex(index - 1)} disabled={index === 0} aria-label="Previous moodboard"><Icon d="M15 5l-7 7 7 7" /></button>
            <button type="button" className="fb-btn" onClick={() => onIndex(index + 1)} disabled={index === n - 1} aria-label="Next moodboard"><Icon d="M9 5l7 7-7 7" /></button>
          </span>
        )}
        <button type="button" className="fb-btn mbv-close" onClick={() => ref.current?.close()} aria-label="Close" autoFocus><Icon d="M6 6l12 12M18 6 6 18" size={22} /></button>
      </div>
      <div className="mbv-view">
        <img key={cur.image} {...imageProps(cur.image, '100vw')} alt={cur.alt ?? ''} width={size?.width} height={size?.height} draggable={false} decoding="async" />
      </div>
      {/* The full image is one click away for anyone who wants to zoom in the browser or save it. */}
      <p className="mbv-foot"><a href={cur.image} target="_blank" rel="noreferrer" className="text-link">Open full size (new tab)</a></p>
    </dialog>
  )
}

function Thumbs({ items, offset, onOpen, heading }: { items: Img[]; offset: (i: number) => number; onOpen: (n: number) => void; heading?: ReactNode }) {
  return (
    <div className="mbg-group">
      {heading}
      <ul className="mbg-grid">
        {items.map((m, i) => (
          <li key={i}>
            <button type="button" className="mbg-thumb" onClick={() => onOpen(offset(i))} aria-label={`${m.caption ?? 'Moodboard'}: enlarge`}>
              <img {...imageProps(m.image, '(max-width: 599px) 50vw, (max-width: 899px) 33vw, 30vw')} alt={m.alt ?? ''} loading="lazy" decoding="async" />
            </button>
            {m.caption && <p className="cap"><Rich text={m.caption} /></p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function MoodboardGallery({ items, layout = 'grid', label = 'Moodboards', wrap }: Props) {
  const [open, setOpen] = useState<number | null>(null)
  const shown = items.filter((m) => m.image)
  if (!shown.length) return null
  const pairs = layout === 'pairs' && shown.length > 1
  return (
    <div {...wrap} className={`moods mbg${pairs ? ' mbg-pairs' : ''}${(wrap?.className as string | undefined) ? ` ${wrap!.className}` : ''}`}>
      <span className="lab mbg-label">{label}{shown.length > 1 ? ` · ${shown.length}` : ''}</span>
      {pairs ? (
        <>
          <Thumbs items={shown.filter((_, i) => i % 2 === 0)} offset={(i) => i * 2} onOpen={setOpen} heading={<h4 className="mbg-head">Current</h4>} />
          <Thumbs items={shown.filter((_, i) => i % 2 === 1)} offset={(i) => i * 2 + 1} onOpen={setOpen} heading={<h4 className="mbg-head">Proposed</h4>} />
        </>
      ) : (
        <Thumbs items={shown} offset={(i) => i} onOpen={setOpen} />
      )}
      {open !== null && <Viewer items={shown} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  )
}
