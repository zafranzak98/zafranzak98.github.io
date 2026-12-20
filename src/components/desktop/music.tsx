import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { desktopSettings } from '#/lib/desktop'
import { embedSrc, errorText, formatTime, loadYouTubeApi, playlistCover, playlistId, STATE, trackInfo, type TrackInfo, type YTPlayer } from '#/lib/youtube'
import './music.css'

// Music window (Zafran, 19 Dec 2026): a Mac Music-style library of Zafran's own YouTube Music playlists.
// Songs play in YouTube's official player, which is the artwork square in Now Playing. YouTube's rules
// (https://developers.google.com/youtube/terms/required-minimum-functionality) shape the design:
//  - the player stays visible, at least 200 x 200 px, and nothing is drawn over any part of it;
//  - it never plays out of sight: closing the window removes it, and minimising the window or leaving the
//    browser tab pauses it (no background playback);
//  - nothing plays by itself: a playlist is only cued until the visitor presses Play or a song;
//  - only documented API functions drive it (controls=0 is a documented parameter), and YouTube's ads,
//    title bar and logo inside the player are left alone.
// Song titles come from YouTube's public oEmbed endpoint and are tidied (see cleanTitle in src/lib/youtube.ts).
// The Apple Music version this replaced is backed up in the project files (backups/music-apple-20261219/).

type Playlist = { name: string; link: string; description?: string; cover?: string; id: string }

const TERMS = 'https://www.youtube.com/t/terms'
const PRIVACY = 'https://policies.google.com/privacy'

