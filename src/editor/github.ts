// Saving layouts to the repository, with the same sign-in and the same permissions as the
// website editor (Sveltia): the Sveltia CMS Authenticator on the site owner's Cloudflare account
// returns a GitHub sign-in for this repository only. The editor writes only under content/layouts,
// so the build guard treats every publish exactly like a website editor save.
//
//   Save draft  -> branch "design-drafts": nothing is published.
//   Publish     -> main: the normal build, checks and publish run, and a failed check
//                  publishes nothing.
//   History     -> every published version of the page, from the save history of main.

import { parseDocument } from 'yaml'
import { wordsAt, writesFor, type Edits } from './elements'
import { fontFormat, isFontPath } from './fonts/library'

const OWNER = 'zafranzak98'
const REPO = 'zafranzak98.github.io'
const AUTH = 'https://sveltia-cms-auth.zafranzak98.workers.dev'
export const MAIN = 'main'
export const DRAFTS = 'design-drafts'
export const layoutPath = (slug: string) => `content/layouts/${slug}.json`

// Opens the sign-in window and waits for the authenticator's reply. The authenticator only
// releases a sign-in to pages served from the site's own addresses.
export function signIn(): Promise<string> {
  return new Promise((resolve, reject) => {
    const popup = window.open(`${AUTH}/auth?provider=github&site_id=${encodeURIComponent(location.hostname)}`, 'design-sign-in', 'width=600,height=700')
    if (!popup) return reject(new Error('The sign-in window was blocked. Allow pop-ups for this site and try again.'))
    const onMessage = ({ data, origin, source }: MessageEvent) => {
      if (origin !== new URL(AUTH).origin || typeof data !== 'string') return
      if (data === 'authorizing:github') { (source as Window).postMessage(data, origin); return }
      const match = data.match(/^authorization:github:(success|error):(.+)$/s)
      if (!match) return
      window.removeEventListener('message', onMessage)
      const content = JSON.parse(match[2])
      if (match[1] === 'success' && content.token) resolve(content.token)
      else reject(new Error(content.error ?? 'Sign-in failed.'))
    }
    window.addEventListener('message', onMessage)
  })
}

// Who the sign-in belongs to. null means GitHub refused it (expired or withdrawn).
export async function whoAmI(token: string): Promise<string | null> {
  const res = await fetch('https://api.github.com/user', { headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' } })
  if (res.status === 401) return null
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
  return ((await res.json()) as { login?: string }).login ?? ''
}

async function api(token: string, path: string, init: RequestInit = {}) {
  // GitHub lets a browser reuse an answer for a minute. Publishing must read what is there now.
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}${path}`, {
    cache: 'no-store',
    ...init,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...init.headers },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GitHub answered ${res.status}: ${(await res.json().catch(() => ({}))).message ?? res.statusText}`)
  return res.json()
}

// Bytes <-> base64 for GitHub. Font files can be megabytes, so the bytes are turned into characters
// a slice at a time (one character per byte) and encoded once, never added up character by character.
export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = []
  for (let i = 0; i < bytes.length; i += 0x8000) parts.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)))
  return btoa(parts.join(''))
}
export function base64ToBytes(b64: string): Uint8Array {
  const chars = atob(b64.replace(/\s/g, ''))
  const bytes = new Uint8Array(chars.length)
  for (let i = 0; i < chars.length; i++) bytes[i] = chars.charCodeAt(i)
  return bytes
}
// Text <-> base64 for the GitHub contents API, keeping accents and symbols intact.
const toBase64 = (text: string) => bytesToBase64(new TextEncoder().encode(text))
const fromBase64 = (b64: string) => new TextDecoder().decode(base64ToBytes(b64))

export type Saved = { layout: unknown; sha: string } | null

export async function readLayout(token: string, slug: string, ref: string): Promise<Saved> {
  const file = await api(token, `/contents/${layoutPath(slug)}?ref=${encodeURIComponent(ref)}`)
  return file ? { layout: JSON.parse(fromBase64(file.content)), sha: file.sha } : null
}

