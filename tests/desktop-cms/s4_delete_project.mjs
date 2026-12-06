// Test S4 (automated part): deleting a project in Sveltia removes its icon from the desktop and from
// All projects, the other icons keep their places (hand-placed ones exactly, automatic ones in project
// order), and its old address answers with the site's not-found page. No code change.
//
// Run from the repository folder:  node tests/desktop-cms/s4_delete_project.mjs
//
// Same method as s1_new_project.mjs (see harness.mjs): a temporary copy, deleted at the end.
// Three builds: before the project exists, with it, and after deleting it.
import { readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { build, builtText, check, repo, run, withSite } from './harness.mjs'

const SLUG = 'zz-s4-delete-test'
const TITLE = 'S4 Delete Test Project'
const ADDRESS = 's4-delete-test-project'
const PLACED = { slug: 'evoke', x: 45, y: 70 } // an existing project given a hand-set position
const PORT = 8794

const positions = (icons) => Object.fromEntries(icons.map((i) => [i.id, [i.x, i.y]]))

await run('S4', async (tmp) => {
  // One existing project is hand-placed in every step, to prove hand-placed icons never move.
  const placedFile = join(tmp, 'content/projects', `${PLACED.slug}.md`)
  writeFileSync(placedFile, readFileSync(placedFile, 'utf8').replace(/\n---\n/, `\ndesktop:\n  x: ${PLACED.x}\n  y: ${PLACED.y}\n---\n`))

  console.log('\n-- 1. Before: the desktop without the test project')
  build(tmp, 'preview')
  const before = await withSite(tmp, 'preview', async ({ desktop }) => positions(desktop.desktopIcons()))
  console.log('      ', JSON.stringify(before))

  console.log('\n-- 2. Add the test project, first in the project order')
  const file = join(tmp, 'content/projects', `${SLUG}.md`)
  writeFileSync(
    file,
    `---\ntitle: ${TITLE}\nstatus: Published\npage_type: Full case study\ncategory: editorial\nsummary: A test project added, then deleted, by the S4 test.\norder: 0.5\nopening_colour: Olive\ncover:\n  image: /media/projects/cancel-me-not/cover.jpg\n  alt: Test cover\nrole: Tester\nproject_type: Individual project\nwhen: Dec 2026\n---\n`,
  )
  build(tmp, 'preview')
  check(existsSync(join(tmp, 'dist/projects/editorial', ADDRESS, 'index.html')), `its case study page is built at /projects/editorial/${ADDRESS}/`)
  await withSite(tmp, 'preview', async ({ desktop, site }) => {
    const icons = desktop.desktopIcons()
    const pos = positions(icons)
    check(!!pos[SLUG], 'desktopIcons() includes the test project')
    check(site.projects[0]?.slug === SLUG, 'it is first in All projects')
    check(pos[PLACED.slug]?.[0] === PLACED.x && pos[PLACED.slug]?.[1] === PLACED.y, 'the hand-placed icon stays where it was put')
    const moved = Object.keys(before).filter((id) => String(pos[id]) !== String(before[id]))
    console.log('       automatic icons moved along by the new project:', moved.join(', ') || 'none')
  })

  console.log('\n-- 3. Delete the test project')
  rmSync(file)
  build(tmp, 'preview')
  const page = join(tmp, 'dist/projects/editorial', ADDRESS, 'index.html')
  check(!existsSync(page), 'its case study page is gone from dist/')
  check(!builtText(tmp).includes(TITLE), 'its title is nowhere in the built website')
  await withSite(tmp, 'preview', async ({ desktop, site }) => {
    const icons = desktop.desktopIcons()
    const after = positions(icons)
    check(!after[SLUG] && !icons.some((i) => i.label === TITLE), 'its icon has gone from the desktop')
    check(!site.projects.some((p) => p.slug === SLUG), 'All projects no longer lists it')
    check(after[PLACED.slug]?.[0] === PLACED.x && after[PLACED.slug]?.[1] === PLACED.y, 'the hand-placed icon is exactly where it was')
    check(JSON.stringify(after) === JSON.stringify(before), 'every other icon is back at its place from before, in project order')
  })

  // The old address, served as GitHub Pages would: the site's not-found page with a 404 status.
  const server = spawn('python3', [join(repo, 'tests/editor/serve.py'), join(tmp, 'dist'), String(PORT)], { stdio: 'ignore' })
  try {
    let res
    for (let i = 0; i < 50 && !res; i++) {
      await new Promise((r) => setTimeout(r, 100))
      res = await fetch(`http://127.0.0.1:${PORT}/projects/editorial/${ADDRESS}/`).catch(() => undefined)
    }
    const body = res ? await res.text() : ''
    check(res?.status === 404, `its old address /projects/editorial/${ADDRESS}/ answers 404`)
    check(body === readFileSync(join(tmp, 'dist/404.html'), 'utf8'), 'and shows the site\'s not-found page (dist/404.html)')
  } finally {
    server.kill()
  }
})