function Icon({ name, size = 18 }: { name: 'note' | 'shuffle' | 'prev' | 'play' | 'pause' | 'next' | 'repeat' | 'volume' | 'mute'; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    note: <path fill="currentColor" d="M17 3v11.2a3 3 0 1 1-1.6-2.7V7.4L9 8.8v7.4a3 3 0 1 1-1.6-2.7V5.6z" />,
    shuffle: <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M3 7h3.5c2 0 3 1 4.2 3l2.6 4c1.2 2 2.2 3 4.2 3H21M18 4l3 3-3 3M3 17h3.5c1.4 0 2.3-.5 3.1-1.5M13.4 8.5c.8-1 1.7-1.5 3.1-1.5M18 14l3 3-3 3" />,
    prev: <path fill="currentColor" d="M6 5h2v14H6zM20 5v14L9 12z" />,
    play: <path fill="currentColor" d="M8 5v14l11-7z" />,
    pause: <path fill="currentColor" d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" />,
    next: <path fill="currentColor" d="M16 5h2v14h-2zM4 5v14l11-7z" />,
    repeat: <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3" />,
    volume: (
      <>
        <path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />
        <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
      </>
    ),
    mute: (
      <>
        <path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />
        <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="M16.5 9.5l5 5M21.5 9.5l-5 5" />
      </>
    ),
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

export function MusicBody() {
  const playlists = useMemo<Playlist[]>(
    () => desktopSettings().music.playlists.flatMap((p) => { const id = playlistId(p.link); return id ? [{ ...p, id }] : [] }),
    [],
  )
  const [selected, setSelected] = useState(0)
  // Sidebar covers (Zafran, 20 Dec 2026): the cover YouTube shows for each playlist; when YouTube gives none (its own
  // YouTube Music playlists), the Cover image from the editor; otherwise the grey note icon.
  const [covers, setCovers] = useState<Record<string, string>>({})
  useEffect(() => {
    let stop = false
    for (const p of playlists) {
      playlistCover(p.id).then((c) => !stop && c && setCovers((m) => ({ ...m, [p.id]: c })))
    }
    return () => {
      stop = true
    }
  }, [playlists])
  const [phoneView, setPhoneView] = useState<'list' | 'player'>('list') // phones show one at a time, like the iPhone Music app
  const [origin] = useState(() => (typeof location === 'undefined' ? '' : location.origin))
  const [src] = useState(() => (playlists[0] ? embedSrc(playlists[0].id, origin) : ''))

  const frame = useRef<HTMLIFrameElement>(null)
  const nowRef = useRef<HTMLDivElement>(null)
  const player = useRef<YTPlayer | null>(null)
  const [ready, setReady] = useState(false)
  const [apiFailed, setApiFailed] = useState(false)
  const [state, setState] = useState<number>(STATE.unstarted)
  const [queue, setQueue] = useState<string[]>([])
  const [index, setIndex] = useState(0)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [volume, setVolume] = useState(80)
  const [muted, setMuted] = useState(false)
  const [info, setInfo] = useState<Record<string, TrackInfo>>({})
  const [skipped, setSkipped] = useState<Record<string, string>>({}) // video id → why it could not play
  const [notice, setNotice] = useState('')
  const seeking = useRef(false)
  const repeatRef = useRef(false)
  repeatRef.current = repeat

  const current = playlists[selected]

  // Reads the playlist, position and time from the player (documented getters only).
  const sync = useCallback(() => {
    const p = player.current
    if (!p) return
    const list = p.getPlaylist() ?? []
    setQueue((q) => (q.length === list.length && q.every((v, i) => v === list[i]) ? q : list))
    setIndex(Math.max(0, p.getPlaylistIndex()))
    setState(p.getPlayerState())
    if (!seeking.current) setTime(p.getCurrentTime() || 0)
    setDuration(p.getDuration() || 0)
  }, [])

  // Connect the API to the player frame once YouTube's script has loaded.
  useEffect(() => {
    if (!src) return
    let cancelled = false
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !frame.current) return
        player.current = new YT.Player(frame.current, {
          events: {
            onReady: () => {
              if (cancelled) return
              player.current?.setVolume(80)
              setReady(true)
              sync()
            },
            onStateChange: () => sync(),
            onError: (e) => {
              const p = player.current
              if (!p) return
              const id = (p.getPlaylist() ?? [])[p.getPlaylistIndex()]
              if (id) setSkipped((s) => ({ ...s, [id]: errorText(e.data) }))
              setNotice(`Skipped a song: ${errorText(e.data)}`)
              // Move on, as a music app does, unless it was the last song and Repeat is off.
              const list = p.getPlaylist() ?? []
              if (p.getPlaylistIndex() < list.length - 1 || repeatRef.current) window.setTimeout(() => player.current?.nextVideo(), 800)
            },
          },
        })
      })
      .catch(() => !cancelled && setApiFailed(true))
    return () => {
      cancelled = true
      player.current?.stopVideo?.()
      player.current = null
    }
  }, [src, sync])

  // While a song plays, keep the progress bar moving.
  useEffect(() => {
    if (!ready) return
    const t = window.setInterval(sync, 500)
    return () => window.clearInterval(t)
  }, [ready, sync])

  // Never play out of sight: pause when the window is minimised (the frame leaves the layout) or the tab is hidden.
  useEffect(() => {
    const el = nowRef.current
    if (!el) return
    const pauseIfHidden = () => {
      const out = document.visibilityState === 'hidden' || el.getClientRects().length === 0
      if (out && player.current?.getPlayerState() === STATE.playing) player.current.pauseVideo()
    }
    const io = new IntersectionObserver(pauseIfHidden)
    io.observe(el)
    document.addEventListener('visibilitychange', pauseIfHidden)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', pauseIfHidden)
    }
  }, [])

  // Song titles for the queue, a few at a time.
  useEffect(() => {
    let stop = false
    const todo = queue.filter((id) => !info[id])
    if (!todo.length) return
    const next = async () => {
      while (!stop && todo.length) {
        const id = todo.shift()!
        const t = await trackInfo(id)
        if (!stop && (t.title || t.unavailable)) setInfo((m) => ({ ...m, [id]: t }))
      }
    }
    for (let i = 0; i < 4; i++) void next()
    return () => {
      stop = true
    }
    // info is filled by this effect; only a new queue starts it again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue])

  const choose = (i: number) => {
    setPhoneView('player')
    if (i === selected) return
    setSelected(i)
    setSkipped({})
    setNotice('')
    setTime(0)
    setDuration(0)
    setQueue([])
    // Cued, not played: nothing starts until the visitor presses Play (YouTube's autoplay rule).
    player.current?.cuePlaylist({ listType: 'playlist', list: playlists[i].id })
    if (shuffle) window.setTimeout(() => player.current?.setShuffle(true), 600) // shuffle does not carry over to a new playlist
  }

  const playing = state === STATE.playing || state === STATE.buffering
  // Phones: going back to the list hides the player, so it pauses (no playing out of sight), and focus returns to the playlist.
  const back = () => {
    player.current?.pauseVideo()
    setPhoneView('list')
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.music-side-item.on')?.focus())
  }
  const toggle = () => (playing ? player.current?.pauseVideo() : player.current?.playVideo())
  const toggleShuffle = () => {
    const on = !shuffle
    setShuffle(on)
    player.current?.setShuffle(on)
    // YouTube reorders the playlist when the next song starts, so say so rather than leave the queue looking unchanged.
    setNotice(on ? 'Shuffle is on. The new order starts with the next song.' : 'Shuffle is off. The playlist order returns with the next song.')
    window.setTimeout(sync, 300)
  }
  const toggleRepeat = () => {
    const on = !repeat
    setRepeat(on)
    player.current?.setLoop(on)
  }
  const changeVolume = (v: number) => {
    setVolume(v)
    if (v > 0 && muted) {
      player.current?.unMute()
      setMuted(false)
    }
    player.current?.setVolume(v)
  }
  const toggleMute = () => {
    if (muted) player.current?.unMute()
    else player.current?.mute()
    setMuted(!muted)
  }

  if (!playlists.length) {
    return (
      <div className="music-app">
        <div className="music-main">
          <p className="music-empty">Add a playlist in the website editor: About and site settings › Desktop and Dock › Music window › Playlists. Until then the Music icon is left out of the live Dock.</p>
        </div>
      </div>
    )
  }

  const nowId = queue[index]
  const now = nowId ? info[nowId] : undefined
  const started = state !== STATE.unstarted && state !== STATE.cued
  const disabled = !ready

  return (
    <div className={`music-app${phoneView === 'list' ? ' is-list' : ' is-player'}`}>
      <aside className="music-side">
        <p className="music-side-heading" id="music-playlists">Playlists</p>
        <ul aria-labelledby="music-playlists">
          {playlists.map((p, i) => (
            <li key={p.id + i}>
              <button type="button" className={`music-side-item${i === selected ? ' on' : ''}`} aria-current={i === selected ? 'true' : undefined} onClick={() => choose(i)}>
                <span className="music-pl-icon" aria-hidden="true">{covers[p.id] || p.cover ? <img src={covers[p.id] || p.cover} alt="" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /> : <Icon name="note" size={12} />}</span>
                <span className="music-pl-text">
                  <span className="music-pl-name">{p.name}</span>
                  {p.description && <span className="music-pl-desc">{p.description}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="music-side-foot">
          <a href={current.link} target="_blank" rel="noopener noreferrer">Open playlist in YouTube<span className="visually-hidden"> (opens in a new tab)</span> ↗</a>
        </p>
      </aside>

      <div className="music-main">
        <button type="button" className="music-back" onClick={back}>‹ Playlists</button>
        <header className="music-top">
          <h3 className="music-title">{current.name}</h3>
          <p className="music-line">{[current.description, queue.length ? `${queue.length} songs` : ''].filter(Boolean).join(' · ')}</p>
        </header>

        <div className="music-content">
          <section className="music-now" aria-label="Now playing">
            <div className="music-yt" ref={nowRef}>
              <iframe
                ref={frame}
                src={src}
                title={`YouTube player: ${current.name}`}
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            <div className="music-np">
              <p className="music-eyebrow">{started ? 'Now playing' : 'Ready to play'} · {current.name}</p>
              <p className="music-np-title">{now?.title || (ready ? (started ? ' ' : 'Press play to start') : 'Loading YouTube’s player…')}</p>
              <p className="music-np-artist">{now?.artist || ' '}</p>
              <div className="music-progress">
                <span aria-hidden="true">{formatTime(time)}</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, Math.floor(duration))}
                  step={1}
                  value={Math.min(Math.floor(time), Math.max(1, Math.floor(duration)))}
                  disabled={disabled || !duration}
                  aria-label="Position in the song"
                  aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
                  style={{ ['--fill' as string]: `${duration ? (time / duration) * 100 : 0}%` }}
                  onPointerDown={() => (seeking.current = true)}
                  onChange={(e) => setTime(Number(e.target.value))}
                  onPointerUp={(e) => {
                    seeking.current = false
                    player.current?.seekTo(Number((e.target as HTMLInputElement).value), true)
                  }}
                  onKeyUp={(e) => player.current?.seekTo(Number((e.target as HTMLInputElement).value), true)}
                />
                <span aria-hidden="true">{formatTime(duration)}</span>
              </div>
              <div className="music-controls">
                <button type="button" className={`music-btn${shuffle ? ' on' : ''}`} aria-pressed={shuffle} aria-label="Shuffle" disabled={disabled} onClick={toggleShuffle}><Icon name="shuffle" /></button>
                <button type="button" className="music-btn" aria-label="Previous song" disabled={disabled} onClick={() => player.current?.previousVideo()}><Icon name="prev" size={22} /></button>
                <button type="button" className="music-btn music-play" aria-label={playing ? 'Pause' : 'Play'} disabled={disabled} onClick={toggle}><Icon name={playing ? 'pause' : 'play'} size={20} /></button>
                <button type="button" className="music-btn" aria-label="Next song" disabled={disabled} onClick={() => player.current?.nextVideo()}><Icon name="next" size={22} /></button>
                <button type="button" className={`music-btn${repeat ? ' on' : ''}`} aria-pressed={repeat} aria-label="Repeat playlist" disabled={disabled} onClick={toggleRepeat}><Icon name="repeat" /></button>
                <span className="music-volume">
                  <button type="button" className="music-btn" aria-label={muted ? 'Unmute' : 'Mute'} disabled={disabled} onClick={toggleMute}><Icon name={muted || volume === 0 ? 'mute' : 'volume'} /></button>
                  <input type="range" min={0} max={100} step={1} value={muted ? 0 : volume} disabled={disabled} aria-label="Volume" style={{ ['--fill' as string]: `${muted ? 0 : volume}%` }} onChange={(e) => changeVolume(Number(e.target.value))} />
                </span>
              </div>
              <p className="music-status" role="status" aria-live="polite">{apiFailed ? 'YouTube’s player controls could not load here. Use the controls inside the player, or open the playlist in YouTube.' : notice}</p>
            </div>
          </section>

          <section className="music-queue" aria-label="Songs in this playlist">
            <p className="music-queue-title">Up next</p>
            <div className="music-qhead" aria-hidden="true"><span>#</span><span /><span>Title</span><span>Artist</span></div>
            <ol>
              {queue.map((id, i) => {
                const t = info[id]
                const why = skipped[id] || (t?.unavailable ? 'Not available on other websites.' : '')
                return (
                  <li key={id + i}>
                    <button type="button" className={`music-row${i === index ? ' cur' : ''}${why ? ' off' : ''}`} aria-current={i === index ? 'true' : undefined} disabled={disabled} onClick={() => player.current?.playVideoAt(i)} title={why || undefined}>
                      <span className="n">{i === index && started ? (playing ? '▶︎' : '❚❚') : i + 1}</span>
                      {t?.thumb ? <img className="th" src={t.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="th" aria-hidden="true" />}
                      <span className="ti">
                        <span className="ti-title">{t?.title || `Song ${i + 1}`}</span>
                        <span className="ti-artist">{why || t?.artist}</span>
                      </span>
                      <span className="ar">{why || t?.artist}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
            {!queue.length && <p className="music-queue-empty">{ready ? 'Loading the songs…' : ' '}</p>}
          </section>

          <p className="music-note">
            Songs play in YouTube’s player, so YouTube may show ads and set cookies, and the odd song can only be played on YouTube. By playing, you agree to the{' '}
            <a href={TERMS} target="_blank" rel="noopener noreferrer">YouTube Terms of Service<span className="visually-hidden"> (opens in a new tab)</span></a>, and{' '}
            <a href={PRIVACY} target="_blank" rel="noopener noreferrer">Google’s Privacy Policy<span className="visually-hidden"> (opens in a new tab)</span></a> applies.{' '}
            <a className="music-open" href={current.link} target="_blank" rel="noopener noreferrer">Open in YouTube<span className="visually-hidden"> (opens in a new tab)</span> ↗</a>
          </p>
        </div>
      </div>
    </div>
  )
}