// Creates the drafts branch from main the first time a draft is saved.
async function ensureDrafts(token: string) {
  if (await api(token, `/branches/${DRAFTS}`)) return
  const main = await api(token, `/git/ref/heads/${MAIN}`)
  await api(token, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${DRAFTS}`, sha: main.object.sha }) })
}

// Writes the layout over the branch's current copy; every save stays in the branch history.
export async function writeLayout(token: string, slug: string, layout: unknown, branch: string, message: string) {
  if (branch === DRAFTS) await ensureDrafts(token)
  const current = await readLayout(token, slug, branch)
  return api(token, `/contents/${layoutPath(slug)}`, {
    method: 'PUT',
    body: JSON.stringify({ message, branch, content: toBase64(`${JSON.stringify(layout, null, 2)}\n`), ...(current && { sha: current.sha }) }),
  })
}

// Every published version of a page's layout, newest first.
export async function history(token: string, slug: string) {
  const commits = (await api(token, `/commits?sha=${MAIN}&path=${encodeURIComponent(layoutPath(slug))}&per_page=30`)) ?? []
  return commits.map((c: { sha: string; commit: { message: string; author: { date: string } } }) => ({ sha: c.sha, date: c.commit.author.date, message: c.commit.message }))
}

// The latest saved draft, if one was saved after the drafts branch was made.
export async function latestDraft(token: string, slug: string) {
  const [last] = (await api(token, `/commits?sha=${DRAFTS}&path=${encodeURIComponent(layoutPath(slug))}&per_page=1`)) ?? []
  if (!last?.commit.message.startsWith('Design editor: draft')) return null
  return { sha: last.sha as string, date: last.commit.author.date as string, message: 'Latest draft' }
}

// Going back to the standard layout removes the saved file; its history stays in the repository.
export async function removeLayout(token: string, slug: string, message: string) {
  const current = await readLayout(token, slug, MAIN)
  if (!current) return
  await api(token, `/contents/${layoutPath(slug)}`, { method: 'DELETE', body: JSON.stringify({ message, branch: MAIN, sha: current.sha }) })
}

// Writes changed words into the project's content file on main, the file the website editor
// (Sveltia) also edits. Each changed field is compared with what the editor started from: if
// someone has changed the same words in the website editor since, nothing is written.
const describe = (field: string) => {
  const [name, index, part] = field.split(':')
  if (name === 'labels') return `the "${index.replace(/_/g, ' ')}" label`
  if (index !== undefined && /^\d+$/.test(index)) return `${name.replace(/_/g, ' ')} ${Number(index) + 1}${part ? ` ${part}` : ''}`
  return `the ${name.replace(/_/g, ' ')}`
}

// The changed words for one content file: the file's new text, or null when nothing changes.
// Each changed field is compared with what the editor started from: if someone has changed the
// same words in the website editor since, nothing is written.
// Settings that are yes or no are stored as such (the homepage clock and weather switches).
const BOOLEAN = /^clock:(show|weather)$/
// A content file's YAML: the front matter of a Markdown file, or the whole of a .yml file.
function splitFile(text: string, yaml: boolean) {
  if (yaml) return { head: text, body: null as string | null }
  const parts = text.match(/^---\n([\s\S]*?\n)---\n?([\s\S]*)$/)
  if (!parts) throw new Error('A content file is not in the expected format. Nothing was saved.')
  return { head: parts[1], body: parts[2] }
}
const getter = (doc: ReturnType<typeof parseDocument>) => (path: (string | number)[]) => {
  const node = doc.getIn(path)
  return node && typeof node === 'object' && 'toJSON' in node ? (node as { toJSON: () => unknown }).toJSON() : node
}
// The words the fields show in a content file now, for the check against someone else's change.
export async function currentWords(token: string, path: string, fields: string[]): Promise<Edits> {
  const file = await api(token, `/contents/${path}?ref=${MAIN}`)
  if (!file) return {}
  const doc = parseDocument(splitFile(fromBase64(file.content), path.endsWith('.yml')).head)
  return Object.fromEntries(fields.map((f) => [f, wordsAt(f, getter(doc))]))
}

function withWords(text: string, edits: Edits, startedWith: (field: string) => string, label?: string, yaml = false) {
  const parts = splitFile(text, yaml)
  const doc = parseDocument(parts.head)
  const get = getter(doc)
  const clashes = Object.keys(edits).filter((field) => {
    const now = wordsAt(field, get)
    return now !== startedWith(field) && now !== edits[field]
  })
  if (clashes.length) throw new Error(`These words were changed in the website editor after this page was opened: ${label ?? clashes.map(describe).join(', ')}. Nothing was saved. Reload the editor to see that change, then make yours again.`)
  for (const [field, words] of Object.entries(edits)) {
    for (const [at, value] of writesFor(field, words)) {
      if (value === undefined) doc.deleteIn(at)
      else doc.setIn(at, doc.createNode(BOOLEAN.test(field) ? String(value) === 'true' : typeof value === 'string' ? value.trim() : value))
    }
  }
  const updated = parts.body === null ? doc.toString({ lineWidth: 0 }) : `---\n${doc.toString({ lineWidth: 0 })}---\n${parts.body}`
  return updated === text ? null : updated
}

// A file to change: words to write into it, its whole new text (null removes it), or `compose`, which works
// out the new text from the file as it is in the version being published (and can stop the publish).
// `bytes` is a font file's contents (added or replaced); only font files are saved as bytes.
export type Change = { path: string; edits?: Edits; startedWith?: (field: string) => string; text?: string | null; compose?: (current: string | null) => string | null; bytes?: Uint8Array; label?: string; from?: Record<string, string> }

// What the editor may write (decision A9.6, 2 Dec 2026). Every function that writes calls this first, so a
// mistake in the editor is refused here, before GitHub is asked, and can never change the website's code
// (the build guard checks this too):
//   - font files only at content/fonts/<font id>/<file>.(woff2|woff|ttf|otf), and only bytes that really
//     are a font of that kind, or their removal;
//   - everything else as text content under content/, never inside content/fonts.
const CONTENT_PATH = /^content\/[a-z0-9][a-z0-9/_.-]*$/i
const inFonts = (path: string) => path.startsWith('content/fonts/')
export function checkChanges(changes: Change[]): void {
  const outside = changes.filter((c) => !CONTENT_PATH.test(c.path) || c.path.includes('..'))
  if (outside.length) throw new Error(`The editor can only change content files, not ${outside.map((c) => c.path).join(', ')}. Nothing was saved.`)
  for (const c of changes) {
    const extension = c.path.split('.').pop()
    if (c.bytes !== undefined) {
      if (!isFontPath(c.path)) throw new Error(`Only font files can be saved as files, and only in content/fonts/<font>/ as .woff2, .woff, .ttf or .otf, not ${c.path}. Nothing was saved.`)
      if (fontFormat(c.bytes) !== extension) throw new Error(`${c.path} is not a ${extension?.toUpperCase()} font file. Nothing was saved.`)
      if (c.text !== undefined || c.edits || c.compose) throw new Error(`${c.path} is a font file and cannot also be changed as text. Nothing was saved.`)
    } else if (inFonts(c.path)) {
      // Inside content/fonts only font files may be removed; nothing is ever written there as text.
      if (c.text !== null || c.edits || c.compose) throw new Error(`The editor does not write text files in content/fonts (${c.path}). Nothing was saved.`)
      if (!isFontPath(c.path)) throw new Error(`The editor only removes font files from content/fonts, not ${c.path}. Nothing was saved.`)
    }
  }
}

// Saves every changed file on a branch in one step (one commit). GitHub accepts the step only if
// nothing else reached the branch since the files were read, so nothing is left half-saved and no
// one's change is overwritten. Returns the new commit, or false when nothing changed.
export async function commitTogether(token: string, branch: string, changes: Change[], message: string): Promise<string | false> {
  checkChanges(changes)
  if (branch === DRAFTS) await ensureDrafts(token)
  const head = await api(token, `/git/ref/heads/${branch}`)
  if (!head) throw new Error(`The branch ${branch} was not found. Nothing was saved.`)
  const base = head.object.sha as string
  // These reads do not depend on each other, so they go to GitHub together.
  const [commit, files] = await Promise.all([
    api(token, `/git/commits/${base}`),
    Promise.all(changes.map((c) => (c.edits || c.compose || c.text === null ? api(token, `/contents/${c.path}?ref=${base}`) : null))),
  ])
  const tree: { path: string; mode: '100644'; type: 'blob'; content?: string; sha?: string | null }[] = []
  for (const [i, change] of changes.entries()) {
    const file = files[i]
    if (change.bytes) {
      // Font files go up as blobs first (base64), one at a time so a large library never sits in
      // memory twice over; the tree then points at each blob.
      const blob = await api(token, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: bytesToBase64(change.bytes), encoding: 'base64' }) })
      tree.push({ path: change.path, mode: '100644', type: 'blob', sha: blob.sha })
    } else if (change.edits) {
      if (!file) throw new Error(`${change.path} was not found. Nothing was saved.`)
      const updated = withWords(fromBase64(file.content), change.edits, change.startedWith!, change.label, change.path.endsWith('.yml'))
      if (updated !== null) tree.push({ path: change.path, mode: '100644', type: 'blob', content: updated })
    } else if (change.compose) {
      const text = change.compose(file ? fromBase64(file.content) : null)
      if (text !== null) tree.push({ path: change.path, mode: '100644', type: 'blob', content: text })
      else if (file) tree.push({ path: change.path, mode: '100644', type: 'blob', sha: null })
    } else if (change.text === null) {
      if (file) tree.push({ path: change.path, mode: '100644', type: 'blob', sha: null })
    } else if (change.text !== undefined) {
      tree.push({ path: change.path, mode: '100644', type: 'blob', content: change.text })
    }
  }
  if (!tree.length) return false
  const next = await api(token, '/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: commit.tree.sha, tree }) })
  if (next.sha === commit.tree.sha) return false
  const made = await api(token, '/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: next.sha, parents: [base] }) })
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/git/refs/heads/${branch}`, {
    method: 'PATCH',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify({ sha: made.sha, force: false }),
  })
  const again = branch === MAIN ? 'publish again' : 'save again'
  if (res.status === 422 || res.status === 409) throw new Error(`The ${branch === MAIN ? 'website' : 'draft'} changed a moment ago. Nothing was saved; ${again}.`)
  if (!res.ok) throw new Error(`GitHub answered ${res.status}. Nothing was saved.`)
  return made.sha as string
}

