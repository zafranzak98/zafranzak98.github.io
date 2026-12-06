// Icon inventory: lists the desktop and Dock icon images in public/media/desktop/dock/, says
// which are still placeholders, and points out problems (wrong format, size or name).
// Placeholders carry a PNG text note "Placeholder=true"; a replacement image without it counts
// as Installed. It only ever prints warnings: it never stops the build.
// Runs after every build (scripts/postbuild.mjs), or on its own: node scripts/icon-inventory.mjs
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'

export const ICON_FOLDER = 'public/media/desktop/dock'
// Every file the folder should hold, in Dock order, then the desktop icons.
export const EXPECTED = [
  'dock-publications.png', 'dock-all-projects.png', 'dock-cv.png', 'dock-error.png', 'dock-notes.png',
  'dock-photos.png', 'dock-instagram.png', 'dock-linkedin.png', 'dock-mail.png', 'dock-bin.png', 'dock-bin-empty.png',
  'desktop-folder.png', 'desktop-document.png',
]
const ALLOWED_EXTRAS = ['README.md']
const MAX_BYTES = 300 * 1024
const MIN_SIDE = 256
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// Reads a PNG's size and its text notes (tEXt, zTXt and iTXt chunks).
export function readPng(buffer) {
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(SIGNATURE)) return null
  const text = {}
  let width = 0
  let height = 0
  for (let at = 8; at + 8 <= buffer.length;) {
    const length = buffer.readUInt32BE(at)
    const type = buffer.toString('latin1', at + 4, at + 8)
    const data = buffer.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4) }
    try {
      if (type === 'tEXt') {
        const gap = data.indexOf(0)
        text[data.toString('latin1', 0, gap)] = data.toString('latin1', gap + 1)
      } else if (type === 'zTXt') {
        const gap = data.indexOf(0)
        text[data.toString('latin1', 0, gap)] = inflateSync(data.subarray(gap + 2)).toString('latin1')
      } else if (type === 'iTXt') {
        const gap = data.indexOf(0)
        const compressed = data[gap + 1] === 1
        const language = data.indexOf(0, gap + 3)
        const translated = data.indexOf(0, language + 1)
        const value = data.subarray(translated + 1)
        text[data.toString('latin1', 0, gap)] = (compressed ? inflateSync(value) : value).toString('utf8')
      }
    } catch { /* an unreadable note is ignored */ }
    if (type === 'IEND') break
    at += 12 + length
  }
  return { width, height, text }
}

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`

export function iconInventory(folder = ICON_FOLDER) {
  const rows = []
  const present = existsSync(folder) ? readdirSync(folder).filter((f) => !f.startsWith('.')) : []
  for (const name of EXPECTED) {
    if (!present.includes(name)) {
      const other = present.find((f) => f.toLowerCase() === name.toLowerCase())
      rows.push({ name, status: 'Missing', size: '', bytes: '', problems: other ? [`found "${other}" instead: the name must be all lower case`] : ['file not found'] })
      continue
    }
    const file = join(folder, name)
    const bytes = statSync(file).size
    const png = readPng(readFileSync(file))
    const problems = []
    if (!png) problems.push('not a PNG image')
    else {
      if (name.startsWith('dock-') && png.width !== png.height) problems.push('not square')
      if (name.startsWith('dock-') && Math.min(png.width, png.height) < MIN_SIDE) problems.push(`under ${MIN_SIDE} px`)
    }
    if (bytes > MAX_BYTES) problems.push(`over ${kb(MAX_BYTES)}`)
    rows.push({
      name,
      status: png?.text.Placeholder === 'true' ? 'Placeholder' : 'Installed',
      size: png ? `${png.width} x ${png.height}` : '',
      bytes: kb(bytes),
      problems,
    })
  }
  for (const name of present.filter((f) => !EXPECTED.includes(f) && !ALLOWED_EXTRAS.includes(f)))
    rows.push({ name, status: 'Extra', size: '', bytes: '', problems: ['unexpected file: the website does not use it (check the name)'] })

  const headings = ['File', 'Status', 'Pixels', 'Size', 'Problems']
  const table = rows.map((r) => [r.name, r.status, r.size, r.bytes, r.problems.join('; ') || 'none'])
  const widths = headings.map((h, i) => Math.max(h.length, ...table.map((row) => row[i].length)))
  const line = (cells) => cells.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd()
  const count = (status) => rows.filter((r) => r.status === status).length
  const lines = [
    'Icon inventory',
    line(headings),
    line(widths.map((w) => '-'.repeat(w))),
    ...table.map(line),
    `${count('Installed')} installed, ${count('Placeholder')} placeholder, ${count('Missing')} missing, ${rows.filter((r) => r.problems.length).length} with problems`,
  ]
  console.log('\n' + lines.join('\n') + '\n')
  return rows
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { iconInventory() } catch (e) { console.warn(`Icon inventory could not run: ${e.message}`) }
}
