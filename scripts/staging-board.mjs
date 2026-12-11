// Staging only: the Bin's investigation board (approved by Zafran for staging, 10 Dec 2026, 23:55).
//
// The board is one large image plus a small list of its exhibits. The image holds other people's work
// (magazine covers, album artwork, photographs) and images Zafran saved, none of it cleared for
// publication, so it is NEVER committed to this public repository. It lives in the private repository
// zafranzak98/portfolio-publications, on the branch "bin-board", folder "bin-board", and this script
// fetches it during the staging (preview) build with the same read-only key the books use.
//
// - It runs before "vite build" in `bun run build:preview` and writes to .bin-board/ (never committed).
//   vite.config.ts hands the exhibit list to the website only in a preview build, and postbuild.mjs copies
//   the images into the built site only in a preview build. The live build (`bun run build`) never runs
//   this and never reads .bin-board/, so the live website keeps the ordinary Bin.
// - With no key (local builds, tests) the board is simply left out and the ordinary Bin is shown.
// - Like the books, on GitHub it is fetched only when every staging address asks for the Cloudflare
//   Access sign-in, so the images are never on an open address.
// - The board is optional: if anything goes wrong it is left out with a warning and the build carries on.
// - On a computer: BOARD_LOCAL=<folder holding board.json and its images>.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { behindAccess, stagingAddresses } from './staging-books.mjs'

export const BOARD_CACHE = '.bin-board'
export const BOARD_PATH = 'bin-board' // its folder in the built site
const REPOSITORY = 'zafranzak98/portfolio-publications'
const BRANCH = 'bin-board'
const FOLDER = 'bin-board'
const API = process.env.PUBLICATIONS_API || 'https://api.github.com' // changed only by the tests
const FILE = /^[\w-]+\.(webp|jpg)$/

const log = (m) => console.log(`[staging-board] ${m}`)

// The exhibit list as the website receives it, or null when this build has no board.
export function readBoard() {
  const file = join(BOARD_CACHE, 'board.json')
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

// Copies the board's images into the built site. Called by postbuild.mjs in a preview build only.
export function copyBoard(dist) {
  const board = readBoard()
  if (!board) return null
  mkdirSync(join(dist, BOARD_PATH), { recursive: true })
  for (const name of [board.small, board.large]) cpSync(join(BOARD_CACHE, name), join(dist, BOARD_PATH, name))
  return board
}

// Checks the list is what the website expects, so a mistake in the private folder cannot break the page.
function checked(board) {
  const ok =
    board && Number.isFinite(board.width) && Number.isFinite(board.height) && board.width > 0 && board.height > 0 &&
    FILE.test(board.small ?? '') && FILE.test(board.large ?? '') && typeof board.alt === 'string' &&
    Array.isArray(board.categories) && board.categories.every((c) => typeof c === 'string') &&
    Array.isArray(board.exhibits) &&
    board.exhibits.every(
      (e) =>
        Number.isInteger(e.n) && [e.creator, e.work, e.year, e.medium, e.category].every((t) => typeof t === 'string') &&
        Array.isArray(e.rects) && e.rects.length > 0 && e.rects.every((r) => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite)),
    )
  if (!ok) throw new Error('board.json is not in the expected shape')
  return board
}

async function download(name) {
  const res = await fetch(`${API}/repos/${REPOSITORY}/contents/${FOLDER}/${name}?ref=${BRANCH}`, {
    headers: { Authorization: `Bearer ${process.env.PUBLICATIONS_TOKEN}`, Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' },
    signal: AbortSignal.timeout(120000),
  })
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${name}`)
  return Buffer.from(await res.arrayBuffer())
}

if (import.meta.url === `file://${process.argv[1]}`) {
  rmSync(BOARD_CACHE, { recursive: true, force: true }) // never reuse an earlier build's board
  const local = process.env.BOARD_LOCAL
  if (!local && !process.env.PUBLICATIONS_TOKEN) {
    log('No publications key in this build, so the Bin shows its ordinary view (no board).')
    process.exit(0)
  }
  try {
    if (!local && process.env.STAGING_URL) {
      const open = []
      for (const url of stagingAddresses(process.env.STAGING_URL, process.env.GITHUB_REF_NAME)) if (!(await behindAccess(url))) open.push(url)
      if (open.length) {
        console.log(`::warning::Staging is built WITHOUT the Bin board: these staging addresses do not ask for the Cloudflare Access sign-in: ${open.join(', ')}.`)
        process.exit(0)
      }
    }
    const get = async (name) => (local ? readFileSync(join(local, name)) : download(name))
    const json = await get('board.json')
    const board = checked(JSON.parse(json.toString('utf8')))
    const files = { [board.small]: await get(board.small), [board.large]: await get(board.large) }
    const hash = createHash('sha256').update(json)
    for (const data of Object.values(files)) hash.update(data)
    mkdirSync(BOARD_CACHE, { recursive: true })
    for (const [name, data] of Object.entries(files)) writeFileSync(join(BOARD_CACHE, name), data)
    // board.json is written last: without it the build has no board at all.
    writeFileSync(join(BOARD_CACHE, 'board.json'), JSON.stringify({ ...board, v: hash.digest('hex').slice(0, 10) }))
    log(`Bin board fetched: ${board.exhibits.length} exhibits, ${Object.values(files).map((d) => `${(d.length / 1048576).toFixed(1)} MB`).join(' + ')}.`)
  } catch (e) {
    rmSync(BOARD_CACHE, { recursive: true, force: true })
    console.log(`::warning::The Bin board could not be fetched (${e.message}), so the Bin shows its ordinary view in this build.`)
  }
}
