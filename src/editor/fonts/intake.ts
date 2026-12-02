import { BUILT_IN, ROLES, ROLE_NAMES, familiesInLayouts, isTag, roleSettings, typographySchema, type Family, type FontFile, type Typography } from '#/lib/typography'
import { intact } from '#/lib/font-check'
import { fontFormat, fontPath, isFontPath, type FontsState } from './library'

// Taking font files into the library: checking each dropped file, recognising what it is (family,
// weight, style, width, axes, licence) and adding it to the record. Also the small jobs of the Fonts
// panel that change the library: renaming, removing and replacing, and saying where a font is used.
// Everything here is plain logic, so it is tested without a browser (tests/unit/font-intake.test.mjs);
// the one browser check (can the browser itself use the font?) is skipped where there is no browser.

export const MAX_FONT_BYTES = 10 * 1024 * 1024 // the same limit as the build (scripts/fonts.ts)

type Dropped = File | { name: string; bytes: Uint8Array }
export type Refused = { name: string; why: string }
export type Intake = { record: Typography; files: Map<string, Uint8Array>; added: string[]; refused: Refused[] }

// What a file was recognised as, before it has a place in the library.
type Recognised = {
  name: string // the original file name
  bytes: Uint8Array
  format: 'woff2' | 'woff' | 'ttf' | 'otf'
  sha256: string
  familyName: string
  styleLabel: string
  entry: Omit<FontFile, 'file'>
  category?: Family['category']
  licence?: Family['licence']
}

// ---- Reading a dropped file

const megabytes = (n: number) => `${(n / 1048576).toFixed(1)} MB`

async function bytesOf(item: Dropped): Promise<Uint8Array | string> {
  if (!(typeof Blob !== 'undefined' && item instanceof Blob)) return (item as { bytes: Uint8Array }).bytes
  // Checked before reading, so a very large file is never loaded into memory.
  if (item.size > MAX_FONT_BYTES) return `It is ${megabytes(item.size)}, and the limit for one font file is 10 MB.`
  return new Uint8Array(await item.arrayBuffer())
}

export async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes.slice().buffer as ArrayBuffer)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// fontkitten is loaded only when a font is dropped, so the editor opens as quickly as before.
type Kitten = typeof import('fontkitten')
let kitten: Promise<Kitten> | null = null
const reader = () => (kitten ??= import('fontkitten'))
type Font = import('fontkitten').Font & { post?: { isFixedPitch?: number } }

// The browser's own check: some files read correctly but the browser still refuses to use them, and
// then visitors' browsers would refuse them too. Skipped outside a browser (in the unit tests).
let checks = 0
async function browserAccepts(bytes: Uint8Array): Promise<boolean> {
  if (typeof FontFace === 'undefined') return true
  try {
    await new FontFace(`fm-check-${checks++}`, bytes.slice().buffer as ArrayBuffer).load()
    return true
  } catch {
    return false
  }
}

const REPLACED = '\0replaced'

// Checks one file and recognises it. `known` holds the SHA-256 of every file already in the library
// or earlier in the same batch, with where it is, so the same file is never added twice.
async function recognise(item: Dropped, known: Map<string, string>): Promise<Recognised | Refused> {
  const name = item.name
  const read = await bytesOf(item)
  if (typeof read === 'string') return { name, why: read }
  const bytes = read
  if (bytes.byteLength > MAX_FONT_BYTES) return { name, why: `It is ${megabytes(bytes.byteLength)}, and the limit for one font file is 10 MB.` }
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'ttcf')
    return { name, why: 'This file holds several fonts in one (a font collection). Please add the single font files instead.' }
  const format = fontFormat(bytes)
  if (!format) return { name, why: 'This is not a font file. It may be another kind of file, such as a photo, with a font name. Font files end in .woff2, .woff, .ttf or .otf.' }
  if (!intact(bytes)) return { name, why: 'This font file is incomplete. It may have been cut off while downloading. Please download it again and add the new copy.' }
  const hash = await sha256(bytes)
  const already = known.get(hash)
  if (already === REPLACED) return { name, why: 'This is the same file as the one it would replace.' }
  if (already) return { name, why: `This file is already in your fonts (${already}).` }
  let font: Font
  try {
    const made = (await reader()).create(bytes as never)
    if (made.isCollection) return { name, why: 'This file holds several fonts in one (a font collection). Please add the single font files instead.' }
    font = made as Font
  } catch {
    return { name, why: 'This file could not be read as a font. It may be damaged. Please download it again.' }
  }
  if (!font.numGlyphs || !font.unitsPerEm) return { name, why: 'This font file has no letters in it.' }
  if (!(await browserAccepts(bytes))) return { name, why: 'Your browser cannot use this font, so visitors would not see it either. Another copy of the font, ideally a .woff2 file, may work.' }
  known.set(hash, `${name}, added just now`)
  return { name, bytes, format, sha256: hash, ...describe(font, name) }
}

