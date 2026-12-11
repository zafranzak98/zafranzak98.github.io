import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { imageProps, photoSize, type Img } from '#/lib/site'
import { Rich } from '#/components/rich'

// Images as a compact gallery: same-sized thumbnails in rows of three (two on a phone), each image
// whole inside its tile (never cropped), opening in a viewer that shows the full image and steps
// through the whole gallery. Images come in titled groups that belong together (a set of
// moodboards, consecutive report pages, a set of mock-ups), each under its own heading.

// `rows` (optional) lays a group out in rows of the given sizes instead of equal tiles: each image keeps
// its own shape and the images in a row share one height, filling the row (Cancel Me, Not!, Zafran 9 Dec 23:12).
export type Group = { title?: string; note?: string; images: Img[]; rows?: number[] }
type Props = { groups: Group[]; label?: string; count?: boolean; wrap?: Record<string, unknown> }

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
)

type Item = { img: Img; name: string }

function Viewer({ items, index, onIndex, onClose }: { items: Item[]; index: number; onIndex: (n: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const n = items.length
  const { img, name } = items[index]
  const size = photoSize(img.image)
  useEffect(() => { ref.current?.showModal() }, [])
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.key === 'ArrowRight' || e.key === 'PageDown') && index < n - 1) { e.preventDefault(); onIndex(index + 1) }
    else if ((e.key === 'ArrowLeft' || e.key === 'PageUp') && index > 0) { e.preventDefault(); onIndex(index - 1) }
    else if (e.key === 'Home') { e.preventDefault(); onIndex(0) }
    else if (e.key === 'End') { e.preventDefault(); onIndex(n - 1) }
  }
  return (
    <dialog ref={ref} className="mbv" aria-label={`${name}, enlarged`} onClose={onClose} onCancel={(e) => { e.preventDefault(); ref.current?.close() }} onKeyDown={onKey}
      onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className="mbv-bar">
        <span className="mbv-title"><Rich text={name} /> <span className="mbv-of">{index + 1} of {n}</span></span>
        {n > 1 && (
          <span className="mbv-group">
            <button type="button" className="fb-btn" onClick={() => onIndex(index - 1)} disabled={index === 0} aria-label="Previous image"><Icon d="M15 5l-7 7 7 7" /></button>
            <button type="button" className="fb-btn" onClick={() => onIndex(index + 1)} disabled={index === n - 1} aria-label="Next image"><Icon d="M9 5l7 7-7 7" /></button>
          </span>
        )}
        <button type="button" className="fb-btn mbv-close" onClick={() => ref.current?.close()} aria-label="Close" autoFocus><Icon d="M6 6l12 12M18 6 6 18" size={22} /></button>
      </div>
      <div className="mbv-view">
        <img key={img.image} {...imageProps(img.image, '100vw')} alt={img.alt ?? ''} width={size?.width} height={size?.height} draggable={false} decoding="async" />
      </div>
      {/* The original file is one click away for anyone who wants to zoom in the browser or save it. */}
      <p className="mbv-foot"><a href={img.image} target="_blank" rel="noreferrer" className="text-link">Open full size (new tab)</a></p>
    </dialog>
  )
}

// Tiles across on a desktop, so no tile is left alone at the end of a row: 1, 2 or 4 images sit in
// one or two columns, centred, and everything else in three. Tiles are the same size whatever the count.
const columns = (n: number) => (n <= 4 && n % 3 ? Math.min(n, 2) : 3)

// Splits a group's images into rows of the given sizes; images left over go in rows of the last size.
const rowsOf = (images: Img[], sizes: number[]) => {
  const out: { m: Img; i: number }[][] = []
  let i = 0
  for (let r = 0; i < images.length; r++) {
    const n = Math.max(1, sizes[Math.min(r, sizes.length - 1)])
    out.push(images.slice(i, i + n).map((m, k) => ({ m, i: i + k })))
    i += n
  }
  return out
}

// The name shown for an image: its caption, else its group's title, else the gallery's label.
const nameOf = (img: Img, g: Group, label: string) => img.caption ?? g.title ?? label

