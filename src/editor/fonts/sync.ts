import { parse, stringify } from 'yaml'
import { typography } from 'virtual:fonts'
import { EMPTY, FONTS_DIR, TYPOGRAPHY_FILE, familiesInLayouts, parseTypography, typographyProblems, typographySchema, type Typography } from '#/lib/typography'
import * as github from '../github'
import { fonts, isDirty, setFontLoader, type FontsState } from './library'
import { demoFontsDraft, discardPendingFonts, keptFontFile, pendingFonts, restoreFonts, saveDemoFontsDraft, startFontsRecovery } from './persist'

// Loading and saving the font library: content/typography.yml and the font files in content/fonts.
//
//   Signed in   the library is read from the website (main); a fonts draft is one commit on the
//               drafts branch, with the record and the new font files together.
//   Demo        nothing is read from or sent to GitHub: the library starts from this build's copy,
//               and a draft is kept in this browser only (./persist.ts).

// The explanation at the top of content/typography.yml, kept whenever the editor writes the file.
export const HEADER = `# The website's typography: the font library and the three roles. Managed in the visual editor
# (Fonts); the build turns it into the website's fonts (scripts/fonts.ts).
# - roles: the font each kind of text uses. instrument-sans is the built-in font, loaded as it
#   always has been. Text is paragraphs and interface text, Titles the large capitals, Labels the
#   small terracotta labels.
# - families: the font library. Each font's files are in content/fonts/<id>/.
# version is the format of this file. The build stops with a plain message if this file is not valid.
`

const stamp = () => new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
const readRecord = (text: string | null) => (text === null ? EMPTY : parseTypography(parse(text)))

// Reads saved font files from GitHub at `ref`, then from main (a draft only holds the files it added),
// keeping each file once read so previews do not download it again.
function githubLoader(token: string, ref: string) {
  const read = new Map<string, Promise<Uint8Array>>()
  return (path: string) => {
    let bytes = read.get(path)
    if (!bytes) {
      bytes = (async () => {
        const found = (await github.readBytes(token, path, ref)) ?? (ref !== github.MAIN ? await github.readBytes(token, path, github.MAIN) : null)
        if (!found) throw new Error(`The font file ${path} was not found on the website.`)
        return found
      })()
      bytes.catch(() => read.delete(path)) // a failed read can be tried again
      read.set(path, bytes)
    }
    return bytes
  }
}

// The demo can only read font files added in this browser.
const demoPublished = new Map<string, Uint8Array>() // files "published" in this demo visit
async function demoLoader(path: string) {
  const bytes = demoPublished.get(path) ?? await keptFontFile(path)
  if (bytes) return bytes
  throw new Error('The demo can only show fonts added in this browser. Saved fonts show in the real editor on the website.')
}

// Starts the library: from this build's copy, then (signed in) from the website as it is now, so a
// font added in the website editor since this build is not lost. Unsaved changes are dropped.
export async function loadLibrary({ token, demo }: { token?: string | null; demo: boolean }) {
  fonts.reset(typography)
  if (demo) { setFontLoader(demoLoader); return }
  if (!token) { setFontLoader(null); return }
  fonts.reset(readRecord(await github.readText(token, TYPOGRAPHY_FILE, github.MAIN)))
  setFontLoader(githubLoader(token, github.MAIN))
}

// A fonts draft saved after the library last changed on the website, or null.
export async function fontsDraftOffer(token: string): Promise<{ date: string } | null> {
  const [draft, published] = await Promise.all([github.latestFontsDraft(token, TYPOGRAPHY_FILE), github.lastPublished(token, TYPOGRAPHY_FILE)])
  if (!draft) return null
  if (published && Date.parse(published.date) >= Date.parse(draft.date)) return null
  return { date: draft.date }
}

// Every font file path a record refers to.
const recordPaths = (t: Typography) => t.families.flatMap((f) => f.files.map((x) => `${FONTS_DIR}/${x.file}`))

// Opens the latest fonts draft as unsaved changes to the website's library: the files the draft added
// are read now and held as pending, and the files it removed are marked removed, so publishing a
// draft publishes everything in it (a draft's files exist only on the drafts branch).
export async function openFontsDraft(token: string): Promise<string> {
  const draft = await github.latestFontsDraft(token, TYPOGRAPHY_FILE)
  if (!draft) throw new Error('There is no saved fonts draft.')
  const [base, record] = await Promise.all([
    github.readText(token, TYPOGRAPHY_FILE, github.MAIN).then(readRecord),
    github.readText(token, TYPOGRAPHY_FILE, draft.sha).then(readRecord),
  ])
  const onWebsite = new Set(recordPaths(base))
  const inDraft = recordPaths(record)
  const files = new Map<string, Uint8Array>()
  for (const path of inDraft.filter((x) => !onWebsite.has(x))) {
    const bytes = await github.readBytes(token, path, draft.sha)
    if (!bytes) throw new Error(`The fonts draft is missing ${path}, so it was not opened.`)
    files.set(path, bytes)
  }
  const removed = new Set([...onWebsite].filter((x) => !inDraft.includes(x)))
  fonts.set({ base, record, files, removed, source: 'draft' })
  setFontLoader(githubLoader(token, github.MAIN))
  offers.set({ ...offers.get(), draft: null })
  return `Opened the fonts draft saved ${new Date(draft.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. Its changes are not published until you choose Publish.`
}

// The demo's draft, kept in this browser.
export async function openDemoFontsDraft(): Promise<string> {
  const draft = await demoFontsDraft()
  if (!draft) throw new Error('There is no saved fonts draft in this browser.')
  fonts.set(draft.state)
  offers.set({ draft: null })
  return 'Opened the fonts draft saved in this browser.'
}

