// Saving fonts to GitHub (src/editor/github.ts, src/editor/fonts/sync.ts) against a mocked fetch: the
// font rule (decision A9.6) refuses before any request, and font files go up as blobs in one commit.
// Run: bun test tests/unit
import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'

// The editor's word handling and the build's virtual module are not needed here.
mock.module('../../src/editor/elements.tsx', () => ({ wordsAt: () => '', writesFor: () => [] }))
mock.module('virtual:fonts', () => ({ css: '', typography: { version: 1, families: [] } }))
const github = await import('../../src/editor/github.ts')
const sync = await import('../../src/editor/fonts/sync.ts')
const library = await import('../../src/editor/fonts/library.ts')
const { fonts } = library
const persist = await import('../../src/editor/fonts/persist.ts')
const { parseTypography } = await import('../../src/lib/typography.ts')

const font = (tag, size = 64) => { const b = new Uint8Array(size); b.set(new TextEncoder().encode(tag)); return b }
const WOFF2 = new Uint8Array(readFileSync('tests/fixtures/fonts/fragment-mono-regular.woff2'))
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const TTF = new Uint8Array([0, 1, 0, 0, 0, 0, 0, 0])

// A tiny GitHub: answers by method and path, and records every request.
let calls = []
let branches = {}
const PREFIX = 'https://api.github.com/repos/zafranzak98/zafranzak98.github.io'
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
beforeEach(() => {
  calls = []
  branches = { main: 'main-sha' }
  globalThis.fetch = mock(async (url, init = {}) => {
    const method = init.method ?? 'GET'
    const path = String(url).replace(PREFIX, '')
    const body = init.body ? JSON.parse(init.body) : undefined
    calls.push({ method, path, body })
    let m
    if ((m = path.match(/^\/branches\/(.+)$/))) return branches[m[1]] ? json({ name: m[1] }) : json({ message: 'Not Found' }, 404)
    if ((m = path.match(/^\/git\/ref\/heads\/(.+)$/))) return branches[m[1]] ? json({ object: { sha: branches[m[1]] } }) : json({ message: 'Not Found' }, 404)
    if (path === '/git/refs' && method === 'POST') { branches[body.ref.replace('refs/heads/', '')] = body.sha; return json({}, 201) }
    if ((m = path.match(/^\/git\/commits\/(.+)$/))) return json({ sha: m[1], tree: { sha: `tree-of-${m[1]}` } })
    if (path.startsWith('/contents/')) return json({ type: 'file', sha: 'old', size: 8, content: btoa('old') })
    if (path === '/git/blobs') return json({ sha: `blob-${calls.filter((c) => c.path === '/git/blobs').length}` }, 201)
    if (path === '/git/trees') return json({ sha: 'new-tree' }, 201)
    if (path === '/git/commits') return json({ sha: 'new-commit' }, 201)
    if ((m = path.match(/^\/git\/refs\/heads\/(.+)$/)) && method === 'PATCH') { branches[m[1]] = body.sha; return json({}) }
    return json({ message: 'Not Found' }, 404)
  })
})
afterEach(() => { fonts.reset({ version: 1, families: [] }) })