// ---- Recognising what a font is

const WEIGHT_NAMES: Record<number, string> = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' }
const clampWeight = (n: number) => (Number.isFinite(n) && n >= 1 ? Math.min(1000, Math.round(n)) : 400)
const text = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

function describe(font: Font, fileName: string): Omit<Recognised, 'name' | 'bytes' | 'format' | 'sha256'> {
  const os2 = font['OS/2']
  // The family a designer meant (name ID 16, typographic family) groups Light, Regular, Bold and so on.
  const familyName = (text(font.getName('preferredFamily')) || text(font.familyName) || fileName.replace(/\.[^.]+$/, '')).slice(0, 80)
  const subfamily = text(font.getName('preferredSubfamily')) || text(font.subfamilyName)
  const axesIn = font.variationAxes ?? {}

  const wght = axesIn.wght
  const weight: FontFile['weight'] = wght && wght.min < wght.max ? [clampWeight(wght.min), clampWeight(wght.max)] : clampWeight(os2?.usWeightClass ?? 400)
  const italic = !!os2?.fsSelection?.italic || (font.italicAngle ?? 0) !== 0 || /italic|oblique/i.test(subfamily)
  const wdth = axesIn.wdth
  const stretch: FontFile['stretch'] = wdth && wdth.min < wdth.max ? [wdth.min, wdth.max] : undefined

  const axes: NonNullable<FontFile['axes']> = {}
  for (const [tag, a] of Object.entries(axesIn)) if (a && isTag(tag)) axes[tag] = { ...(a.name ? { name: a.name.slice(0, 80) } : {}), min: a.min, default: a.default, max: a.max }

  const entry: Omit<FontFile, 'file'> = { weight, style: italic ? 'italic' : 'normal' }
  if (stretch) entry.stretch = stretch
  if (Object.keys(axes).length) entry.axes = axes
  return {
    familyName,
    styleLabel: styleName(entry),
    entry,
    category: font.post?.isFixedPitch ? 'monospace' : undefined,
    licence: licenceOf(font),
  }
}

// The licence as the font itself states it (name IDs 13 and 14), and any embedding restriction it
// declares. Information only: nothing is ever refused because of a licence.
function licenceOf(font: Font): Family['licence'] | undefined {
  const description = text(font.getName('license'))
  const url = text(font.getName('licenseURL'))
  const both = `${description} ${url}`
  let type: string | undefined
  if (/open font licen[cs]e|\bOFL\b|scripts\.sil\.org\/OFL|openfontlicense\.org/i.test(both)) type = 'SIL Open Font License'
  else if (/apache licen[cs]e|apache\.org\/licenses/i.test(both)) type = 'Apache License'
  else if (/ubuntu font licen[cs]e/i.test(both)) type = 'Ubuntu Font Licence'
  else if (/personal use|non-?commercial/i.test(both)) type = 'Personal use only'

  const notes: string[] = []
  // A short description that only names the licence ("SIL OFL") adds nothing to the type.
  if (description && !(type && description.length <= 40)) notes.push(description)
  const fsType = font['OS/2']?.fsType
  if (fsType?.noEmbedding) notes.push('The font file says it must not be embedded in documents or websites without the designer’s permission.')
  else if (fsType?.viewOnly) notes.push('The font file says it may be embedded for viewing and printing only.')

  if (!type && !url && !notes.length) return undefined
  const licence: NonNullable<Family['licence']> = { from: 'file' }
  if (type) licence.type = type
  if (url) licence.url = url.slice(0, 500)
  if (notes.length) licence.notes = notes.join('\n\n').slice(0, 2000)
  // An Open Font License font with a Reserved Font Name is published exactly as uploaded (see the build).
  if (type === 'SIL Open Font License' && /reserved font names?/i.test(`${font.copyright ?? ''} ${description}`)) licence.reservedName = true
  return licence
}

