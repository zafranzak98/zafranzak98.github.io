// Taking font files into the library (src/editor/fonts/intake.ts). Run: bun test tests/unit
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { typographySchema, EMPTY } from '../../src/lib/typography.ts'
import { isFontPath } from '../../src/editor/fonts/library.ts'
import { takeIn, mergeIntake, familyStyles, missingStyles, whereUsed, renameFamily, removeFamily, replaceFile, MAX_FONT_BYTES } from '../../src/editor/fonts/intake.ts'

const fixture = (name) => ({ name, bytes: new Uint8Array(readFileSync(`tests/fixtures/fonts/${name}`)) })
// The same font with a few bytes added at the end: still a complete, readable font, but a different file.
const padded = (f, name = f.name) => ({ name, bytes: new Uint8Array([...f.bytes, 0, 0, 0, 0]) })
const state = (record, extra = {}) => ({ base: record, record, files: new Map(), removed: new Set(), source: 'website', ...extra })
const ALL = ['fragment-mono-regular.woff2', 'instrument-sans-variable.woff2', 'sporting-grotesque-bold.ttf', 'steps-mono.otf']

describe('recognising fonts', () => {
  test('each test font is read with its family, weight, style, width, axes and licence', async () => {
    const r = await takeIn(ALL.map(fixture), EMPTY)
    expect(r.refused).toEqual([])
    expect(r.added.length).toBe(4)
    const by = Object.fromEntries(r.record.families.map((f) => [f.id, f]))
    expect(Object.keys(by).sort()).toEqual(['fragment-mono', 'instrument-sans-upload', 'sporting-grotesque', 'steps-mono'])

    expect(by['fragment-mono']).toMatchObject({ name: 'Fragment Mono', category: 'monospace', source: { kind: 'upload' }, licence: { type: 'SIL Open Font License', url: 'https://scripts.sil.org/OFL', from: 'file' } })
    expect(by['fragment-mono'].files[0]).toMatchObject({ file: 'fragment-mono/fragment-mono-regular.woff2', weight: 400, style: 'normal', bytes: 25224 })
    expect(by['fragment-mono'].files[0].sha256).toMatch(/^[a-f0-9]{64}$/)
    expect(by['fragment-mono'].added).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    // Instrument Sans is built in, so an uploaded copy gets its own ID.
    const inst = by['instrument-sans-upload']
    expect(inst.name).toBe('Instrument Sans')
    expect(inst.files[0]).toMatchObject({ weight: [400, 700], style: 'normal', stretch: [75, 100], axes: { wght: { name: 'Weight', min: 400, default: 400, max: 700 }, wdth: { name: 'Width', min: 75, default: 100, max: 100 } } })

    expect(by['sporting-grotesque'].files[0]).toMatchObject({ file: 'sporting-grotesque/sporting-grotesque-bold.ttf', weight: 700, style: 'normal' })
    // Its file names the licence ("SIL OFL") but not its Reserved Font Name, so that is not marked.
    expect(by['sporting-grotesque'].licence).toEqual({ type: 'SIL Open Font License', from: 'file' })
    expect(by['sporting-grotesque'].category).toBeUndefined()

    // Steps Mono names itself "Steps-Mono"; its file limits embedding to viewing and printing (a note only).
    expect(by['steps-mono'].name).toBe('Steps-Mono')
    expect(by['steps-mono'].files[0]).toMatchObject({ file: 'steps-mono/steps-mono.otf', weight: 400 })
    expect(by['steps-mono'].licence.notes).toContain('viewing and printing')
  })

  test('every new file has a valid path, and the record passes the schema', async () => {
    const r = await takeIn(ALL.map(fixture), EMPTY)
    expect(typographySchema.safeParse(r.record).success).toBe(true)
    expect(r.files.size).toBe(4)
    for (const [path, bytes] of r.files) {
      expect(isFontPath(path)).toBe(true)
      expect(r.record.families.some((f) => f.files.some((x) => `content/fonts/${x.file}` === path && x.bytes === bytes.byteLength))).toBe(true)
    }
  })

  test('odd file names become safe, unique names', async () => {
    const f = fixture('sporting-grotesque-bold.ttf')
    const r = await takeIn([{ name: 'Sporting Grotésque (Bold) FINAL.TTF', bytes: f.bytes }, padded(f, 'Sporting Grotésque (Bold) FINAL.ttf')], EMPTY)
    expect(r.record.families[0].files.map((x) => x.file)).toEqual(['sporting-grotesque/sporting-grotesque-bold-final.ttf', 'sporting-grotesque/sporting-grotesque-bold-final-2.ttf'])
    for (const path of r.files.keys()) expect(isFontPath(path)).toBe(true)
  })
})

