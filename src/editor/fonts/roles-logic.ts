import { BUILT_IN, BUILT_IN_NAME, FONTS_DIR, ROLE_DEFAULTS, roleSettings, type Family, type Role, type RoleSettings, type Typography } from '#/lib/typography'
import { fontBytes } from './library'

// The rules behind Website typography (./roles.tsx): the weights a font has, a role changed to another
// font or weight, and the measured fit of a new Titles font. No interface here, so it is unit-tested.

export const WEIGHT_NAMES: Record<number, string> = { 100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' }
export const weightName = (w: number) => WEIGHT_NAMES[w] ?? String(w)

// The upright weights a font has: each static file's weight, and every hundred a variable file covers.
// The built-in Instrument Sans is variable from 400 to 700.
export function familyWeights(t: Typography, id: string): number[] {
  if (id === BUILT_IN) return [400, 500, 600, 700]
  const fam = t.families.find((f) => f.id === id)
  if (!fam) return [400]
  const out = new Set<number>()
  for (const f of fam.files.filter((x) => x.style === 'normal').concat(fam.files.every((x) => x.style !== 'normal') ? fam.files : [])) {
    if (Array.isArray(f.weight)) for (let w = Math.ceil(f.weight[0] / 100) * 100; w <= f.weight[1]; w += 100) out.add(w)
    else out.add(f.weight)
  }
  return [...out].sort((a, b) => a - b)
}
const nearest = (list: number[], w: number) => list.reduce((best, x) => (Math.abs(x - w) < Math.abs(best - w) ? x : best), list[0] ?? w)
export const familyName = (t: Typography, id: string) => (id === BUILT_IN ? BUILT_IN_NAME : t.families.find((f) => f.id === id)?.name ?? id)

// Titles are tuned to Instrument Sans: the left edge pulled in to line up the capitals, line heights
// set to its capital height, and the figures column sized to its digits. For another font the same
// three are measured from its file: edge = its E's left side, leading = its capital height against
// Instrument Sans (0.72 em), never tighter, advance = its average digit width. A width axis is narrowed to 75%.
const INSTRUMENT_CAP = 0.72
async function fitFor(fam: Family): Promise<RoleSettings['fit']> {
  const file = [...fam.files].sort((a, b) => Math.abs((Array.isArray(a.weight) ? 700 : a.weight) - 700) - Math.abs((Array.isArray(b.weight) ? 700 : b.weight) - 700))[0]
  if (!file) return undefined
  const { create } = await import('fontkitten')
  const font = create((await fontBytes(`${FONTS_DIR}/${file.file}`)) as never) as unknown as import('fontkitten').Font
  const em = font.unitsPerEm
  const narrowed = font.variationAxes && 'wdth' in font.variationAxes ? 0.75 : 1
  const E = font.glyphForCodePoint(69)
  const digits = [...'0123456789'].map((c) => font.glyphForCodePoint(c.codePointAt(0)!).advanceWidth)
  const round = (n: number) => Math.round(n * 100) / 100
  return {
    offset: round(-(E.bbox.minX / em) * narrowed),
    leading: round(Math.max(1, font.capHeight / em / INSTRUMENT_CAP)),
    advance: round((digits.reduce((a, b) => a + b, 0) / digits.length / em) * narrowed),
  }
}

// A copy of the record with one role changed. A new family keeps the nearest weight it has; Titles get
// the new font's fit (or the designed fit back, for Instrument Sans).
export async function withRole(t: Typography, role: Role, change: { family?: string; weight?: number }): Promise<Typography> {
  const now = roleSettings(t, role)
  const family = change.family ?? now.family
  const weights = familyWeights(t, family)
  const next: RoleSettings = { ...(t.roles?.[role] ?? {}), family, weight: nearest(weights, change.weight ?? now.weight) }
  if (role === 'titles' && change.family && change.family !== now.family) {
    const fam = t.families.find((f) => f.id === family)
    next.fit = fam ? await fitFor(fam) : undefined
    if (!fam) delete next.fit
  }
  if (next.weight === ROLE_DEFAULTS[role].weight && family === BUILT_IN) delete next.weight
  return { ...t, roles: { ...t.roles, [role]: next } }
}
// The role back as designed.
export const resetRole = (t: Typography, role: Role): Typography => ({ ...t, roles: { ...t.roles, [role]: { family: BUILT_IN } } })
export const atDefault = (t: Typography, role: Role) => JSON.stringify(roleSettings(t, role)) === JSON.stringify(roleSettings({ ...t, roles: { ...t.roles, [role]: { family: BUILT_IN } } }, role))

