// Staging only: makes the publications' page images during the staging (preview) build, from the
// private PDFs (decision 6 Dec 2026, Option A). It runs before "vite build" in `bun run build:preview`.
//
// - With no PUBLICATIONS_TOKEN it does nothing, so local builds, tests and any build without the key
//   are unchanged and books are simply left out (postbuild.mjs says so).
// - With the key, it needs Poppler (pdfinfo, pdftoppm, pdftotext). If Poppler is missing it stops the
//   build with a clear message rather than publishing a staging site that silently lacks its books.
// - The work itself is scripts/publications.mjs: the PDF is downloaded to a temporary folder outside
//   the project, turned into page images and text in .publications/ (never committed), and deleted.
//   The key is passed to it through the environment only and is never printed.
// The live website never runs this: its deploy runs `bun run build`, and its books are made by
// .github/workflows/deploy.yml (decision D1).
import { spawnSync } from 'node:child_process'

const log = (m) => console.log(`[staging-books] ${m}`)

export function popplerVersion() {
  const r = spawnSync('pdftoppm', ['-v'], { encoding: 'utf8' })
  if (r.error) return null
  return `${r.stdout ?? ''}${r.stderr ?? ''}`.match(/version\s+([\d.]+)/i)?.[1] ?? 'unknown version'
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const poppler = popplerVersion()
  if (!process.env.PUBLICATIONS_TOKEN && !process.env.PUBLICATIONS_LOCAL) {
    log(`No publications key in this build, so books are left out. Poppler: ${poppler ?? 'not installed'}.`)
    process.exit(0)
  }
  const missing = ['pdfinfo', 'pdftoppm', 'pdftotext'].filter((t) => spawnSync(t, ['-v']).error)
  if (missing.length) {
    console.error(`::error::Publications: this build has the publications key but not Poppler (${missing.join(', ')} missing), so the books cannot be made. Nothing was downloaded.`)
    process.exit(1)
  }
  log(`Making books with Poppler ${poppler}.`)
  const r = spawnSync(process.execPath, ['scripts/publications.mjs'], { stdio: 'inherit', env: process.env })
  process.exit(r.status ?? 1)
}
