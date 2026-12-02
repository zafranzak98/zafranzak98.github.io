// Website typography (font manager, phase 3): the weights a font offers, changing a role, the measured
// fit of a new Titles font, and the CSS the record gives (empty while everything is as designed).
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { EMPTY, ROLES, roleCss, roleSettings, typographySchema } from '../../src/lib/typography.ts'
import { setFontLoader } from '../../src/editor/fonts/library.ts'
import { takeIn } from '../../src/editor/fonts/intake.ts'
import { atDefault, familyWeights, resetRole, weightName, withRole } from '../../src/editor/fonts/roles-logic.ts'

const fixture = (name) => ({ name, bytes: new Uint8Array(readFileSync(`tests/fixtures/fonts/${name}`)) })
// A library with the four fixtures, and their bytes served by the loader as if saved.
const library = async () => {
  const r = await takeIn(['fragment-mono-regular.woff2', 'instrument-sans-variable.woff2', 'sporting-grotesque-bold.ttf', 'steps-mono.otf'].map(fixture), EMPTY)
  setFontLoader(async (path) => { const b = r.files.get(path); if (!b) throw new Error('missing ' + path); return b })
  return r.record
}
const id = (t, name) => t.families.find((f) => f.name.startsWith(name)).id
const css = (t) => roleCss(t, new Map(t.families.map((f) => [f.id, f])))

describe('website typography', () => {
  test('the built-in font offers its four weights; a static font only its own; a variable one each hundred it covers', async () => {
    const t = await library()
    expect(familyWeights(t, 'instrument-sans')).toEqual([400, 500, 600, 700])
    expect(familyWeights(t, id(t, 'Sporting'))).toEqual([700])
    expect(familyWeights(t, id(t, 'Instrument'))).toEqual([400, 500, 600, 700])
    expect(weightName(500)).toBe('Medium')
  })
  test('as designed, the record gives no CSS at all, so the website is unchanged', async () => {
    const t = await library()
    expect(css(t)).toBe('')
    for (const r of ROLES) expect(atDefault(t, r)).toBe(true)
    expect(roleSettings(t, 'text').weight).toBe(500) // body text and the clock stay Medium
  })
  test('a new Text font keeps the nearest weight it has, and the CSS names it for the page', async () => {
    const t = await library()
    const next = await withRole(t, 'text', { family: id(t, 'Sporting') })
    expect(typographySchema.safeParse(next).success).toBe(true)
    expect(roleSettings(next, 'text')).toMatchObject({ family: id(t, 'Sporting'), weight: 700 })
    expect(css(next)).toContain(`--font-text: var(--ff-${id(t, 'Sporting')})`)
    expect(css(next)).toContain('--w-body: 700')
    expect(atDefault(next, 'text')).toBe(false)
  })
  test('a new Titles font is given a fit measured from its file', async () => {
    const t = await library()
    const next = await withRole(t, 'titles', { family: id(t, 'Fragment') })
    const fit = roleSettings(next, 'titles').fit
    expect(fit.leading).toBeGreaterThanOrEqual(1)
    expect(fit.advance).toBeGreaterThan(0.4) // a monospaced font: every digit is 0.6 em wide
    expect(fit.advance).toBeLessThan(0.7)
    expect(fit.offset).toBeLessThanOrEqual(0)
    expect(css(next)).toContain('--titles-advance')
  })
  test('measuring Instrument Sans itself gives about the designed fit', async () => {
    const t = await library()
    const fit = roleSettings(await withRole(t, 'titles', { family: id(t, 'Instrument') }), 'titles').fit
    expect(Math.abs(fit.offset - -0.05)).toBeLessThan(0.03)
    expect(Math.abs(fit.advance - 0.46)).toBeLessThan(0.05)
    expect(fit.leading).toBe(1)
  })
  test('back to the design default removes the CSS again', async () => {
    const t = await library()
    const changed = await withRole(await withRole(t, 'titles', { family: id(t, 'Fragment') }), 'labels', { weight: 700 })
    expect(css(changed)).not.toBe('')
    const back = resetRole(resetRole(changed, 'titles'), 'labels')
    expect(css(back)).toBe('')
  })
  test('a weight change alone on the built-in font', async () => {
    const t = await library()
    const next = await withRole(t, 'labels', { weight: 700 })
    expect(css(next)).toBe(':root { --labels-weight: 700; }')
  })
})
