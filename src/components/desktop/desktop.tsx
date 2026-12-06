import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { desktopIcons, desktopSettings, dockItems, type DesktopIcon } from '#/lib/desktop'
import { asset, site } from '#/lib/site'
import { plainText } from '#/components/rich'
import { Clock } from './clock'
import { DesktopIconButton } from './desktop-icon'
import { Dock } from './dock'
import { useWindows, type WindowSize } from './use-windows'
import { WindowFrame } from './window-frame'
import { AllProjectsBody, BinBody, ContactBody, ErrorBody, NotesBody, ProjectBody, PhotosBody, PublicationsBody } from './window-bodies'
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
  contact: { w: 520, h: null },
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
    const variant: Variant = name === 'about' || name === 'cv' ? 'notes' : name === 'all-projects' ? 'list' : name === 'error' || name === 'bin' ? 'dialog' : 'info'
    openWindow(name, variant, opener)
  }

  // Escape closes the focused window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusedId) {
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
        return { title: 'Information about: Contact', variant: 'info', body: <ContactBody /> }
      case 'publications':
        return { title: 'Information about: Publications', variant: 'info', body: <PublicationsBody icon={settings.folderIcon} /> }
      case 'all-projects':
        return { title: 'All projects', variant: 'list', body: <AllProjectsBody icons={projects} onOpen={openProject} /> }
      case 'error':
        return { title: settings.error.title, variant: 'dialog', body: <ErrorBody icon={dockIcon('error')} onClose={() => closeWindow('error')} /> }
      case 'bin':
        return { title: 'Bin', variant: 'dialog', body: <BinBody /> }
    }
    return null
  }

  const iconStyle = (icon: DesktopIcon, i: number): CSSProperties => {
    if (phone) return phonePosition(i)
    const at = moved[icon.id] ?? icon
    return { left: `${at.x}%`, top: `${at.y}%` }
  }
  const iconImage = (icon: DesktopIcon) => (icon.kind === 'folder' ? settings.folderIcon : icon.kind === 'document' ? settings.documentIcon : icon.image)
  const phoneHeight = phonePosition(icons.length - 1).top + 200

  const wallpaper = {
    '--wall-desktop': `url("${asset(settings.wallpaper.desktop)}")`,
    '--wall-phone': `url("${asset(settings.wallpaper.phone)}")`,
  } as CSSProperties

  return (
    <main className="desktop" data-testid="desktop" id="main" style={wallpaper}>
      <h1 className="visually-hidden">{site.name}, portfolio</h1>
      <div className="desktop-wall" role="img" aria-label={settings.wallpaper.alt ?? ''} aria-hidden={settings.wallpaper.alt ? undefined : true} />

      {/* Menu bar (on hold): a 28 px bar will sit here across the top. When it is added, place it here
          and move .desktop-icons and .desktop-clock down by 28 px in desktop.css. */}

      <Clock />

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

      <Dock items={dock} isOpen={(opens) => windows.some((w) => w.id === opens)} onOpen={(opens, opener) => openNamed(opens, opener)} />
    </main>
  )
}