describe('the font rule refuses before asking GitHub', () => {
  const refused = [
    ['a font file with another extension', [{ path: 'content/fonts/mono/mono.svg', bytes: WOFF2 }], 'Only font files'],
    ['a text file in content/fonts', [{ path: 'content/fonts/mono/notes.md', text: 'hello' }], 'does not write text files'],
    ['a font path with ..', [{ path: 'content/fonts/mono/../../../src/x.woff2', bytes: WOFF2 }], 'can only change content files'],
    ['a font file outside content/fonts (public)', [{ path: 'public/media/x.woff2', bytes: WOFF2 }], 'can only change content files'],
    ['a font file outside content/fonts (content)', [{ path: 'content/x.woff2', bytes: WOFF2 }], 'Only font files'],
    ['bytes that are not a font', [{ path: 'content/fonts/mono/mono.woff2', bytes: PNG }], 'is not a WOFF2 font file'],
    ['a font of another kind than its name', [{ path: 'content/fonts/mono/mono.woff2', bytes: TTF }], 'is not a WOFF2 font file'],
    ['text named as a font', [{ path: 'content/fonts/mono/mono.woff2', text: 'wOF2' }], 'does not write text files'],
    ['removing a file in src', [{ path: 'src/main.tsx', text: null }], 'can only change content files'],
    ['removing a file in public', [{ path: 'public/media/photo.jpg', text: null }], 'can only change content files'],
    ['removing something in content/fonts that is not a font', [{ path: 'content/fonts/README.md', text: null }], 'only removes font files'],
    ['a valid change next to a refused one', [{ path: 'content/typography.yml', text: 'version: 1\n' }, { path: 'content/fonts/mono/mono.woff2', bytes: PNG }], 'is not a WOFF2'],
  ]
  for (const [name, changes, message] of refused) {
    test(name, async () => {
      expect(() => github.checkChanges(changes)).toThrow(message)
      await expect(github.publishTogether('t', changes, 'm')).rejects.toThrow(message)
      await expect(github.saveFontsDraft('t', changes)).rejects.toThrow(message)
      expect(calls).toHaveLength(0)
    })
  }
  test('valid changes pass', () => {
    expect(() => github.checkChanges([
      { path: 'content/typography.yml', text: 'version: 1\n' },
      { path: 'content/fonts/mono/mono.woff2', bytes: WOFF2 },
      { path: 'content/fonts/grot/grot-bold.ttf', bytes: TTF },
      { path: 'content/fonts/old/old.otf', text: null },
      { path: 'content/layouts/home.json', text: '{}' },
      { path: 'content/layouts/old.json', text: null },
    ])).not.toThrow()
  })
  test('the existing message for code paths is unchanged', () => {
    expect(() => github.checkChanges([{ path: 'src/x.ts', text: 'x' }])).toThrow('The editor can only change content files, not src/x.ts. Nothing was saved.')
  })
})

describe('one commit with font files', () => {
  const changes = [
    { path: 'content/typography.yml', text: 'version: 1\nfamilies: []\n' },
    { path: 'content/fonts/mono/mono.woff2', bytes: WOFF2 },
    { path: 'content/fonts/old/old.otf', text: null },
  ]
  test('publishing: blobs, then the tree, the commit and main', async () => {
    expect(await github.publishTogether('t', changes, 'Publish fonts')).toBe('new-commit')
    const writes = calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)
    expect(writes).toEqual(['POST /git/blobs', 'POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/main'])
    const blob = calls.find((c) => c.path === '/git/blobs').body
    expect(blob.encoding).toBe('base64')
    expect(Buffer.from(blob.content, 'base64').equals(Buffer.from(WOFF2))).toBe(true)
    const tree = calls.find((c) => c.path === '/git/trees').body
    expect(tree.base_tree).toBe('tree-of-main-sha')
    expect(tree.tree).toEqual([
      { path: 'content/typography.yml', mode: '100644', type: 'blob', content: 'version: 1\nfamilies: []\n' },
      { path: 'content/fonts/mono/mono.woff2', mode: '100644', type: 'blob', sha: 'blob-1' },
      { path: 'content/fonts/old/old.otf', mode: '100644', type: 'blob', sha: null },
    ])
    expect(calls.find((c) => c.path === '/git/commits' && c.method === 'POST').body).toEqual({ message: 'Publish fonts', tree: 'new-tree', parents: ['main-sha'] })
    expect(calls.at(-1).body).toEqual({ sha: 'new-commit', force: false })
  })
  test('a fonts draft goes to the drafts branch, made from main the first time', async () => {
    expect(await github.saveFontsDraft('t', changes)).toBe('new-commit')
    expect(calls.find((c) => c.path === '/git/refs').body).toEqual({ ref: 'refs/heads/design-drafts', sha: 'main-sha' })
    expect(calls.find((c) => c.path === '/git/commits' && c.method === 'POST').body.message).toBe('Design editor: fonts draft')
    expect(calls.at(-1)).toMatchObject({ method: 'PATCH', path: '/git/refs/heads/design-drafts' })
    expect(calls.some((c) => c.path === '/git/refs/heads/main' && c.method === 'PATCH')).toBe(false)
  })
  test('a publish that lost the race keeps its message', async () => {
    const plain = globalThis.fetch
    globalThis.fetch = mock(async (url, init) => (init?.method === 'PATCH' ? json({ message: 'not a fast forward' }, 422) : plain(url, init)))
    await expect(github.publishTogether('t', changes, 'm')).rejects.toThrow('The website changed a moment ago. Nothing was saved; publish again.')
  })
})

