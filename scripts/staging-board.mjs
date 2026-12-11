// The Bin's investigation board: fetches it for the build.
// (Approved by Zafran for staging on 10 Dec 2026, 23:55, and for the live website on 11 Dec 2026, 09:59:
// "Publish it as is".)
//
// The board is one large image plus a small list of its exhibits. The image holds other people's work
// (magazine covers, album artwork, photographs) and images Zafran saved, and their rights are not
// cleared. Zafran chose to publish it as it is. The image is still NOT committed to this public
// repository: it lives in the private repository zafranzak98/portfolio-publications, on the branch
// "bin-board", folder "bin-board", and the build fetches it with the same read-only key the books use.
// That keeps one copy in one place: to take the board down, delete that folder (or branch) and publish
// again, and nothing is left behind in this repository's history.
//
// - It writes to .bin-board/ (never committed). vite.config.ts hands the exhibit list to the website and
//   postbuild.mjs copies the images into the built site. A build with no .bin-board/ has no board and the
//   Bin shows its ordinary list.
// - Staging: `bun run build:preview` runs this file before "vite build". Like the books, the board is
//   fetched only when every staging address asks for the Cloudflare Access sign-in. If the fetch fails,
//   staging is built without the board, with a warning.
// - Live website: scripts/publications.mjs calls fetchBoard() after the books, in the deploy step that has
//   the key (.github/workflows/deploy.yml). If the board cannot be fetched (GitHub unreachable, key
//   refused), the build stops and the website stays as it was, so the board never disappears from the
//   live site by accident. A board that is not there at all (folder or branch deleted) is not an error:
//   the site is then published with the ordinary Bin.
// - With no key (local builds, tests) the board is left out.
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

// Copies the board's images into the built site. Called by postbuild.mjs.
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

class NoBoard extends Error {}
class Refused extends Error {}

async function download(name) {
  let last
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${API}/repos/${REPOSITORY}/contents/${FOLDER}/${name}?ref=${BRANCH}`, {
        headers: { Authorization: `Bearer ${process.env.PUBLICATIONS_TOKEN}`, Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' },
        signal: AbortSignal.timeout(120000),
      })
      if (res.status === 404) throw new NoBoard(`${name} is not in the private repository`)
      // A refused key is not a passing fault: no point trying again.
      if (res.status === 401 || res.status === 403) throw new Refused(`GitHub refused the publications key (${res.status})`)
      if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${name}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      if (e instanceof NoBoard || e instanceof Refused) throw e
      last = e
      if (attempt < 3) await new Promise((r) => setTimeout(r, Number(process.env.BOARD_RETRY_MS ?? 4000) * attempt))
    }
  }
  throw last
}

// Fetches the board into .bin-board/. Answers 'fetched', 'none' (this build has no board) or 'failed'.
// accessCheck: on staging, fetch only when every staging address asks for the Access sign-in.
export async function fetchBoard({ accessCheck = false } = {}) {
  rmSync(BOARD_CACHE, { recursive: true, force: true }) // never reuse an earlier build's board
  const local = process.env.BOARD_LOCAL
  if (!local && !process.env.PUBLICATIONS_TOKEN) {
    log('No publications key in this build, so the Bin shows its ordinary list (no board).')
    return 'none'
  }
  try {
    if (!local && accessCheck && process.env.STAGING_URL) {
      const open = []
      for (const url of stagingAddresses(process.env.STAGING_URL, process.env.GITHUB_REF_NAME)) if (!(await behindAccess(url))) open.push(url)
      if (open.length) {
        console.log(`::warning::Staging is built WITHOUT the Bin board: these staging addresses do not ask for the Cloudflare Access sign-in: ${open.join(', ')}.`)
        return 'none'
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
    return 'fetched'
  } catch (e) {
    rmSync(BOARD_CACHE, { recursive: true, force: true })
    if (e instanceof NoBoard) {
      log(`No Bin board in the private repository (${e.message}), so the Bin shows its ordinary list.`)
      return 'none'
    }
    console.log(`::warning::The Bin board could not be fetched (${e.message}).`)
    return 'failed'
  }
}

// Staging (`bun run build:preview`): a board that cannot be fetched is left out and the build carries on.
if (import.meta.url === `file://${process.argv[1]}`) await fetchBoard({ accessCheck: true })
