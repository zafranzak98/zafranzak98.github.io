import { z } from 'zod'

// The website's typography: the font library and the three roles (Text, Titles, Labels), kept in
// content/typography.yml. Shared by the build (scripts/fonts.ts), the website and the design editor,
// so all three read the file and write CSS the same way.
//
// Instrument Sans is built in and never part of the library: it loads exactly as before, and every
// role starts on it. With the file at its defaults the build adds no CSS at all, so the site looks
// exactly as it did before the font manager existed.

export const BUILT_IN = 'instrument-sans'
export const BUILT_IN_NAME = 'Instrument Sans'
export const BUILT_IN_STACK = "'Instrument Sans Variable', system-ui, sans-serif"
export const FONTS_DIR = 'content/fonts'
export const TYPOGRAPHY_FILE = 'content/typography.yml'

export const ROLES = ['text', 'titles', 'labels'] as const
export type Role = (typeof ROLES)[number]
export const ROLE_NAMES: Record<Role, string> = { text: 'Text', titles: 'Titles', labels: 'Labels' }

// A family's permanent ID: its folder in content/fonts and its name in layouts. Renaming a font
// changes its display name only, so nothing that uses it ever loses its reference.
const ID = /^[a-z0-9][a-z0-9-]{0,62}$/
// OpenType axis and feature tags: four letters or digits (wght, wdth, opsz, slnt, ss01, tnum...).
const TAG = /^[A-Za-z0-9]{4}$/
export const isFamilyId = (s: string) => ID.test(s)
export const isTag = (s: string) => TAG.test(s)

const tag = z.string().regex(TAG)
const span = z.union([z.number().min(1).max(1000), z.tuple([z.number().min(1).max(1000), z.number().min(1).max(1000)])])

const fontFile = z.object({
  // <family id>/<file name> inside content/fonts
  file: z.string().regex(/^[a-z0-9][a-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9._-]*\.(woff2|woff|ttf|otf)$/),
  weight: span,
  style: z.enum(['normal', 'italic']),
  stretch: z.union([z.number(), z.tuple([z.number(), z.number()])]).optional(), // per cent, a range for variable width
  axes: z.record(tag, z.object({ name: z.string().max(80).optional(), min: z.number(), default: z.number(), max: z.number() })).optional(),
  features: z.array(tag).optional(),
  bytes: z.number().int().nonnegative().optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
})

// Licence details are information for Zafran, never a rule: nothing is blocked because of them
// (decision N15, 1 Dec 2026). `from` says where each detail came from. `reservedName` marks an Open
// Font License font with a Reserved Font Name: the build then publishes it unmodified.
const licence = z.object({
  type: z.string().max(120).optional(),
  url: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
  from: z.enum(['file', 'fontsource', 'you']).optional(),
  reservedName: z.boolean().optional(),
})

const family = z.object({
  id: z.string().regex(ID).refine((id) => id !== BUILT_IN, 'Instrument Sans is built in and cannot be a library font.'),
  name: z.string().min(1).max(80),
  category: z.enum(['sans-serif', 'serif', 'monospace', 'display', 'handwriting']).optional(),
  source: z.object({ kind: z.enum(['upload', 'fontsource']), url: z.string().max(500).optional(), fontsource: z.string().max(80).optional() }).optional(),
  licence: licence.optional(),
  favourite: z.boolean().optional(),
  collections: z.array(z.string().min(1).max(40)).optional(),
  added: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  files: z.array(fontFile).min(1),
})

const role = z.object({
  family: z.string().regex(ID),
  weight: z.number().min(1).max(1000).optional(),
  width: z.number().min(25).max(200).optional(), // per cent (font-stretch)
  uppercase: z.boolean().optional(),
  tracking: z.number().min(-0.2).max(0.5).optional(), // em
  axes: z.record(tag, z.number()).optional(),
  features: z.record(tag, z.boolean()).optional(),
  // How a Titles font sits in the layout, which was tuned to Instrument Sans: the left offset of
  // capitals (em), a multiplier on the tight title line heights, and the average figure width
  // used to fit large figures in their column.
  fit: z.object({ offset: z.number().min(-0.5).max(0.5), leading: z.number().min(0.5).max(2), advance: z.number().min(0.2).max(1.2) }).partial().optional(),
})