export default function ThumbGallery({ groups, label = 'Gallery', count = false, wrap }: Props) {
  const [open, setOpen] = useState<number | null>(null)
  const shown = groups.map((g) => ({ ...g, images: g.images.filter((i) => i.image) })).filter((g) => g.images.length)
  if (!shown.length) return null
  const items: Item[] = shown.flatMap((g) => g.images.map((img) => ({ img, name: nameOf(img, g, label) })))
  // h3: these group titles sit directly under a section's h2 (an h4 here skipped a heading level).
  const Title = shown.length > 1 || shown[0].title ? 'h3' : 'span'
  let offset = 0
  return (
    <div {...wrap} className={`mbg${(wrap?.className as string | undefined) ? ` ${wrap!.className}` : ''}`}>
      <span className="lab mbg-label">{label}{count && items.length > 1 ? ` · ${items.length}` : ''}</span>
      {shown.map((g, gi) => {
        const start = offset
        offset += g.images.length
        return (
          <section key={gi} className="mbg-group">
            {g.title && <Title className="mbg-head"><Rich text={g.title} /></Title>}
            {g.note && <p className="cap mbg-note"><Rich text={g.note} /></p>}
            {g.rows?.length ? (
              rowsOf(g.images, g.rows).map((row, ri) => (
                <ul key={ri} className="mbg-row" data-n={row.length}>
                  {row.map(({ m, i }) => {
                    const size = photoSize(m.image)
                    return (
                      <li key={i} style={size ? ({ flexGrow: size.width / size.height, '--grow': size.width / size.height } as CSSProperties) : undefined}>
                        <button type="button" className="mbg-thumb mbg-whole" onClick={() => setOpen(start + i)} aria-label={`${nameOf(m, g, label)}: enlarge`}>
                          <img {...imageProps(m.image, row.length > 1 ? '(max-width: 599px) 50vw, 40vw' : '(max-width: 899px) 100vw, 70vw')} alt={m.alt ?? ''} width={size?.width} height={size?.height} loading="lazy" decoding="async" />
                        </button>
                        {m.caption && <p className="cap"><Rich text={m.caption} /></p>}
                      </li>
                    )
                  })}
                </ul>
              ))
            ) : (
            <ul className="mbg-grid" data-cols={columns(g.images.length)}>
              {g.images.map((m, i) => (
                <li key={i}>
                  <button type="button" className="mbg-thumb" onClick={() => setOpen(start + i)} aria-label={`${nameOf(m, g, label)}: enlarge`}>
                    <img {...imageProps(m.image, '(max-width: 599px) 50vw, (max-width: 899px) 33vw, 30vw')} alt={m.alt ?? ''} loading="lazy" decoding="async" />
                  </button>
                  {m.caption && <p className="cap"><Rich text={m.caption} /></p>}
                </li>
              ))}
            </ul>
            )}
          </section>
        )
      })}
      {open !== null && <Viewer items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  )
}

// A project's moodboards. With layout 'pairs' they alternate current, proposed, current, proposed and
// are shown as two matching groups, Current and Proposed, so the k-th board of each sits in the same place.
export function MoodboardGallery({ items, layout = 'grid', wrap }: { items: Img[]; layout?: 'grid' | 'pairs' | 'row'; wrap?: Record<string, unknown> }) {
  const shown = items.filter((m) => m.image)
  const groups: Group[] = layout === 'pairs' && shown.length > 1
    ? [{ title: 'Current', images: shown.filter((_, i) => i % 2 === 0) }, { title: 'Proposed', images: shown.filter((_, i) => i % 2 === 1) }]
    // Row: the boards side by side at one height, each whole at its own shape (Cancel Me, Not!, Zafran 9 Dec 23:28).
    : layout === 'row' ? [{ images: shown, rows: [Math.min(shown.length, 3)] }]
    : [{ images: shown }]
  return <ThumbGallery groups={groups} label={shown.length === 1 ? 'Moodboard' : 'Moodboards'} count wrap={{ ...wrap, className: ['moods', wrap?.className].filter(Boolean).join(' ') }} />
}