// Publishing saves every changed file in one step: the page's words, any shared category names,
// its layout and font library changes. Returns the new version (commit) of the website's content,
// or false when nothing changed.
export const publishTogether = (token: string, changes: Change[], message: string) => commitTogether(token, MAIN, changes, message)

// Font drafts: the record and font files saved together on the drafts branch; nothing is published.
export const FONTS_DRAFT = 'Design editor: fonts draft'
export const saveFontsDraft = (token: string, changes: Change[], message = FONTS_DRAFT) => commitTogether(token, DRAFTS, changes, message)

// Reads a file's bytes on a branch or at a version, or null when it is not there. The contents API
// leaves out files over 1 MB, so those are read through their blob instead.
export async function readBytes(token: string, path: string, ref: string): Promise<Uint8Array | null> {
  const file = await api(token, `/contents/${path}?ref=${encodeURIComponent(ref)}`)
  if (!file) return null
  if (Array.isArray(file) || (file.type && file.type !== 'file')) throw new Error(`${path} is not a file.`)
  if (file.content || !file.size) return base64ToBytes(file.content ?? '')
  const blob = await api(token, `/git/blobs/${file.sha}`)
  if (!blob) throw new Error(`${path} could not be read from GitHub.`)
  return base64ToBytes(blob.content)
}
export async function readText(token: string, path: string, ref: string): Promise<string | null> {
  const bytes = await readBytes(token, path, ref)
  return bytes && new TextDecoder().decode(bytes)
}