export const typographySchema = z
  .object({
    version: z.literal(1),
    roles: z.object({ text: role, titles: role, labels: role }).partial().optional(),
    families: z.array(family).default([]),
  })
  .superRefine((t, ctx) => {
    const seen = new Set<string>()
    for (const [i, f] of t.families.entries()) {
      if (seen.has(f.id)) ctx.addIssue({ code: 'custom', path: ['families', i, 'id'], message: `Two fonts share the ID "${f.id}".` })
      seen.add(f.id)
      for (const [j, file] of f.files.entries())
        if (!file.file.startsWith(`${f.id}/`)) ctx.addIssue({ code: 'custom', path: ['families', i, 'files', j, 'file'], message: `${file.file} is not in the folder of "${f.id}".` })
    }
  })

export type Typography = z.infer<typeof typographySchema>
export type Family = Typography['families'][number]
export type FontFile = Family['files'][number]
export type RoleSettings = z.infer<typeof role>

export const EMPTY: Typography = { version: 1, families: [] }

// The website as designed: every role on Instrument Sans, set as styles.css sets it.
export const ROLE_DEFAULTS: Record<Role, Required<Pick<RoleSettings, 'family' | 'weight'>> & RoleSettings> = {
  text: { family: BUILT_IN, weight: 500 },
  titles: { family: BUILT_IN, weight: 700, width: 75, uppercase: true, tracking: -0.01, fit: { offset: -0.05, leading: 1, advance: 0.46 } },
  labels: { family: BUILT_IN, weight: 600 },
}

// A role's settings with the design defaults filled in. Choosing another family starts from the role's
// defaults: a font without a width axis simply ignores the 75% width.
export function roleSettings(t: Typography, r: Role): RoleSettings & { family: string; weight: number } {
  const set: Partial<RoleSettings> = t.roles?.[r] ?? {}
  const d = ROLE_DEFAULTS[r]
  return { ...d, ...set, fit: d.fit || set.fit ? { ...d.fit, ...set.fit } : undefined } as RoleSettings & { family: string; weight: number }
}

// Problems in the file, in plain words with where they are. Empty when the file is valid.
export function typographyProblems(raw: unknown): string[] {
  const r = typographySchema.safeParse(raw)
  if (r.success) return []
  return r.error.issues.map((i) => `${i.path.length ? `${i.path.join(' > ')}: ` : ''}${i.message}`)
}

export function parseTypography(raw: unknown): Typography {
  if (raw === undefined || raw === null) return EMPTY
  const problems = typographyProblems(raw)
  if (problems.length) throw new Error(`content/typography.yml is not valid, so nothing was published:\n- ${problems.join('\n- ')}`)
  return typographySchema.parse(raw)
}

// ---- CSS. Every family gets an internal name, so a font installed on a visitor's computer with the
// same name can never be picked up instead of the published file.
export const faceName = (id: string) => `ff-${id}`
export const fallbackName = (id: string) => `ff-${id}-fallback`
const GENERIC: Record<NonNullable<Family['category']>, string> = { 'sans-serif': 'system-ui, sans-serif', serif: 'serif', monospace: 'monospace', display: 'system-ui, sans-serif', handwriting: 'cursive' }
export const familyStack = (f: Pick<Family, 'id' | 'category'>, withFallback = true) =>
  `'${faceName(f.id)}', ${withFallback ? `'${fallbackName(f.id)}', ` : ''}${GENERIC[f.category ?? 'sans-serif']}`
export const familyVar = (id: string) => `--ff-${id}`

// What an element's Font setting turns into: a role, or a library family. If the family is not
// published (deleted, or its file unreadable), the variable is undefined and the built-in font shows.
export function fontValue(choice: string): string | null {
  if ((ROLES as readonly string[]).includes(choice)) return `var(--font-${choice}, ${BUILT_IN_STACK})`
  if (choice === BUILT_IN) return BUILT_IN_STACK
  if (isFamilyId(choice)) return `var(${familyVar(choice)}, ${BUILT_IN_STACK})`
  return null
}
export const axesValue = (axes: Record<string, number>) =>
  Object.entries(axes).filter(([t, v]) => isTag(t) && Number.isFinite(v)).map(([t, v]) => `"${t}" ${v}`).join(', ') || null
