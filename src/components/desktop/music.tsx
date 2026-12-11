import { useEffect, useRef, useState } from 'react'
import { desktopSettings } from '#/lib/desktop'
import { imageProps, site } from '#/lib/site'
import './music.css'

// Music window (Zafran, 11 Dec 2026): laid out like the Mac Music app, at no cost. The window, sidebar and
// title are the site's own; the playlist itself is Apple's free official player (embed.music.apple.com).
// It plays 30-second previews for everyone and full songs for visitors who sign in to Apple Music inside it.
// Apple's player is a locked frame: it can only be shown in its light or dark theme, and the site cannot
// control it. A custom player (MusicKit) was ruled out because it needs a paid Apple Developer membership.
//
// Click to load: nothing from Apple (scripts, cookies, requests) loads until the visitor presses Load.
// The player never plays by itself; the visitor presses Play inside it.
// Head start (Zafran, 11 Dec): when the pointer reaches Load, or it gets keyboard focus, the browser opens a
// connection to Apple (preconnect: no page, no cookies, no data sent), so the player starts sooner once pressed.
// A mouse press starts loading on pointer down rather than on release. Nothing connects to Apple before that.

// An Apple Music playlist link, as shared from the Music app, or an embed link. Same pattern as content-collections.ts.
const PLAYLIST = /^https:\/\/(?:embed\.)?music\.apple\.com\/([a-z]{2})\/playlist\/([^/?#]+)\/(pl\.[A-Za-z0-9.-]+)/

export function embedUrl(link: string, theme: 'light' | 'dark'): string | null {
  const m = PLAYLIST.exec(link.trim())
  return m ? `https://embed.music.apple.com/${m[1]}/playlist/${m[2]}/${m[3]}?theme=${theme}` : null
}
export function openUrl(link: string): string | null {
  const m = PLAYLIST.exec(link.trim())
  return m ? `https://music.apple.com/${m[1]}/playlist/${m[2]}/${m[3]}` : null
}

// Apple's own iframe settings from its "Copy Embed" code: encrypted-media lets subscribers play full songs,
// and the sandbox allows its sign-in window (popups) and remembering the sign-in (storage access).
const ALLOW = 'autoplay *; encrypted-media *; fullscreen *; clipboard-write'
const SANDBOX = 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation'

// One preconnect per page. The player is a frame (not a CORS request), so no crossorigin attribute.
function warmApple() {
  if (typeof document === 'undefined' || document.querySelector('link[data-music-preconnect]')) return
  const link = document.createElement('link')
  link.rel = 'preconnect'
  link.href = 'https://embed.music.apple.com'
  link.dataset.musicPreconnect = ''
  document.head.appendChild(link)
}

// Apple's player stays on its grey placeholder if it gets no referrer (verified on live 11 Dec 14:25, after
// Cloudflare's security headers set Referrer-Policy: same-origin for the whole site). This frame alone sends the
// browser default: just https://zafranzakaria.com, never the page path.

function NoteGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M17 3v11.2a3 3 0 1 1-1.6-2.7V7.4L9 8.8v7.4a3 3 0 1 1-1.6-2.7V5.6z" />
    </svg>
  )
}

// icon: the Music icon from the Dock (the one set in the editor), shown small beside the playlist in the sidebar.
export function MusicBody({ icon }: { icon?: string }) {
  const { music } = desktopSettings()
  const [loaded, setLoaded] = useState(false)
  // After Load, the button is gone: focus moves to the player's box (in this page, so Escape still closes the
  // window); the next Tab goes into Apple's player. Focus is not moved into the player itself, because keys
  // pressed inside it never reach this page.
  const player = useRef<HTMLDivElement>(null)
  useEffect(() => { if (loaded) player.current?.focus() }, [loaded])
  const src = embedUrl(music.playlist, music.theme)
  const open = openUrl(music.playlist)

  return (
    <div className="music-app">
      <aside className="music-side">
        <p className="music-side-heading" id="music-playlists">Playlists</p>
        <ul aria-labelledby="music-playlists">
          <li><span className="music-side-item on" aria-current="true">{icon ? <img className="music-side-icon" {...imageProps(icon, '44px')} alt="" width="22" height="22" /> : <span className="music-side-thumb" aria-hidden="true"><NoteGlyph size={12} /></span>}{music.title}</span></li>
        </ul>
        {open && (
          <p className="music-side-foot">
            <a href={open} target="_blank" rel="noopener noreferrer">Open in Apple Music<span className="visually-hidden"> (opens in a new tab)</span> ↗</a>
          </p>
        )}
      </aside>
      <div className="music-main">
        <header className="music-top">
          <h3 className="music-title">{music.title}</h3>
          {music.line && <p className="music-line">{music.line}</p>}
        </header>
        <div className="music-content">
          {!src ? (
            <p className="music-empty">Add your Apple Music playlist link in the website editor: About and site settings › Desktop and Dock › Music window. Until then the Music icon is left out of the live Dock.</p>
          ) : !loaded ? (
            <>
              <div className="music-intro">
                {music.cover ? (
                  <img className="music-cover music-cover-image" {...imageProps(music.cover, '(max-width: 599px) 140px, 170px')} alt="" width="170" height="170" decoding="async" />
                ) : (
                  <div className="music-cover" aria-hidden="true"><NoteGlyph size={44} /></div>
                )}
                <div className="music-intro-text">
                  <div className="music-intro-title">{music.title}</div>
                  <div className="music-intro-by">{site.name}</div>
                  {music.artists.length > 0 && (
                    <ul className="music-artists" aria-label="Artists in this playlist">
                      {music.artists.map((a) => <li key={a}>{a}</li>)}
                    </ul>
                  )}
                  <button type="button" className="music-load" onPointerEnter={warmApple} onFocus={warmApple} onPointerDown={(e) => { if (e.button === 0) { warmApple(); setLoaded(true) } }} onClick={() => setLoaded(true)}>
                    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l14 8-14 8z" /></svg>
                    Load Apple Music player
                  </button>
                </div>
              </div>
              <p className="music-note">
                Everyone can play previews. <b>Apple Music subscribers</b> can sign in inside the player to hear full songs. Loading the player connects to Apple, who may set cookies (
                <a href="https://www.apple.com/legal/privacy/data/en/apple-music-web/" target="_blank" rel="noopener noreferrer">Apple's privacy note<span className="visually-hidden"> (opens in a new tab)</span></a>).
              </p>
            </>
          ) : (
            <>
              <div className="music-player" ref={player} tabIndex={-1} role="group" aria-label={`Apple Music player for ${music.title}. Press Tab to use it.`}>
                <iframe
                  src={src}
                  title={`Apple Music player: ${music.title}`}
                  allow={ALLOW}
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox={SANDBOX}
                  loading="eager"
                />
              </div>
              <p className="music-note">Previews play for everyone. <b>Apple Music subscribers:</b> press Sign In in the player to hear full songs here.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
