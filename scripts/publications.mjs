// Publications: turns each book's original PDF into page images for the flipbook.
// Runs in the build before "vite build" (see .github/workflows/deploy.yml and README.md, "Publications").
//
// Where the originals come from:
// - On GitHub (the build): the private repository zafranzak98/portfolio-publications, read with the
//   read-only key in the PUBLICATIONS_TOKEN secret: its pdfs/ folder (where the Book PDF uploader at
//   /admin/books/ saves, up to 30 MB a file through the editor) and its release "publications" (up to 2 GB a file).
//   A PDF in pdfs/ wins over a release file with the same name.
// - On a computer: PUBLICATIONS_LOCAL=<folder holding the PDFs>.
//
// What it makes, in .publications/ (never committed; cached between builds):
//   <book>/<version>/p001-thumb.webp, -cover, -phone, -read, -zoom   five sizes of every page
//   <book>/<version>/mockup.webp   the cover page on Zafran's magazine mock-up (scripts/assets/magazine)
//   <book>/<version>/book.json                               page sizes and the text of each page
//   index.json                                               which version of each book is current
// postbuild.mjs copies the published books into the website at /books/.
//
// Safety: the original is downloaded to a temporary folder outside the project, checked, and deleted
// at the end. It is never written to .publications/, the website or the logs. A book is built in a
// separate folder first and only replaces the previous version once every page is made, so a broken
// or missing PDF stops the build with a clear message and the website stays as it was.
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { promisify } from 'node:util'
import matter from 'gray-matter'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { fetchBoard } from './staging-board.mjs'

const run = promisify(execFile)
const CONTENT = process.env.PUBLICATIONS_CONTENT || 'content/publications'
const OUT = process.env.PUBLICATIONS_CACHE || '.publications'
const LOCAL = process.env.PUBLICATIONS_LOCAL
const TOKEN = process.env.PUBLICATIONS_TOKEN
const API = process.env.PUBLICATIONS_API || 'https://api.github.com' // changed only by the tests
const REPOSITORY = 'zafranzak98/portfolio-publications'
const RELEASE = 'publications'
// Image sizes (longest side in pixels) and quality, chosen by testing on Cancel Me, Not! (25 Nov 2026):
// WebP 75 matched AVIF 65 for quality at a fraction of the processing time.
export const SIZES = { thumb: 240, cover: 500, phone: 1000, read: 1600, zoom: 2400 }
const QUALITY = 75
const SETTINGS = 'v3-webp75-240-500-1000-1600-2400-mockup' // change this to remake every book with new settings (v3, 9 Dec 2026: magazine mock-up of the cover)
const MAX_PAGES = 400
const MAX_BYTES = 2 * 1024 ** 3
const PARALLEL = 4