describe('grouping', () => {
  test('files of one family in a batch become one family', async () => {
    const f = fixture('sporting-grotesque-bold.ttf')
    const r = await takeIn([f, padded(f, 'other-copy.ttf')], EMPTY)
    expect(r.record.families.length).toBe(1)
    expect(r.record.families[0].files.length).toBe(2)
  })

  test('a family already in the library gets the new file (names compared without capitals)', async () => {
    const first = await takeIn([fixture('sporting-grotesque-bold.ttf')], EMPTY)
    const renamed = renameFamily(first.record, 'sporting-grotesque', 'SPORTING grotesque')
    const second = await takeIn([padded(fixture('sporting-grotesque-bold.ttf'), 'sporting-grotesque-bold.ttf')], renamed)
    expect(second.record.families.length).toBe(1)
    expect(second.record.families[0].files.map((x) => x.file)).toEqual(['sporting-grotesque/sporting-grotesque-bold.ttf', 'sporting-grotesque/sporting-grotesque-bold-2.ttf'])
    expect([...second.files.keys()]).toEqual(['content/fonts/sporting-grotesque/sporting-grotesque-bold-2.ttf'])
  })

  test('a new family never takes an ID already used', async () => {
    const first = await takeIn([fixture('steps-mono.otf')], EMPTY)
    const other = renameFamily(first.record, 'steps-mono', 'Something else')
    const second = await takeIn([padded(fixture('steps-mono.otf'))], other)
    expect(second.record.families.map((f) => f.id)).toEqual(['steps-mono', 'steps-mono-2'])
  })
})

describe('refusing files, with a plain reason', () => {
  test('the same file twice in one batch', async () => {
    const r = await takeIn([fixture('steps-mono.otf'), { ...fixture('steps-mono.otf'), name: 'copy.otf' }], EMPTY)
    expect(r.added.length).toBe(1)
    expect(r.refused).toEqual([{ name: 'copy.otf', why: expect.stringContaining('already in your fonts') }])
  })
  test('a file already in the library', async () => {
    const first = await takeIn([fixture('steps-mono.otf')], EMPTY)
    const r = await takeIn([fixture('steps-mono.otf')], first.record)
    expect(r.files.size).toBe(0)
    expect(r.refused[0].why).toContain('steps-mono.otf in Steps-Mono')
    expect(r.record).toEqual(first.record)
  })
  test('a photo renamed as a font', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(200).fill(7)])
    const r = await takeIn([{ name: 'holiday.woff2', bytes: png }], EMPTY)
    expect(r.refused[0].why).toContain('not a font file')
  })
  test('a file cut off part-way', async () => {
    const ttf = fixture('sporting-grotesque-bold.ttf')
    const woff2 = fixture('fragment-mono-regular.woff2')
    const r = await takeIn([{ name: 'cut.ttf', bytes: ttf.bytes.slice(0, 30000) }, { name: 'cut.woff2', bytes: woff2.bytes.slice(0, 20000) }], EMPTY)
    expect(r.refused.map((x) => x.why)).toEqual([expect.stringContaining('incomplete'), expect.stringContaining('incomplete')])
  })
  test('a file over 10 MB, given as bytes or as a File (not read at all)', async () => {
    const big = new Uint8Array(MAX_FONT_BYTES + 1)
    big.set(fixture('steps-mono.otf').bytes)
    const file = new File([new Uint8Array(MAX_FONT_BYTES + 1)], 'huge.ttf')
    const r = await takeIn([{ name: 'big.otf', bytes: big }, file], EMPTY)
    expect(r.refused.map((x) => x.name)).toEqual(['big.otf', 'huge.ttf'])
    for (const x of r.refused) expect(x.why).toContain('10 MB')
  })
  test('a File is read like bytes', async () => {
    const f = fixture('steps-mono.otf')
    const r = await takeIn([new File([f.bytes], 'Steps Mono.otf')], EMPTY)
    expect(r.record.families[0].files[0].file).toBe('steps-mono/steps-mono.otf')
  })
})

describe('what the panel shows', () => {
  test('styles and missing styles', () => {
    const fam = (files) => ({ files: files.map(([weight, style]) => ({ file: 'a/a.ttf', weight, style })) })
    expect(familyStyles(fam([[700, 'normal'], [400, 'italic'], [400, 'normal']]))).toBe('Regular, Bold, Italic')
    expect(familyStyles(fam([[[400, 700], 'normal'], [[400, 700], 'italic']]))).toBe('400 to 700 variable, 400 to 700 variable italic')
    expect(missingStyles(fam([[400, 'normal'], [700, 'normal']]))).toEqual(['Italic', 'Bold Italic'])
    expect(missingStyles(fam([[[400, 700], 'normal']]))).toEqual([])
  })
  test('where a font is used: roles and pages by name', async () => {
    const { record } = await takeIn([fixture('steps-mono.otf'), fixture('fragment-mono-regular.woff2')], EMPTY)
    const t = { ...record, roles: { titles: { family: 'steps-mono' } } }
    const layouts = {
      'page-home': { content: [{ props: { elements: { title: { font: 'steps-mono' } } } }] },
      'cancel-me-not': { content: [{ props: { elements: { a: { font: 'fragment-mono' }, b: { font: 'titles' } } } }] },
      'page-category-styling': { content: [{ props: { font: 'fragment-mono' } }] },
    }
    const used = whereUsed(t, layouts, { 'cancel-me-not': 'Cancel Me, Not!' })
    expect(used.get('steps-mono')).toEqual(['Titles on the whole website', 'Homepage'])
    expect(used.get('fragment-mono')).toEqual(['Cancel Me, Not!', 'Category: styling'])
  })
})