describe('reading', () => {
  test('a file over 1 MB is read through its blob', async () => {
    const big = font('wOF2', 1_500_000)
    globalThis.fetch = mock(async (url) => {
      calls.push(String(url))
      if (String(url).includes('/contents/')) return json({ type: 'file', sha: 'big', size: big.length, content: '', encoding: 'none' })
      if (String(url).includes('/git/blobs/big')) return json({ sha: 'big', encoding: 'base64', content: Buffer.from(big).toString('base64') })
      return json({}, 404)
    })
    const read = await github.readBytes('t', 'content/fonts/a/a.woff2', 'main')
    expect(Buffer.from(read).equals(Buffer.from(big))).toBe(true)
  })
  test('a missing file is null; text keeps accents', async () => {
    globalThis.fetch = mock(async (url) => (String(url).includes('missing') ? json({}, 404) : json({ type: 'file', sha: 's', size: 6, content: Buffer.from('Café ✓').toString('base64') })))
    expect(await github.readBytes('t', 'content/missing.yml', 'main')).toBeNull()
    expect(await github.readText('t', 'content/typography.yml', 'main')).toBe('Café ✓')
  })
})

describe('base64', () => {
  test('a 2 MB buffer encodes exactly as Node does, and back', () => {
    const bytes = new Uint8Array(2 * 1024 * 1024 + 3)
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 7919 + (i >> 8)) & 0xff
    const b64 = github.bytesToBase64(bytes)
    expect(b64).toBe(Buffer.from(bytes).toString('base64'))
    expect(Buffer.from(github.base64ToBytes(b64)).equals(Buffer.from(bytes))).toBe(true)
  })
})

describe('the changes a fonts save makes', () => {
  const mono = { id: 'mono', name: 'Mono', category: 'monospace', files: [{ file: 'mono/mono.woff2', weight: 400, style: 'normal' }] }
  test('the record as valid YAML with its explanation, then files and removals', () => {
    fonts.set({ ...fonts.get(), record: { families: [mono], roles: { text: { family: 'mono' } }, version: 1 }, files: new Map([['content/fonts/mono/mono.woff2', WOFF2]]), removed: new Set(['content/fonts/old/old.otf']) })
    const changes = sync.fontChanges(fonts.get())
    expect(changes.map((c) => c.path)).toEqual(['content/typography.yml', 'content/fonts/mono/mono.woff2', 'content/fonts/old/old.otf'])
    const text = changes[0].text
    expect(text.startsWith(sync.HEADER)).toBe(true)
    expect(text.slice(sync.HEADER.length).startsWith('version: 1\nroles:')).toBe(true) // the schema's order, not the order it was set in
    expect(parseTypography(parse(text))).toEqual(parseTypography({ version: 1, roles: { text: { family: 'mono' } }, families: [mono] }))
    expect(changes[1].bytes).toBe(WOFF2)
    expect(changes[2].text).toBeNull()
    expect(() => github.checkChanges(changes)).not.toThrow()
  })
  test('the explanation is the one in content/typography.yml', () => {
    const committed = readFileSync('content/typography.yml', 'utf8')
    expect(committed.startsWith(sync.HEADER)).toBe(true)
    expect(sync.recordText(parseTypography(parse(committed)))).toBe(committed)
  })
  test('a record that is not valid is refused', () => {
    fonts.set({ ...fonts.get(), record: { version: 1, families: [{ ...mono, id: 'Bad Id' }] } })
    expect(() => sync.fontChanges(fonts.get())).toThrow('The font library has a problem, so nothing was saved')
  })
  test('a file both replaced and removed is only written', () => {
    fonts.set({ ...fonts.get(), record: { version: 1, families: [mono] }, files: new Map([['content/fonts/mono/mono.woff2', WOFF2]]), removed: new Set(['content/fonts/mono/mono.woff2']) })
    expect(sync.fontChanges(fonts.get()).filter((c) => c.path === 'content/fonts/mono/mono.woff2')).toHaveLength(1)
  })
  test('saving a draft in the demo never contacts GitHub', async () => {
    fonts.set({ ...fonts.get(), record: { version: 1, families: [mono] }, files: new Map([['content/fonts/mono/mono.woff2', WOFF2]]) })
    // No IndexedDB here, so the demo draft cannot be kept: a plain message, and still no request.
    await expect(sync.saveFontsDraft({ token: 't', demo: true })).rejects.toThrow('This browser cannot keep unsaved fonts')
    expect(calls).toHaveLength(0)
  })
  test('saving a draft when signed in: one commit on the drafts branch, the changes kept', async () => {
    fonts.set({ ...fonts.get(), record: { version: 1, families: [mono] }, files: new Map([['content/fonts/mono/mono.woff2', WOFF2]]) })
    const message = await sync.saveFontsDraft({ token: 't', demo: false })
    expect(message).toStartWith('Fonts draft saved (')
    expect(calls.at(-1)).toMatchObject({ method: 'PATCH', path: '/git/refs/heads/design-drafts' })
    expect(fonts.get().files.size).toBe(1)
    expect(fonts.get().savedAt).toBeString()
    expect(fonts.get().base).toEqual({ version: 1, families: [] })
  })
})