export const featuresValue = (features: Record<string, boolean>) =>
  Object.entries(features).filter(([t]) => isTag(t)).map(([t, on]) => `"${t}" ${on ? 1 : 0}`).join(', ') || null

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// The CSS for the roles: empty while every role is at its design default. `available` is the set of
// library families the build actually published; a role whose family is missing keeps Instrument Sans.
export function roleCss(t: Typography, available: Map<string, Pick<Family, 'id' | 'category'>>): string {
  const r = Object.fromEntries(ROLES.map((role) => [role, roleSettings(t, role)])) as Record<Role, ReturnType<typeof roleSettings>>
  const stackOf = (role: Role) => {
    const f = available.get(r[role].family)
    return f ? `var(${familyVar(f.id)})` : BUILT_IN_STACK
  }
  const vars: string[] = []
  const familyChanged = ROLES.some((role) => stackOf(role) !== BUILT_IN_STACK)
  if (familyChanged) for (const role of ROLES) vars.push(`--font-${role}: ${stackOf(role)}`)
  const d = ROLE_DEFAULTS
  if (r.text.weight !== d.text.weight) vars.push(`--w-body: ${r.text.weight}`)
  if (r.titles.weight !== d.titles.weight) vars.push(`--titles-weight: ${r.titles.weight}`)
  if (!same(r.titles.width, d.titles.width)) vars.push(`--titles-width: ${r.titles.width ?? 100}%`)
  if (!same(r.titles.uppercase, d.titles.uppercase)) vars.push(`--titles-case: ${r.titles.uppercase === false ? 'none' : 'uppercase'}`)
  if (!same(r.titles.tracking, d.titles.tracking)) vars.push(`--titles-tracking: ${r.titles.tracking ?? 0}em`)
  if (!same(r.titles.fit?.offset, d.titles.fit?.offset)) vars.push(`--optical: ${r.titles.fit?.offset ?? 0}em`)
  if (!same(r.titles.fit?.leading, d.titles.fit?.leading)) vars.push(`--titles-leading: ${r.titles.fit?.leading ?? 1}`)
  if (!same(r.titles.fit?.advance, d.titles.fit?.advance)) vars.push(`--titles-advance: ${r.titles.fit?.advance ?? 0.46}`)
  if (r.labels.weight !== d.labels.weight) vars.push(`--labels-weight: ${r.labels.weight}`)

  const rules: string[] = []
  if (vars.length) rules.push(`:root { ${vars.join('; ')}; }`)
  // Titles and labels inherit the page's font, so once any role leaves Instrument Sans each names its own.
  if (familyChanged) rules.push('.c { font-family: var(--font-titles); }', '.lab { font-family: var(--font-labels); }')
  // Axes and features inherit too, so each role states its own (or none) once any role has some.
  const sel: Record<Role, string> = { text: 'body', titles: '.c', labels: '.lab' }
  for (const [prop, key, value] of [['font-variation-settings', 'axes', axesValue], ['font-feature-settings', 'features', featuresValue]] as const) {
    if (!ROLES.some((role) => Object.keys(r[role][key] ?? {}).length)) continue
    for (const role of ROLES) rules.push(`${sel[role]} { ${prop}: ${(value as (v: Record<string, never>) => string | null)((r[role][key] ?? {}) as Record<string, never>) ?? 'normal'}; }`)
  }
  return rules.join('\n')
}

// Library families a layout uses through an element's Font setting (role names are not families).
export function familiesInLayouts(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => familiesInLayouts(v, out))
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) {
      if (k === 'font' && typeof v === 'string' && isFamilyId(v) && v !== BUILT_IN && !(ROLES as readonly string[]).includes(v)) out.add(v)
      else familiesInLayouts(v, out)
    }
  return out
}

export function familiesInUse(t: Typography, layouts: unknown): Set<string> {
  const used = familiesInLayouts(layouts)
  for (const role of ROLES) used.add(roleSettings(t, role).family)
  used.delete(BUILT_IN)
  return used
}

// The characters every published font keeps: Latin with its accents (Malay, English, French,
// Polish and the rest of Western and Central Europe), typographic punctuation and common symbols.
// A fixed set, so editing words never needs a new build of the fonts to show a letter.
export const LATIN_SET = [
  [0x20, 0x7e], [0xa0, 0x24f], [0x259, 0x259], [0x2bb, 0x2bc], [0x2c6, 0x2c7], [0x2d8, 0x2dd], [0x300, 0x30c], [0x327, 0x328],
  [0x1e00, 0x1eff], [0x2000, 0x206f], [0x20a0, 0x20bf], [0x2100, 0x2122], [0x2190, 0x2199], [0x2212, 0x2215], [0x2219, 0x221e],
  [0x2248, 0x2248], [0x2260, 0x2265], [0x25a0, 0x25cf], [0xfb01, 0xfb02], [0xfeff, 0xfeff], [0xfffd, 0xfffd],
]
export const latinText = () => LATIN_SET.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i))).join('')
