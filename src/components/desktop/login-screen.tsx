import { useEffect, useRef, useState } from 'react'
import { desktopSettings } from '#/lib/desktop'
import { asset, imageProps, site } from '#/lib/site'
import { PHONE_WALL_SIZES } from '#/lib/image-variants'
import './login-screen.css'

// The macOS-style login screen in front of the desktop (Zafran approved the mock-up on 9 Dec 2026:
// /mnt/project-files/launch/login-screen/). It is a welcome, not a lock: there is no password and nothing
// is checked. It shows the blurred wallpaper, the date and a live clock, his Memoji and name, and
// "Click or press any key to enter" ("Tap anywhere to enter" on touch screens).
// When it shows:
// - only when the visit starts on the homepage; a direct link to a project, publication or any other page
//   opens straight away;
// - once per visit: after entering (or after arriving on any other page first) it stays away until the
//   browser tab is closed (sessionStorage);
// - never inside a frame (the visual editor's previews) or in an automated browser (navigator.webdriver),
//   so the site's checks and tests see the desktop as before. Add ?login to the address to see it anyway.
// The page content is in the document underneath, so search engines and link previews are unaffected.

const SEEN = 'login-screen-seen'
// The professional descriptor under the name (Zafran, 11 Dec 2026): the title part of the "Homepage name
// and title" setting (home_byline), the same words as About This Portfolio's Role and the Contacts card.
const ROLE = (site.home_byline ?? '').split(', ').slice(1).join(', ')
// Kept outside /media: the build publishes only the media that content refers to (postbuild.mjs).
const MEMOJI = '/login/memoji.webp'
const timeZone = site.clock?.time_zone ?? 'Europe/London'
const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'long', day: 'numeric', month: 'long' })
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

function shouldShow() {
  if (typeof window === 'undefined') return false
  try {
    const forced = new URLSearchParams(window.location.search).has('login')
    const seen = sessionStorage.getItem(SEEN) === '1'
    sessionStorage.setItem(SEEN, '1') // any page seen in this visit counts, so the screen never interrupts later
    if (forced) return true
    if (seen || window.location.pathname !== '/' || window.self !== window.top || navigator.webdriver) return false
    return true
  } catch {
    return false // storage blocked: skip the screen rather than show it on every page load
  }
}

// The live clock: changes exactly when the minute does, and catches up when the tab comes back.
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined
    const tick = () => setNow(new Date())
    const start = setTimeout(() => { tick(); timer = setInterval(tick, 60000) }, 60000 - (Date.now() % 60000) + 50)
    const wake = () => { if (document.visibilityState === 'visible') tick() }
    document.addEventListener('visibilitychange', wake)
    return () => { clearTimeout(start); clearInterval(timer); document.removeEventListener('visibilitychange', wake) }
  }, [])
  return now
}

// "Lock Screen" in the menu behind Zafran's mark (logo-menu.tsx) brings the screen back over the desktop,
// which stays exactly as it was underneath (open windows, moved icons, Stickies, the page address).
const LOCK = 'portfolio:lock'
export const lockScreen = () => window.dispatchEvent(new Event(LOCK))

export function LoginScreen() {
  const [state, setState] = useState<'hidden' | 'shown' | 'locking' | 'leaving'>(() => (shouldShow() ? 'shown' : 'hidden'))
  useEffect(() => {
    const lock = () => setState((s) => (s === 'hidden' ? 'locking' : s))
    window.addEventListener(LOCK, lock)
    return () => window.removeEventListener(LOCK, lock)
  }, [])
  if (state === 'hidden') return null
  return <Screen locking={state === 'locking'} leaving={state === 'leaving'} onEnter={() => setState('leaving')} onGone={() => setState('hidden')} />
}

function Screen({ locking, leaving, onEnter, onGone }: { locking: boolean; leaving: boolean; onEnter: () => void; onGone: () => void }) {
  const now = useNow()
  const root = useRef<HTMLDivElement>(null)
  const settings = desktopSettings()
  const wallDesktop = imageProps(settings.wallpaper.desktop, '100vw')
  const wallPhone = imageProps(settings.wallpaper.phone, PHONE_WALL_SIZES)

  // Enter on any key (not a shortcut such as Cmd+R) and keep focus on the screen while it shows.
  useEffect(() => {
    if (leaving) return
    root.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || ['Shift', 'Meta', 'Control', 'Alt', 'CapsLock', 'Fn'].includes(e.key)) return
      e.preventDefault()
      onEnter()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [leaving, onEnter])

  // After the exit: remove the screen, mark the desktop as arriving (menu bar, icons and Dock ease in,
  // login-screen.css), and hand keyboard focus to the desktop.
  useEffect(() => {
    if (!leaving) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const html = document.documentElement
    html.classList.add('login-arriving')
    const gone = setTimeout(() => {
      onGone()
      document.querySelector<HTMLElement>('#main, .desktop')?.focus?.({ preventScroll: true })
    }, reduce ? 200 : 600)
    setTimeout(() => html.classList.remove('login-arriving'), reduce ? 200 : 900)
    return () => clearTimeout(gone) // the second timer outlives the screen: it ends the arrival after the screen is gone
  }, [leaving, onGone])

  return (
    <div
      ref={root}
      className={`login-screen${leaving ? ' is-leaving' : locking ? ' is-locking' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${site.name}'s portfolio`}
      tabIndex={-1}
      onClick={leaving ? undefined : onEnter}
      data-testid="login-screen"
    >
      <picture className="login-wall" aria-hidden="true">
        <source media="(max-width: 599px)" srcSet={wallPhone.srcSet ?? wallPhone.src} sizes={wallPhone.sizes} />
        <img {...wallDesktop} alt="" decoding="async" fetchPriority="high" />
      </picture>
      <div className="login-time">
        <p className="login-date">{dateFormat.format(now).replace(',', '')}</p>
        <p className="login-clock"><time dateTime={now.toISOString()}>{timeFormat.format(now)}</time></p>
      </div>
      <div className="login-user">
        <div className="login-avatar"><img src={asset(MEMOJI)} alt="" width="398" height="472" /></div>
        <p className="login-name">{site.name}</p>
        {ROLE && <p className="login-role">{ROLE}</p>}
        <button type="button" className="login-enter" onClick={(e) => { e.stopPropagation(); if (!leaving) onEnter() }}>
          <span className="login-dot" aria-hidden="true" />
          <span className="login-click">Click or press any key to enter</span>
          <span className="login-tap">Tap anywhere to enter</span>
        </button>
      </div>
    </div>
  )
}
