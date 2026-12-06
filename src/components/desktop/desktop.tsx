import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { desktopIcons, desktopSettings, dockItems, type DesktopIcon } from '#/lib/desktop'
import { asset, imageProps, site } from '#/lib/site'
import { plainText } from '#/components/rich'
import { MenuBar, type Menu } from './menu-bar'
import { DesktopIconButton } from './desktop-icon'
import { Dock } from './dock'
import { useWindows, type WindowSize } from './use-windows'
import { WindowFrame } from './window-frame'
import { AllProjectsBody, BinBody, ContactBody, ErrorBody, HelpBody, NotesBody, ProjectBody, PhotosBody, PublicationsBody } from './window-bodies'
import './desktop.css'

// The homepage: a desktop with icons, windows and a Dock (approved concept, round 5).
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
  return { left: 66 + col * 132 + (row % 2 ? 10 : 0), top: 92 + row * 124 + (col ? 52 : 0) }
}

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
  publications: { w: 460, h: null },
}

export function Desktop() {
  const phone = useMedia('(max-width: 599px)')
  const wide = useMedia('(min-width: 1024px)')
  const [icons] = useState(desktopIcons)
  const [dock] = useState(dockItems)
  const settings = desktopSettings()
  const { windows, focusedId, open, focus, close, minimise, update } = useWindows()
  const [selected, setSelected] = useState<string | null>(null)
  const [binEmpty, setBinEmpty] = useState(() => !desktopSettings().binItems.length) // resets on reload
  const [moved, setMoved] = useState<Record<string, { x: number; y: number }>>({})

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
    if (el?.isConnected) el.focus({ preventScroll: true })
    else if (focusedId) elements.current.get(focusedId)?.focus({ preventScroll: true })
  })

  const dockIcon = (opens: string) => dock.find((d) => d.opens === opens)?.icon
  const projects = icons.filter((i) => i.window)

  const openWindow = (id: string, variant: Variant, opener?: HTMLElement) => {
    if (opener) openers.current.set(id, opener)
    const size = OWN_SIZE[id] ?? (id === 'photos' && !settings.photos.length ? { w: 460, h: null } : SIZES[variant])
    open(id, { ...size, centre: id === 'error' })
    pendingFocus.current = id
  }
  const closeWindow = (id: string) => {
    close(id)
    pendingFocus.current = openers.current.get(id) ?? null
    openers.current.delete(id)
  }
  const minimiseWindow = (id: string) => {
    minimise(id)
    pendingFocus.current = openers.current.get(id) ?? null
  }

  const openProject = (icon: DesktopIcon, opener?: HTMLElement) => openWindow(`project:${icon.id}`, 'info', opener)
  const openNamed = (name: string, opener?: HTMLElement) => {
    const variant: Variant = name === 'about' || name === 'cv' ? 'notes' : name === 'all-projects' ? 'list' : name === 'bin' ? 'list' : name === 'error' || name === 'help' ? 'dialog' : 'info'
    openWindow(name, variant, opener)
  }

  // Project windows give the address bar their project's own page address (the same one as "Open the full
  // project"), without asking the router to change page. One history entry covers all open project windows:
  // the first one adds it, focusing another replaces it, and Back (or closing the last one) leaves it.
  // The browser's own history methods are used because the router watches the patched ones on window.history.
  const home = asset('/') ?? '/'
  const addressOf = (id: string | null) => (id?.startsWith('project:') ? icons.find((i) => `project:${i.id}` === id)?.window?.caseStudyHref : undefined)
  const pushed = useRef(false) // true while the current history entry is one this desktop added
  const addressId = useRef<string | null>(null) // the project window the address and title belong to
  useEffect(() => {
    const withAddress = windows.filter((w) => addressOf(w.id))
    let id = addressOf(focusedId) ? focusedId : addressId.current
    if (!withAddress.some((w) => w.id === id)) id = withAddress.sort((a, b) => b.z - a.z)[0]?.id ?? null
    if (id === addressId.current) return
    addressId.current = id
    const href = id ? asset(addressOf(id)) : undefined
    if (href && !pushed.current) History.prototype.pushState.call(history, { ...history.state, desktopWindow: id }, '', href)
    else if (href) History.prototype.replaceState.call(history, { ...history.state, desktopWindow: id }, '', href)
    else if (pushed.current) history.back() // the popstate handler below clears pushed
    pushed.current = pushed.current || !!href
    const name = id ? windowName(id) : null
    document.title = name ? `${name} · ${site.name}` : site.site_title
  })
  // Back to the homepage address closes the project windows. (The router also hears it, but its own
  // location never left the homepage, so nothing changes there. Forward goes to the full project page.)
  useEffect(() => {
    const onPop = () => {
      if (!pushed.current || location.pathname !== home) return
      pushed.current = false
      windows.filter((w) => addressOf(w.id)).forEach((w) => closeWindow(w.id))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  })

  // Escape closes the focused window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusedId && !e.defaultPrevented) {
        e.preventDefault()
        closeWindow(focusedId)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const windowContent = (id: string): { title: string; variant: Variant; body: ReactNode } | null => {
    if (id.startsWith('project:')) {
      const icon = icons.find((i) => `project:${i.id}` === id)
      if (!icon?.window) return null
      return { title: `Information about: ${plainText(icon.window.title)}`, variant: 'info', body: <ProjectBody icon={icon} image={iconImage(icon)} info={icon.window} /> }
    }
    switch (id) {
      case 'about':
      case 'cv':
        return { title: `Information about: ${site.name}, ${site.email}`, variant: 'notes', body: <NotesBody start={id} /> }
      case 'photos':
        return { title: 'Information about: Photos', variant: 'info', body: <PhotosBody icon={dockIcon('photos') ?? settings.folderIcon} /> }
      case 'contact':
        return { title: 'Contacts', variant: 'info', body: <ContactBody /> }
      case 'publications':
        return { title: 'Information about: Publications', variant: 'info', body: <PublicationsBody icon={settings.folderIcon} /> }
      case 'all-projects':
        return { title: 'All projects', variant: 'list', body: <AllProjectsBody icons={projects} onOpen={openProject} /> }
      case 'error':
        return { title: settings.error.title, variant: 'dialog', body: <ErrorBody icon={dockIcon('error')} onClose={() => closeWindow('error')} /> }
      case 'bin':
        return { title: 'Bin', variant: 'list', body: <BinBody empty={binEmpty} onEmpty={() => setBinEmpty(true)} /> }
      case 'help':
        return { title: 'How to use this desktop', variant: 'dialog', body: <HelpBody /> }
    }
    return null
  }

  // ---------- menu bar ----------
  const shown = windows.filter((w) => !w.minimised)
  // Names for the menu bar: the front window's app, and each open window in the Window menu.
  const APP_NAMES: Record<string, string> = { about: 'Notes', cv: 'Notes', photos: 'Photos', contact: 'Contact', publications: 'Publications', 'all-projects': 'All projects', error: settings.error.title, bin: 'Bin', help: 'Help' }
  const windowName = (id: string) =>
    id.startsWith('project:') ? plainText(icons.find((i) => `project:${i.id}` === id)?.window?.title ?? id) : id === 'about' ? 'Notes: About me' : id === 'cv' ? 'Notes: CV' : (APP_NAMES[id] ?? id)
  const appName = !focusedId ? site.name : focusedId.startsWith('project:') ? windowName(focusedId) : (APP_NAMES[focusedId] ?? site.name)
  const [copied, setCopied] = useState(false)
  const arrange = () => {
    shown
      .slice()
      .sort((a, b) => a.z - b.z)
      .forEach((w, n) => update(w.id, { x: 60 + n * 32, y: 48 + n * 32, zoomed: false }))
  }
  const menus: Menu[] = [
    { name: 'File', items: [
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
      { label: 'Show desktop', disabled: !shown.length, onSelect: () => shown.forEach((w) => minimise(w.id)) },
    ] },
    { name: 'Go', items: [
      { label: 'About', href: asset('/about/') ?? '/about/' },
      { label: 'Projects', href: asset('/projects/') ?? '/projects/' },
      { label: 'Publications', href: asset('/publications/') ?? '/publications/' },
      ...(site.cv ? [{ label: 'CV (PDF)', href: asset(site.cv) ?? site.cv, newTab: true }] : []),
      { label: 'Contact', href: asset('/contact') ?? '/contact' },
    ] },
    { name: 'Window', items: [
      ...(windows.length
        ? windows.map((w) => ({ label: windowName(w.id), checked: w.id === focusedId, onSelect: () => (w.minimised ? open(w.id, { w: w.w, h: w.h }) : focus(w.id)) }))
        : [{ label: 'No windows open', disabled: true, onSelect: () => {} }]),
      { separator: true },
      { label: 'Minimise', disabled: !focusedId, onSelect: () => focusedId && minimiseWindow(focusedId) },
      { label: 'Close all', disabled: !windows.length, onSelect: () => windows.forEach((w) => closeWindow(w.id)) },
    ] },
    { name: 'Help', items: [{ label: 'How to use this desktop', onSelect: () => openNamed('help') }] },
  ]

  const iconStyle = (icon: DesktopIcon, i: number): CSSProperties => {
    if (phone) return phonePosition(i)
    const at = moved[icon.id] ?? icon
    return { left: `${at.x}%`, top: `${at.y}%` }
  }
  const iconImage = (icon: DesktopIcon) => (icon.kind === 'folder' ? settings.folderIcon : icon.kind === 'document' ? settings.documentIcon : icon.image)
  const phoneHeight = phonePosition(icons.length - 1).top + 200

  // The wallpaper is an <img> with a srcset, so each screen downloads the smallest copy that stays sharp
  // (480, 960 and 1600 px wide copies are made by the build); phones get the portrait picture.
  const wallDesktop = imageProps(settings.wallpaper.desktop, '100vw')
  const wallPhone = imageProps(settings.wallpaper.phone, '100vw')

  return (
    <main className="desktop" data-testid="desktop" id="main">
      <h1 className="visually-hidden">{site.name}, portfolio</h1>
      <picture className="desktop-wall">
        <source media="(max-width: 599px)" srcSet={wallPhone.srcSet ?? wallPhone.src} sizes={wallPhone.sizes} />
        <img {...wallDesktop} alt={settings.wallpaper.alt ?? ''} decoding="async" fetchPriority="high" />
      </picture>

      <MenuBar appName={appName} menus={menus} compact={phone} />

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
            }}
          />
        ))}
      </div>

      <div className="desktop-windows">
        {windows.map((state) => {
          const content = windowContent(state.id)
          if (!content) return null
          return (
            <WindowFrame
              key={state.id}
              state={state}
              title={content.title}
              variant={content.variant}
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

      <Dock items={dock} isOpen={(opens) => windows.some((w) => w.id === opens)} onOpen={(opens, opener) => openNamed(opens, opener)} binEmpty={binEmpty} />
    </main>
  )
}
