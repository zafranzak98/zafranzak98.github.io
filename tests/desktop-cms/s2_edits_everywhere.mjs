// Test S2 (automated part): editing an existing project in Sveltia (title, summary, role, cover image,
// Homepage label) changes the desktop icon, its window, All projects and the case study page, and the
// old words and picture are gone. Then the "Desktop icon (optional)" fields change only the desktop
// icon, and emptying them brings back the title, the cover and the automatic position. No code change.
//
// Run from the repository folder:  node tests/desktop-cms/s2_edits_everywhere.mjs
//
// Same method as s1_new_project.mjs (see harness.mjs): a temporary copy, deleted at the end.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build, builtJs, builtText, check, run, withSite } from './harness.mjs'

const SLUG = 'cancel-me-not'
const OLD = {
  title: 'Cancel Me, Not!',
  summary: 'A research-led editorial and social campaign on cancel culture in fashion.',
  role: 'Lead Creator & Campaigner',
  label: 'Lead Creator, solo project',
  cover: '/media/projects/cancel-me-not/front-cover-ver-3.webp',
}
const NEW = {
  title: 'S2 Edited Title',
  address: 's2-edited-title',
  summary: 'A summary changed by the S2 test.',
  role: 'S2 Test Role',
  label: 'S2 homepage label',
  cover: '/media/projects/cancel-me-not/full.jpg',
}
const ICON = { label: 'S2 Icon Name', icon: '/media/projects/cancel-me-not/d-eyes.jpg', x: 45, y: 70 }

// Changes one "key: value" line of the project's front matter, as Sveltia would save it.
const setLine = (text, key, value, indent = '') => {
  const re = new RegExp(`^${indent}${key}: .*$`, 'm')
  if (!re.test(text)) throw new Error(`no "${key}" line in ${SLUG}.md`)
  return text.replace(re, `${indent}${key}: ${JSON.stringify(value)}`)
}

