import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { desktopIcons, desktopSettings, dockItems, type DesktopIcon, type DockItem } from '#/lib/desktop'
import type { SpotDoc } from '#/lib/spotlight'
import { spotlightDock } from '#/lib/spotlight-dock'
import { asset, imageProps, listIndex, site } from '#/lib/site'
import { PHONE_WALL_SIZES } from '#/lib/image-variants'
import { plainText } from '#/components/rich'
import { MenuBar, type Menu } from './menu-bar'
import { DesktopIconButton } from './desktop-icon'
import { Dock } from './dock'
import { useWindows, type WindowSize } from './use-windows'
import { WindowFrame } from './window-frame'
import { binBoard, boardWindowSize } from './bin-board'
import { CalendarBody } from './calendar'
import { MusicBody } from './music'
import { Stickies, newSticky, type Sticky } from './stickies'
import { AllProjectsBody, ContactBody, ErrorBody, HelpBody, NotesBody, ProjectBody, PhotosBody, ReferencesBody } from './window-bodies'
import './desktop.css'
import './page-window.css'

// Recruiter Spotlight (Zafran, 19 Dec 2026). On staging (the preview build) it is always on. On the live site
// it stays off until Zafran approves it: then SPOTLIGHT_LIVE becomes true. Switched off, the live build holds
// none of its code (the condition is fixed at build time, so the bundler leaves the panel out).
const SPOTLIGHT_LIVE = false
const SPOTLIGHT = SPOTLIGHT_LIVE || import.meta.env.VITE_SITE_MODE === 'preview'
const loadSpotlight = () => import('./spotlight')
const Spotlight = SPOTLIGHT ? lazy(loadSpotlight) : null
const SPOTLIGHT_DOCK: DockItem = { key: 'spotlight', label: spotlightDock.label, opens: 'spotlight', icon: spotlightDock.icon, group: 1 }
// The Spotlight Dock item sits after All projects.
const withSpotlight = (items: DockItem[]) => {
  if (!SPOTLIGHT || items.some((d) => d.opens === 'spotlight')) return items
  const at = items.findIndex((d) => d.opens === 'all-projects')
  const out = [...items]
  out.splice(at < 0 ? 0 : at + 1, 0, { ...SPOTLIGHT_DOCK, group: at < 0 ? (items[0]?.group ?? 1) : items[at].group })
  return out
}
const queryParam = () => (SPOTLIGHT && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('q') : null)

// The desktop with icons, windows and a Dock (approved concept, round 5). It is the shell of the whole
// public site: src/routes/__root.tsx keeps one desktop on screen for every page, and every page other than
// the homepage is shown inside it in the "page window".
// Phones (under 600 px) get a vertical Dock and a scrolling column of icons; tablets (600 to 1023 px)
// get the desktop layout without window resizing.

