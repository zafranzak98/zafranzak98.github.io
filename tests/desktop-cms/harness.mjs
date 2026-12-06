// Shared steps for the S2 to S5 tests, the same method as s1_new_project.mjs: copy the repository to
// a temporary folder, change the content there as Sveltia would save it, build, check, and delete the
// copy, also when a check fails. The real content folder is never touched and nothing reaches GitHub.
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { execSync, spawnSync } from 'node:child_process'

export const repo = resolve(import.meta.dirname, '../..')
const SKIP = new Set(['node_modules', 'dist', '.content-collections', '.tanstack', '.git'])

let failures = 0
// Deletes a test copy. The content tool's file watcher can go on writing into the copy for a few
// seconds after the test server closes, so a single delete can fail with "directory not empty".
// Retry for up to 15 seconds; any other error is a real problem and is thrown.
export function removeDir(dir) {
  for (let i = 0; i < 30; i++) {
    try {
      rmSync(dir, { recursive: true, force: true })
      if (!existsSync(dir)) return true
    } catch (error) {
      if (!['ENOTEMPTY', 'EBUSY', 'EPERM'].includes(error.code)) throw error
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
  }
  return !existsSync(dir)
}

export const check = (ok, text) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`)
  if (!ok) failures++
}

// Runs one test in a fresh copy. `body(tmp)` does the work; the copy is always removed, and the
// repository's content folder is compared before and after so nothing is left behind.
export async function run(name, body) {
  const before = contentSnapshot()
  const tmp = mkdtempSync(join(tmpdir(), `desktop-${name.toLowerCase()}-`))
  try {
    cpSync(repo, tmp, { recursive: true, filter: (src) => !SKIP.has(relative(repo, src).split(/[\\/]/)[0]) })
    symlinkSync(realpathSync(join(repo, 'node_modules')), join(tmp, 'node_modules'))
    await body(tmp)
  } catch (error) {
    console.error(error)
    failures++
  } finally {
    process.chdir(repo)
    removeDir(tmp)
    check(!existsSync(tmp) && contentSnapshot() === before, 'test copy removed, the repository content is unchanged')
  }
  console.log(failures ? `\n${name} FAILED (${failures})` : `\n${name} PASSED`)
  process.exit(failures ? 1 : 0)
}

// The names, sizes and times of every file under content/ and public/, to prove the test left no trace.
function contentSnapshot() {
  const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])) : [])
  return ['content', 'public'].flatMap((d) => walk(join(repo, d))).map((f) => { const s = statSync(f); return `${relative(repo, f)} ${s.size} ${s.mtimeMs}` }).sort().join('\n')
}

// `bun run build` (production) or `bun run build:preview`. Returns the build log, also printed.
// The build reads the save history (for old web addresses), so it is pointed at this repository's
// history, read only.
export function build(tmp, mode) {
  const gitDir = execSync('git rev-parse --absolute-git-dir', { cwd: repo, encoding: 'utf8' }).trim()
  const env = { ...process.env, GIT_DIR: gitDir, GIT_WORK_TREE: tmp }
  if (mode === 'preview') env.VITE_SITE_MODE = 'preview'
  else delete env.VITE_SITE_MODE
  rmSync(join(tmp, 'dist'), { recursive: true, force: true })
  const r = spawnSync('bun', ['run', mode === 'preview' ? 'build:preview' : 'build'], { cwd: tmp, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const log = `${r.stdout}\n${r.stderr}`
  console.log(`  ${mode} build: ${r.status === 0 ? 'ok' : 'FAILED'}`)
  if (r.status !== 0) {
    console.log(log.split('\n').slice(-40).join('\n'))
    throw new Error(`${mode} build failed`)
  }
  return log
}

// All the built scripts, as one text, to look for words and image paths.
export const builtJs = (tmp) =>
  readdirSync(join(tmp, 'dist/assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(tmp, 'dist/assets', f), 'utf8')).join('\n')

// Every built page and script, as one text.
export function builtText(tmp) {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
  return walk(join(tmp, 'dist')).filter((f) => /\.(html|js|json|xml|txt)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n')
}

// Loads the website's own modules exactly as the website does, through Vite, in the given mode, and
// gives them to `fn`. Call after a build of the same mode, so the content collections are current.
export async function withSite(tmp, mode, fn) {
  process.chdir(tmp)
  if (mode === 'preview') process.env.VITE_SITE_MODE = 'preview'
  else delete process.env.VITE_SITE_MODE
  const { createServer } = await import(join(tmp, 'node_modules/vite/dist/node/index.js'))
  const server = await createServer({ root: tmp, configFile: join(tmp, 'vite.config.ts'), server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' })
  try {
    const desktop = await server.ssrLoadModule('/src/lib/desktop.ts')
    const site = await server.ssrLoadModule('/src/lib/site.ts')
    const load = (path) => server.ssrLoadModule(path)
    // Draws a component to HTML with the same React the website's modules use.
    const require = createRequire(join(tmp, 'package.json'))
    const { createElement } = require('react')
    const { renderToStaticMarkup } = require('react-dom/server')
    const render = (Component, props = {}) => renderToStaticMarkup(createElement(Component, props))
    return await fn({ desktop, site, load, render })
  } finally {
    await server.close()
    process.chdir(repo)
  }
}
