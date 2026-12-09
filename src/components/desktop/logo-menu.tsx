import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { about, asset, projects, site } from '#/lib/site'
import { allPublications } from '../../../.content-collections/generated'
import { lockScreen } from './login-screen'

// The menu behind Zafran's mark at the left of the menu bar, laid out like the Apple menu (Zafran approved
// the mock-up 9 Dec 2026 16:12: /mnt/project-files/launch/login-screen/lock-menu-*.png). Two items work:
// "About This Portfolio" opens a small About This Mac-style window, and "Lock Screen" brings back the login
// screen. The others are shown for the look only and do nothing (aria-disabled, but drawn in full colour).
// The keyboard shortcuts are labels only: Control-Command-Q is the Mac's own shortcut and locks the
// visitor's computer, so the site never listens for it.

type Item = { label: string; keys?: string; sub?: boolean; act?: 'about' | 'lock' } | null
const ITEMS: Item[] = [
  { label: 'About This Portfolio', act: 'about' },
  null,
  { label: 'System Settings…' },
  null,
  { label: 'Recent Items', sub: true },
  null,
  { label: 'Force Quit…', keys: '⌥⌘⎋' },
  null,
  { label: 'Sleep' },
  { label: 'Restart…' },
  { label: 'Shut Down…' },
  null,
  { label: 'Lock Screen', keys: '⌃⌘Q', act: 'lock' },
  { label: `Log Out ${site.name}…`, keys: '⇧⌘Q' },
]

export function LogoMenu({ onAbout }: { onAbout?: () => void }) {
  const [open, setOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const items = () => [...(wrap.current?.querySelectorAll<HTMLElement>('.logo-menu [role="menuitem"]') ?? [])]
  const onKey = (e: ReactKeyboardEvent) => {
    if (!open) return
    const list = items()
    const at = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      e.nativeEvent.stopImmediatePropagation()
      setOpen(false)
      button.current?.focus()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus()
    }
  }
  const choose = (act?: 'about' | 'lock') => {
    if (!act) return
    setOpen(false)
    if (act === 'about') setAboutOpen(true)
    else lockScreen()
  }

  return (
    <span className="logo-menu-wrap" ref={wrap} onKeyDown={onKey}>
      <button
        type="button"
        ref={button}
        className={`logo-menu-button${open ? ' open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${site.name} menu`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
            requestAnimationFrame(() => items()[0]?.focus())
          }
        }}
        data-testid="logo-menu-button"
      >
        <img className="menubar-mark" src={asset('/brand-mark-48.png?v=2')} width="16" height="16" alt="" />
      </button>
      {open && (
        <ul className="menu-list logo-menu" role="menu" aria-label={`${site.name} menu`}>
          {ITEMS.map((item, i) =>
            item === null ? (
              <li key={i} className="menu-separator" role="separator" />
            ) : (
              <li key={i} role="none">
                <button
                  type="button"
                  role="menuitem"
                  aria-disabled={item.act ? undefined : true}
                  className={item.act ? undefined : 'logo-menu-show'}
                  onClick={() => choose(item.act)}
                >
                  <span>{item.label}</span>
                  {(item.keys || item.sub) && <span className="logo-menu-keys" aria-hidden="true">{item.sub ? '›' : item.keys}</span>}
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      {/* Rendered into <body>: inside the menu bar its frosted glass would not blur (a backdrop filter inside
          another one sees nothing behind it). */}
      {aboutOpen && createPortal(
        <AboutPortfolio
          onClose={() => { setAboutOpen(false); button.current?.focus() }}
          onMore={() => { setAboutOpen(false); onAbout?.() }}
        />,
        document.body,
      )}
    </span>
  )
}

// Facts for About This Portfolio, all read from the site's own content so they stay current.
const byline = (site.home_byline ?? '').split(', ').slice(1).join(', ')
const degreeMatch = /\*\*([^*]*Honours)[^*]*\*\*\s+in\s+\*\*([^*]+)\*\*/.exec(about.intro ?? '')
const builtAt = new Date(__BUILT_AT__)
function facts() {
  const live = <T extends { status?: string }>(list: T[]) => list.filter((x) => x.status !== 'Draft')
  const rows: [string, string | undefined][] = [
    ['Role', byline],
    ['Degree', degreeMatch ? `${degreeMatch[1]}, ${degreeMatch[2]}` : undefined],
    ['Based in', about.portrait_caption],
    ['Projects', String(live(projects).length)],
    ['Publications', String(live(allPublications.filter((p) => (p.kind ?? 'Book') === 'Book')).length)], // books, the graduate portfolio included; article links are not counted
    ['Languages', about.languages?.join(', ')],
    ['Status', site.availability],
    ['Last updated', new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: site.clock?.time_zone ?? 'Europe/London' }).format(builtAt)],
  ]
  return rows.filter((r): r is [string, string] => !!r[1])
}

function AboutPortfolio({ onClose, onMore }: { onClose: () => void; onMore: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <div className="about-portfolio" role="dialog" aria-label="About This Portfolio" tabIndex={-1} ref={box} data-testid="about-portfolio">
      {/* The same window buttons as every window (Zafran, 9 Dec 2026); only Close does anything here, as on a Mac. */}
      <div className="about-portfolio-lights">
        <span className="lights">
          <button type="button" className="light-close" aria-label="Close" onClick={onClose} />
          <span className="light-min" aria-hidden="true" />
          <span className="light-zoom" aria-hidden="true" />
        </span>
      </div>
      <img className="about-portfolio-memoji" src={asset('/login/memoji.webp')} width="398" height="472" alt="" />
      <h2>{site.name}</h2>
      <p className="about-portfolio-sub">Portfolio, {builtAt.getFullYear()}</p>
      <dl>
        {facts().map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {/* No copyright line: the window borrows Apple's design (Zafran, 9 Dec 16:25). */}
      <button type="button" className="about-portfolio-more" onClick={onMore}>More Info…</button>
    </div>
  )
}
