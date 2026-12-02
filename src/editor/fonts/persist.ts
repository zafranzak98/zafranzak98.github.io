import type { Typography } from '#/lib/typography'
import { fonts, isDirty, type FontsState } from './library'

// Keeping unsaved font work in this browser, so a closed tab or a crash loses nothing. Font files
// are far too large for localStorage, so they are kept in IndexedDB:
//
//   pending      the unsaved state, written a moment after each change and removed once nothing
//                is pending. Offered back when the editor next opens (pendingFonts, restoreFonts).
//   demo-draft   in the demo only: the "saved draft", which the real editor keeps on GitHub.
//
// If the browser has no IndexedDB, or no room left, the editor carries on and says so in plain
// words; nothing here ever stops the editor.

const DB = 'design-editor-fonts'
const STORE = 'fonts'
const PENDING = 'pending'
const DEMO_DRAFT = 'demo-draft'
const UNAVAILABLE = 'This browser cannot keep unsaved fonts (its storage is blocked or unavailable). Save a draft to keep your changes.'
const FULL = 'This browser has no room left to keep the unsaved fonts. Save a draft to keep your changes.'

// What is kept: the state in plain lists, with the time it was kept.
type Stored = { record: Typography; base: Typography; files: [string, Uint8Array][]; removed: string[]; source: FontsState['source']; savedAt?: string; time: string }

const toStored = (s: FontsState): Stored => ({ record: s.record, base: s.base, files: [...s.files], removed: [...s.removed], source: s.source, savedAt: s.savedAt, time: new Date().toISOString() })
const fromStored = (s: Stored, source: FontsState['source']): FontsState => ({ record: s.record, base: s.base, files: new Map(s.files), removed: new Set(s.removed), source, savedAt: s.savedAt })

// A storage error in plain words: a full browser, or storage that cannot be used at all.
const plain = (error: unknown) => new Error(error instanceof DOMException && error.name === 'QuotaExceededError' ? FULL : UNAVAILABLE)

let opening: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error(UNAVAILABLE))
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(plain(req.error))
    req.onblocked = () => reject(new Error(UNAVAILABLE))
  }).catch((e) => { opening = null; throw e })
  return opening
}

// One read, write or removal, as a promise. Errors (including a full browser) become plain messages.
async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    let tx: IDBTransaction
    try { tx = db.transaction(STORE, mode) } catch (e) { return reject(plain(e)) }
    let result: T
    const req = act(tx.objectStore(STORE))
    req.onsuccess = () => { result = req.result as T }
    tx.oncomplete = () => resolve(result)
    tx.onerror = () => reject(plain(tx.error ?? req.error))
    tx.onabort = () => reject(plain(tx.error ?? req.error))
  })
}
const get = (key: string) => run<Stored | undefined>('readonly', (s) => s.get(key))
const put = (key: string, value: Stored) => run<void>('readwrite', (s) => s.put(value, key))
const remove = (key: string) => run<void>('readwrite', (s) => s.delete(key))

// ---- Recovery of unsaved work.

// Starts keeping the unsaved state, half a second after each change. `onProblem` is told, once, if
// the browser cannot keep it. A state with nothing pending removes what was kept, but only once this
// visit has kept something itself: loading the library at start-up never wipes the previous visit's
// work before it has been offered back. Returns a function that stops it.
export function startFontsRecovery(onProblem: (message: string) => void = () => {}) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let kept = false
  let told = false
  const keep = async () => {
    const s = fonts.get()
    try {
      if (isDirty(s)) { await put(PENDING, toStored(s)); kept = true }
      else if (kept) { await remove(PENDING); kept = false }
    } catch (e) {
      if (!told) { told = true; onProblem((e as Error).message) }
    }
  }
  const stop = fonts.subscribe(() => { clearTimeout(timer); timer = setTimeout(keep, 500) })
  return () => { clearTimeout(timer); stop() }
}

// Unsaved work kept from an earlier visit, with when it was kept, or null (also when the browser
// cannot keep anything).
export async function pendingFonts(): Promise<{ time: string; files: number } | null> {
  try {
    const s = await get(PENDING)
    return s ? { time: s.time, files: s.files.length } : null
  } catch { return null }
}

// Brings the kept work back into the editor.
export async function restoreFonts(): Promise<string> {
  const s = await get(PENDING)
  if (!s) throw new Error('There is no unsaved font work to restore.')
  fonts.set(fromStored(s, 'restored'))
  return 'Your unsaved font changes are back. Save a draft or publish to keep them.'
}

export async function discardPendingFonts(): Promise<void> {
  try { await remove(PENDING) } catch { /* nothing could be kept, so nothing to remove */ }
}

// ---- The demo's saved draft (the real editor saves drafts to GitHub).

export async function saveDemoFontsDraft(s: FontsState): Promise<void> {
  await put(DEMO_DRAFT, toStored(s))
}
export async function demoFontsDraft(): Promise<{ time: string; state: FontsState } | null> {
  try {
    const s = await get(DEMO_DRAFT)
    return s ? { time: s.time, state: fromStored(s, 'draft') } : null
  } catch { return null }
}

// A font file added in this browser (in the demo draft or the kept work), or null. The demo has
// no other way to read font files.
export async function keptFontFile(path: string): Promise<Uint8Array | null> {
  for (const key of [DEMO_DRAFT, PENDING]) {
    try {
      const found = (await get(key))?.files.find(([p]) => p === path)
      if (found) return found[1]
    } catch { return null }
  }
  return null
}
