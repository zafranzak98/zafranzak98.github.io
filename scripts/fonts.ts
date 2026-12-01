// Fonts for the published website, made during the build from content/typography.yml and the font
// files in content/fonts. For every library family in use (by a role or an element):
//   - each file is checked: a readable font, complete, matching its record;
//   - it is converted to WOFF2 and trimmed to a fixed set of Latin characters, unless its licence has
//     a Reserved Font Name, in which case the file is published exactly as uploaded;
//   - it gets a file name from its contents, so browsers can keep it and still see a new version;
//   - a size-matched fallback (Arial, Times or Courier) shows while it loads, so text does not jump.
// Fonts nobody uses are not published. A font that cannot be published is reported as a warning and
// the built-in Instrument Sans shows instead: one bad file never stops the website from publishing.
// An invalid content/typography.yml does stop the build, with a plain message, like a broken layout.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { create, type Font } from 'fontkitten'
import subsetFont from 'subset-font'
import { createFontStack } from '@capsizecss/core'
import { fromBuffer } from '@capsizecss/unpack'
import {
  FONTS_DIR, TYPOGRAPHY_FILE, familiesInUse, faceName, fallbackName, familyStack, familyVar, latinText, parseTypography, roleCss, roleSettings,
  type Family, type FontFile, type Typography,
} from '../src/lib/typography'

export const MAX_FONT_BYTES = 10 * 1024 * 1024

// Metrics of the fallback fonts, measured from Liberation Sans, Serif and Mono, which share Arial's,
// Times New Roman's and Courier New's measurements.
const FALLBACKS = {
  sans: { local: 'Arial', familyName: 'Arial', ascent: 1854, descent: -434, lineGap: 67, unitsPerEm: 2048, xWidthAvg: 913, subsets: { latin: { xWidthAvg: 913 }, thai: { xWidthAvg: 913 } } },
  serif: { local: 'Times New Roman', familyName: 'Times New Roman', ascent: 1825, descent: -443, lineGap: 87, unitsPerEm: 2048, xWidthAvg: 832, subsets: { latin: { xWidthAvg: 832 }, thai: { xWidthAvg: 832 } } },
  mono: { local: 'Courier New', familyName: 'Courier New', ascent: 1705, descent: -615, lineGap: 0, unitsPerEm: 2048, xWidthAvg: 1229, subsets: { latin: { xWidthAvg: 1229 }, thai: { xWidthAvg: 1229 } } },
}

export type BuiltFont = { fileName: string; source: Uint8Array }
export type FontBuild = {
  files: BuiltFont[]
  css: string
  preload: string[] // file names to preload: the Text and Titles fonts
  builtInUsed: boolean // a role on Instrument Sans that shows on every page (Text or Titles)
  warnings: string[]
  published: string[] // family IDs
}

export function readTypography(root = '.'): Typography {
  const path = join(root, TYPOGRAPHY_FILE)
  if (!existsSync(path)) return parseTypography(undefined)
  let raw: unknown
  try { raw = parse(readFileSync(path, 'utf8')) } catch (e) { throw new Error(`content/typography.yml could not be read, so nothing was published: ${(e as Error).message}`) }
  return parseTypography(raw)
}

// The table directory of a TrueType or OpenType file must point inside the file. Catches files cut off
// part-way through an upload or a download, which the font reader would otherwise accept.
export function intact(buf: Uint8Array): boolean {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  if (buf.byteLength < 12) return false
  const tag = v.getUint32(0)
  if (tag === 0x774f4632 || tag === 0x774f4646) return v.getUint32(8) === buf.byteLength // WOFF2, WOFF: declared length
  if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return false // TrueType, 'OTTO', 'true'
  const tables = v.getUint16(4)
  if (12 + tables * 16 > buf.byteLength) return false
  for (let i = 0; i < tables; i++) {
    const offset = v.getUint32(12 + i * 16 + 8), length = v.getUint32(12 + i * 16 + 12)
    if (offset + length > buf.byteLength) return false
  }
  return true
}

const fileLabel = (f: FontFile) => {
  const w = Array.isArray(f.weight) ? `${f.weight[0]}-${f.weight[1]}` : String(f.weight)
  return `${w}${f.style === 'italic' ? '-italic' : ''}`
}
const hash = (buf: Uint8Array) => createHash('sha256').update(buf).digest('hex')
const FORMAT: Record<string, string> = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' }

function faceRule(fam: Family, file: FontFile, url: string, ext: string) {
  const weight = Array.isArray(file.weight) ? `${file.weight[0]} ${file.weight[1]}` : file.weight
  const stretch = file.stretch === undefined ? '' : ` font-stretch: ${Array.isArray(file.stretch) ? `${file.stretch[0]}% ${file.stretch[1]}%` : `${file.stretch}%`};`
  return `@font-face { font-family: '${faceName(fam.id)}'; src: url('${url}') format('${FORMAT[ext]}'); font-weight: ${weight}; font-style: ${file.style};${stretch} font-display: swap; }`
}