// ---- Names, IDs and file names

export function slug(s: string, max = 63): string {
  const out = s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return out.slice(0, max).replace(/-+$/, '')
}

// A new family's permanent ID, unique in the library and never the built-in font's.
function newFamilyId(name: string, taken: Set<string>): string {
  let base = slug(name) || 'font'
  if (base === BUILT_IN) base = `${BUILT_IN}-upload`
  let id = base
  for (let n = 2; taken.has(id) || id === BUILT_IN; n++) id = `${base.slice(0, 63 - String(n).length - 1).replace(/-+$/, '')}-${n}`
  return id
}

// The file's name in its family's folder: the original name made safe, with the extension of what
// the file really is (normally the same), unique in the folder.
function newFileName(original: string, format: string, taken: Set<string>): string {
  const base = slug(original.replace(/\.[^.]*$/, ''), 100) || 'font'
  let name = `${base}.${format}`
  for (let n = 2; taken.has(name); n++) name = `${base}-${n}.${format}`
  return name
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Files of a family in a steady order: upright before italic, then by weight.
const byStyle = (a: FontFile, b: FontFile) =>
  (a.style === b.style ? 0 : a.style === 'normal' ? -1 : 1) || (Array.isArray(a.weight) ? a.weight[0] : a.weight) - (Array.isArray(b.weight) ? b.weight[0] : b.weight)

const filesInFolder = (f: Family) => new Set(f.files.map((x) => x.file.split('/')[1]))

// ---- Taking in dropped files

// Checks and recognises the dropped files and returns the library record with them added, and the
// new files to save. The caller merges the files into the state (see mergeIntake). The record is
// checked against the schema before it is returned.
export async function takeIn(dropped: Dropped[], record: Typography): Promise<Intake> {
  const known = new Map<string, string>()
  for (const f of record.families) for (const file of f.files) if (file.sha256) known.set(file.sha256, `${file.file.split('/')[1]} in ${f.name}`)

  const families = record.families.map((f) => ({ ...f, files: [...f.files] }))
  const files = new Map<string, Uint8Array>()
  const added: string[] = []
  const refused: Refused[] = []
  const touched = new Set<Family>()

  for (const item of dropped) {
    const r = await recognise(item, known)
    if ('why' in r) { refused.push(r); continue }
    // A family already in the library (by name, ignoring capitals) gets the file; otherwise a new one.
    let fam = families.find((f) => f.name.toLowerCase() === r.familyName.toLowerCase())
    const isNew = !fam
    if (!fam) {
      fam = { id: newFamilyId(r.familyName, new Set(families.map((f) => f.id))), name: r.familyName, source: { kind: 'upload' }, added: today(), files: [] }
      if (r.category) fam.category = r.category
      families.push(fam)
    }
    if (r.licence && !fam.licence) fam.licence = r.licence
    const fileName = newFileName(r.name, r.format, filesInFolder(fam))
    const path = fontPath(fam.id, fileName)
    if (!isFontPath(path)) { refused.push({ name: r.name, why: 'This file name cannot be used. Please rename the file with plain letters and numbers and add it again.' }); continue }
    fam.files.push({ file: `${fam.id}/${fileName}`, ...r.entry, bytes: r.bytes.byteLength, sha256: r.sha256 })
    files.set(path, r.bytes)
    touched.add(fam)
    added.push(isNew ? `${r.name}: added as a new font, ${fam.name} (${r.styleLabel}).` : `${r.name}: added to ${fam.name} (${r.styleLabel}).`)
  }
  for (const f of touched) f.files.sort(byStyle)
  const next = typographySchema.parse({ ...record, families })
  return { record: next, files, added, refused }
}

// Puts the result of takeIn into the state: new objects throughout, so every view sees the change.
// A path that was waiting to be deleted (a font removed, then added again) is no longer deleted.
export function mergeIntake(s: FontsState, intake: Pick<Intake, 'record' | 'files'>): FontsState {
  const files = new Map(s.files)
  const removed = new Set(s.removed)
  for (const [path, bytes] of intake.files) { files.set(path, bytes); removed.delete(path) }
  return { ...s, record: intake.record, files, removed }
}

// ---- What the panel shows about a family

export function styleName(f: Pick<FontFile, 'weight' | 'style'>): string {
  const italic = f.style === 'italic'
  if (Array.isArray(f.weight)) return `${f.weight[0]} to ${f.weight[1]} variable${italic ? ' italic' : ''}`
  const name = WEIGHT_NAMES[f.weight] ?? `Weight ${f.weight}`
  if (italic) return name === 'Regular' ? 'Italic' : `${name} Italic`
  return name
}

// "Regular, Bold, Italic" or "400 to 700 variable".
export const familyStyles = (f: Pick<Family, 'files'>) => [...new Set([...f.files].sort(byStyle).map(styleName))].join(', ')

// For a family of separate files: which of the four everyday styles it does not have. The browser
// imitates a missing one (slanting or thickening the letters), which rarely looks as good.
export function missingStyles(f: Pick<Family, 'files'>): string[] {
  if (f.files.some((x) => Array.isArray(x.weight))) return []
  const has = (weight: number, style: string) => f.files.some((x) => x.weight === weight && x.style === style)
  return ([[400, 'normal', 'Regular'], [400, 'italic', 'Italic'], [700, 'normal', 'Bold'], [700, 'italic', 'Bold Italic']] as const).filter(([w, s]) => !has(w, s)).map(([, , n]) => n)
}

export const familyBytes = (f: Pick<Family, 'files'>) => f.files.reduce((n, x) => n + (x.bytes ?? 0), 0)
export const filePaths = (f: Pick<Family, 'id' | 'files'>) => f.files.map((x) => fontPath(f.id, x.file.split('/')[1]))

// ---- Where a font is used

// A saved layout's key as a page name: 'page-home' is the Homepage, a project's file name is the
// project. `names` gives the names the caller knows (projects by file name, categories as
// 'category:<slug>'); anything else shows its key.
export function pageName(key: string, names: Record<string, string> = {}): string {
  const fixed: Record<string, string> = { 'page-home': 'Homepage', 'page-about': 'About', 'page-projects': 'Projects (all)', 'page-header': 'Header (every page)', 'page-footer': 'Footer (every page)' }
  if (fixed[key]) return fixed[key]
  const category = key.match(/^page-category-(.+)$/)
  if (category) return names[`category:${category[1]}`] ?? `Category: ${category[1]}`
  return names[key] ?? key
}

// Every library family in use, with where: the roles (from the record) and the pages (from the saved
// layouts). Families nobody uses are not in the map.
export function whereUsed(record: Typography, layouts: Record<string, unknown>, names: Record<string, string> = {}): Map<string, string[]> {
  const used = new Map<string, string[]>()
  const note = (id: string, place: string) => used.set(id, [...(used.get(id) ?? []), place])
  for (const role of ROLES) {
    const id = roleSettings(record, role).family
    if (id !== BUILT_IN) note(id, `${ROLE_NAMES[role]} on the whole website`)
  }
  for (const key of Object.keys(layouts).sort()) for (const id of familiesInLayouts(layouts[key])) note(id, pageName(key, names))
  return used
}

// ---- Renaming, removing and replacing

// A new display name. The ID, and so every reference to the font, stays the same.
export function renameFamily(record: Typography, id: string, name: string): Typography {
  const clean = text(name)
  if (!clean) throw new Error('Please give the font a name.')
  if (clean.length > 80) throw new Error('Please use a shorter name (80 letters at most).')
  if (!record.families.some((f) => f.id === id)) throw new Error('This font is not in your library.')
  if (record.families.some((f) => f.id !== id && f.name.toLowerCase() === clean.toLowerCase())) throw new Error(`Another font is already called ${clean}.`)
  return typographySchema.parse({ ...record, families: record.families.map((f) => (f.id === id ? { ...f, name: clean } : f)) })
}

// The saved files (in the record as last loaded or saved) are deleted when the library is next saved;
// files not saved yet are simply dropped.
function dropFile(s: { base: Typography; files: Map<string, Uint8Array>; removed: Set<string> }, path: string) {
  s.files.delete(path)
  const saved = s.base.families.some((f) => f.files.some((x) => fontPath(f.id, x.file.split('/')[1]) === path))
  if (saved) s.removed.add(path)
}

// Removes a family, unless something uses it: then nothing changes and `usedBy` lists where.
export function removeFamily(s: FontsState, id: string, layouts: Record<string, unknown>, names: Record<string, string> = {}): { state: FontsState } | { usedBy: string[] } {
  const usedBy = whereUsed(s.record, layouts, names).get(id)
  if (usedBy?.length) return { usedBy }
  const fam = s.record.families.find((f) => f.id === id)
  if (!fam) return { state: s }
  const next = { ...s, files: new Map(s.files), removed: new Set(s.removed) }
  for (const path of filePaths(fam)) dropFile(next, path)
  next.record = typographySchema.parse({ ...s.record, families: s.record.families.filter((f) => f.id !== id) })
  return { state: next }
}

// Replaces one file of a family with a new one, after the same checks as adding. The family keeps its
// ID, so every page and role using it keeps working. The new file is recognised afresh (its weight
// and style may differ from the old one's).
export async function replaceFile(s: FontsState, id: string, oldPath: string, file: Dropped): Promise<{ state: FontsState; message: string } | Refused> {
  const fam = s.record.families.find((f) => f.id === id)
  const old = fam?.files.find((x) => fontPath(id, x.file.split('/')[1]) === oldPath)
  if (!fam || !old) return { name: file.name, why: 'The file to replace is no longer in this font.' }
  const known = new Map<string, string>()
  for (const f of s.record.families) for (const x of f.files) if (x.sha256) known.set(x.sha256, x === old ? REPLACED : `${x.file.split('/')[1]} in ${f.name}`)
  const r = await recognise(file, known)
  if ('why' in r) return r
  const others = fam.files.filter((x) => x !== old)
  const fileName = newFileName(r.name, r.format, new Set(others.map((x) => x.file.split('/')[1])))
  const path = fontPath(id, fileName)
  if (!isFontPath(path)) return { name: r.name, why: 'This file name cannot be used. Please rename the file with plain letters and numbers and try again.' }
  const next = { ...s, files: new Map(s.files), removed: new Set(s.removed) }
  dropFile(next, oldPath)
  next.files.set(path, r.bytes)
  next.removed.delete(path)
  const entry: FontFile = { file: `${id}/${fileName}`, ...r.entry, bytes: r.bytes.byteLength, sha256: r.sha256 }
  const families = s.record.families.map((f) => (f.id === id ? { ...f, files: [...others, entry].sort(byStyle) } : f))
  next.record = typographySchema.parse({ ...s.record, families })
  const renamedFamily = r.familyName.toLowerCase() !== fam.name.toLowerCase() ? ` The new file calls itself ${r.familyName}. It stays in ${fam.name}.` : ''
  return { state: next, message: `${old.file.split('/')[1]} replaced with ${r.name} (${r.styleLabel}).${renamedFamily}` }
}