describe('loading the library and fonts drafts', () => {
  const { fontBytes } = library
  const yml = (families) => `version: 1\nfamilies: ${JSON.stringify(families)}\n`
  const mono = { id: 'mono', name: 'Mono', files: [{ file: 'mono/mono.woff2', weight: 400, style: 'normal' }] }
  const draftOnly = { id: 'draft', name: 'Draft', files: [{ file: 'draft/draft.woff2', weight: 400, style: 'normal' }] }
  // main has mono; the draft (commit d1) adds draft-only; dates decide whether the draft is offered.
  const site = (draftDate, mainDate) => mock(async (url) => {
    const u = new URL(String(url))
    const path = u.pathname.replace('/repos/zafranzak98/zafranzak98.github.io', '')
    const ref = u.searchParams.get('ref')
    calls.push(`${path}${u.search}`)
    const file = (bytes) => json({ type: 'file', sha: 'x', size: bytes.length, content: Buffer.from(bytes).toString('base64') })
    if (path === '/commits') {
      const date = u.searchParams.get('sha') === 'design-drafts' ? draftDate : mainDate
      return json(date ? [{ sha: u.searchParams.get('sha') === 'design-drafts' ? 'd1' : 'm1', commit: { message: u.searchParams.get('sha') === 'design-drafts' ? 'Design editor: fonts draft' : 'Publish', author: { date } } }] : [])
    }
    if (path === '/contents/content/typography.yml') return file(new TextEncoder().encode(yml(ref === 'd1' ? [mono, draftOnly] : [mono])))
    if (path === '/contents/content/fonts/mono/mono.woff2' && ref === 'main') return file(WOFF2)
    if (path === '/contents/content/fonts/draft/draft.woff2' && ref === 'd1') return file(TTF)
    return json({ message: 'Not Found' }, 404)
  })
  test('signed in: the record from main, and saved files read from main', async () => {
    globalThis.fetch = site(null, '2026-12-01T10:00:00Z')
    await sync.loadLibrary({ token: 't', demo: false })
    expect(fonts.get()).toMatchObject({ source: 'website', base: { families: [{ id: 'mono' }] } })
    expect(Buffer.from(await fontBytes('content/fonts/mono/mono.woff2')).equals(Buffer.from(WOFF2))).toBe(true)
    await fontBytes('content/fonts/mono/mono.woff2')
    expect(calls.filter((c) => c.includes('mono.woff2'))).toHaveLength(1) // read once, then kept
    await expect(fontBytes('content/fonts/none/none.woff2')).rejects.toThrow('was not found on the website')
  })
  test('a fonts draft is offered only when newer than the website, and opens as unpublished changes', async () => {
    globalThis.fetch = site('2026-12-01T09:00:00Z', '2026-12-01T10:00:00Z')
    expect(await sync.fontsDraftOffer('t')).toBeNull()
    globalThis.fetch = site('2026-12-01T11:00:00Z', '2026-12-01T10:00:00Z')
    expect(await sync.fontsDraftOffer('t')).toEqual({ date: '2026-12-01T11:00:00Z' })
    await sync.openFontsDraft('t')
    // base is the website, record is the draft, and the draft's own files are pending, so publishing it
    // carries everything the draft holds (they exist only on the drafts branch).
    expect(fonts.get()).toMatchObject({ source: 'draft', base: { families: [{ id: 'mono' }] }, record: { families: [{ id: 'mono' }, { id: 'draft' }] } })
    expect([...fonts.get().files.keys()]).toEqual(['content/fonts/draft/draft.woff2'])
    expect(await fontBytes('content/fonts/draft/draft.woff2')).toEqual(TTF) // from the draft
    expect(await fontBytes('content/fonts/mono/mono.woff2')).toEqual(WOFF2) // not in the draft: from main
    const paths = sync.fontChanges(fonts.get()).map((c) => c.path)
    expect(paths).toEqual(['content/typography.yml', 'content/fonts/draft/draft.woff2'])
  })
  test('a fonts draft that removed a font marks that file removed', async () => {
    globalThis.fetch = mock(async (url) => {
      const u = new URL(String(url))
      const path = u.pathname.replace('/repos/zafranzak98/zafranzak98.github.io', '')
      const ref = u.searchParams.get('ref')
      if (path === '/commits') return json([{ sha: 'd2', commit: { message: 'Design editor: fonts draft', author: { date: '2026-12-01T11:00:00Z' } } }])
      if (path === '/contents/content/typography.yml') return json({ type: 'file', sha: 'x', content: Buffer.from(yml(ref === 'd2' ? [] : [mono])).toString('base64') })
      return json({ message: 'Not Found' }, 404)
    })
    await sync.openFontsDraft('t')
    expect([...fonts.get().removed]).toEqual(['content/fonts/mono/mono.woff2'])
    expect(sync.fontChanges(fonts.get()).map((c) => [c.path, c.text === null])).toEqual([['content/typography.yml', false], ['content/fonts/mono/mono.woff2', true]])
  })
  test('the demo starts from the build and reads nothing from GitHub', async () => {
    const before = globalThis.fetch
    await sync.loadLibrary({ token: 't', demo: true })
    await expect(fontBytes('content/fonts/mono/mono.woff2')).rejects.toThrow('The demo can only show fonts added in this browser')
    expect(before.mock.calls).toHaveLength(0)
  })
})

