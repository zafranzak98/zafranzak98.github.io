import { useId, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { WindowState } from './use-windows'

const MENU_BAR = 28 // height of the menu bar across the top, in px

const MIN_W = 360
const MIN_H = 220

type Props = {
  state: WindowState
  title: string
  variant: 'info' | 'notes' | 'list' | 'dialog' | 'page'
  page?: string // the page window only: which kind of page its body holds (data-page, for styling)
  focused: boolean
  movable: boolean // dragging by the title bar (not on phones)
  resizable: boolean // corner resizing (desktop widths only)
  register: (id: string, el: HTMLElement | null) => void
  onFocus: () => void
  onClose: () => void
  onMinimise: () => void
  onChange: (change: Partial<WindowState>) => void
  children: ReactNode
}

// Follows the pointer from pointerdown until it is released. `move` receives the distance travelled.
function track(e: ReactPointerEvent<HTMLElement>, move: (dx: number, dy: number) => void) {
  const handle = e.currentTarget
  const startX = e.clientX
  const startY = e.clientY
  handle.setPointerCapture(e.pointerId)
  const onMove = (ev: PointerEvent) => move(ev.clientX - startX, ev.clientY - startY)
  const onUp = () => {
    handle.removeEventListener('pointermove', onMove)
    handle.removeEventListener('pointerup', onUp)
    handle.removeEventListener('pointercancel', onUp)
  }
  handle.addEventListener('pointermove', onMove)
  handle.addEventListener('pointerup', onUp)
  handle.addEventListener('pointercancel', onUp)
}

// One window: title bar with the three buttons, a scrolling body and a resize corner.
export function WindowFrame({ state, title, variant, page, focused, movable, resizable, register, onFocus, onClose, onMinimise, onChange, children }: Props) {
  const titleId = useId()
  const { id, x, y, w, h, z, minimised, zoomed } = state

  const startDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!movable || zoomed || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    const el = e.currentTarget.parentElement!
    const width = el.offsetWidth
    const height = el.offsetHeight
    track(e, (dx, dy) => {
      // The whole window stays inside the browser window.
      const nx = Math.min(Math.max(0, x + dx), Math.max(0, window.innerWidth - width))
      const ny = Math.min(Math.max(MENU_BAR, y + dy), Math.max(MENU_BAR, window.innerHeight - height)) // never under the menu bar
      onChange({ x: nx, y: ny })
    })
  }

  const startResize = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    const el = e.currentTarget.parentElement!
    const width = el.offsetWidth
    const height = el.offsetHeight
    track(e, (dx, dy) => {
      onChange({
        w: Math.min(Math.max(MIN_W, width + dx), window.innerWidth - x),
        h: Math.min(Math.max(MIN_H, height + dy), window.innerHeight - y - 94), // stops above the Dock, like zoom
      })
    })
  }

  const style = zoomed ? { zIndex: z } : { left: x, top: y, width: w, height: h ?? undefined, zIndex: z }

  return (
    <section
      ref={(el) => register(id, el)}
      className={`window window-${variant}${focused ? ' focus' : ''}${zoomed ? ' zoomed' : ''}`}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-window={id}
      data-kind={page} // a page window says which page it holds; Contact takes the Contacts window's frame
      tabIndex={-1}
      hidden={minimised}
      style={style}
      onPointerDown={onFocus}
      onFocus={onFocus}
    >
      <header className="window-bar" onPointerDown={startDrag} onDoubleClick={() => movable && onChange({ zoomed: !zoomed })}>
        <span className="lights">
          <button type="button" className="light-close" aria-label={`Close ${title}`} onClick={onClose} />
          <button type="button" className="light-min" aria-label={`Minimise ${title}`} onClick={onMinimise} />
          <button type="button" className="light-zoom" aria-label={`Zoom ${title}`} aria-pressed={zoomed} onClick={() => onChange({ zoomed: !zoomed })} />
        </span>
        <h2 className="window-title" id={titleId}>{title}</h2>
      </header>
      {page ? (
        // The page's content: the skip link's target, and focusable so it can be scrolled from the keyboard.
        <div className="window-body page-window-body" data-page={page} id="page-content" data-scroll-restoration-id="page-window" tabIndex={0}>{children}</div>
      ) : (
        <div className="window-body">{children}</div>
      )}
      {resizable && !zoomed && <span className="window-resize" aria-hidden="true" onPointerDown={startResize} />}
    </section>
  )
}
