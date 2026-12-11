import { useRef, useState } from 'react'
import { Rich } from '#/components/rich'

// Long recordings (for example hour-long expert interviews) shown as compact cards instead of full
// players, so the page stays short (Zafran, 9 Dec 21:55). Each card gives the main points, optional
// "Key moments" that open the video at a time, a "Play here" player in a window over the page, and the
// original YouTube link exactly as entered. Nothing is fetched from YouTube until the visitor presses play.
export type Interview = {
  title: string
  url: string
  name?: string
  role?: string
  duration?: string
  thumbnail?: string
  alt?: string
  takeaways?: string[]
  moments?: { time: string; label: string }[]
}

function youtubeId(url: string) {
  return url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)?.[1]
}

// "1:02:05" or "18:45" in seconds.
function seconds(time: string) {
  const parts = time.trim().split(':').map(Number)
  if (parts.some((n) => !Number.isFinite(n))) return 0
  return parts.reduce((total, n) => total * 60 + n, 0)
}

// The original link with a start time added, so its own parameters stay as they are.
function at(url: string, time: string) {
  const s = seconds(time)
  if (!s) return url
  return `${url}${url.includes('?') ? '&' : '?'}t=${s}s`
}

const PlayIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
)

function Card({ iv, onPlay, index }: { iv: Interview; onPlay: (start?: string) => void; index: number }) {
  const [open, setOpen] = useState(false)
  const heading = iv.name || iv.title
  const listId = `iv-moments-${index}`
  return (
    <li className="iv-card">
      <div className="iv-main">
        <button type="button" className="iv-thumb" onClick={() => onPlay()} aria-label={`Play ${iv.title} here`}>
          {iv.thumbnail && <img src={iv.thumbnail} alt={iv.alt ?? ''} loading="lazy" />}
          <span className="iv-play"><PlayIcon size={18} /></span>
          {iv.duration && <span className="iv-dur">{iv.duration}</span>}
        </button>
        <div className="iv-body">
        <div className="iv-text">
          {iv.name && <span className="iv-kicker">{iv.title}</span>}
          <h4 className="iv-name">{heading}</h4>
        </div>
        {iv.role && <p className="iv-role">{iv.role}</p>}
        {iv.takeaways?.length ? (
          <ul className="iv-points">{iv.takeaways.map((t, i) => <li key={i}><Rich text={t} /></li>)}</ul>
        ) : null}
        </div>
      </div>
      <div className="iv-actions">
        {iv.moments?.length ? (
          <button type="button" className="iv-btn" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
            <span aria-hidden="true">{open ? '▾' : '▸'}</span> Key moments
          </button>
        ) : null}
        <button type="button" className="iv-btn" onClick={() => onPlay()}>Play here</button>
        <a className="iv-yt" href={iv.url} target="_blank" rel="noopener" aria-label={`Watch on YouTube: ${heading} (opens in a new tab)`}>Watch on YouTube <span aria-hidden="true">↗</span></a>
      </div>
      {iv.moments?.length ? (
        <ol id={listId} className="iv-moments" hidden={!open}>
          {iv.moments.map((m, i) => (
            <li key={i}><a href={at(iv.url, m.time)} target="_blank" rel="noopener">{m.time}</a><span>{m.label}</span></li>
          ))}
        </ol>
      ) : null}
    </li>
  )
}

export default function VideoInterviews({ items, wrap }: { items: Interview[]; wrap?: Record<string, unknown> }) {
  const list = items.filter((i) => i.url)
  const dialog = useRef<HTMLDialogElement>(null)
  const [playing, setPlaying] = useState<{ iv: Interview; start?: string } | null>(null)
  if (!list.length) return null
  const play = (iv: Interview, start?: string) => {
    if (!youtubeId(iv.url)) { window.open(iv.url, '_blank', 'noopener'); return }
    setPlaying({ iv, start })
    dialog.current?.showModal()
  }
  const id = playing && youtubeId(playing.iv.url)
  const start = playing?.start ? seconds(playing.start) : 0
  return (
    <div {...wrap} className={`iv ${(wrap?.className as string) ?? ''}`.trim()}>
      <div className="iv-head">
        <h3 className="iv-h">Expert Interviews</h3>
        <span className="iv-count">{list.length === 1 ? 'Full-length recording' : `${list.length} full-length recordings`}</span>
      </div>
      <ul className="iv-list">
        {list.map((iv, i) => <Card key={i} index={i} iv={iv} onPlay={(s) => play(iv, s)} />)}
      </ul>
      <dialog ref={dialog} className="iv-dialog" aria-label={playing ? `${playing.iv.title}, video player` : 'Video player'} onClose={() => setPlaying(null)}>
        <div className="iv-dialog-bar">
          <span className="iv-dialog-title">{playing ? (playing.iv.name ? `${playing.iv.title} · ${playing.iv.name}` : playing.iv.title) : ''}</span>
          <button type="button" className="iv-btn" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <div className="iv-frame">
          {id && <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1${start ? `&start=${start}` : ''}`} title={playing!.iv.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />}
        </div>
        <p className="iv-dialog-note">Plays from YouTube, which may collect information or store data once it starts.</p>
      </dialog>
    </div>
  )
}