await run('S2', async (tmp) => {
  const file = join(tmp, 'content/projects', `${SLUG}.md`)
  const original = readFileSync(file, 'utf8')
  let edited = original
  edited = setLine(edited, 'title', NEW.title)
  edited = setLine(edited, 'summary', NEW.summary)
  edited = setLine(edited, 'role', NEW.role)
  edited = setLine(edited, 'homepage_label', NEW.label)
  edited = setLine(edited, 'image', NEW.cover, '  ')
  check(edited.split(OLD.cover).length === 1, 'the old cover was the only use of that picture in the project file')
  writeFileSync(file, edited)

  // 1. The edits show everywhere, the old words and picture nowhere.
  console.log('\n-- 1. Edit title, summary, role, cover image and Homepage label')
  build(tmp, 'preview')
  const page = join(tmp, 'dist/projects/editorial', NEW.address, 'index.html')
  check(existsSync(page), `case study page built at its new address /projects/editorial/${NEW.address}/`)
  const html = existsSync(page) ? readFileSync(page, 'utf8') : ''
  check(html.includes(`<title>${NEW.title} `), 'the case study page has the new title')
  check(html.includes(NEW.summary), 'the case study page has the new summary')
  check(html.includes(NEW.cover) && !html.includes(OLD.cover), 'the case study page shares the new cover, not the old one')
  const oldPage = join(tmp, 'dist/projects/editorial', SLUG, 'index.html')
  const oldHtml = existsSync(oldPage) ? readFileSync(oldPage, 'utf8') : ''
  check(!oldHtml.includes(`<title>${OLD.title}`), 'the old address no longer serves the old case study page')
  const js = builtJs(tmp)
  check([NEW.title, NEW.summary, NEW.role, NEW.label, NEW.cover].every((t) => js.includes(t)), 'the built website contains the new title, summary, role, label and cover')
  const all = builtText(tmp)
  check(!all.includes(OLD.summary), 'the old summary is nowhere in the built website')
  check(!js.includes(OLD.role) && !js.includes(OLD.label), 'the old role and Homepage label are nowhere in the built scripts')
  check(!js.includes(OLD.cover), 'the old cover is nowhere in the built scripts')

  const automatic = await withSite(tmp, 'preview', async ({ desktop, site }) => {
    const icon = desktop.desktopIcons().find((i) => i.id === SLUG)
    check(!!icon, 'desktopIcons() still includes the project')
    if (!icon) return undefined
    console.log('      ', JSON.stringify({ label: icon.label, image: icon.image, x: icon.x, y: icon.y }))
    check(icon.label === NEW.title && icon.image === NEW.cover, 'the desktop icon has the new title and picture')
    const w = icon.window
    check(w?.title === NEW.title && w.subtitle === NEW.label && w.summary === NEW.summary, 'the window has the new title, subtitle (Homepage label) and summary')
    check(w?.rows.some((r) => r.label === 'Role' && r.value === NEW.role) && !w.rows.some((r) => r.value === OLD.role), 'the window shows the new role, not the old one')
    check(w?.preview[0]?.src === NEW.cover && !w.preview.some((p) => p.src === OLD.cover), 'the window preview starts with the new cover, the old one is gone')
    check(w?.caseStudyHref === `/projects/editorial/${NEW.address}/`, 'the window links to the new case study address')
    const listed = site.projects.find((p) => p.slug === SLUG)
    check(listed?.title === NEW.title && listed.cover?.image === NEW.cover, 'All projects lists the new title and cover')
    check(!site.projects.some((p) => p.title === OLD.title), 'All projects no longer lists the old title')
    return [icon.x, icon.y]
  })

  // 2. "Desktop icon (optional)" changes only the desktop icon.
  console.log('\n-- 2. Fill in "Desktop icon (optional)"')
  writeFileSync(file, edited.replace(/\n---\n/, `\ndesktop:\n  label: ${ICON.label}\n  icon: ${ICON.icon}\n  x: ${ICON.x}\n  y: ${ICON.y}\n---\n`))
  build(tmp, 'preview')
  const html2 = existsSync(page) ? readFileSync(page, 'utf8') : ''
  check(html2.includes(`<title>${NEW.title} `) && html2.includes(NEW.cover) && !html2.includes(ICON.icon), 'the case study page keeps the title and cover')
  await withSite(tmp, 'preview', async ({ desktop, site }) => {
    const icon = desktop.desktopIcons().find((i) => i.id === SLUG)
    if (icon) console.log('      ', JSON.stringify({ label: icon.label, image: icon.image, x: icon.x, y: icon.y }))
    check(icon?.label === ICON.label && icon.image === ICON.icon, 'the desktop icon uses the icon name and icon image')
    check(icon?.x === ICON.x && icon.y === ICON.y, `the desktop icon sits at ${ICON.x} across, ${ICON.y} down`)
    check(icon?.window?.title === NEW.title && icon.window.preview[0]?.src === NEW.cover, 'the window keeps the title and cover')
    const listed = site.projects.find((p) => p.slug === SLUG)
    check(listed?.title === NEW.title && listed.cover?.image === NEW.cover, 'All projects keeps the title and cover')
  })

  // 3. Emptying the fields brings back the title, the cover and the automatic position.
  console.log('\n-- 3. Empty "Desktop icon (optional)" again')
  writeFileSync(file, edited)
  build(tmp, 'preview')
  await withSite(tmp, 'preview', async ({ desktop }) => {
    const icon = desktop.desktopIcons().find((i) => i.id === SLUG)
    if (icon) console.log('      ', JSON.stringify({ label: icon.label, image: icon.image, x: icon.x, y: icon.y }))
    check(icon?.label === NEW.title && icon.image === NEW.cover, 'the icon is back to the title and cover')
    check(!!automatic && icon?.x === automatic[0] && icon.y === automatic[1], 'the icon is back at its automatic position')
  })
})