function useMedia(query: string) {
  return useSyncExternalStore(
    (change) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', change)
      return () => list.removeEventListener('change', change)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

// Phone icon positions: two staggered columns beside the Dock that never overlap (px, icon centre).
const phonePosition = (i: number) => {
  const col = i % 2
  const row = Math.floor(i / 2)
  // 152 px between rows of a column leaves room for a four-line label (Zafran's final QA, 10 Dec 2026).
  return { left: 66 + col * 132 + (row % 2 ? 10 : 0), top: 92 + row * 152 + (col ? 52 : 0) }
}

// Tablet icon positions (600 to 1023 px, final QA 10 Dec 2026): the desktop's scattered layout cannot fit eleven
// icons at these widths without overlaps, so they sit in even rows across the screen, in the same order (px, icon centre).
const tabletPosition = (i: number, vw: number) => {
  const cols = Math.max(3, Math.min(7, Math.floor((vw - 24) / 124)))
  const colW = (vw - 24) / cols
  return { left: Math.round(12 + colW * ((i % cols) + 0.5)), top: 96 + Math.floor(i / cols) * 168 }
}
function useViewportWidth() {
  return useSyncExternalStore(
    (change) => { window.addEventListener('resize', change); return () => window.removeEventListener('resize', change) },
    () => window.innerWidth,
    () => 1440,
  )
}

// The page window's title is the document title the page sets (useTitle in src/lib/title.ts), without the
// site name after it.
function usePageTitle() {
  const title = useSyncExternalStore(
    (change) => {
      const watch = new MutationObserver(change)
      watch.observe(document.head, { childList: true, subtree: true, characterData: true })
      return () => watch.disconnect()
    },
    () => document.title,
    () => '',
  )
  const end = ` · ${site.name}`
  return title.endsWith(end) ? title.slice(0, -end.length) : title || site.name
}

// The page window opens large: about 80% of the screen wide (at least 980 px when there is room), from just
// below the menu bar to just above the Dock. Phones show every window full screen (desktop.css).
function pageSize(kind?: string): WindowSize {
  const vw = window.innerWidth
  // Short pages are as tall as their content: Contact is the Contacts card, Not found a small dialog.
  const own = kind === 'contact' ? 720 : kind === 'notfound' ? 420 : 0
  if (own) { const w = Math.min(vw - 24, own); return { w, h: null, at: { x: Math.round((vw - w) / 2), y: 80 } } }
  const w = Math.min(vw - 24, Math.max(980, Math.round(vw * 0.8)))
  return { w, h: window.innerHeight - 144, at: { x: Math.round((vw - w) / 2), y: 40 } }
}

// The page shown in the page window: its address, its kind (data-page) and its content (the route's Outlet).
export type ShellPage = { path: string; visit?: string; kind: string; body: ReactNode }

type Variant = 'info' | 'notes' | 'list' | 'dialog'
const SIZES: Record<Variant, WindowSize> = {
  info: { w: 576, h: 540 },
  notes: { w: 576, h: 450 },
  list: { w: 620, h: 420 },
  dialog: { w: 380, h: null },
}
// Windows with little in them are as tall as their content.
const OWN_SIZE: Record<string, WindowSize> = {
  contact: { w: 720, h: null },
  'all-projects': { w: 860, h: 540 }, // the Finder list with its sidebar (Zafran, 9 Dec 2026): room for Name, Kind and Date on one line
  calendar: { w: 680, h: 520 },
  music: { w: 860, h: 560 }, // Music (Zafran, 11 Dec 2026): room for Apple's player with its cover beside the song list
  photos: { w: 1080, h: 680 }, // the archive opens large; it never covers the menu bar or the Dock
  bin: { w: 900, h: 620 }, // Bin of References & Ideas, as large as Photos
}
const fit = ({ w, h }: WindowSize): WindowSize => ({ w: Math.min(w, window.innerWidth - 24), h: h === null ? null : Math.min(h, window.innerHeight - 144) })

export function Desktop({ page }: { page: ShellPage | null }) {
  const phone = useMedia('(max-width: 599px)')
  const wide = useMedia('(min-width: 1024px)')
  const vw = useViewportWidth()
  const [icons] = useState(desktopIcons)
  const [dock] = useState(() => withSpotlight(dockItems()))
  const settings = desktopSettings()
  const { windows: all, focusedId, open, focus, close, park, minimise, minimiseAll, update } = useWindows()
  // Open windows; a parked one (Music after it is closed) is out of sight and out of every menu.
  const windows = all.filter((w) => !w.parked)
  const [selected, setSelected] = useState<string | null>(null)
  const binEmpty = !settings.references.length && !binBoard // the Bin shows its empty icon while it holds nothing: no references and no investigation board
  const [moved, setMoved] = useState<Record<string, { x: number; y: number }>>({})
  // Stickies: kept in memory only, so a refresh clears them (Zafran, 6 Dec).
  const [notes, setNotes] = useState<Sticky[]>([])
  const [newNote, setNewNote] = useState<number | null>(null)
  const addNote = () => {
    const note = newSticky(notes, phone)
    setNotes((n) => [...n, note])
    setNewNote(note.id)
  }
  const changeNote = (id: number, change: Partial<Sticky>) => setNotes((n) => n.map((s) => (s.id === id ? { ...s, ...change } : s)))
  const frontNote = (id: number) => setNotes((n) => {
    const top = Math.max(...n.map((s) => s.z))
    return n.map((s) => (s.id === id && s.z !== top ? { ...s, z: top + 1 } : s))
  })
  const deleteNote = (id: number) => {
    setNotes((n) => n.filter((s) => s.id !== id))
    pendingFocus.current = document.querySelector<HTMLElement>('[data-dock="stickies"]')
  }
  const navigate = useNavigate()
  const pageTitle = usePageTitle()

  // ---------- Recruiter Spotlight ----------
  // A shared search link (?q=events) opens Spotlight with that search on arrival.
  const [spot, setSpot] = useState<{ query: string } | null>(() => {
    const q = queryParam()
    return q !== null ? { query: q } : null
  })
  const spotOpener = useRef<HTMLElement | null>(null)
  const openSpotlight = (opener?: HTMLElement | null) => {
    if (!SPOTLIGHT) return
    spotOpener.current = opener ?? (document.activeElement as HTMLElement | null)
    setSpot((s) => s ?? { query: '' })
  }
  const closeSpotlight = (refocus = true) => {
    setSpot(null)
    // The search link's ?q= goes when Spotlight closes, so a later refresh does not reopen it.
    if (new URLSearchParams(location.search).has('q')) {
      const url = new URL(location.href)
      url.searchParams.delete('q')
      History.prototype.replaceState.call(history, history.state, '', url.pathname + url.search + url.hash)
    }
    const back = spotOpener.current
    spotOpener.current = null
    if (refocus && back?.isConnected) requestAnimationFrame(() => back.focus({ preventScroll: true }))
  }
  // The panel's code (about 7 KB) loads once the page is idle, so Spotlight opens at once; it is never in the first load.
  useEffect(() => {
    if (!SPOTLIGHT) return
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 2500))
    idle(() => void loadSpotlight(), { timeout: 5000 })
  }, [])
  // Cmd+K (Mac) or Ctrl+K, and "/" when not typing in a field, open Spotlight; Cmd/Ctrl+K again closes it.
  useEffect(() => {
    if (!SPOTLIGHT) return
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        if (document.querySelector('.login-screen')) return // not over the lock screen
        e.preventDefault()
        if (spot) closeSpotlight()
        else openSpotlight()
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing && !spot && !document.querySelector('dialog[open], .login-screen')) {
        e.preventDefault()
        openSpotlight()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  // Where keyboard focus goes after the next change: into a window that opened, or back to whatever
  // opened a window that closed.
  const elements = useRef(new Map<string, HTMLElement>())
  const openers = useRef(new Map<string, HTMLElement>())
  const pendingFocus = useRef<string | HTMLElement | null>(null)
  const register = useCallback((id: string, el: HTMLElement | null) => {
    if (el) elements.current.set(id, el)
    else elements.current.delete(id)
  }, [])
  useLayoutEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    const el = typeof target === 'string' ? elements.current.get(target) : target
    // A window that opens from a page load or a click shows no blue ring around its frame (a Mac shows
    // the front window by its coloured buttons); opened from the keyboard, the ring stays.
    const how = { preventScroll: true, focusVisible: keyboard.current } as FocusOptions
    if (el?.isConnected) el.focus(how)
    else if (focusedId) elements.current.get(focusedId)?.focus(how)
  })
  const keyboard = useRef(false)
  useEffect(() => {
    const onKey = () => { keyboard.current = true }
    const onPointer = () => { keyboard.current = false }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onPointer, true)
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onPointer, true) }
  }, [])

  const dockIcon = (opens: string) => dock.find((d) => d.opens === opens)?.icon
  // The All projects window lists projects in the site's project order, not the homepage's.
  const projects = icons.filter((i) => i.window).sort((a, b) => listIndex(a.id) - listIndex(b.id))

  const openWindow = (id: string, variant: Variant, opener?: HTMLElement) => {
    if (opener) openers.current.set(id, opener)
    const size = id === 'page' ? pageSize(page?.kind) : (id === 'photos' && !settings.photos.length ? { w: 460, h: null } : id === 'bin' && binBoard ? boardWindowSize(binBoard) : OWN_SIZE[id] ? fit(OWN_SIZE[id]) : SIZES[variant])
    open(id, { ...size, centre: id === 'error' })
    pendingFocus.current = id
  }
  const closeWindow = (id: string) => {
    if (id === 'page') return leavePage() // the window closes when the address leaves the page (below)
    // Music is parked, not closed, so Apple's player stays loaded for the next opening (Zafran, 11 Dec).
    if (id === 'music') park(id)
    else close(id)
    pendingFocus.current = openers.current.get(id) ?? id // no opener: the next window takes focus
    openers.current.delete(id)
  }
  const minimiseWindow = (id: string) => {
    minimise(id)
    pendingFocus.current = openers.current.get(id) ?? null
  }

  const openProject = (icon: DesktopIcon, opener?: HTMLElement) => openWindow(`project:${icon.id}`, 'info', opener)
  const openNamed = (name: string, opener?: HTMLElement) => {
    if (name === 'stickies') return addNote() // each click on Stickies adds a note
    if (name === 'spotlight') return spot ? closeSpotlight() : openSpotlight(opener)
    // Publications (Zafran, 9 Dec 2026): no small information window; the Dock icon and the desktop folder
    // open the Publications page itself, with its sidebar.
    if (name === 'publications') {
      if (opener) openers.current.set('page', opener) // closing the page from here gives focus back to the Dock icon
      if (!showPageIfCurrent('/publications/')) navigate({ to: '/publications/' })
      return
    }
    const variant: Variant = name === 'about' || name === 'cv' ? 'notes' : name === 'all-projects' ? 'list' : name === 'bin' ? 'list' : name === 'error' || name === 'help' ? 'dialog' : 'info'
    openWindow(name, variant, opener)
  }

  // The Graduate Portfolio shortcut opens its flipbook in the page window, as a book chosen in Publications does.
  const openBook = (href: string, opener?: HTMLElement) => {
    if (opener) openers.current.set('page', opener) // closing the book gives focus back to the icon
    if (!showPageIfCurrent(href)) navigate({ to: href })
  }

  // Back to the homepage address closes the project windows that lent it. One listener for the desktop's
  // lifetime, reading the latest state through a ref, so it is never missing while the router re-renders.
  const onHome = useRef(() => {})
  onHome.current = () => {
    lenders.current.forEach((id) => { if (windows.some((w) => w.id === id)) closeWindow(id) })
    lenders.current.clear()
    lent.current = false
    addressId.current = null
  }
  useEffect(() => {
    const onPop = () => { if (location.pathname === homeAddress) onHome.current() }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // The page window follows the address: a page opens it (or brings it forward), the homepage closes it.
  const pagePath = page?.path ?? null
  const lastKind = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (pagePath) {
      if (!pagePath.includes('/publications')) openers.current.delete('page') // that opener belongs to Publications only
      // Moving between a short page (Contact, Not found) and a long one: reopen at the right size.
      const short = (k?: string) => k === 'contact' || k === 'notfound'
      if (windows.some((w) => w.id === 'page') && short(page?.kind) !== short(lastKind.current)) close('page')
      lastKind.current = page?.kind
      openWindow('page', 'info')
    } else if (windows.some((w) => w.id === 'page')) {
      close('page')
      pendingFocus.current = openers.current.get('page') ?? 'page' // back to what opened it, or the next window takes focus
      openers.current.delete('page')
      onHome.current() // leaving a page for the homepage also closes the project windows that lent their address
    }
  }, [pagePath, page?.visit]) // every visit, even to the same page, brings the window back (also from minimised)

  // Closing the page window returns to the homepage. When the entry before this one in the browser's history
  // is the homepage, it goes Back, so Back and Forward still make sense; otherwise it opens the homepage.
  const homeIndex = useRef<number | null>(null)
  useEffect(() => {
    if (!pagePath) homeIndex.current = history.state?.__TSR_index ?? null
  })
  const leavePage = () => {
    if (homeIndex.current !== null && history.state?.__TSR_index === homeIndex.current + 1) history.back()
    else navigate({ to: '/' })
  }

  // D5: on the homepage, project windows give the address bar their project's page address (the same one as
  // "Open the full project") without changing page. One history entry covers all open project windows: the
  // first one adds it, focusing another replaces it, closing the last one goes Back. The browser's own history
  // methods are used because the router watches the patched ones. While a page is open nothing changes here.
  const homeAddress = asset('/') ?? '/'
  const addressOf = (id: string | null) => (id?.startsWith('project:') ? icons.find((i) => `project:${i.id}` === id)?.window?.caseStudyHref : undefined)
  const lent = useRef(false) // true while the current history entry is one this desktop added
  const addressId = useRef<string | null>(null)
  const lenders = useRef(new Set<string>()) // project windows that lent the address; Back to the homepage closes them
  useEffect(() => {
    if (pagePath) { lent.current = false; addressId.current = null; return } // the router owns the address now
    const withAddress = windows.filter((w) => addressOf(w.id))
    let id = addressOf(focusedId) ? focusedId : addressId.current
    if (!withAddress.some((w) => w.id === id)) id = withAddress.sort((a, b) => b.z - a.z)[0]?.id ?? null
    if (id === addressId.current) return
    addressId.current = id
    const href = id ? asset(addressOf(id)) : undefined
    if (href && !lent.current) History.prototype.pushState.call(history, { ...history.state, desktopWindow: id }, '', href)
    else if (href) History.prototype.replaceState.call(history, { ...history.state, desktopWindow: id }, '', href)
    else if (lent.current) history.back()
    lent.current = lent.current || !!href
    if (id) lenders.current.add(id)
    document.title = id ? `${windowName(id)} · ${site.name}` : site.site_title
  })
  // A link or menu item to the page that is already open does not change the address, so the router does
  // nothing: bring the page window back here (also from minimised).
  const showPageIfCurrent = (to: string) => {
    if (pagePath && (asset(to) ?? to) === location.pathname) { openWindow('page', 'info'); return true }
    return false
  }
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      // Not for in-page links (#section, the skip link): those scroll inside the page as usual.
      if (a && a.origin === location.origin && !a.hash && showPageIfCurrent(a.pathname)) e.preventDefault()
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  })

  // Escape closes the focused window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Not while a page's own dialog (such as the flipbook's enlarged view) is open: Escape closes that.
      if (e.key === 'Escape' && focusedId && !e.defaultPrevented && !spot && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        closeWindow(focusedId)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const windowContent = (id: string): { title: string; variant: Variant | 'page'; body: ReactNode } | null => {
    if (id === 'page') return page && { title: page.kind === 'contact' ? 'Contacts' : pageTitle, variant: 'page', body: page.body } // Contact: the same title as the Dock's Contacts window
    if (id.startsWith('project:')) {
      const icon = icons.find((i) => `project:${i.id}` === id)
      if (!icon?.window) return null
      return { title: `Information about: ${plainText(icon.window.title)}`, variant: 'info', body: <ProjectBody icon={icon} image={iconImage(icon)} info={icon.window} replace={lent.current} /> }
    }
    switch (id) {
      case 'about':
      case 'cv':
        return { title: `Information about: ${site.name}, ${site.email}`, variant: 'notes', body: <NotesBody start={id} /> }
      case 'photos':
        return { title: 'Photos', variant: 'info', body: <PhotosBody /> }
      case 'calendar':
        return { title: 'Calendar', variant: 'info', body: <CalendarBody /> }
      case 'music':
        return { title: 'Music', variant: 'info', body: <MusicBody icon={dockIcon('music')} /> }
      case 'contact':
        return { title: 'Contacts', variant: 'info', body: <ContactBody /> }
      case 'all-projects':
        return { title: 'All projects', variant: 'list', body: <AllProjectsBody icons={projects} onOpen={openProject} /> }
      case 'error':
        return { title: settings.error.title, variant: 'dialog', body: <ErrorBody icon={dockIcon('error')} onClose={() => closeWindow('error')} /> }
      case 'bin':
        return { title: 'Bin of References & Ideas', variant: 'list', body: <ReferencesBody /> }
      case 'help':
        return { title: 'How to use this desktop', variant: 'dialog', body: <HelpBody /> }
    }
    return null
  }

  // ---------- menu bar ----------
  const shown = windows.filter((w) => !w.minimised)
  // Names for the menu bar: the front window's app, and each open window in the Window menu.
  const APP_NAMES: Record<string, string> = { about: 'Notes', cv: 'Notes', photos: 'Photos', calendar: 'Calendar', music: 'Music', contact: 'Contacts', publications: 'Publications', 'all-projects': 'All projects', error: settings.error.title, bin: 'Bin', help: 'Help' }
  const windowName = (id: string) =>
    id === 'page' ? pageTitle : id.startsWith('project:') ? plainText(icons.find((i) => `project:${i.id}` === id)?.window?.title ?? id) : id === 'about' ? 'Notes: About me' : id === 'cv' ? 'Notes: CV' : (APP_NAMES[id] ?? id)
  const appName = !focusedId ? site.name : focusedId === 'page' || focusedId.startsWith('project:') ? windowName(focusedId) : (APP_NAMES[focusedId] ?? site.name)
  const [copied, setCopied] = useState(false)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  const arrange = () => {
    shown
      .slice()
      .sort((a, b) => a.z - b.z)
      .forEach((w, n) => update(w.id, { x: 60 + n * 32, y: 48 + n * 32, zoomed: false }))
  }
  const menus: Menu[] = [
    // The site's pages are under File (Zafran, 6 Dec 2026: no Go menu); About is the mark and name at the left.
    { name: 'File', items: [
      { label: 'Projects', onSelect: () => showPageIfCurrent('/projects/') || navigate({ to: '/projects/' }) },
      { label: 'Publications', onSelect: () => showPageIfCurrent('/publications/') || navigate({ to: '/publications/' }) },
      ...(site.cv ? [{ label: 'CV (PDF)', href: asset(site.cv) ?? site.cv, newTab: true }] : []),
      { label: 'Contact', onSelect: () => showPageIfCurrent('/contact/') || navigate({ to: '/contact/' }) },
      { separator: true },
      { label: 'Open All projects', onSelect: () => openNamed('all-projects') },
      { separator: true },
      { label: 'Close window', disabled: !focusedId, onSelect: () => focusedId && closeWindow(focusedId) },
    ] },
    { name: 'Edit', items: [
      { label: copied ? 'Email address copied' : 'Copy email address', onSelect: () => {
        navigator.clipboard?.writeText(site.email).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500) }, () => {})
      } },
    ] },
    { name: 'View', items: [
      { label: 'Arrange windows', disabled: !shown.length, onSelect: arrange },
      { label: 'Show desktop', disabled: !shown.length, onSelect: minimiseAll },
    ] },
    { name: 'Window', items: [
      ...(windows.length
        ? windows.map((w) => ({ label: windowName(w.id), checked: w.id === focusedId, onSelect: () => (w.minimised ? open(w.id, { w: w.w, h: w.h }) : focus(w.id)) }))
        : [{ label: 'No windows open', disabled: true, onSelect: () => {} }]),
      { separator: true },
      { label: 'Minimise', disabled: !focusedId, onSelect: () => focusedId && minimiseWindow(focusedId) },
      { label: 'Close all', disabled: !windows.length, onSelect: () => windows.forEach((w) => closeWindow(w.id)) },
    ] },
    { name: 'Help', items: [
      ...(SPOTLIGHT ? [{ label: `Search skills and experience (${isMac ? '⌘' : 'Ctrl+'}K)`, onSelect: () => openSpotlight() }] : []),
      { label: 'How to use this desktop', onSelect: () => openNamed('help') },
    ] },
  ]

  const iconStyle = (icon: DesktopIcon, i: number): CSSProperties => {
    // The Graduate Portfolio label is one line, so on the narrowest phones its icon moves left just enough to keep it on screen.
    if (phone && icon.kind === 'book') { const at = phonePosition(i); return { ...at, left: `min(${at.left}px, calc(100% - 78px))` } }
    if (phone) return phonePosition(i)
    if (!wide && !moved[icon.id]) return tabletPosition(i, vw)
    const at = moved[icon.id] ?? icon
    return { left: `${at.x}%`, top: `${at.y}%` }
  }
  // Spotlight's result icons: a project's own desktop icon, Notes for experience, Books for publications.
  const spotIcon = (doc: SpotDoc) =>
    doc.kind === 'project' ? (() => { const icon = icons.find((i) => i.id === doc.project?.slug); return icon ? iconImage(icon) : undefined })()
      : doc.kind === 'experience' ? dockIcon('about')
        : dockIcon('publications')
  const iconImage = (icon: DesktopIcon) => (icon.kind === 'document' ? settings.documentIcon : icon.image)
  const phoneHeight = phonePosition(icons.length - 1).top + 200

  // The wallpaper is an <img> with a srcset, so each screen downloads the smallest copy that stays sharp
  // (480, 960 and 1600 px wide copies are made by the build); phones get the portrait picture. The desktop
  // picture is kept at 1440 px wide (Zafran, 9 Dec 2026): under the blur in desktop.css a larger copy looks the
  // same and weighed 760 KB instead of 267 KB. The 2880 px original is in the project files if the blur ever goes.
  const wallDesktop = imageProps(settings.wallpaper.desktop, '100vw')
  // Phones get at most the 960 px copy: sharp enough to fill a phone screen, a third of the original's weight.
  const wallPhone = imageProps(settings.wallpaper.phone, PHONE_WALL_SIZES)

  return (
    // On the homepage the desktop is the main content; on other pages the page window holds the page's own
    // <main> and <h1>. (The role changes rather than the element, so the desktop never remounts.)
    <div className="desktop" data-testid="desktop" role={page ? undefined : 'main'} id={page ? undefined : 'main'}>
      {!page && <h1 className="visually-hidden">{site.name}, portfolio</h1>}
      <picture className="desktop-wall">
        <source media="(max-width: 599px)" srcSet={wallPhone.srcSet ?? wallPhone.src} sizes={wallPhone.sizes} />
        <img {...wallDesktop} alt={settings.wallpaper.alt ?? ''} decoding="async" fetchPriority="high" />
      </picture>

      <MenuBar appName={appName} menus={menus} compact={phone} onAbout={() => showPageIfCurrent('/about/') || navigate({ to: '/about/' })} onSpotlight={SPOTLIGHT ? (el) => (spot ? closeSpotlight() : openSpotlight(el)) : undefined} spotlightOpen={!!spot} shortcut={isMac ? '⌘K' : 'Ctrl+K'} />

      <div
        className="desktop-icons"
        style={phone ? { minHeight: phoneHeight } : undefined}
        onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
      >
        {icons.map((icon, i) => (
          <DesktopIconButton
            key={icon.id}
            icon={icon}
            image={iconImage(icon)}
            style={iconStyle(icon, i)}
            selected={selected === icon.id}
            draggable={!phone}
            onMove={(x, y) => setMoved((m) => ({ ...m, [icon.id]: { x, y } }))}
            onOpen={(opener) => {
              setSelected(icon.id)
              if (icon.window) openProject(icon, opener)
              else if (icon.opens) openNamed(icon.opens, opener)
              else if (icon.href) openBook(icon.href, opener)
            }}
          />
        ))}
      </div>

      <div className="desktop-windows">
        {all.map((state) => {
          const content = windowContent(state.id)
          if (!content) return null
          return (
            <WindowFrame
              key={state.id}
              state={state}
              title={content.title}
              variant={content.variant}
              page={state.id === 'page' ? page?.kind : undefined}
              focused={focusedId === state.id}
              movable={!phone}
              resizable={wide && content.variant !== 'dialog'}
              register={register}
              onFocus={() => focus(state.id)}
              onClose={() => closeWindow(state.id)}
              onMinimise={() => minimiseWindow(state.id)}
              onChange={(change) => update(state.id, change)}
            >
              {content.body}
            </WindowFrame>
          )
        })}
      </div>

      {Spotlight && spot && (
        <Suspense fallback={null}>
          <Spotlight
            initialQuery={spot.query}
            iconFor={spotIcon}
            onClose={() => closeSpotlight()}
            onOpenPage={(href) => {
              closeSpotlight(false)
              if (/^https?:/.test(href)) window.open(href, '_blank', 'noopener,noreferrer')
              else if (!showPageIfCurrent(href)) navigate({ to: href })
            }}
            onQuickLook={(slug) => {
              const icon = icons.find((i) => i.id === slug && i.window)
              closeSpotlight(false)
              if (icon) openProject(icon)
            }}
            onOpenCv={() => { closeSpotlight(false); openNamed('cv') }}
          />
        </Suspense>
      )}

      <Stickies notes={notes} focusId={newNote} onChange={changeNote} onFront={frontNote} onDelete={deleteNote} />

      <Dock items={dock} isOpen={(opens) => (opens === 'spotlight' ? !!spot : opens === 'stickies' ? notes.length > 0 : opens === 'publications' ? !!pagePath?.startsWith('/publications') : windows.some((w) => w.id === opens))} onOpen={(opens, opener) => openNamed(opens, opener)} binEmpty={binEmpty} />
    </div>
  )
}