// The record as the text of content/typography.yml: the explanation, then the record in the order of
// its schema (version, roles, families), so the same library always gives the same file.
export const recordText = (t: Typography) => HEADER + stringify(t, { lineWidth: 0 })

// Everything a save or publish of the library changes: the record, each new or replaced font file and
// each removed one. A record that is not valid is never saved.
export function fontChanges(s: FontsState): github.Change[] {
  const checked = typographySchema.safeParse(s.record)
  if (!checked.success) throw new Error(`The font library has a problem, so nothing was saved:\n- ${typographyProblems(s.record).join('\n- ')}`)
  const changes: github.Change[] = [{ path: TYPOGRAPHY_FILE, text: recordText(checked.data) }]
  for (const [path, bytes] of s.files) changes.push({ path, bytes })
  for (const path of s.removed) if (!s.files.has(path)) changes.push({ path, text: null })
  return changes
}

// The state as last saved as a draft: any change after it is unsaved again.
let savedState: FontsState | null = null
export const fontsUnsaved = (s: FontsState) => isDirty(s) && s !== savedState

// Saves the library as a draft: nothing is published. The unsaved changes stay in the editor (the
// website has not changed), marked with the time they were saved.
export async function saveFontsDraft({ token, demo }: { token?: string | null; demo: boolean }): Promise<string> {
  const s = fonts.get()
  if (!isDirty(s)) return 'Nothing to save: the fonts have not changed.'
  const changes = fontChanges(s) // checks the record in the demo too
  const saved = () => { if (fonts.get() === s) { savedState = { ...s, savedAt: new Date().toISOString() }; fonts.set(savedState) } }
  if (demo) {
    await saveDemoFontsDraft(s)
    saved()
    return `Fonts draft saved in this browser (${stamp()}). In the real editor it is saved to the drafts branch; nothing is published.`
  }
  if (!token) throw new Error('Sign in to save a draft.')
  const made = await github.saveFontsDraft(token, changes)
  saved()
  if (made === false) return 'Already saved: the fonts draft has not changed.'
  return `Fonts draft saved (${stamp()}). Nothing is published until you choose Publish.`
}

// ---- Starting the library when the editor opens or the sign-in changes.

// What the Fonts panel offers to bring back: a fonts draft saved after the last publish.
type Offers = { draft: { date: string; open: () => Promise<string> } | null }
let offerState: Offers = { draft: null }
const offerListeners = new Set<() => void>()
export const offers = {
  get: () => offerState,
  set(next: Offers) { offerState = next; offerListeners.forEach((l) => l()) },
  subscribe(l: () => void) { offerListeners.add(l); return () => { offerListeners.delete(l) } },
}

let stopRecovery: (() => void) | null = null

// Loads the library, brings back unsaved font work from last time (as the editor does for pages),
// then keeps new work in this browser and looks for a newer fonts draft. `say` shows a message.
export async function startFonts({ token, demo, say }: { token?: string | null; demo: boolean; say: (m: string) => void }) {
  stopRecovery?.()
  stopRecovery = null
  try { await loadLibrary({ token, demo }) } catch (e) { say(`The font library could not be read from the website: ${(e as Error).message}`) }
  if (await pendingFonts()) {
    try { say(await restoreFonts()) } catch { await discardPendingFonts() }
  }
  stopRecovery = startFontsRecovery((m) => say(`Unsaved font changes cannot be kept in this browser (${m}). Save a draft before closing the editor.`))
  offers.set({ draft: null })
  if (demo) { const d = await demoFontsDraft(); if (d && !isDirty(fonts.get())) offers.set({ draft: { date: d.time, open: openDemoFontsDraft } }); return }
  if (token) { try { const d = await fontsDraftOffer(token); if (d && !isDirty(fonts.get())) offers.set({ draft: { date: d.date, open: () => openFontsDraft(token) } }) } catch { /* no offer when GitHub cannot be asked */ } }
}

// The changes to publish with a page, or none when the library has not changed.
export const pendingFontChanges = () => (isDirty(fonts.get()) ? fontChanges(fonts.get()) : [])

// After a publish: the library as published is now the website's.
export function fontsPublished() {
  const s = fonts.get()
  for (const [path, bytes] of s.files) demoPublished.set(path, bytes)
  if (isDirty(s)) fonts.set({ base: s.record, record: s.record, files: new Map(), removed: new Set(), source: 'website' })
}

// Bringing back an earlier version of a page (Versions): any library font its layout names that has
// since been removed from the library is brought back too, with its files from that version, as
// unpublished changes, so the page looks as it did. The website typography (the roles) is shared by
// every page, so it is not changed by bringing back one page. Returns the fonts brought back.
export async function restoreFontsFor(token: string, sha: string, layout: unknown): Promise<string[]> {
  const s = fonts.get()
  const missing = [...familiesInLayouts(layout)].filter((id) => !s.record.families.some((f) => f.id === id))
  if (!missing.length) return []
  const text = await github.readText(token, TYPOGRAPHY_FILE, sha)
  if (text === null) return []
  const then = readRecord(text)
  const back = then.families.filter((f) => missing.includes(f.id))
  const files = new Map(s.files)
  for (const fam of back) for (const f of fam.files) {
    const path = `${FONTS_DIR}/${f.file}`
    const bytes = await github.readBytes(token, path, sha)
    if (!bytes) throw new Error(`The font file ${path} is missing from that version, so the version was not loaded.`)
    files.set(path, bytes)
  }
  const removed = new Set([...s.removed].filter((x) => !files.has(x)))
  fonts.set({ ...s, record: { ...s.record, families: [...s.record.families, ...back] }, files, removed })
  return back.map((f) => f.name)
}