const log = (m) => console.log(`[publications] ${m}`)
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`
const short = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12)

class BookError extends Error {}

export function readEntries(dir = CONTENT) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ slug: f.replace(/\.md$/, ''), ...matter(readFileSync(join(dir, f), 'utf8')).data }))
}

// ---- where an original comes from
async function api(path) {
  let res
  try {
    res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } })
  } catch {
    throw new BookError('GitHub could not be reached. Run the build again later.')
  }
  if (res.status === 401) throw new BookError('GitHub refused the publications key (PUBLICATIONS_TOKEN). It has probably expired: make a new one (README, "Publications").')
  if (res.status === 403 || res.status === 404)
    throw new BookError(`GitHub could not find release "${RELEASE}" in ${REPOSITORY} with the publications key. Check the release still exists and the key can read that repository.`)
  if (!res.ok) throw new BookError(`GitHub answered ${res.status} when listing the publication files. Run the build again later.`)
  return res
}

// PDFs saved by the Book PDF uploader (/admin/books/) in the private repository's pdfs/ folder.
// No folder yet means no uploads yet, not an error.
const FOLDER = 'pdfs'
async function folderFiles() {
  let res
  try {
    res = await fetch(`${API}/repos/${REPOSITORY}/contents/${FOLDER}`, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } })
  } catch {
    throw new BookError('GitHub could not be reached. Run the build again later.')
  }
  if (res.status === 401) throw new BookError('GitHub refused the publications key (PUBLICATIONS_TOKEN). It has probably expired: make a new one (README, "Publications").')
  if (res.status === 404) return new Map()
  if (!res.ok) throw new BookError(`GitHub answered ${res.status} when listing the uploaded PDFs. Run the build again later.`)
  const list = await res.json()
  return new Map((Array.isArray(list) ? list : []).filter((f) => f.type === 'file').map((f) => [f.name, f]))
}

async function githubSource() {
  if (!TOKEN) throw new BookError('The publications key (secret PUBLICATIONS_TOKEN) is not set, so the original PDFs cannot be read.')
  const uploads = await folderFiles()
  let release = { assets: [] }
  try {
    release = await (await api(`/repos/${REPOSITORY}/releases/tags/${RELEASE}`)).json()
  } catch (e) {
    // The release is optional once PDFs are uploaded through the editor; without either, report the release problem.
    if (!uploads.size) throw e
  }
  const assets = new Map((release.assets ?? []).map((a) => [a.name, a]))
  return {
    names: () => [...new Set([...uploads.keys(), ...assets.keys()])],
    // A version key from GitHub's own details, so an unchanged book is recognised without downloading it.
    key: (name) => {
      const u = uploads.get(name)
      if (u) return short(`${SETTINGS}|upload|${u.sha}|${u.size}`)
      const a = assets.get(name)
      return a && short(`${SETTINGS}|${a.id}|${a.size}|${a.updated_at}|${a.digest ?? ''}`)
    },
    size: (name) => uploads.get(name)?.size ?? assets.get(name)?.size,
    async download(name, file) {
      const u = uploads.get(name)
      if (u) {
        // The file's raw bytes straight from GitHub's API (files up to 100 MB). The key goes to GitHub only.
        const res = await fetch(`${API}/repos/${REPOSITORY}/contents/${FOLDER}/${encodeURIComponent(name)}`, {
          headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' },
        })
        if (res.status === 401) throw new BookError('GitHub refused the publications key (PUBLICATIONS_TOKEN). It has probably expired: make a new one (README, "Publications").')
        if (!res.ok || !res.body) throw new BookError(`The file could not be downloaded (GitHub answered ${res.status}). Run the build again later.`)
        await pipeline(Readable.fromWeb(res.body), createWriteStream(file))
        if (statSync(file).size !== u.size) throw new BookError(`The download was incomplete (${mb(statSync(file).size)} of ${mb(u.size)}). Run the build again.`)
        return
      }
      const a = assets.get(name)
      // GitHub answers with a short-lived download address on another server. The key is sent to GitHub's
      // API only, never to that address, and the address itself is never printed.
      const res = await fetch(`${API}/repos/${REPOSITORY}/releases/assets/${a.id}`, {
        headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/octet-stream', 'X-GitHub-Api-Version': '2022-11-28' },
        redirect: 'manual',
      })
      if (res.status === 401) throw new BookError('GitHub refused the publications key (PUBLICATIONS_TOKEN). It has probably expired: make a new one (README, "Publications").')
      let body = res
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location')
        if (!location) throw new BookError('GitHub did not give a download address for the file.')
        body = await fetch(location, { redirect: 'follow' })
      }
      if (!body.ok || !body.body) throw new BookError(`The file could not be downloaded (GitHub answered ${body.status}). Run the build again later.`)
      await pipeline(Readable.fromWeb(body.body), createWriteStream(file))
      if (statSync(file).size !== a.size) throw new BookError(`The download was incomplete (${mb(statSync(file).size)} of ${mb(a.size)}). Run the build again.`)
    },
  }
}

function localSource() {
  const names = existsSync(LOCAL) ? readdirSync(LOCAL).filter((f) => !f.startsWith('.')) : []
  const stat = (name) => (names.includes(name) ? statSync(join(LOCAL, name)) : undefined)
  return {
    names: () => names,
    key: (name) => { const s = stat(name); return s && short(`${SETTINGS}|${name}|${s.size}|${s.mtimeMs}`) },
    size: (name) => stat(name)?.size,
    async download(name, file) { await pipeline(createReadStream(join(LOCAL, name)), createWriteStream(file)) },
  }
}

// ---- making one book
async function sha256(file) {
  const h = createHash('sha256')
  await pipeline(createReadStream(file), h)
  return h.digest('hex')
}

function looksLikePdf(file) {
  const fd = openSync(file, 'r'); const head = Buffer.alloc(5)
  readSync(fd, head, 0, 5, 0); closeSync(fd)
  return head.toString('latin1') === '%PDF-'
}

// An encrypted PDF names /Encrypt in its trailer: at the end of the file, or near the start of a
// linearized one. Only the first and last megabyte are read, so large books stay cheap.
function hasEncryptEntry(file) {
  const size = statSync(file).size, chunk = Math.min(size, 1 << 20)
  const fd = openSync(file, 'r'); const head = Buffer.alloc(chunk), tail = Buffer.alloc(chunk)
  readSync(fd, head, 0, chunk, 0); readSync(fd, tail, 0, chunk, size - chunk); closeSync(fd)
  return head.includes('/Encrypt') || tail.includes('/Encrypt')
}

// Each PDF page's size in points, as it appears (rotation applied).
async function pageSizes(file) {
  let out
  try { out = (await run('pdfinfo', [file], { maxBuffer: 1 << 20 })).stdout }
  catch (e) {
    const why = String(e.stderr || '')
    // Some Poppler versions (seen with 26.12) also mention a password for a damaged file, so the
    // file itself must say it is encrypted before the message blames a password.
    if (/password|Incorrect/i.test(why) && hasEncryptEntry(file)) throw new BookError('the PDF is password-protected. Export it again without a password.')
    throw new BookError('the PDF could not be opened. It may be damaged or incomplete: export it again and replace it.')
  }
  const n = Number(out.match(/^Pages:\s+(\d+)/m)?.[1])
  if (!n) throw new BookError('the PDF has no pages.')
  if (n > MAX_PAGES) throw new BookError(`the PDF has ${n} pages; the flipbook allows up to ${MAX_PAGES}.`)
  const detail = (await run('pdfinfo', ['-f', '1', '-l', String(n), file], { maxBuffer: 8 << 20 })).stdout
  const sizes = []
  for (let i = 1; i <= n; i++) {
    const m = detail.match(new RegExp(`^Page\\s+${i} size:\\s+([\\d.]+) x ([\\d.]+)`, 'm'))
    const rot = Number(detail.match(new RegExp(`^Page\\s+${i} rot:\\s+(\\d+)`, 'm'))?.[1] ?? 0)
    if (!m) throw new BookError(`the size of page ${i} could not be read.`)
    const [w, h] = [Number(m[1]), Number(m[2])]
    sizes.push(rot % 180 ? { w: h, h: w } : { w, h })
  }
  return sizes
}

// Many designed books are exported as spreads: a single cover, then two pages side by side on each PDF
// page. Those PDF pages are split in two, so the flipbook shows real pages. "Automatic" splits only when
// the first page is portrait and most later pages are exactly twice as wide; the editor can override it.
export function planPages(sizes, layout = 'Automatic') {
  const ratio = (s) => s.w / s.h
  const single = ratio(sizes[0])
  const isSpread = (s) => Math.abs(ratio(s) / (2 * single) - 1) < 0.08
  let split
  if (layout === 'Single pages') split = () => false
  else if (layout === 'Spreads') split = (s, i) => i > 0 && ratio(s) > 1.15
  else {
    const rest = sizes.slice(1)
    const auto = single < 0.95 && rest.length > 0 && rest.filter(isSpread).length >= rest.length * 0.5
    split = (s, i) => auto && i > 0 && isSpread(s)
  }
  return sizes.flatMap((s, i) => (split(s, i) ? [{ pdf: i + 1, part: 'left', ...s }, { pdf: i + 1, part: 'right', ...s }] : [{ pdf: i + 1, part: 'whole', ...s }]))
}

// Each page's text, as paragraphs. Line breaks inside a paragraph become spaces; words split across a
// line with a hyphen are joined.
export function tidyText(raw) {
  return raw
    .replace(/\f/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/-\n(?=[a-z])/g, '').replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 1)
}

// Draws one PDF page once and makes the finished page images from it: one page, or two for a spread.
async function makePdfPage(pdf, parts, scratch) {
  const { pdf: n, w: pw, h: ph } = parts[0]
  const half = parts[0].part !== 'whole'
  const base = join(scratch, `p${n}`)
  // Rendered so the longest side of each finished page is the zoom size.
  const pageW = half ? pw / 2 : pw
  const render = Math.round(SIZES.zoom * Math.max(pw, ph) / Math.max(pageW, ph))
  try {
    await run('pdftoppm', ['-png', '-scale-to', String(render), '-f', String(n), '-l', String(n), '-singlefile', pdf, base], { timeout: 180_000 })
  } catch {
    throw new BookError(`page ${n} could not be drawn. The PDF may be damaged: export it again and replace it.`)
  }
  const png = `${base}.png`
  const meta = await sharp(png).metadata()
  if (!meta.width || !meta.height) { rmSync(png, { force: true }); throw new BookError(`page ${n} came out empty.`) }
  const out = []
  try {
    for (const { part } of parts) {
      const cut = Math.round(meta.width / 2)
      const region = part === 'whole' ? { left: 0, top: 0, width: meta.width, height: meta.height }
        : { left: part === 'right' ? cut : 0, top: 0, width: part === 'right' ? meta.width - cut : cut, height: meta.height }
      const image = await sharp(png).extract(region).flatten({ background: '#ffffff' }).png({ compressionLevel: 1 }).toBuffer()
      const files = {}
      for (const [name, edge] of Object.entries(SIZES))
        files[name] = await sharp(image).resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true }).webp({ quality: QUALITY, effort: 4 }).toBuffer()
      const { width, height } = await sharp(files.zoom).metadata()
      // The text of the page (or of its half), read at 72 dpi so the crop box is in points.
      const crop = part === 'whole' ? [] : ['-r', '72', '-x', String(part === 'right' ? Math.floor(pw / 2) : 0), '-y', '0', '-W', String(Math.ceil(pw / 2)), '-H', String(Math.ceil(ph))]
      let text = ''
      try { text = (await run('pdftotext', ['-enc', 'UTF-8', ...crop, '-f', String(n), '-l', String(n), pdf, '-'], { maxBuffer: 16 << 20, timeout: 60_000 })).stdout } catch {}
      out.push({ files, page: { w: width, h: height, text: tidyText(text), pdf: n, part } })
    }
  } finally {
    rmSync(png, { force: true })
  }
  return out
}

// The cover on Zafran's magazine mock-up (9 Dec 2026): the paper shading, spine, page mask and drop shadow were
// taken from the "Mockup 3" cover of his PSD template (P4JQUZ1.psd) and live in scripts/assets/magazine. The cover
// page is laid on the paper (885 x 1239, cropped to the paper's ratio, never stretched), shaded, masked, set over the
// shadow on the #F2EDED background every mock-up on the site uses, and saved 680 px wide.
const MAG = fileURLToPath(new URL('./assets/magazine/', import.meta.url))
export const MOCKUP = { width: 680, height: 933 }
async function makeMockup(stage, coverPage) {
  const cover = join(stage, `p${String(coverPage).padStart(3, '0')}-read.webp`)
  const paper = await sharp(cover).resize({ width: 885, height: 1239, fit: 'cover', position: 'centre' })
    .composite([
      { input: join(MAG, 'shade.png'), blend: 'multiply' },
      { input: join(MAG, 'spine.png'), blend: 'over' },
      { input: join(MAG, 'mask.png'), blend: 'dest-in' },
    ]).png().toBuffer()
  // Two steps: sharp resizes before it composites, so the full-size sheet is composed first and shrunk after.
  const sheet = await sharp({ create: { width: 1020, height: 1400, channels: 3, background: '#F2EDED' } })
    .composite([{ input: join(MAG, 'shadow.png'), left: 42, top: 53 }, { input: paper, left: 39, top: 37 }]).png().toBuffer()
  const out = await sharp(sheet).resize({ width: MOCKUP.width, height: MOCKUP.height, fit: 'fill' }).webp({ quality: 82, effort: 4 }).toBuffer()
  writeFileSync(join(stage, 'mockup.webp'), out)
}

async function makeBook(entry, source, scratch) {
  const name = entry.original
  const key = source.key(name) && short(`${source.key(name)}|${entry.pdf_layout ?? 'Automatic'}|c${entry.cover_page ?? 1}`)
  const folder = join(OUT, entry.slug)
  const final = join(folder, key)
  if (existsSync(join(final, 'book.json'))) return { status: 'unchanged', version: key, final }
  const size = source.size(name)
  if (size > MAX_BYTES) throw new BookError(`the PDF is ${mb(size)}; the limit is 2 GB.`)
  const pdf = join(scratch, `${entry.slug}.pdf`)
  const stage = join(OUT, `.staging-${entry.slug}`)
  rmSync(stage, { recursive: true, force: true })
  mkdirSync(stage, { recursive: true })
  const started = Date.now()
  try {
    await source.download(name, pdf)
    if (!looksLikePdf(pdf)) throw new BookError(`"${name}" is not a PDF file.`)
    const plan = planPages(await pageSizes(pdf), entry.pdf_layout)
    const count = plan.length
    const original = await sha256(pdf)
    const pages = new Array(count)
    // Work in PDF pages: a spread is drawn once and gives two finished pages.
    const groups = []
    plan.forEach((p, i) => { if (!groups.length || groups.at(-1).pdf !== p.pdf) groups.push({ pdf: p.pdf, items: [] }); groups.at(-1).items.push({ ...p, i }) })
    let next = 0
    const worker = async () => {
      while (next < groups.length) {
        const g = groups[next++]
        const made = await makePdfPage(pdf, g.items, scratch)
        made.forEach(({ files, page }, k) => {
          const i = g.items[k].i
          for (const [name, buf] of Object.entries(files)) writeFileSync(join(stage, `p${String(i + 1).padStart(3, '0')}-${name}.webp`), buf)
          pages[i] = page
        })
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALLEL, groups.length) }, worker))
    await makeMockup(stage, entry.cover_page && entry.cover_page <= count ? entry.cover_page : 1)
    // Every page must exist in every size before this version replaces the old one.
    for (let n = 1; n <= count; n++)
      for (const s of Object.keys(SIZES)) {
        const f = join(stage, `p${String(n).padStart(3, '0')}-${s}.webp`)
        if (!existsSync(f) || !statSync(f).size) throw new BookError(`page ${n} (${s}) is missing.`)
      }
    if (!existsSync(join(stage, 'mockup.webp')) || !statSync(join(stage, 'mockup.webp')).size) throw new BookError('the cover mock-up is missing.')
    writeFileSync(join(stage, 'book.json'), JSON.stringify({ version: key, pages }))
    mkdirSync(folder, { recursive: true })
    rmSync(final, { recursive: true, force: true })
    renameSync(stage, final)
    return { status: 'made', version: key, final, original, count, seconds: (Date.now() - started) / 1000 }
  } catch (e) {
    rmSync(stage, { recursive: true, force: true })
    throw e
  } finally {
    rmSync(pdf, { force: true })
  }
}

// ---- all books
export async function main() {
  const entries = readEntries().filter((e) => (e.kind ?? 'Book') === 'Book')
  mkdirSync(OUT, { recursive: true })
  const indexFile = join(OUT, 'index.json')
  const previous = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {}
  const index = {}
  const errors = []
  if (!entries.length) log('No books to make.')
  let source
  if (entries.length) {
    try { source = LOCAL ? localSource() : await githubSource() }
    catch (e) { errors.push(e.message); source = undefined }
  }
  const scratch = mkdtempSync(join(process.env.RUNNER_TEMP || tmpdir(), 'publications-'))
  try {
    for (const entry of source ? entries : []) {
      const label = `"${entry.title ?? entry.slug}" (${entry.slug}.md)`
      // A Draft may wait for its PDF: skip it with a note rather than fail the whole build.
      if (!entry.original) { if (entry.status === 'Draft') log(`${label}: draft with no PDF file name yet, skipped.`); else errors.push(`${label}: no PDF file name is filled in.`); continue }
      if (!source.names().includes(entry.original)) {
        errors.push(`${label}: no file called "${entry.original}" was found. Files available: ${source.names().join(', ') || 'none'}. The name must match exactly, including .pdf.`)
        continue
      }
      try {
        const r = await makeBook(entry, source, scratch)
        const original = r.original ?? previous[entry.slug]?.original
        index[entry.slug] = { version: r.version, original }
        if (r.status === 'made') log(`${label}: made ${r.count} pages in ${r.seconds.toFixed(0)} s from ${entry.original} (${mb(source.size(entry.original))}).`)
        else log(`${label}: unchanged, using the version made earlier.`)
      } catch (e) {
        if (!(e instanceof BookError)) throw e
        errors.push(`${label}: ${e.message}`)
        // The version made earlier stays in place, untouched; the build stops below.
      }
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
  if (errors.length) {
    for (const e of errors) console.error(`::error::Publications: ${e}`)
    console.error('[publications] Stopped. Nothing is published, and the website stays as it was.')
    process.exitCode = 1
    return
  }
  // Versions and books no longer used are removed, so only current page images are cached and published.
  for (const slug of readdirSync(OUT).filter((f) => !f.endsWith('.json'))) {
    if (!index[slug]) { rmSync(join(OUT, slug), { recursive: true, force: true }); continue }
    for (const v of readdirSync(join(OUT, slug))) if (v !== index[slug].version) rmSync(join(OUT, slug, v), { recursive: true, force: true })
  }
  writeFileSync(indexFile, JSON.stringify(index, null, 2))
  log(`${Object.keys(index).length} book(s) ready.`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main()
  // The Bin's investigation board comes from the same private repository with the same key, so the live
  // build fetches it here (scripts/staging-board.mjs explains why it is not in this repository). Staging
  // fetches it in its own step, after its Access check. If it cannot be fetched, the build stops like it
  // does for a book, and the website stays as it was.
  if (!process.env.STAGING_URL && (await fetchBoard()) === 'failed') {
    console.error("::error::Bin board: it could not be fetched from the private repository. Nothing is published, and the website stays as it was. Run the build again later.")
    process.exitCode = 1
  }
}
