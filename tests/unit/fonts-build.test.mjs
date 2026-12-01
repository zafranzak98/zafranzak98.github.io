// The build's font step (scripts/fonts.ts) with real font files from tests/fixtures/fonts. Run: bun test tests/unit
import { afterAll, describe, expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { create } from 'fontkitten'
import { buildFonts, intact, readTypography } from '../../scripts/fonts.ts'
import { parseTypography } from '../../src/lib/typography.ts'

const FIX = 'tests/fixtures/fonts'
const root = mkdtempSync(join(tmpdir(), 'fonts-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
const put = (id, fixture, name = fixture) => { mkdirSync(join(root, 'content/fonts', id), { recursive: true }); cpSync(join(FIX, fixture), join(root, 'content/fonts', id, name)); return `${id}/${name}` }

const mono = { id: 'fragment-mono', name: 'Fragment Mono', category: 'monospace', files: [{ file: put('fragment-mono', 'fragment-mono-regular.woff2'), weight: 400, style: 'normal' }] }
const grotesque = { id: 'sporting', name: 'Sporting Grotesque', files: [{ file: put('sporting', 'sporting-grotesque-bold.ttf'), weight: 700, style: 'normal' }] }
const variable = { id: 'variable', name: 'Variable Sans', files: [{ file: put('variable', 'instrument-sans-variable.woff2'), weight: [400, 700], stretch: [75, 100], style: 'normal' }] }
const steps = { id: 'steps', name: 'Steps Mono', category: 'monospace', licence: { type: 'SIL Open Font License 1.1', reservedName: true, from: 'you' }, files: [{ file: put('steps', 'steps-mono.otf'), weight: 400, style: 'normal' }] }
const unused = { id: 'unused', name: 'Unused', files: [{ file: put('unused', 'fragment-mono-regular.woff2'), weight: 400, style: 'normal' }] }
const record = (roles, families = [mono, grotesque, variable, steps, unused]) => parseTypography({ version: 1, roles, families })

describe('an empty library', () => {
  test('publishes nothing, adds no CSS, and keeps the Instrument Sans preload', async () => {
    const r = await buildFonts(parseTypography(undefined), {}, root)
    expect(r).toMatchObject({ files: [], css: '', preload: [], builtInUsed: true, warnings: [] })
  })
})

describe('a library in use', async () => {
  const r = await buildFonts(record({ text: { family: 'fragment-mono' }, titles: { family: 'sporting' } }), { content: [{ props: { elements: { a: { desktop: { font: 'variable' } }, b: { phone: { font: 'steps' } } } } }] }, root)

  test('publishes only the fonts in use, with names that change with their contents', () => {
    expect(r.warnings.length).toBe(1)
    expect(r.warnings[0]).toMatch(/^Fonts: steps-mono\.otf is published uncompressed \(\d+ KB\) because its licence reserves its name\./)
    expect(r.published.sort()).toEqual(['fragment-mono', 'sporting', 'steps', 'variable'])
    expect(r.files.map((f) => f.fileName).every((n) => /^assets\/fonts\/[a-z-]+-[\d-]+(-italic)?-[a-f0-9]{8}\.(woff2|otf)$/.test(n))).toBe(true)
    expect(r.files.some((f) => f.fileName.includes('unused'))).toBe(false)
  })
  test('converts to WOFF2, trims to Latin, keeps the name and the variable axes', () => {
    const tt = r.files.find((f) => f.fileName.startsWith('assets/fonts/sporting'))
    expect(new DataView(tt.source.buffer, tt.source.byteOffset).getUint32(0)).toBe(0x774f4632) // 'wOF2'
    expect(tt.source.byteLength).toBeLessThan(readFileSync(join(FIX, 'sporting-grotesque-bold.ttf')).byteLength)
    const font = create(Buffer.from(tt.source))
    expect(font.familyName).toBe('Sporting Grotesque')
    expect(font.hasGlyphForCodePoint(0x00e9)).toBe(true) // é kept
    expect(font.hasGlyphForCodePoint(0x0391)).toBe(false) // Greek Alpha trimmed
    const v = create(Buffer.from(r.files.find((f) => f.fileName.startsWith('assets/fonts/variable')).source))
    expect(Object.keys(v.variationAxes).sort()).toEqual(['wdth', 'wght'])
  })
  test('a font whose licence reserves its name is published exactly as uploaded', () => {
    const f = r.files.find((f) => f.fileName.startsWith('assets/fonts/steps'))
    expect(Buffer.compare(Buffer.from(f.source), readFileSync(join(FIX, 'steps-mono.otf')))).toBe(0)
    expect(r.css).toContain("format('opentype')")
  })
  test('writes font faces, size-matched fallbacks, the family variables and the roles', () => {
    expect(r.css).toMatch(/@font-face \{ font-family: 'ff-variable'; src: url\('\/assets\/fonts\/variable-400-700-[a-f0-9]{8}\.woff2'\) format\('woff2'\); font-weight: 400 700; font-style: normal; font-stretch: 75% 100%; font-display: swap; \}/)
    expect(r.css).toMatch(/@font-face \{ font-family: 'ff-fragment-mono-fallback'; src: local\('Courier New'\); ascent-override: [\d.]+%; descent-override: [\d.]+%; line-gap-override: [\d.]+%; size-adjust: [\d.]+%; \}/)
    expect(r.css).not.toContain('undefined')
    expect(r.css).toContain("--ff-fragment-mono: 'ff-fragment-mono', 'ff-fragment-mono-fallback', monospace")
    expect(r.css).toContain('--font-text: var(--ff-fragment-mono)')
    expect(r.css).toContain('--font-titles: var(--ff-sporting)')
  })
  test('preloads the Text and Titles fonts and stops preloading Instrument Sans', () => {
    expect(r.preload.length).toBe(2)
    expect(r.builtInUsed).toBe(false)
  })
})

describe('files that cannot be published', async () => {
  const broken = { id: 'broken', name: 'Broken', files: [{ file: 'broken/broken.otf', weight: 400, style: 'normal' }] }
  mkdirSync(join(root, 'content/fonts/broken'), { recursive: true })
  writeFileSync(join(root, 'content/fonts/broken/broken.otf'), readFileSync(join(FIX, 'steps-mono.otf')).subarray(0, 900))
  const photo = { id: 'photo', name: 'Photo', files: [{ file: 'photo/photo.woff2', weight: 400, style: 'normal' }] }
  mkdirSync(join(root, 'content/fonts/photo'), { recursive: true })
  writeFileSync(join(root, 'content/fonts/photo/photo.woff2'), Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'))
  const missing = { id: 'missing', name: 'Missing', files: [{ file: 'missing/gone.woff2', weight: 400, style: 'normal' }] }
  const r = await buildFonts(parseTypography({ version: 1, roles: { text: { family: 'broken' }, titles: { family: 'missing' }, labels: { family: 'nowhere' } }, families: [broken, photo, missing] }), { font: 'photo' }, root)

  test('are reported in plain words and never stop the build', () => {
    expect(r.warnings.join('\n')).toContain('Broken (broken.otf) was not published: the file is incomplete or not a font')
    expect(r.warnings.join('\n')).toContain('Photo (photo.woff2) was not published: the file is incomplete or not a font')
    expect(r.warnings.join('\n')).toContain('Missing (gone.woff2) was not published: the file is missing from content/fonts')
    expect(r.warnings.join('\n')).toContain('"nowhere" is chosen on the website but is not in the font library')
    expect(r.files).toEqual([])
  })
  test('leave Instrument Sans showing', () => {
    expect(r.css).toBe('')
    expect(r.builtInUsed).toBe(true)
  })
  test('a file replaced outside the editor is noticed, and still published', async () => {
    const changed = { ...mono, id: 'changed', files: [{ file: put('changed', 'fragment-mono-regular.woff2'), weight: 400, style: 'normal', sha256: '0'.repeat(64) }] }
    const s = await buildFonts(parseTypography({ version: 1, roles: { text: { family: 'changed' } }, families: [changed] }), {}, root)
    expect(s.warnings.join()).toContain('was changed outside the editor')
    expect(s.files.length).toBe(1)
  })
})

describe('checks', () => {
  test('a cut-off TrueType or OpenType file is caught; complete fonts pass', () => {
    for (const f of ['sporting-grotesque-bold.ttf', 'steps-mono.otf', 'fragment-mono-regular.woff2', 'instrument-sans-variable.woff2']) expect(intact(readFileSync(join(FIX, f)))).toBe(true)
    expect(intact(readFileSync(join(FIX, 'sporting-grotesque-bold.ttf')).subarray(0, 30000))).toBe(false)
    expect(intact(readFileSync(join(FIX, 'fragment-mono-regular.woff2')).subarray(0, 3000))).toBe(false)
    expect(intact(new Uint8Array(4))).toBe(false)
  })
  test('an invalid typography file stops the build with a plain message', () => {
    mkdirSync(join(root, 'content'), { recursive: true })
    writeFileSync(join(root, 'content/typography.yml'), 'version: 1\nroles:\n  text: {family: "Not An ID"}\n')
    expect(() => readTypography(root)).toThrow('content/typography.yml is not valid, so nothing was published')
    writeFileSync(join(root, 'content/typography.yml'), 'version: [1\n')
    expect(() => readTypography(root)).toThrow('could not be read')
  })
})