// Recovery of unsaved work (src/editor/fonts/persist.ts) with a small in-memory IndexedDB. Kept last in
// this file: once the store has opened, it stays open for the tests that follow.
describe('keeping unsaved fonts in this browser', () => {
  const kept = new Map()
  let full = false
  const later = (fn) => setTimeout(fn, 0)
  beforeAll(() => { globalThis.indexedDB = fakeIndexedDB })
  const fakeIndexedDB = {
    open() {
      const req = {}
      const db = {
        createObjectStore() {},
        transaction() {
          const tx = {}
          const request = (act) => { const r = {}; later(() => { try { r.result = act(); r.onsuccess?.(); tx.oncomplete?.() } catch (e) { tx.error = e; tx.onerror?.() } }); return r }
          tx.objectStore = () => ({
            get: (k) => request(() => structuredClone(kept.get(k))),
            put: (v, k) => request(() => { if (full) throw new DOMException('full', 'QuotaExceededError'); kept.set(k, structuredClone(v)) }),
            delete: (k) => request(() => { kept.delete(k) }),
          })
          return tx
        },
      }
      later(() => { req.result = db; req.onupgradeneeded?.(); req.onsuccess?.() })
      return req
    },
  }
  const mono = { id: 'mono', name: 'Mono', files: [{ file: 'mono/mono.woff2', weight: 400, style: 'normal' }] }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))

  test('kept half a second after a change, restored with its bytes, removed once nothing is pending', async () => {
    const problems = []
    const stop = persist.startFontsRecovery((m) => problems.push(m))
    fonts.set({ ...fonts.get(), record: { version: 1, families: [mono] }, files: new Map([['content/fonts/mono/mono.woff2', WOFF2]]) })
    expect(await persist.pendingFonts()).toBeNull()
    await wait(600)
    expect(await persist.pendingFonts()).toMatchObject({ files: 1 })
    fonts.reset({ version: 1, families: [] })
    expect(await persist.restoreFonts()).toContain('back')
    expect(fonts.get().source).toBe('restored')
    expect(Buffer.from(fonts.get().files.get('content/fonts/mono/mono.woff2')).equals(Buffer.from(WOFF2))).toBe(true)
    expect(await persist.keptFontFile('content/fonts/mono/mono.woff2')).toBeInstanceOf(Uint8Array)
    fonts.reset({ version: 1, families: [] })
    await wait(600)
    expect(await persist.pendingFonts()).toBeNull()
    expect(problems).toEqual([])
    stop()
  })
  test('loading the library at start-up does not wipe the last visit\'s work', async () => {
    kept.set('pending', { record: { version: 1, families: [mono] }, base: { version: 1, families: [] }, files: [], removed: [], source: 'website', time: '2026-12-02T10:00:00.000Z' })
    const stop = persist.startFontsRecovery()
    fonts.reset({ version: 1, families: [] })
    await wait(600)
    expect(await persist.pendingFonts()).toEqual({ time: '2026-12-02T10:00:00.000Z', files: 0 })
    await persist.discardPendingFonts()
    expect(await persist.pendingFonts()).toBeNull()
    stop()
  })
  test('a full browser is reported once in plain words, never thrown', async () => {
    full = true
    const problems = []
    const stop = persist.startFontsRecovery((m) => problems.push(m))
    fonts.set({ ...fonts.get(), record: { version: 1, families: [mono] } })
    await wait(600)
    fonts.set({ ...fonts.get(), record: { version: 1, families: [mono, { ...mono, id: 'two', files: [{ file: 'two/two.woff2', weight: 400, style: 'normal' }] }] } })
    await wait(600)
    expect(problems).toEqual(['This browser has no room left to keep the unsaved fonts. Save a draft to keep your changes.'])
    stop()
    full = false
  })
  test('the demo draft is kept separately and opens again', async () => {
    fonts.set({ ...fonts.get(), record: { version: 1, families: [mono] }, files: new Map([['content/fonts/mono/mono.woff2', WOFF2]]) })
    expect(await sync.saveFontsDraft({ demo: true })).toStartWith('Fonts draft saved in this browser')
    expect(calls).toHaveLength(0)
    fonts.reset({ version: 1, families: [] })
    await sync.openDemoFontsDraft()
    expect(fonts.get()).toMatchObject({ source: 'draft', record: { families: [{ id: 'mono' }] } })
    expect(kept.has('demo-draft')).toBe(true)
  })
})

