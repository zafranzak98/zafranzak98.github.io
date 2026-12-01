// The typography record and the CSS it becomes (src/lib/typography.ts). Run: bun test tests/unit
import { describe, expect, test } from 'bun:test'
import {
  BUILT_IN_STACK, EMPTY, familiesInLayouts, familiesInUse, fontValue, axesValue, featuresValue, latinText, parseTypography, roleCss, roleSettings, typographyProblems,
} from '../../src/lib/typography.ts'

const family = (id, extra = {}) => ({ id, name: id, files: [{ file: `${id}/${id}.woff2`, weight: 400, style: 'normal' }], ...extra })
const with_ = (roles, families = [family('mono', { category: 'monospace' })]) => parseTypography({ version: 1, roles, families })
const available = (t) => new Map(t.families.map((f) => [f.id, f]))

describe('the record', () => {
  test('a missing file means the design defaults', () => {
    expect(parseTypography(undefined)).toEqual(EMPTY)
    expect(roleSettings(EMPTY, 'titles')).toMatchObject({ family: 'instrument-sans', weight: 700, width: 75, uppercase: true, tracking: -0.01 })
    expect(roleSettings(EMPTY, 'text').weight).toBe(500)
    expect(roleSettings(EMPTY, 'labels').weight).toBe(600)
  })
  test('the committed default file is valid and changes nothing', async () => {
    const { parse } = await import('yaml')
    const t = parseTypography(parse(await Bun.file('content/typography.yml').text()))
    expect(roleCss(t, available(t))).toBe('')
  })
  test('invalid files are refused with plain reasons', () => {
    expect(typographyProblems({ version: 2, families: [] }).length).toBeGreaterThan(0)
    expect(typographyProblems({ version: 1, families: [family('a'), family('a')] }).join()).toContain('share the ID')
    expect(typographyProblems({ version: 1, families: [{ ...family('a'), files: [{ file: 'b/x.woff2', weight: 400, style: 'normal' }] }] }).join()).toContain('not in the folder')
    expect(typographyProblems({ version: 1, families: [{ ...family('a'), files: [{ file: 'a/../../x.woff2', weight: 400, style: 'normal' }] }] }).length).toBeGreaterThan(0)
    expect(typographyProblems({ version: 1, families: [family('instrument-sans')] }).join()).toContain('built in')
    expect(() => parseTypography({ version: 1, roles: { text: { family: 'Bad Name' } }, families: [] })).toThrow('not valid')
  })
  test('a role keeps its other defaults when only the family changes', () => {
    const t = with_({ titles: { family: 'mono' } })
    expect(roleSettings(t, 'titles')).toMatchObject({ family: 'mono', weight: 700, width: 75, uppercase: true, fit: { offset: -0.05, leading: 1, advance: 0.46 } })
  })
})

describe('the CSS', () => {
  test('nothing at all while every role is on Instrument Sans', () => {
    expect(roleCss(EMPTY, new Map())).toBe('')
    expect(roleCss(with_({ text: { family: 'instrument-sans', weight: 500 } }), new Map())).toBe('')
  })
  test('changing Text sets the page font and keeps titles and labels on Instrument Sans', () => {
    const t = with_({ text: { family: 'mono' } })
    const css = roleCss(t, available(t))
    expect(css).toContain('--font-text: var(--ff-mono)')
    expect(css).toContain(`--font-titles: ${BUILT_IN_STACK}`)
    expect(css).toContain('.c { font-family: var(--font-titles); }')
    expect(css).toContain('.lab { font-family: var(--font-labels); }')
  })
  test('a role whose font was not published keeps Instrument Sans', () => {
    const t = with_({ text: { family: 'mono' } })
    expect(roleCss(t, new Map())).toBe('')
  })
  test('weights, width, capitals, spacing and fit become variables', () => {
    const t = with_({ text: { family: 'instrument-sans', weight: 400 }, titles: { family: 'instrument-sans', weight: 600, width: 100, uppercase: false, tracking: 0, fit: { leading: 1.1 } }, labels: { family: 'instrument-sans', weight: 700 } })
    const css = roleCss(t, new Map())
    for (const v of ['--w-body: 400', '--titles-weight: 600', '--titles-width: 100%', '--titles-case: none', '--titles-tracking: 0em', '--titles-leading: 1.1', '--labels-weight: 700']) expect(css).toContain(v)
    expect(css).not.toContain('--optical')
    expect(css).not.toContain('font-family')
  })
  test('axes and features are set per role, so one role never inherits another role’s', () => {
    const t = with_({ titles: { family: 'instrument-sans', axes: { wdth: 80 }, features: { ss01: true } } })
    const css = roleCss(t, new Map())
    expect(css).toContain('.c { font-variation-settings: "wdth" 80; }')
    expect(css).toContain('body { font-variation-settings: normal; }')
    expect(css).toContain('.c { font-feature-settings: "ss01" 1; }')
  })
})

describe('element settings', () => {
  test('a role, a family, the built-in font, or nothing for anything else', () => {
    expect(fontValue('titles')).toBe(`var(--font-titles, ${BUILT_IN_STACK})`)
    expect(fontValue('mono')).toBe(`var(--ff-mono, ${BUILT_IN_STACK})`)
    expect(fontValue('instrument-sans')).toBe(BUILT_IN_STACK)
    expect(fontValue('Comic Sans; color: red')).toBeNull()
  })
  test('axes and features ignore anything that is not a tag', () => {
    expect(axesValue({ wdth: 80, opsz: 24, 'x"; y': 1 })).toBe('"wdth" 80, "opsz" 24')
    expect(featuresValue({ ss01: true, liga: false })).toBe('"ss01" 1, "liga" 0')
    expect(axesValue({})).toBeNull()
  })
  test('families used by layouts are found anywhere in a layout, roles and Instrument Sans are not families', () => {
    const layout = { content: [{ props: { elements: { title: { desktop: { font: 'mono' }, phone: { font: 'titles' } } } } }], zones: { a: [{ font: 'serif-x' }] } }
    expect([...familiesInLayouts(layout)].sort()).toEqual(['mono', 'serif-x'])
    expect([...familiesInUse(with_({ text: { family: 'other' } }), { font: 'instrument-sans' })]).toEqual(['other'])
  })
})

test('the Latin set covers Malay, English, Western and Central European text and typographic punctuation', () => {
  const set = latinText()
  for (const ch of 'AZaz09 éèêçñøåßłśżőűăşţ€£“”‘’–—…•·×→') expect(set).toContain(ch)
})
