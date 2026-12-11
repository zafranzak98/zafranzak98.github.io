import { useEffect, useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'

// Stickies (Zafran, 6 Dec 17:54): notes a visitor can add, write in, move, resize, recolour and delete.
// They live only in this page's memory: nothing is saved, and a refresh clears them. No storage, no accounts.

export const STICKY_COLOURS = [
  { key: 'yellow', label: 'Yellow' },
  { key: 'blue', label: 'Blue' },
  { key: 'green', label: 'Green' },
  { key: 'pink', label: 'Pink' },
  { key: 'purple', label: 'Purple' },
  { key: 'grey', label: 'Grey' },
] as const
export type StickyColour = (typeof STICKY_COLOURS)[number]['key']
export type Sticky = { id: number; x: number; y: number; w: number; h: number; colour: StickyColour; text: string; z: number }

const MENU_BAR = 28
const MIN_W = 160
const MIN_H = 120
const STEP = 10 // keyboard move and resize step, px

// Keeps a note on screen: below the menu bar, inside the browser window.
export function clampSticky(s: Sticky): Sticky {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const w = Math.min(Math.max(MIN_W, s.w), vw - 16)
  const h = Math.min(Math.max(MIN_H, s.h), vh - MENU_BAR - 16)
  return { ...s, w, h, x: Math.min(Math.max(0, s.x), vw - w), y: Math.min(Math.max(MENU_BAR, s.y), vh - h) }
}

// Where a new note goes: near the top right, each new one a little lower and to the left, like the app.
export function newSticky(existing: Sticky[], phone: boolean): Sticky {
  const id = Math.max(0, ...existing.map((s) => s.id)) + 1
  const n = existing.length % 6
  const vw = window.innerWidth
  const w = phone ? Math.min(240, vw - 100) : 240
  const z = Math.max(0, ...existing.map((s) => s.z)) + 1
  const colour = STICKY_COLOURS[(id - 1) % STICKY_COLOURS.length].key
  // On a phone a new note starts below a window's 44 px title bar (menu bar 28 + gap + bar), so it never
  // covers the window buttons of whatever is open.
  const at = phone ? { x: 84 + n * 8, y: 104 + n * 24 } : { x: vw - w - 60 - n * 28, y: 64 + n * 28 }
  return clampSticky({ id, ...at, w, h: 200, colour, text: '', z })
}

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

type Props = {
  notes: Sticky[]
  focusId: number | null // a note just created: its text box takes focus
  onChange: (id: number, change: Partial<Sticky>) => void
  onFront: (id: number) => void
  onDelete: (id: number) => void
}

export function Stickies({ notes, focusId, onChange, onFront, onDelete }: Props) {
  const boxes = useRef(new Map<number, HTMLTextAreaElement>())
  useEffect(() => {
    if (focusId != null) boxes.current.get(focusId)?.focus({ preventScroll: true })
  }, [focusId])

  // Keeps every note on screen when the browser window gets smaller.
  useEffect(() => {
    const onResize = () => notes.forEach((s) => {
      const c = clampSticky(s)
      if (c.x !== s.x || c.y !== s.y || c.w !== s.w || c.h !== s.h) onChange(s.id, c)
    })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  })

  if (!notes.length) return null
  return (
    <div className="stickies" aria-label="Stickies" role="region">
      {notes.map((s, i) => {
        const set = (change: Partial<Sticky>) => onChange(s.id, clampSticky({ ...s, ...change }) )
        const startMove = (e: ReactPointerEvent<HTMLElement>) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return
          onFront(s.id)
          track(e, (dx, dy) => set({ x: s.x + dx, y: s.y + dy }))
        }
        const startResize = (e: ReactPointerEvent<HTMLElement>) => {
          if (e.button !== 0) return
          e.stopPropagation()
          onFront(s.id)
          track(e, (dx, dy) => set({ w: s.w + dx, h: s.h + dy }))
        }
        // Arrow keys on the title strip move the note; with Shift they resize it.
        const onKey = (e: KeyboardEvent<HTMLElement>) => {
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
          if (!d) return
          e.preventDefault()
          if (e.shiftKey) set({ w: s.w + d[0] * STEP, h: s.h + d[1] * STEP })
          else set({ x: s.x + d[0] * STEP, y: s.y + d[1] * STEP })
        }
        const name = `Note ${i + 1}`
        return (
          <section
            key={s.id}
            className={`sticky sticky-${s.colour}`}
            data-sticky={s.id}
            aria-label={name}
            style={{ left: s.x, top: s.y, width: s.w, height: s.h, zIndex: s.z }}
            onPointerDown={() => onFront(s.id)}
          >
            <div
              className="sticky-bar"
              onPointerDown={startMove}
              onKeyDown={onKey}
              tabIndex={0}
              role="group"
              aria-label={`${name}: drag to move. Arrow keys move it, Shift and arrow keys resize it.`}
            >
              <button type="button" className="sticky-delete" aria-label={`Delete ${name}`} onClick={() => onDelete(s.id)} />
              <span className="sticky-colours" role="radiogroup" aria-label={`Colour of ${name}`}>
                {STICKY_COLOURS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={s.colour === c.key}
                    aria-label={c.label}
                    className={`sticky-swatch sticky-${c.key}`}
                    onClick={() => onChange(s.id, { colour: c.key })}
                  />
                ))}
              </span>
            </div>
            <textarea
              ref={(el) => { if (el) boxes.current.set(s.id, el); else boxes.current.delete(s.id) }}
              className="sticky-text"
              aria-label={`Text of ${name}`}
              placeholder="Write a note…"
              value={s.text}
              spellCheck
              onChange={(e) => onChange(s.id, { text: e.target.value })}
            />
            <span className="sticky-resize" aria-hidden="true" onPointerDown={startResize} />
          </section>
        )
      })}
    </div>
  )
}
