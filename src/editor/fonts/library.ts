import { useSyncExternalStore } from 'react'
import { EMPTY, FONTS_DIR, isFamilyId, type Typography } from '#/lib/typography'

// The font library while editing: the record (content/typography.yml) and the font files that are
// added, replaced or removed but not yet saved. Shared by the Fonts panel, saving, recovery and
// publishing. The library belongs to the whole website, not to the page being edited.
//
//   base     the record as last loaded or saved (from the website, a draft, or GitHub)
//   record   the record with unsaved changes
//   files    font files added or replaced and not yet saved: repository path -> bytes
//   removed  repository paths of font files to delete when saved
//   source   where base came from, so saving knows what it replaces

export type FontsState = {
  base: Typography
  record: Typography
  files: Map<string, Uint8Array>
  removed: Set<string>
  source: 'website' | 'draft' | 'restored'
  savedAt?: string // ISO time of the last draft saved from this browser
}

const initial = (base: Typography = EMPTY): FontsState => ({ base, record: base, files: new Map(), removed: new Set(), source: 'website' })

let state: FontsState = initial()
const listeners = new Set<() => void>()

export const fonts = {
  get: () => state,
  // Replaces the state; every change is a new object, so React sees it.
  set(next: FontsState) { state = next; listeners.forEach((l) => l()) },
  update(change: (s: FontsState) => FontsState) { fonts.set(change(state)) },
  // Starts again from a record, for example the published one: unsaved changes are dropped.
  reset(base: Typography, source: FontsState['source'] = 'website') { fonts.set({ ...initial(base), source }) },
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
}

export const useFonts = () => useSyncExternalStore(fonts.subscribe, fonts.get, fonts.get)

// Unsaved: the record differs from what was loaded, or files wait to be saved or removed.
export const isDirty = (s: FontsState) => s.files.size > 0 || s.removed.size > 0 || JSON.stringify(s.record) !== JSON.stringify(s.base)

// ---- Where font files may go (decision A9.6, 2 Dec 2026). Every save and publish checks each file
// with these before anything is sent to GitHub, whatever the interface allowed.
export const FONT_PATH = /^content\/fonts\/([a-z0-9][a-z0-9-]{0,62})\/([A-Za-z0-9][A-Za-z0-9._-]{0,120})\.(woff2|woff|ttf|otf)$/
export const fontPath = (familyId: string, fileName: string) => `${FONTS_DIR}/${familyId}/${fileName}`
export const isFontPath = (path: string) => FONT_PATH.test(path) && !path.includes('..') && isFamilyId(path.split('/')[2])

// The first bytes of each font format: a file is a font because of what it contains, not its name.
export function fontFormat(bytes: Uint8Array): 'woff2' | 'woff' | 'ttf' | 'otf' | null {
  if (bytes.byteLength < 4) return null
  const tag = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0
  if (tag === 0x774f4632) return 'woff2'
  if (tag === 0x774f4646) return 'woff'
  if (tag === 0x00010000 || tag === 0x74727565) return 'ttf'
  if (tag === 0x4f54544f) return 'otf'
  return null
}

// Reading the bytes of a font file that is already saved (on the website's main branch or in a
// draft), for previews, merging and replacing. Set by the saving code (./sync.ts) once it knows
// where the library came from; files in `files` are read from there first.
let loader: ((path: string) => Promise<Uint8Array>) | null = null
export const setFontLoader = (load: typeof loader) => { loader = load }
export async function fontBytes(path: string): Promise<Uint8Array> {
  const pending = state.files.get(path)
  if (pending) return pending
  if (!loader) throw new Error('This font file cannot be read yet. Sign in, or wait for the editor to finish loading.')
  return loader(path)
}
