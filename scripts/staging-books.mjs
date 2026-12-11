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
// - On GitHub (STAGING_URL set by staging.yml) the books are made only when EVERY address of the staging
//   site answers with a Cloudflare Access sign-in: the main address, the branch address and a made-up
//   deployment address. Each Pages deployment has its own <hash>.<project>.pages.dev address, which is
//   open unless Access also covers *.<project>.pages.dev. If any is open, staging is built without books.
// The live website never runs this: its deploy runs `bun run build`, and its books are made by
// .github/workflows/deploy.yml (decision D1).
import { spawnSync } from 'node:child_process'

const log = (m) => console.log(`[staging-books] ${m}`)

export function popplerVersion() {
  const r = spawnSync('pdftoppm', ['-v'], { encoding: 'utf8' })
  if (r.error) return null
  return `${r.stdout ?? ''}${r.stderr ?? ''}`.match(/version\s+([\d.]+)/i)?.[1] ?? 'unknown version'
}

// Asks an address as an anonymous visitor; true only for a redirect to a Cloudflare Access sign-in.
export async function behindAccess(url) {
  try {
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) })
    const to = r.headers.get('location') ?? ''
    return r.status >= 300 && r.status < 400 && /^https:\/\/[^/]+\.cloudflareaccess\.com\//.test(to)
  } catch {
    return false
  }
}

export function stagingAddresses(stagingUrl, branch) {
  const { host } = new URL(stagingUrl)
  const alias = (branch ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 28).replace(/-+$/, '')
  return [`https://${host}/`, ...(alias ? [`https://${alias}.${host}/`] : []), `https://0a1b2c3d.${host}/`]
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
  if (process.env.STAGING_URL && process.env.PUBLICATIONS_TOKEN) {
    const open = []
    for (const url of stagingAddresses(process.env.STAGING_URL, process.env.GITHUB_REF_NAME)) if (!(await behindAccess(url))) open.push(url)
    if (open.length) {
      console.log(`::warning::Staging is built WITHOUT books: these staging addresses do not ask for the Cloudflare Access sign-in: ${open.join(', ')}. In Cloudflare Zero Trust > Access > Applications, the staging application needs both zafran-desktop-staging.pages.dev and *.zafran-desktop-staging.pages.dev. Then run the staging workflow again.`)
      process.exit(0)
    }
    log('Every staging address asks for the Access sign-in.')
  }
  log(`Making books with Poppler ${poppler}.`)
  const r = spawnSync(process.execPath, ['scripts/publications.mjs'], { stdio: 'inherit', env: process.env })
  process.exit(r.status ?? 1)
}