describe('bringing back an earlier version of a page (phase 3)', () => {
  const yml = (families) => `version: 1\nfamilies: ${JSON.stringify(families)}\n`
  const mono = { id: 'mono', name: 'Mono', files: [{ file: 'mono/mono.woff2', weight: 400, style: 'normal' }] }
  const then = (u) => {
    const url = new URL(String(u)); const path = url.pathname.replace('/repos/zafranzak98/zafranzak98.github.io', ''); const ref = url.searchParams.get('ref')
    if (path === '/contents/content/typography.yml' && ref === 'v1') return json({ type: 'file', sha: 'x', content: Buffer.from(yml([mono])).toString('base64') })
    if (path === '/contents/content/fonts/mono/mono.woff2' && ref === 'v1') return json({ type: 'file', sha: 'y', content: Buffer.from(WOFF2).toString('base64') })
    return json({ message: 'Not Found' }, 404)
  }
  test('a font the old layout uses, since removed, comes back with its file as an unpublished change', async () => {
    fonts.reset({ version: 1, families: [] })
    globalThis.fetch = mock(async (u) => then(u))
    const back = await sync.restoreFontsFor('t', 'v1', { content: [{ props: { look: { desktop: { font: 'mono' } } } }] })
    expect(back).toEqual(['Mono'])
    expect(fonts.get().record.families.map((f) => f.id)).toEqual(['mono'])
    expect(fonts.get().files.get('content/fonts/mono/mono.woff2')).toEqual(WOFF2)
    expect(sync.fontChanges(fonts.get()).map((c) => c.path)).toEqual(['content/typography.yml', 'content/fonts/mono/mono.woff2'])
  })
  test('nothing is read when the layout uses no missing font, and the roles are never changed', async () => {
    fonts.reset({ version: 1, roles: { titles: { family: 'instrument-sans' } }, families: [mono] })
    globalThis.fetch = mock(async (u) => then(u))
    expect(await sync.restoreFontsFor('t', 'v1', { content: [{ props: { look: { desktop: { font: 'mono' } } } }] })).toEqual([])
    expect(globalThis.fetch.mock.calls).toHaveLength(0)
    expect(fonts.get().record.roles).toEqual({ titles: { family: 'instrument-sans' } })
  })
})