async function fallbackRule(fam: Family, font: Buffer) {
  const metrics = await fromBuffer(font)
  const which = fam.category === 'serif' ? FALLBACKS.serif : fam.category === 'monospace' ? FALLBACKS.mono : FALLBACKS.sans
  const { fontFaces } = createFontStack([metrics, which], { fontFaceFormat: 'styleObject' })
  const f = fontFaces[0]['@font-face']
  // Capsize leaves out a value that is zero.
  const pct = (v: unknown) => (v === undefined || v === null || v === '' ? '0%' : String(v))
  return `@font-face { font-family: '${fallbackName(fam.id)}'; src: local('${which.local}'); ascent-override: ${pct(f.ascentOverride)}; descent-override: ${pct(f.descentOverride)}; line-gap-override: ${pct(f.lineGapOverride)}; size-adjust: ${pct(f.sizeAdjust)}; }`
}

const closest = (fam: Family, weight: number) =>
  [...fam.files].filter((f) => f.style === 'normal').sort((a, b) => {
    const d = (f: FontFile) => (Array.isArray(f.weight) ? (weight >= f.weight[0] && weight <= f.weight[1] ? 0 : Math.min(Math.abs(weight - f.weight[0]), Math.abs(weight - f.weight[1]))) : Math.abs(weight - f.weight))
    return d(a) - d(b)
  })[0]

export async function buildFonts(t: Typography, layouts: unknown, root = '.'): Promise<FontBuild> {
  const warnings: string[] = []
  const files: BuiltFont[] = []
  const faces: string[] = []
  const stacks: string[] = []
  const available = new Map<string, Family>()
  const urlOf = new Map<string, string>()
  const used = familiesInUse(t, layouts)
  const byId = new Map(t.families.map((f) => [f.id, f]))
  const text = latinText()

  for (const id of [...used].sort()) {
    const fam = byId.get(id)
    if (!fam) { warnings.push(`Fonts: the font "${id}" is chosen on the website but is not in the font library. Instrument Sans shows instead.`); continue }
    const kept: string[] = []
    let metricsFrom: Buffer | null = null
    for (const file of fam.files) {
      const path = join(root, FONTS_DIR, file.file)
      const name = file.file.split('/').pop()
      const lost = (why: string) => warnings.push(`Fonts: ${fam.name} (${name}) was not published: ${why}. Text using that style shows another weight of ${fam.name}, or Instrument Sans.`)
      if (!existsSync(path)) { lost('the file is missing from content/fonts'); continue }
      const original = readFileSync(path)
      if (original.byteLength > MAX_FONT_BYTES) { lost(`the file is ${(original.byteLength / 1048576).toFixed(1)} MB, over the 10 MB limit`); continue }
      if (!intact(original)) { lost('the file is incomplete or not a font'); continue }
      let font: Font
      try { font = create(original) as Font } catch { lost('the file could not be read as a font'); continue }
      if (!font.numGlyphs || !font.unitsPerEm) { lost('the file has no letters'); continue }
      if (file.sha256 && file.sha256 !== hash(original)) warnings.push(`Fonts: ${name} was changed outside the editor since it was added. It is published as it is now.`)
      let out: Uint8Array = original
      let ext = file.file.split('.').pop() as string
      if (fam.licence?.reservedName) {
        if (ext === 'ttf' || ext === 'otf') warnings.push(`Fonts: ${name} is published uncompressed (${Math.round(original.byteLength / 1024)} KB) because its licence reserves its name. A WOFF2 version from its designer would load faster.`)
      } else {
        try {
          out = await subsetFont(original, text, { targetFormat: 'woff2', preserveNameIds: [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17] })
          ext = 'woff2'
        } catch { lost('the file could not be converted for the web'); continue }
      }
      const fileName = `assets/fonts/${fam.id}-${fileLabel(file)}-${hash(out).slice(0, 8)}.${ext}`
      files.push({ fileName, source: out })
      urlOf.set(file.file, `/${fileName}`)
      faces.push(faceRule(fam, file, `/${fileName}`, ext))
      kept.push(file.file)
      if (!metricsFrom || (file.style === 'normal' && !Array.isArray(file.weight) && Math.abs(file.weight - 400) < 50)) metricsFrom = original
    }
    if (!kept.length) continue
    try { faces.push(await fallbackRule(fam, metricsFrom!)) } catch { /* no fallback sizing: text may shift slightly while the font loads */ }
    available.set(fam.id, { ...fam, files: fam.files.filter((f) => kept.includes(f.file)) })
    stacks.push(`${familyVar(fam.id)}: ${familyStack(fam)}`)
  }

  const roles = roleCss(t, available)
  const css = [...faces, stacks.length ? `:root { ${stacks.join('; ')}; }` : '', roles].filter(Boolean).join('\n')
  const preload: string[] = []
  let builtInUsed = false
  for (const role of ['text', 'titles'] as const) {
    const s = roleSettings(t, role)
    const fam = available.get(s.family)
    if (!fam) { builtInUsed = true; continue }
    const file = closest(fam, s.weight)
    const url = file && urlOf.get(file.file)
    if (url && !preload.includes(url)) preload.push(url)
  }
  return { files, css, preload, builtInUsed, warnings, published: [...available.keys()] }
}
