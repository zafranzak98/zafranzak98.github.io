// Test S1 (automated part): a project added in Sveltia, with no desktop fields filled in, appears on
// the desktop with an icon, a position and a window, and gets its case study page. No code change.
//
// Run from the repository folder:  node tests/desktop-cms/s1_new_project.mjs
//
// Works in a temporary copy of the repository, so the real content folder is never touched. The copy
// is deleted at the end, whether the test passes or fails. No GitHub, no CMS, nothing published.
import { removeDir } from './harness.mjs'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { execSync } from 'node:child_process'

const repo = resolve(import.meta.dirname, '../..')
const tmp = mkdtempSync(join(tmpdir(), 'desktop-s1-'))
const SLUG = 'zz-s1-desktop-test'
const TITLE = 'S1 Desktop Test Project'
const ADDRESS = 's1-desktop-test-project'
const SKIP = new Set(['node_modules', 'dist', '.content-collections', '.tanstack', '.git'])

let failures = 0
const check = (ok, text) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`)
  if (!ok) failures++
}

try {
  cpSync(repo, tmp, { recursive: true, filter: (src) => !SKIP.has(relative(repo, src).split(/[\\/]/)[0]) })
  symlinkSync(realpathSync(join(repo, 'node_modules')), join(tmp, 'node_modules'))

  // A published project as Sveltia would save it, with no "Desktop icon" fields.
  const cover = '/media/projects/cancel-me-not/cover.jpg'
  writeFileSync(
    join(tmp, 'content/projects', `${SLUG}.md`),
    `---\ntitle: ${TITLE}\nstatus: Published\npage_type: Full case study\ncategory: editorial\nsummary: A test project added by the S1 test.\nopening_colour: Olive\ncover:\n  image: ${cover}\n  alt: Test cover\nrole: Tester\nproject_type: Individual project\nwhen: Dec 2026\n---\n`,
  )

  // The build reads the save history (for old web addresses), so it is pointed at this repository's
  // history, read only.
  const gitDir = execSync('git rev-parse --absolute-git-dir', { cwd: repo, encoding: 'utf8' }).trim()
  execSync('bun run build:preview', { cwd: tmp, stdio: 'inherit', env: { ...process.env, VITE_SITE_MODE: 'preview', GIT_DIR: gitDir, GIT_WORK_TREE: tmp } })
  check(existsSync(join(tmp, 'dist/projects/editorial', ADDRESS, 'index.html')), `case study page built at /projects/editorial/${ADDRESS}/`)
  const js = readdirSync(join(tmp, 'dist/assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(tmp, 'dist/assets', f), 'utf8')).join('\n')
  check(js.includes(TITLE), 'the built website contains the new project')

  // Load the desktop data exactly as the website does, through Vite, in preview mode.
  process.chdir(tmp)
  process.env.VITE_SITE_MODE = 'preview'
  const { createServer } = await import(join(tmp, 'node_modules/vite/dist/node/index.js'))
  const server = await createServer({ root: tmp, configFile: join(tmp, 'vite.config.ts'), server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' })
  try {
    const { desktopIcons, dockItems } = await server.ssrLoadModule('/src/lib/desktop.ts')
    const icons = desktopIcons()
    const icon = icons.find((i) => i.id === SLUG)
    check(!!icon, 'desktopIcons() includes the new project')
    if (icon) {
      console.log('      ', JSON.stringify({ id: icon.id, kind: icon.kind, label: icon.label, image: icon.image, x: icon.x, y: icon.y }))
      check(icon.kind === 'project' && icon.image === cover, 'its icon is the cover image')
      check(icon.label === TITLE, 'its label is the title')
      check(icon.x >= 0 && icon.x <= 100 && icon.y >= 0 && icon.y <= 100, 'it has a position on the screen')
      const others = icons.filter((i) => i !== icon)
      check(others.every((o) => o.x !== icon.x || o.y !== icon.y), 'it does not sit on another icon')
      check(icon.window?.title === TITLE && icon.window.caseStudyHref === `/projects/editorial/${ADDRESS}/`, 'its window has the title and links to the case study')
      check(icon.window?.rows.some((r) => r.label === 'Role' && r.value === 'Tester'), 'its window shows the role')
    }
    check(dockItems().length > 0, 'the Dock still has its icons')
  } finally {
    await server.close()
  }
} catch (error) {
  console.error(error)
  failures++
} finally {
  process.chdir(repo)
  removeDir(tmp)
  check(!existsSync(tmp) && !existsSync(join(repo, 'content/projects', `${SLUG}.md`)), 'test copy removed, no test project left in the repository')
}
console.log(failures ? `\nS1 FAILED (${failures})` : '\nS1 PASSED')
process.exit(failures ? 1 : 0)