describe('renaming, removing and replacing', () => {
  test('renaming changes the display name only', async () => {
    const { record } = await takeIn([fixture('steps-mono.otf')], EMPTY)
    const t = renameFamily(record, 'steps-mono', '  Steps  Mono ')
    expect(t.families[0]).toMatchObject({ id: 'steps-mono', name: 'Steps Mono' })
    expect(t.families[0].files).toEqual(record.families[0].files)
    expect(() => renameFamily(record, 'steps-mono', '   ')).toThrow('name')
  })

  test('removing is refused while a role or a page uses the font', async () => {
    const { record } = await takeIn([fixture('steps-mono.otf')], EMPTY)
    const byRole = removeFamily(state({ ...record, roles: { text: { family: 'steps-mono' } } }), 'steps-mono', {})
    expect(byRole).toEqual({ usedBy: ['Text on the whole website'] })
    const byPage = removeFamily(state(record), 'steps-mono', { 'page-about': { content: [{ props: { font: 'steps-mono' } }] } })
    expect(byPage).toEqual({ usedBy: ['About'] })
  })

  test('removing drops files not yet saved and deletes saved ones on the next save', async () => {
    const saved = await takeIn([fixture('steps-mono.otf')], EMPTY)
    const s = state(saved.record) // Steps Mono is saved
    const pending = await takeIn([fixture('fragment-mono-regular.woff2')], s.record)
    const s2 = mergeIntake(s, pending)
    expect(s2.files.size).toBe(1)

    const a = removeFamily(s2, 'fragment-mono', {})
    expect(a.state.files.size).toBe(0)
    expect(a.state.removed.size).toBe(0)
    expect(a.state.record.families.map((f) => f.id)).toEqual(['steps-mono'])

    const b = removeFamily(a.state, 'steps-mono', {})
    expect([...b.state.removed]).toEqual(['content/fonts/steps-mono/steps-mono.otf'])
    expect(b.state.record.families).toEqual([])
    expect(typographySchema.safeParse(b.state.record).success).toBe(true)
    expect(s2.files.size).toBe(1) // the earlier state is untouched
  })

  test('replacing a file keeps the family ID, so every reference survives', async () => {
    const saved = await takeIn([fixture('sporting-grotesque-bold.ttf')], EMPTY)
    const record = { ...saved.record, roles: { titles: { family: 'sporting-grotesque' } } }
    const s = state(record)
    const r = await replaceFile(s, 'sporting-grotesque', 'content/fonts/sporting-grotesque/sporting-grotesque-bold.ttf', padded(fixture('sporting-grotesque-bold.ttf'), 'Sporting Grotesque Bold v2.ttf'))
    expect(r.message).toContain('replaced')
    const fam = r.state.record.families[0]
    expect(fam.id).toBe('sporting-grotesque')
    expect(fam.files.map((x) => x.file)).toEqual(['sporting-grotesque/sporting-grotesque-bold-v2.ttf'])
    expect(r.state.record.roles.titles.family).toBe('sporting-grotesque')
    expect([...r.state.removed]).toEqual(['content/fonts/sporting-grotesque/sporting-grotesque-bold.ttf'])
    expect([...r.state.files.keys()]).toEqual(['content/fonts/sporting-grotesque/sporting-grotesque-bold-v2.ttf'])
    expect(typographySchema.safeParse(r.state.record).success).toBe(true)
  })

  test('replacing with the same file, or a broken one, is refused', async () => {
    const saved = await takeIn([fixture('sporting-grotesque-bold.ttf')], EMPTY)
    const s = state(saved.record)
    const path = 'content/fonts/sporting-grotesque/sporting-grotesque-bold.ttf'
    expect((await replaceFile(s, 'sporting-grotesque', path, fixture('sporting-grotesque-bold.ttf'))).why).toContain('same file')
    expect((await replaceFile(s, 'sporting-grotesque', path, { name: 'x.ttf', bytes: new Uint8Array(40) })).why).toContain('not a font')
  })
})