// The latest commit on a branch that changed a file: its version and date.
async function lastChange(token: string, branch: string, path: string) {
  const [last] = (await api(token, `/commits?sha=${branch}&path=${encodeURIComponent(path)}&per_page=1`)) ?? []
  return last ? { sha: last.sha as string, date: last.commit.author.date as string, message: last.commit.message as string } : null
}
// The latest fonts draft, if the last change to the record on the drafts branch was one.
export async function latestFontsDraft(token: string, recordPath: string) {
  const last = await lastChange(token, DRAFTS, recordPath)
  return last?.message.startsWith(FONTS_DRAFT) ? { sha: last.sha, date: last.date } : null
}
// When the record last changed on the website (main), or null if it never has.
export const lastPublished = (token: string, path: string) => lastChange(token, MAIN, path)

// Writes changed words into the project's content file on main (kept for the word tests).
export async function writeWords(token: string, slug: string, edits: Edits, startedWith: (field: string) => string) {
  const path = `content/projects/${slug}.md`
  const file = await api(token, `/contents/${path}?ref=${MAIN}`)
  if (!file) throw new Error('The project file was not found.')
  const updated = withWords(fromBase64(file.content), edits, startedWith)
  if (updated === null) return false
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`, {
    method: 'PUT',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify({ message: `Design editor: words for ${slug}`, branch: MAIN, content: toBase64(updated), sha: file.sha }),
  })
  if (res.status === 409) throw new Error('The project file changed a moment ago. Nothing was saved; publish again.')
  if (!res.ok) throw new Error(`GitHub answered ${res.status}. Nothing was saved.`)
  return true
}
