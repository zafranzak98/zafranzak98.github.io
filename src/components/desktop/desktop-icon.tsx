import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import type { DesktopIcon } from '#/lib/desktop'
import { imageProps, photoSize } from '#/lib/site'

type Props = {
  icon: DesktopIcon
  image: string
  style: CSSProperties
  selected: boolean
  draggable: boolean
  onMove: (x: number, y: number) => void // new centre, as % of the desktop
  onOpen: (opener: HTMLElement) => void
}

// One icon on the desktop. A click selects and opens it; dragging moves it (a drag never opens).
export function DesktopIconButton({ icon, image, style, selected, draggable, onMove, onOpen }: Props) {
  const dragged = useRef(false)

  const startDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    if (!draggable || e.button !== 0) return
    const button = e.currentTarget
    const area = button.offsetParent as HTMLElement
    const startX = e.clientX
    const startY = e.clientY
    const centreX = button.offsetLeft
    const centreY = button.offsetTop
    button.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX
      const dy = ev.clientY - startY
      if (!dragged.current && Math.abs(dx) + Math.abs(dy) < 5) return
      dragged.current = true
      const x = Math.min(Math.max(centreX + dx, 0), area.clientWidth)
      const y = Math.min(Math.max(centreY + dy, 0), area.clientHeight)
      onMove((x / area.clientWidth) * 100, (y / area.clientHeight) * 100)
    }
    const up = () => {
      button.removeEventListener('pointermove', move)
      button.removeEventListener('pointerup', up)
      button.removeEventListener('pointercancel', up)
    }
    button.addEventListener('pointermove', move)
    button.addEventListener('pointerup', up)
    button.addEventListener('pointercancel', up)
  }

  return (
    <button
      type="button"
      className={`desktop-icon desktop-icon-${icon.kind}${selected ? ' selected' : ''}`}
      style={style}
      data-desktop-icon={icon.id}
      aria-label={`Open ${icon.label}`}
      onPointerDown={startDrag}
      onClick={(e) => {
        if (dragged.current) {
          dragged.current = false
          return
        }
        onOpen(e.currentTarget)
      }}
    >
      <span className="desktop-icon-thumb">
        <img {...imageProps(image, iconSizes(image))} alt="" decoding="async" draggable={false} />
      </span>
      <span className="desktop-icon-label">{icon.label}</span>
    </button>
  )
}

// How wide the icon is really shown (desktop.css: at most 60 px tall, 120 px wide, 96 px on phones), so the
// browser picks the smallest copy that stays sharp instead of one sized for the widest possible icon.
function iconSizes(image?: string) {
  const size = photoSize(image)
  const wide = size ? Math.ceil((60 * size.width) / size.height) : 120
  return `(max-width: 599px) ${Math.min(96, wide)}px, ${Math.min(120, wide)}px`
}
