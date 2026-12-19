import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { site } from '#/lib/site'
import { Clock } from './clock'
import { MenuWeather } from './menu-weather'
import { LogoMenu } from './logo-menu'

// The bar across the top of the desktop, laid out like a Mac menu bar: Zafran's mark where the Apple
// logo would be, the name of the front window, six menus, decorative status icons and the clock.
// Menus open on click; while one is open, pointing at another opens that one. Arrow keys move between
// menus and items, Escape closes the menu (and not the window behind it).

export type MenuItem =
  | { label: string; onSelect: () => void; disabled?: boolean; checked?: boolean }
  | { label: string; href: string; newTab?: boolean }
  | { separator: true }

export type Menu = { name: string; items: MenuItem[] }

type SpotlightProps = { onSpotlight?: (opener: HTMLElement) => void; spotlightOpen?: boolean; shortcut?: string }

export function MenuBar({ appName, menus, compact, onAbout, onSpotlight, spotlightOpen, shortcut }: { appName: string; menus: Menu[]; compact: boolean; onAbout?: () => void } & SpotlightProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  // A click anywhere else closes the open menu.
  useEffect(() => {
    if (openIndex === null) return
    const onDown = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setOpenIndex(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [openIndex])

  const itemsOf = (menuEl: Element | null) => [...(menuEl?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [])]

  const onKey = (e: ReactKeyboardEvent) => {
    if (openIndex === null) return
    const menuEl = bar.current?.querySelector('.menu-list')
    const items = itemsOf(menuEl ?? null)
    const at = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      e.nativeEvent.stopImmediatePropagation()
      const i = openIndex
      setOpenIndex(null)
      buttons.current[i]?.focus()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      items[(at + step + items.length) % items.length]?.focus()
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const next = (openIndex + (e.key === 'ArrowRight' ? 1 : -1) + menus.length) % menus.length
      setOpenIndex(next)
      buttons.current[next]?.focus()
    }
  }

  return (
    <div className={`menubar${compact ? ' menubar-compact' : ''}`} data-testid="menubar" ref={bar} onKeyDown={onKey}>
      {/* Zafran's mark opens its own menu, like the Apple menu, with About This Portfolio and Lock Screen
          (logo-menu.tsx; Zafran, 9 Dec 2026). The name beside it is a button that opens About (Zafran, 6 Dec 2026):
          the front window's name, as on a Mac, or Zafran's own when no window is in front. */}
      <span style={{ display: 'contents' }} onPointerDown={() => setOpenIndex(null)}>
        <LogoMenu onAbout={onAbout} />
      </span>
      <button type="button" className="menubar-about" onClick={onAbout} title={`About ${site.name}`}>
        {/* Read aloud as "About Zafran Zakaria" (or "<window name>, About Zafran Zakaria"), keeping the visible words. */}
        {appName === site.name && <span className="visually-hidden">About </span>}
        <span className="menubar-app">{appName}</span>
        {appName !== site.name && <span className="visually-hidden">, About {site.name}</span>}
      </button>
      {!compact && (
        <ul className="menubar-menus" role="menubar" aria-label="Desktop menus">
          {menus.map((menu, i) => (
            <li key={menu.name} className="menubar-menu" role="none">
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={openIndex === i}
                className={openIndex === i ? 'open' : undefined}
                ref={(el) => {
                  buttons.current[i] = el
                }}
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                onPointerEnter={() => openIndex !== null && openIndex !== i && setOpenIndex(i)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && openIndex !== i) {
                    e.preventDefault()
                    setOpenIndex(i)
                    requestAnimationFrame(() => itemsOf(bar.current?.querySelector('.menu-list') ?? null)[0]?.focus())
                  }
                }}
              >
                {menu.name}
              </button>
              {openIndex === i && (
                <ul className="menu-list" role="menu" aria-label={menu.name}>
                  {menu.items.map((item, j) => {
                    if ('separator' in item) return <li key={j} className="menu-separator" role="separator" />
                    const done = () => setOpenIndex(null)
                    if ('href' in item)
                      return (
                        <li key={j} role="none">
                          <a role="menuitem" href={item.href} target={item.newTab ? '_blank' : undefined} rel={item.newTab ? 'noopener noreferrer' : undefined} onClick={done}>
                            {item.label}
                          </a>
                        </li>
                      )
                    return (
                      <li key={j} role="none">
                        <button
                          type="button"
                          role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                          aria-checked={item.checked}
                          aria-disabled={item.disabled || undefined}
                          onClick={() => {
                            if (item.disabled) return
                            done()
                            item.onSelect()
                          }}
                        >
                          <span className="menu-check" aria-hidden="true">{item.checked ? '✓' : ''}</span>
                          {item.label}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <span className="menubar-status" aria-hidden="true">
        {!compact && <StatusIcons />}
      </span>
      {/* Recruiter Spotlight: the magnifying glass where a Mac has it, beside the clock (Zafran, 19 Dec 2026). */}
      {onSpotlight && (
        <button
          type="button"
          className={`menubar-spotlight${spotlightOpen ? ' open' : ''}`}
          aria-label={`Spotlight: search skills and experience${shortcut ? ` (${shortcut})` : ''}`}
          aria-expanded={spotlightOpen}
          title={`Search skills and experience${shortcut ? ` (${shortcut})` : ''}`}
          onClick={(e) => onSpotlight(e.currentTarget)}
        >
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <circle cx="8.3" cy="8.3" r="5.7" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12.6 12.6l4.6 4.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <MenuWeather />
      <Clock />
    </div>
  )
}

// Decorative status icons, drawn for this site (not copies of any system artwork).
function StatusIcons() {
  return (
    <>
      <svg viewBox="0 0 20 20" width="17" height="17">
        <circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="10" cy="8" r="2.8" fill="currentColor" />
        <path d="M4.8 15.6c1.2-2.3 3-3.4 5.2-3.4s4 1.1 5.2 3.4" fill="currentColor" />
      </svg>
      <svg viewBox="0 0 30 14" width="27" height="13">
        {/* Full battery: a light rounded outline, a dark fill to the edge and a small cap. */}
        <rect x=".75" y=".75" width="25" height="12.5" rx="3.6" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />
        <rect x="2.4" y="2.4" width="21.7" height="9.2" rx="2.2" fill="currentColor" />
        <path d="M27.4 4.9v4.2c.95-.3 1.6-1.15 1.6-2.1s-.65-1.8-1.6-2.1z" fill="currentColor" fillOpacity=".35" />
      </svg>
      <svg viewBox="0 0 20 16" width="18" height="15">
        <path d="M10 14.5l2.3-2.6a3.4 3.4 0 0 0-4.6 0z" fill="currentColor" />
        <path d="M5.2 9.4a7 7 0 0 1 9.6 0M2.4 6.3a11 11 0 0 1 15.2 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </>
  )
}

