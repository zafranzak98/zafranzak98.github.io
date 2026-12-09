// Publications in the finished website (called from scripts/postbuild.mjs):
// 1. copyBooks: copies each published book's current page images from .publications/ to /books/.
// 2. leakCheck: a final safety net. Fails the build if the website contains any PDF outside /files/
//    (the CV), any file that starts like a PDF, or any file identical to an original publication PDF.
//    The main protections are elsewhere (originals stay in a temporary folder, are never cached and
//    never copied); this check catches a mistake before anything is published.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, readFileSync, readdirSync, openSync, readSync, closeSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
const cacheDir = () => process.env.PUBLICATIONS_CACHE || '.publications'
export const readIndex = () => {
  const f = join(cacheDir(), 'index.json')
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}
}

// Returns { copied: [{slug, version, pages, bytes}], missing: [slug] }.
export function copyBooks(dist, slugs) {
  const index = readIndex()
  const copied = []
  const missing = []
  for (const slug of slugs) {
    const v = index[slug]?.version
    const from = v && join(cacheDir(), slug, v)
    if (!from || !existsSync(join(from, 'book.json'))) { missing.push(slug); continue }
    const to = join(dist, 'books', slug, v)
    cpSync(from, to, { recursive: true })
    const files = walk(to)
    copied.push({ slug, version: v, pages: JSON.parse(readFileSync(join(to, 'book.json'), 'utf8')).pages.length, bytes: files.reduce((n, f) => n + statSync(f).size, 0) })
  }
  return { copied, missing }
}

const startsLikePdf = (file) => {
  if (statSync(file).size < 5) return false
  const fd = openSync(file, 'r'); const b = Buffer.alloc(1024)
  const n = readSync(fd, b, 0, 1024, 0); closeSync(fd)
  return b.subarray(0, n).includes('%PDF-')
}

// Returns a list of problems (empty when safe). `originals` are the SHA-256 fingerprints of the
// original PDFs, from .publications/index.json.
export function leakCheck(dist, originals = Object.values(readIndex()).map((b) => b.original).filter(Boolean)) {
  const problems = []
  const known = new Set(originals)
  for (const f of walk(dist)) {
    const path = `/${relative(dist, f).split('\\').join('/')}`
    const inFiles = path.startsWith('/files/')
    if (/\.pdf$/i.test(path) && !inFiles) problems.push(`A PDF file is in the website outside /files/: ${path}`)
    else if (!inFiles && startsLikePdf(f)) problems.push(`A file in the website contains a PDF: ${path}`)
    if (path.startsWith('/books/') && !/\/books\/[a-z0-9-]+\/[a-f0-9]{12}\/(p\d{3}-(thumb|cover|phone|read|zoom)\.webp|mockup\.webp|book\.json)$/.test(path))
      problems.push(`Unexpected file among the book pages: ${path}`)
    if (known.size && statSync(f).size > 1024) {
      const sum = createHash('sha256').update(readFileSync(f)).digest('hex')
      if (known.has(sum)) problems.push(`An original publication PDF is in the website: ${path}`)
    }
  }
  return problems
}
