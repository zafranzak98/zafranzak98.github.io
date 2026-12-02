import { parse, stringify } from 'yaml'
import { typography } from 'virtual:fonts'
import { EMPTY, TYPOGRAPHY_FILE, parseTypography, typographyProblems, typographySchema, type Typography } from '#/lib/typography'
import * as github from '../github'
import { fonts, isDirty, setFontLoader, type FontsState } from './library'
import { demoFontsDraft, keptFontFile, saveDemoFontsDraft } from './persist'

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
async function demoLoader(path: string) {
  const bytes = await keptFontFile(path)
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

// Opens the latest fonts draft in place of the website's library.
export async function openFontsDraft(token: string): Promise<string> {
  const draft = await github.latestFontsDraft(token, TYPOGRAPHY_FILE)
  if (!draft) throw new Error('There is no saved fonts draft.')
  fonts.reset(readRecord(await github.readText(token, TYPOGRAPHY_FILE, draft.sha)), 'draft')
  setFontLoader(githubLoader(token, draft.sha))
  return `Opened the fonts draft saved ${new Date(draft.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.`
}

// The demo's draft, kept in this browser.
export async function openDemoFontsDraft(): Promise<string> {
  const draft = await demoFontsDraft()
  if (!draft) throw new Error('There is no saved fonts draft in this browser.')
  fonts.set(draft.state)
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

// Saves the library as a draft: nothing is published. The unsaved changes stay in the editor (the
// website has not changed), marked with the time they were saved.
export async function saveFontsDraft({ token, demo }: { token?: string | null; demo: boolean }): Promise<string> {
  const s = fonts.get()
  if (!isDirty(s)) return 'Nothing to save: the fonts have not changed.'
  const changes = fontChanges(s) // checks the record in the demo too
  const saved = () => { if (fonts.get() === s) fonts.set({ ...s, savedAt: new Date().toISOString() }) }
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
