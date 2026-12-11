import { useCallback, useRef, useState } from 'react'

// The window manager's state: which windows are open, where they sit, their size and stacking order.
// Each window has a fixed id: "project:<icon id>", or "about", "cv", "photos", "contact", "publications",
// "all-projects", "error", "bin", or "page" (the window that shows the current page of the site).

export type WindowState = {
  id: string
  x: number
  y: number
  w: number
  h: number | null // null: as tall as its content
  z: number
  minimised: boolean
  zoomed: boolean
  parked?: boolean // closed, but kept in the page, hidden (only Music, so its player stays loaded)
}

export type WindowSize = { w: number; h: number | null; centre?: boolean; at?: { x: number; y: number } }

const MARGIN = 12
const MENU_BAR = 28 // windows open below the menu bar

export function useWindows() {
  const [windows, setWindows] = useState<WindowState[]>([])
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const topZ = useRef(1)
  const opened = useRef(0)
  const current = useRef(windows)
  current.current = windows

  // The topmost window that is still showing, which takes focus when the focused one goes away.
  const nextFocus = (list: WindowState[], except: string) =>
    list.filter((w) => w.id !== except && !w.minimised).sort((a, b) => b.z - a.z)[0]?.id ?? null

  const open = useCallback((id: string, size: WindowSize) => {
    setWindows((list) => {
      const z = ++topZ.current
      const existing = list.find((w) => w.id === id)
      if (existing) return list.map((w) => (w.id === id ? { ...w, z, minimised: false, parked: false } : w))
      // New windows open in staggered positions, so a second one never hides the first exactly.
      const vw = window.innerWidth
      const vh = window.innerHeight
      const w = Math.min(size.w, vw - MARGIN * 2)
      const h = size.h === null ? null : Math.min(size.h, vh - 140)
      const n = opened.current++
      let x = Math.round(vw * 0.15) + ((n * 110) % 440)
      let y = 50 + ((n * 45) % 180)
      if (size.centre) {
        x = Math.round((vw - w) / 2)
        y = Math.round(vh * 0.3)
      }
      if (size.at) ({ x, y } = size.at)
      x = Math.max(MARGIN, Math.min(x, vw - w - MARGIN))
      y = Math.max(MENU_BAR + MARGIN, Math.min(y, vh - (h ?? 200) - MARGIN))
      return [...list, { id, x, y, w, h, z, minimised: false, zoomed: false }]
    })
    setFocusedId(id)
  }, [])

  const focus = useCallback((id: string) => {
    setWindows((list) => {
      const top = list.reduce((m, w) => Math.max(m, w.z), 0)
      const win = list.find((w) => w.id === id)
      if (!win || win.z === top) return list
      const z = ++topZ.current
      return list.map((w) => (w.id === id ? { ...w, z } : w))
    })
    setFocusedId(id)
  }, [])

  const close = useCallback((id: string) => {
    setFocusedId((f) => (f === id ? nextFocus(current.current, id) : f))
    setWindows((list) => list.filter((w) => w.id !== id))
  }, [])

  const minimise = useCallback((id: string) => {
    setFocusedId((f) => (f === id ? nextFocus(current.current, id) : f))
    setWindows((list) => list.map((w) => (w.id === id ? { ...w, minimised: true } : w)))
  }, [])

  // Close a window but keep it in the page, hidden: it reopens where it was, with its content as it was.
  const park = useCallback((id: string) => {
    setFocusedId((f) => (f === id ? nextFocus(current.current, id) : f))
    setWindows((list) => list.map((w) => (w.id === id ? { ...w, minimised: true, parked: true, zoomed: false } : w)))
  }, [])

  // View > Show desktop: every window to the Dock at once, and no window keeps the focus.
  const minimiseAll = useCallback(() => {
    setFocusedId(null)
    setWindows((list) => list.map((w) => ({ ...w, minimised: true })))
  }, [])

  const update = useCallback((id: string, change: Partial<WindowState>) => {
    setWindows((list) => list.map((w) => (w.id === id ? { ...w, ...change } : w)))
  }, [])

  return { windows, focusedId, open, focus, close, park, minimise, minimiseAll, update }
}
