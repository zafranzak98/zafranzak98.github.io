// Test S3 (automated part): a project saved as Draft in Sveltia appears on the desktop only in the
// preview build (the test site). The production build has no icon, no window, no case study page and
// no image file of the draft, and its log counts it in "N draft(s) excluded". No code change.
//
// Run from the repository folder:  node tests/desktop-cms/s3_draft_preview_only.mjs
//
// Same method as s1_new_project.mjs (see harness.mjs): a temporary copy, deleted at the end.
// The desktop windows have no Draft badge at present, so that optional step is not checked.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build, builtJs, builtText, check, run, withSite } from './harness.mjs'

const SLUG = 'zz-s3-draft-test'
const TITLE = 'S3 Draft Test Project'
const ADDRESS = 's3-draft-test-project'
const SUMMARY = 'A draft project added by the S3 test.'
const COVER = `/media/projects/${SLUG}/s3-cover.jpg`

await run('S3', async (tmp) => {
  // A draft project as Sveltia would save it, with its own cover image (uploaded into its own folder).
  mkdirSync(join(tmp, 'public/media/projects', SLUG), { recursive: true })
  copyFileSync(join(tmp, 'public/media/projects/cancel-me-not/cover.jpg'), join(tmp, 'public', COVER))
  writeFileSync(
    join(tmp, 'content/projects', `${SLUG}.md`),
    `---\ntitle: ${TITLE}\nstatus: Draft\npage_type: Full case study\ncategory: editorial\nsummary: ${SUMMARY}\nopening_colour: Olive\ncover:\n  image: ${COVER}\n  alt: Test cover\nrole: Tester\nproject_type: Individual project\nwhen: Dec 2026\n---\n`,
  )
  const page = join(tmp, 'dist/projects/editorial', ADDRESS, 'index.html')

  console.log('\n-- Preview build (test site)')
  build(tmp, 'preview')
  check(existsSync(page), `case study page built at /projects/editorial/${ADDRESS}/`)
  check(existsSync(join(tmp, 'dist', COVER)), 'the draft cover image is published')
  check(builtJs(tmp).includes(TITLE), 'the built website contains the draft')
  await withSite(tmp, 'preview', async ({ desktop }) => {
    const icon = desktop.desktopIcons().find((i) => i.id === SLUG)
    check(!!icon && icon.label === TITLE && icon.image === COVER, 'desktopIcons() includes the draft, with its title and cover')
    check(icon?.window?.title === TITLE && icon.window.caseStudyHref === `/projects/editorial/${ADDRESS}/`, 'its window has the title and links to the case study')
  })

  console.log('\n-- Production build (live website)')
  const log = build(tmp, 'production')
  const line = log.match(/Projects: \d+ built, (\d+) draft\(s\) excluded/)
  console.log('      ', line?.[0] ?? '(no "draft(s) excluded" line)')
  check(!!line && Number(line[1]) >= 1, 'the build log counts the draft in "N draft(s) excluded"')
  check(!existsSync(page), 'no case study page for the draft')
  check(!existsSync(join(tmp, 'dist', COVER)) && !existsSync(join(tmp, 'dist/media/projects', SLUG)), 'no image file (or folder) of the draft in dist/')
  const all = builtText(tmp)
  check(!all.includes(TITLE) && !all.includes(SUMMARY) && !all.includes(COVER), 'the draft title, summary and cover are nowhere in the built website')
  await withSite(tmp, 'production', async ({ desktop, site }) => {
    const icons = desktop.desktopIcons()
    check(!icons.some((i) => i.id === SLUG || i.label === TITLE), 'desktopIcons() has no icon or window for the draft')
    check(!site.projects.some((p) => p.slug === SLUG), 'All projects does not list the draft')
    check(icons.filter((i) => i.kind !== 'folder').length === site.projects.length, 'every published project still has its icon')
  })
})
