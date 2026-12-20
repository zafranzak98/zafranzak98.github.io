// Runs after "vite build". Four jobs:
// 1. Give every real page its own index.html, with its title, description and sharing tags,
//    so direct links answer "200 OK" instead of "404".
// 2. In production mode, remove media used only by drafts, then fail if any draft content remains.
// 3. Add the website editor at /admin.
// 4. Keep the previous build's scripts for a day, so pages a browser saved before a deploy still load.
// 5. Check the content and report sizes against GitHub's limits.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, appendFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { execSync } from 'node:child_process'
import matter from 'gray-matter'
import { allOrder, assignColours, bandOrder, FOOTER, listings, tooSimilar } from '../src/lib/project-colours.js'
import { coverFrame, coverSizes, croppedSizesFor } from '../src/lib/cover-image.js'
import { BOOK_REF, bookPage } from '../src/lib/book-image.js'
import { isPhoto, variantPath, widthsFor, PHONE_WALL_SIZES } from '../src/lib/image-variants.js'
import sharp from 'sharp'
import { parse as parseYaml } from 'yaml'
import { ADDRESS_PATTERN, addressOf, overrideOf, pagePath } from '../src/lib/project-urls.js'
import { historyIsShallow, redirectRegistry } from './redirects.mjs'
import { mediaIn, publishedBooks, publishedMedia } from './published-media.mjs'
import { copyBooks, leakCheck, readIndex } from './publications-check.mjs'
import { securityCheck } from './security-check.mjs'
import { copyBoard } from './staging-board.mjs'
import { STATIC_STYLE, aboutCopy, bookCopy, contactCopy, llmsTxt, nav, projectCopy, projectList, textCopy, wrap } from './static-copy.mjs'

const PREVIEW = process.env.VITE_SITE_MODE === 'preview'
const DIST = 'dist'
const errors = []
const warnings = []
const read = (dir) => readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => ({ slug: f.replace(/\.md$/, ''), ...matter(readFileSync(join(dir, f), 'utf8')).data }))
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))

const projects = read('content/projects')
const categories = read('content/categories')
const about = matter(readFileSync('content/about.md', 'utf8')).data
const siteText = readFileSync('content/site.yml', 'utf8')
const site = matter(`---\n${siteText}\n---\n`).data
const siteName = site.name ?? ''
const catSlugs = new Set(categories.map((c) => c.slug))
const live = projects.filter((p) => PREVIEW || p.status !== 'Draft')
const drafts = projects.filter((p) => p.status === 'Draft')

// ---- content checks
for (const p of projects) {
  if (!ADDRESS_PATTERN.test(p.slug)) errors.push(`Project "${p.slug}": the file name may only use lowercase letters, numbers and hyphens.`)
  if (overrideOf(p) && !ADDRESS_PATTERN.test(overrideOf(p))) errors.push(`Project "${p.title}": the Web address "${overrideOf(p)}" may only use lowercase letters, numbers and single hyphens, for example bersihmalaysia.`)
  else if (!addressOf(p)) errors.push(`Project "${p.slug}": its title has no letters or numbers to make a web address from. Fill in the Web address field.`)
  if (!catSlugs.has(p.category)) errors.push(`Project "${p.slug}": category "${p.category}" does not exist in Categories.`)
  for (const m of mediaIn(p)) if (!existsSync(join('public', m))) errors.push(`Project "${p.slug}": file not found: ${m}`)
}
// Two projects can never share a web address, whatever their category or status, so a draft
// cannot later take a published project's address.
const byAddress = new Map()
for (const p of projects) byAddress.set(addressOf(p), [...(byAddress.get(addressOf(p)) ?? []), p])
for (const [address, list] of byAddress)
  if (address && list.length > 1) errors.push(`Web address "${address}" is used by ${list.map((p) => `"${p.title}" (file ${p.slug}.md)`).join(' and ')}. Change one title, or fill in a different Web address for one of them.`)
for (const m of mediaIn(about)) if (!existsSync(join('public', m))) errors.push(`About: file not found: ${m}`)
if (site.clock?.time_zone) {
  try { new Intl.DateTimeFormat('en-GB', { timeZone: site.clock.time_zone }) } catch { errors.push(`Site settings: the homepage clock's time zone "${site.clock.time_zone}" is not a real time zone. Use a name such as Europe/London or Asia/Kuala_Lumpur.`) }
}
// Homepage weather: the city's coordinates must be real, so the weather is fetched for a real place.
if (site.clock && (site.clock.weather || site.clock.latitude !== undefined || site.clock.longitude !== undefined)) {
  const { latitude: lat, longitude: lon } = site.clock
  if (typeof lat !== 'number' || lat < -90 || lat > 90) errors.push(`Site settings: the homepage weather's latitude "${lat ?? ''}" is not valid. Use a number from -90 to 90, for example 53.9921 for Harrogate.`)
  if (typeof lon !== 'number' || lon < -180 || lon > 180) errors.push(`Site settings: the homepage weather's longitude "${lon ?? ''}" is not valid. Use a number from -180 to 180, for example -1.5418 for Harrogate.`)
}
for (const m of siteText.match(/\/(media|files)\/[^\s"']+/g) ?? []) if (!existsSync(join('public', m))) errors.push(`Site settings: file not found: ${m}`)

// ---- publications (books shown as flipbooks, and article links)
const PUB_DIR = process.env.PUBLICATIONS_CONTENT || 'content/publications'
const publications = existsSync(PUB_DIR) ? read(PUB_DIR).map((p) => ({ kind: 'Book', ...p })) : []
const livePubs = publications.filter((p) => PREVIEW || p.status !== 'Draft')
const draftPubs = publications.filter((p) => p.status === 'Draft')
const bookIndex = readIndex()
const projectSlugs = new Set(projects.map((p) => p.slug))
for (const p of publications) {
  const label = `Publication "${p.title ?? p.slug}"`
  if (!ADDRESS_PATTERN.test(p.slug)) errors.push(`${label}: the file name may only use lowercase letters, numbers and hyphens.`)
  // A Draft book may wait for its PDF: warn, so saving a new draft in the editor never breaks the build.
  if (p.kind === 'Book' && !p.original) (p.status === 'Draft' ? warnings : errors).push(`${label}: fill in the PDF file name${p.status === 'Draft' ? ' before you publish it' : ''}.`)
  if (p.kind === 'Article link' && !/^https:\/\//.test(p.url ?? '')) errors.push(`${label}: fill in the article's web address (starting https://).`)
  if (p.project && !projectSlugs.has(p.project)) errors.push(`${label}: the related project "${p.project}" does not exist.`)
}
// Book pages used as project images ("book:<publication>/<page>", src/lib/book-image.js): the
// publication must exist and be published wherever the project is, and the page must be in the book.
const bookPages = Object.fromEntries(Object.entries(bookIndex).flatMap(([slug, { version }]) => {
  const file = join(process.env.PUBLICATIONS_CACHE || '.publications', slug, version, 'book.json')
  return existsSync(file) ? [[slug, { version, pages: JSON.parse(readFileSync(file, 'utf8')).pages.map((pg) => [pg.w, pg.h]) }]] : []
}))
const bookRefsIn = (value) => (typeof value === 'string' ? (value.startsWith('book:') ? [value] : []) : value && typeof value === 'object' ? Object.values(value).flatMap(bookRefsIn) : [])
for (const p of projects) for (const ref of bookRefsIn(p)) {
  const m = BOOK_REF.exec(ref)
  const pub = m && publications.find((x) => x.slug === m[1] && x.kind === 'Book')
  if (!m) errors.push(`Project "${p.slug}": "${ref}" is not a book page. Write it as book:<publication file name>/<page number>, for example book:h-m-marketing-report/1.`)
  else if (!pub) errors.push(`Project "${p.slug}": "${ref}" names a publication that does not exist.`)
  else if (pub.status === 'Draft' && p.status !== 'Draft' && !PREVIEW) errors.push(`Project "${p.slug}": "${ref}" uses a page of a draft publication.`)
  else if (bookPage(ref, bookPages) === null) (bookPages[m[1]] ? errors : warnings).push(`Project "${p.slug}": ${bookPages[m[1]] ? `page ${m[2]} is not in "${pub.title}" (${bookPages[m[1]].pages.length} pages)` : `"${pub.title}" has no page images in this build, so ${ref} shows a placeholder`}.`)
}
// A book page's address for sharing images (the phone size, as for a book's own sharing image).
const sharedImage = (path) => { const pg = bookPage(path, bookPages); return pg === undefined ? path : pg?.phone }
for (const p of livePubs.filter((p) => p.kind === 'Book')) {
  const v = bookIndex[p.slug]?.version
  const file = v && join(process.env.PUBLICATIONS_CACHE || '.publications', p.slug, v, 'book.json')
  if (!file || !existsSync(file)) continue
  const pages = JSON.parse(readFileSync(file, 'utf8')).pages
  const notes = new Map()
  for (const n of p.pages ?? []) {
    if (n.page > pages.length) warnings.push(`Publication "${p.title}": page ${n.page} has a description, but the book has ${pages.length} pages.`)
    if (notes.has(n.page)) warnings.push(`Publication "${p.title}": page ${n.page} is listed twice in Page descriptions.`)
    notes.set(n.page, n)
  }
  if (p.cover_page && p.cover_page > pages.length) warnings.push(`Publication "${p.title}": the cover page ${p.cover_page} does not exist (${pages.length} pages).`)
  const bare = pages.map((pg, i) => i + 1).filter((n) => !pages[n - 1].text.length && !notes.get(n)?.description && !notes.get(n)?.text)
  if (bare.length) warnings.push(`Publication "${p.title}": page${bare.length > 1 ? 's' : ''} ${bare.join(', ')} ${bare.length > 1 ? 'have' : 'has'} no text and no description yet, so Read as text says "Image only".`)
}

// ---- 1. real pages for direct links
// The test site asks search engines not to index it. It stays public: this keeps drafts and
// placeholder text out of search results, it does not hide anything. Production pages carry no
// such tag. robots.txt is left open on purpose, since a crawler must read a page to see its noindex.
const NOINDEX = '<meta name="robots" content="noindex, nofollow" />'
const shell = readFileSync(join(DIST, 'index.html'), 'utf8')
if (PREVIEW && !shell.includes(NOINDEX)) writeFileSync(join(DIST, 'index.html'), shell.replace('  </head>', `    ${NOINDEX}\n  </head>`))
// Every page names its production address as canonical, on the test site too, so search engines
// only ever treat zafranzakaria.com as the real address. Drafts have no production address, so none.
const PRODUCTION_URL = 'https://zafranzakaria.com'
const address = (path) => `${PRODUCTION_URL}/${path ? `${path}/` : ''}`
const canonical = (path) => `<link rel="canonical" href="${address(path)}" />`
// Shared links need full image addresses: the test site's own while testing, the real one in production.
const ORIGIN = PREVIEW ? 'https://zafranzak98.github.io' : PRODUCTION_URL
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// Text for titles, descriptions and sharing: formatting marks (**highlight**, *bold*) removed.
const plain = (text) => text?.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '$1').replace(/\s+/g, ' ').trim()
// The page's main typeface (Latin letters) is preloaded, so it is ready before the first paint and
// text does not reflow when it arrives (a layout shift). Other character sets load only when used.
const FONT = readdirSync(join(DIST, 'assets')).find((f) => /^instrument-sans-latin-wdth-normal-.*\.woff2$/.test(f))
if (!FONT) errors.push('The main font file (instrument-sans-latin-wdth-normal) was not found in the build.')
const html = readFileSync(join(DIST, 'index.html'), 'utf8')
  .replace('  </head>', FONT ? `    <link rel="preload" href="/assets/${FONT}" as="font" type="font/woff2" crossorigin />\n  </head>` : '  </head>')
  .replace(/\s*<link rel="canonical"[^>]*>/g, '')
  .replace(/<title>.*?<\/title>/, `<title>${esc(site.site_title)}</title>`)
writeFileSync(join(DIST, '404.html'), html)
const DESCRIPTION = /<meta name="description" content="([^"]*)" \/>/
const defaultDescription = html.match(DESCRIPTION)[1]
const expected = new Map([['index.html', canonical('')]])
// The cover at the top of a page (a case study's opening, or the first band on a Projects page),
// named in the page's head so the browser fetches it at once rather than after the page's script
// has run. Same files and sizes as the page asks for (src/lib/cover-image.js), so nothing loads twice.
const coverPreload = async (p, inBand) => {
  const path = p?.cover?.image
  const file = path && join('public', path)
  if (!path || !existsSync(file)) return ''
  if (!isPhoto(path)) return `<link rel="preload" as="image" href="${encodeURI(path)}" fetchpriority="high" />`
  const { width, height } = await sharp(file).metadata()
  const [fw, fh] = coverFrame(p.design, { width, height }).split('/').map(Number)
  const sizes = croppedSizesFor(coverSizes(p.design, inBand), { width, height }, fh ? fw / fh : undefined)
  const srcset = [...widthsFor(width).map((w) => `${encodeURI(variantPath(path, w))} ${w}w`), `${encodeURI(path)} ${width}w`].join(', ')
  return `<link rel="preload" as="image" href="${encodeURI(path)}" imagesrcset="${srcset}" imagesizes="${sizes}" fetchpriority="high" />`
}
// Share image for pages that have no image of their own (Home, About, Contact, Projects and its
// category pages, Publications): the Cancel Me, Not! booklet spreads at 1200 x 630, the size link
// previews use (Zafran's choice, 11 Dec 2026). It lives at the site root, outside /media, so the
// unused-media clean-up below never removes it.
const SHARE = { image: '/share-image-desktop.jpg', imageSize: [1200, 630], imageAlt: 'Zafran Zakaria\'s portfolio desktop: project icons, menu bar and Dock over a hillside wallpaper' }
if (!existsSync(join(DIST, SHARE.image))) errors.push(`The share image ${SHARE.image} is missing from the build.`)
const withHead = (path, { title, description, image, imageSize, imageAlt, preload, body } = {}, isDraft = false) => {
  const fullTitle = esc(title ? `${title} · ${siteName}` : site.site_title)
  const text = description ? esc(description) : defaultDescription
  const tags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(siteName)}" />`,
    `<meta property="og:title" content="${fullTitle}" />`,
    `<meta property="og:description" content="${text}" />`,
    ...(isDraft ? [] : [`<meta property="og:url" content="${address(path)}" />`, canonical(path)]),
    ...(image ? [`<meta property="og:image" content="${ORIGIN}${encodeURI(image)}" />`,
      ...(imageSize ? [`<meta property="og:image:width" content="${imageSize[0]}" />`, `<meta property="og:image:height" content="${imageSize[1]}" />`] : []),
      ...(imageAlt ? [`<meta property="og:image:alt" content="${esc(imageAlt)}" />`] : []),
      `<meta name="twitter:card" content="summary_large_image" />`] : []),
    ...(preload ? [preload] : []),
  ]
  return html
    .replace(/<title>.*?<\/title>/, `<title>${fullTitle}</title>`)
    .replace(DESCRIPTION, `<meta name="description" content="${text}" />`)
    .replace('  </head>', `${tags.map((t) => `    ${t}\n`).join('')}  </head>`)
    .replace('  </head>', body ? `    ${STATIC_STYLE}\n  </head>` : '  </head>')
    .replace('<div id="app"></div>', body ? `<div id="app">${wrap(`${staticNav}\n<main>\n${body}\n</main>`)}</div>` : '<div id="app"></div>')
}
// ---- plain-HTML copy of each page (scripts/static-copy.mjs), for tools that read pages without running
// scripts. Only published pages are listed, so drafts never appear in a production page.
const liveBooks = livePubs.filter((p) => p.kind === 'Book' && bookIndex[p.slug]?.version)
const listedPubs = [...liveBooks, ...livePubs.filter((p) => p.kind === 'Article link' && p.url)].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title))
const caseStudies = allOrder(live.filter((p) => p.page_type === 'Full case study'))
const shownCats = categories.filter((c) => caseStudies.some((p) => p.category === c.slug)).sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
const projectHref = (p) => `/${pagePath(p.category, addressOf(p))}/`
const pubHref = (p) => (p.kind === 'Book' ? `/publications/${p.slug}/` : '')
const imgSrc = (ref) => { const pg = bookPage(ref, bookPages); return pg === undefined ? ref : pg?.read }
const staticCtx = { site, origin: PRODUCTION_URL, projects: caseStudies, categories: shownCats, publications: listedPubs, cv: site.cv, pathOf: projectHref, pubPath: pubHref }
const staticNav = nav(staticCtx)
const pubList = () => listedPubs.map((p) => p.kind === 'Book'
  ? `<h2><a href="${pubHref(p)}">${esc(p.title)}</a></h2>\n<p>${esc(plain(p.description) ?? '')}</p>\n<p><a href="${pubHref(p)}text/">Text of every page</a></p>`
  : `<h2><a href="${esc(p.url)}">${esc(p.title)}</a></h2>\n<p>${esc(p.source ?? 'Article')}</p>`).join('\n')
const published = new Set(['']) // every page path written below
const page = (path, meta, isDraft = false) => {
  published.add(path)
  mkdirSync(join(DIST, path), { recursive: true })
  writeFileSync(join(DIST, path, 'index.html'), withHead(path, meta, isDraft))
  if (!isDraft) expected.set(join(path, 'index.html'), canonical(path))
}
// The desktop homepage's wallpaper is an <img> with a srcset (src/components/desktop/desktop.tsx), which the
// browser would only find after the page's script has run. Naming it in the head starts the download at once:
// the computer or the phone wallpaper by screen width, with the same copies and sizes as the page, so the
// browser picks the same file and nothing loads twice.
const desktopYml = existsSync('content/desktop.yml') ? parseYaml(readFileSync('content/desktop.yml', 'utf8')) : {}
const wall = desktopYml?.wallpaper ?? {}
const wallLink = async ([path, media]) => {
  const file = join('public', path)
  if (!isPhoto(path)) return `<link rel="preload" as="image" href="${encodeURI(path)}" media="${media}" fetchpriority="high" />`
  const { width } = await sharp(file).metadata()
  const srcset = [...widthsFor(width).map((w) => `${encodeURI(variantPath(path, w))} ${w}w`), `${encodeURI(path)} ${width}w`].join(', ')
  return `<link rel="preload" as="image" href="${encodeURI(path)}" imagesrcset="${srcset}" imagesizes="${media.includes('max-width') ? PHONE_WALL_SIZES : '100vw'}" media="${media}" fetchpriority="high" />`
}
const wallPreload = (await Promise.all([[wall.desktop, '(min-width: 600px)'], [wall.phone, '(max-width: 599px)']]
  .filter(([path]) => path && existsSync(join('public', path)))
  .map(wallLink)))
  .join('\n    ')
writeFileSync(join(DIST, 'index.html'), withHead('', { ...SHARE, preload: wallPreload || undefined, body: [
  `<h1>${esc(siteName)}</h1>`, `<p>${esc(plain(site.home_intro))}</p>`, `<p>${esc(plain(site.home_byline))}</p>`,
  '<h2>Projects</h2>', projectList(caseStudies, projectHref, imgSrc, 3), listedPubs.length ? `<h2>Publications</h2>\n${pubList().replaceAll('<h2', '<h3').replaceAll('</h2>', '</h3>')}` : '',
].join('\n') }))
page('about', { title: 'About', ...SHARE, body: aboutCopy(about, imgSrc) })
page('contact', { title: 'Contact', ...SHARE, body: contactCopy(site) })
page('projects', { title: 'Projects', ...SHARE, preload: await coverPreload(allOrder(live)[0], true), body: `<h1>Projects</h1>\n<p>${esc(plain(site.projects_intro))}</p>\n${projectList(caseStudies, projectHref, imgSrc)}` })
const usedCats = new Set(live.map((p) => p.category))
const draftOnly = (slug) => !live.some((p) => p.category === slug && p.status !== 'Draft')
for (const c of categories) if (usedCats.has(c.slug)) page(`projects/${c.slug}`, { title: c.name, ...SHARE, preload: await coverPreload(bandOrder(live.filter((p) => p.category === c.slug))[0], true), body: `<h1>${esc(c.name)}</h1>\n<p>${esc(plain(c.intro) ?? '')}</p>\n${projectList(bandOrder(caseStudies.filter((p) => p.category === c.slug)), projectHref, imgSrc)}` }, draftOnly(c.slug))
// A project's search and sharing details fall back to its title, summary and cover image.
for (const p of live) if (p.page_type === 'Full case study')
  page(pagePath(p.category, addressOf(p)), {
    title: p.seo?.title || p.title,
    description: plain(p.seo?.description || p.summary),
    image: sharedImage(p.seo?.image || p.cover?.image),
    preload: await coverPreload(p, false),
    body: projectCopy(p, categories.find((c) => c.slug === p.category), imgSrc),
  }, p.status === 'Draft')

// Publications pages. A book's sharing image is its cover page.
if (livePubs.length) page('publications', { title: 'Publications', ...SHARE, body: `<h1>Publications</h1>\n${pubList()}` }, !livePubs.some((p) => p.status !== 'Draft'))
for (const p of liveBooks) {
  const cover = `/books/${p.slug}/${bookIndex[p.slug].version}/p${String(p.cover_page ?? 1).padStart(3, '0')}-phone.webp`
  // On phones the flipbook opens on page 1, one page as wide as the screen less 68 px of margins
  // (src/components/flipbook.tsx). The same image choices and width as the page itself, so the browser
  // picks the same file, and it starts downloading with the page instead of after the scripts have run.
  const pageFile = (s) => `/books/${p.slug}/${bookIndex[p.slug].version}/p001-${s}.webp`
  const bookJson = join(process.env.PUBLICATIONS_CACHE || '.publications', p.slug, bookIndex[p.slug].version, 'book.json')
  const { w: pw, h: ph } = existsSync(bookJson) ? JSON.parse(readFileSync(bookJson, 'utf8')).pages?.[0] ?? {} : {}
  const wOf = (px) => Math.round(pw * Math.min(1, px / Math.max(pw, ph)))
  const preload = pw ? `<link rel="preload" as="image" href="${encodeURI(pageFile('read'))}" imagesrcset="${encodeURI(pageFile('phone'))} ${wOf(1000)}w, ${encodeURI(pageFile('read'))} ${wOf(1600)}w" imagesizes="calc(100vw - 68px)" media="(max-width: 599px)" fetchpriority="high" />` : undefined
  const book = existsSync(bookJson) ? JSON.parse(readFileSync(bookJson, 'utf8')) : null
  page(`publications/${p.slug}`, { title: p.title, description: plain(p.description), image: cover, preload, body: bookCopy(p, book, (n) => pageFile('read').replace('p001-', `p${String(n).padStart(3, '0')}-`)) }, p.status === 'Draft')
  page(`publications/${p.slug}/text`, { title: `${p.title}: text`, description: plain(p.description), body: textCopy(p, book?.pages) }, p.status === 'Draft')
}

// Old addresses: a small page at each one that sends visitors and search engines to the current
// address (see scripts/redirects.mjs). GitHub Pages cannot send a real HTTP 301 redirect, so this
// is the standard static alternative: an instant refresh, a script for browsers that ignore it, a
// canonical link to the new address and a plain link. Search engines treat an instant refresh like
// a permanent redirect, but more slowly and less certainly than a 301. Drafts get none in production.
// Hosts such as Cloudflare Pages download only the latest version; fetch the rest of the history first.
if (historyIsShallow()) try { execSync('git fetch --unshallow --quiet', { stdio: 'ignore', timeout: 120000 }) } catch { /* reported below */ }
if (historyIsShallow()) errors.push('The save history is incomplete (a shallow copy), so old project addresses cannot be redirected. The build needs the full history.')
const { redirects, conflicts } = redirectRegistry(live.filter((p) => p.page_type === 'Full case study'), published)
for (const c of conflicts) warnings.push(`Old address shared by two projects: ${c}`)
for (const [from, to] of redirects) {
  const target = `/${to}/`
  const doc = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Moved · ${esc(siteName)}</title>
${PREVIEW ? `    ${NOINDEX}\n` : ''}    ${canonical(to)}
    <meta http-equiv="refresh" content="0; url=${target}" />
    <script>location.replace(${JSON.stringify(target)} + location.search + location.hash)</script>
  </head>
  <body>
    <p>This page has moved to <a href="${target}">${esc(`${ORIGIN}${target}`)}</a>.</p>
  </body>
</html>
`
  mkdirSync(join(DIST, from), { recursive: true })
  writeFileSync(join(DIST, from, 'index.html'), doc)
  expected.set(join(from, 'index.html'), canonical(to))
}
// Which version of the content this copy of the site was built from. The website editor's publish status
// reads it after a save, to tell you when your change is live (not only saved).
const builtFrom = process.env.GITHUB_SHA || execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim()
// Staging (preview) builds also say whether the build machine has Poppler and whether the books were
// made, so the private-books setup can be checked from the staging address (Option A). Never on the live site.
const stagingInfo = PREVIEW
  ? { poppler: (await import('./staging-books.mjs')).popplerVersion() ?? 'not installed' }
  : {}
writeFileSync(join(DIST, 'version.json'), `${JSON.stringify({ commit: builtFrom, ...stagingInfo })}\n`)
writeFileSync(join(DIST, 'redirects.json'), JSON.stringify(Object.fromEntries([...redirects].map(([f, t]) => [`/${f}/`, `/${t}/`])), null, 2))
if (redirects.size) console.log(`Old addresses redirected: ${[...redirects].map(([f, t]) => `/${f}/ -> /${t}/`).join(', ')}`)

// The editor page at /admin is added later and checked on its own.
for (const f of walk(DIST).filter((f) => f.endsWith('.html') && !f.startsWith(join(DIST, 'admin')))) {
  const tagged = readFileSync(f, 'utf8').includes(NOINDEX)
  if (PREVIEW && !tagged) errors.push(`Test site page is missing its noindex tag: ${relative(DIST, f)}`)
  if (!PREVIEW && tagged) errors.push(`Production page must not carry a noindex tag: ${relative(DIST, f)}`)
  const found = readFileSync(f, 'utf8').match(/<link rel="canonical"[^>]*>/g) ?? []
  const want = expected.get(relative(DIST, f))
  if (want ? found.length !== 1 || found[0] !== want.replace(' />', '>') && found[0] !== want : found.length)
    errors.push(`Wrong canonical address on ${relative(DIST, f)}: ${found.join(' ') || 'none'}${want ? ` (expected ${want})` : ''}`)
}

// Sitemap for search engines (production only; the test site is noindex). It lists each page that
// names itself as canonical, so old addresses that only redirect and draft pages are left out.
// robots.txt points to it; Cloudflare adds its own content-signal notes above this file's lines.
if (!PREVIEW) {
  const own = [...expected].filter(([file, tag]) => tag === canonical(dirname(file) === '.' ? '' : dirname(file))).map(([file]) => address(dirname(file) === '.' ? '' : dirname(file))).sort()
  writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${own.map((u) => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}\n</urlset>\n`)
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${PRODUCTION_URL}/sitemap.xml\n`)
  writeFileSync(join(DIST, 'llms.txt'), llmsTxt(staticCtx))
}

// ---- 2. uploads nothing uses, and drafts hidden from the production website
// Only files the content refers to are published. Deleting a project in the editor leaves its
// images in the repository; they stay there (and in the editor's media library) but are never
// put on the website.
const keep = publishedMedia(PREVIEW)
for (const folder of ['media', 'files'].map((d) => join(DIST, d)).filter(existsSync))
  for (const f of walk(folder)) {
    const path = `/${relative(DIST, f).split('\\').join('/')}`
    if (!keep.has(path)) { rmSync(f); console.log(`Not published (no content uses it): ${path}`) }
  }
// Remove folders left empty, so not even the folder name of a draft or deleted project is published.
const prune = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) prune(join(dir, e.name)); if (dir !== DIST && !readdirSync(dir).length) rmSync(dir, { recursive: true }) }
const draftFiles = PREVIEW ? [] : [...new Set(drafts.flatMap((p) => [...mediaIn(p)]))].filter((m) => !keep.has(m))
for (const m of draftFiles) rmSync(join(DIST, m), { force: true })
prune(DIST)
if (!PREVIEW) {
  const built = walk(DIST).filter((f) => /\.(html|js|css|json|txt|xml)$/.test(f) && !f.startsWith(join(DIST, 'admin'))).map((f) => [f, readFileSync(f, 'utf8')])
  for (const d of drafts) {
    for (const needle of [d.title, `/${d.slug}`, ...draftFiles].filter(Boolean)) {
      const hit = built.find(([, text]) => text.includes(needle))
      if (hit) errors.push(`Draft "${d.slug}" was found in the production build (${relative(DIST, hit[0])}: "${needle}").`)
    }
    for (const m of draftFiles) if (existsSync(join(DIST, m))) errors.push(`Draft-only file is still in the production build: ${m}`)
  }
}

// ---- 2a. publications: page images of the books being published (see scripts/publications-check.mjs)
const books = copyBooks(DIST, publishedBooks(PREVIEW))
// Editor thumbnails for book-page covers (src/admin/book-cover.js, Zafran 20 Dec 2026). Sveltia can
// only show a list thumbnail from an uploaded image or a web address, not from book:<publication>/<page>.
// So each book page used as a cover is also published at an address that never changes when the PDF
// is replaced, /book-covers/<publication>/p<page>.webp (the page image the site already makes, not new
// artwork), and the editor's Cover artwork field stores that address. The website itself never uses it.
const SITE_URL = 'https://zafranzakaria.com'
const coverArtworkUrl = (ref) => { const m = BOOK_REF.exec(ref ?? ''); return m ? `${SITE_URL}/book-covers/${m[1]}/p${m[2]}.webp` : undefined }
for (const p of projects) {
  const ref = p.cover?.image
  const m = typeof ref === 'string' ? BOOK_REF.exec(ref) : null
  const stored = p.cover?.artwork
  if (m) {
    const pg = bookPage(ref, bookPages)
    if (pg && books.copied.some((b) => b.slug === m[1])) cpSync(join(DIST, pg.phone), join(DIST, 'book-covers', m[1], `p${m[2]}.webp`))
    if (stored !== coverArtworkUrl(ref)) warnings.push(`Project "${p.slug}": its editor thumbnail address does not match its cover (${ref}). Open the project in the website editor and save it once to update it.`)
  } else if (stored) warnings.push(`Project "${p.slug}": it has an editor thumbnail address but its cover is not a book page. Open it in the website editor and save it once to clear it.`)
}
// The Bin's investigation board, when this build fetched it (scripts/staging-board.mjs).
const board = copyBoard(DIST)
if (!PREVIEW && board) writeFileSync(join(DIST, 'version.json'), `${JSON.stringify({ commit: builtFrom, board: `${board.v} (${board.exhibits.length} exhibits)` })}\n`)
if (PREVIEW) writeFileSync(join(DIST, 'version.json'), `${JSON.stringify({ commit: builtFrom, ...stagingInfo, books: books.copied.map((b) => `${b.slug} (${b.pages} pages)`), board: board ? `${board.v} (${board.exhibits.length} exhibits)` : null })}\n`)
for (const slug of books.missing) {
  const msg = `Publication "${slug}": its pages have not been made, so it is left out. Run scripts/publications.mjs first (README, "Publications").`
  // A Draft with no PDF yet has nothing to make (it only shows in previews): never an error.
  const waiting = publications.some((p) => p.slug === slug && p.status === 'Draft' && !p.original)
  if (process.env.GITHUB_ACTIONS && !waiting) errors.push(msg); else warnings.push(msg)
}
if (!PREVIEW) {
  const built = walk(DIST).filter((f) => /\.(html|js|css|json|txt|xml)$/.test(f) && !f.startsWith(join(DIST, 'admin')) && !f.startsWith(join(DIST, 'books'))).map((f) => [f, readFileSync(f, 'utf8')])
  for (const d of draftPubs) {
    // The title only counts when nothing published shares it (a book often has its project's name).
    const shared = [...live.map((p) => p.title), ...livePubs.map((p) => p.title)].includes(d.title)
    for (const needle of [shared ? '' : d.title, d.description, `publications/${d.slug}`, `/books/${d.slug}`].filter(Boolean)) {
      const hit = built.find(([, text]) => text.includes(needle))
      if (hit) errors.push(`Draft publication "${d.slug}" was found in the production build (${relative(DIST, hit[0])}: "${needle}").`)
    }
    if (existsSync(join(DIST, 'books', d.slug))) errors.push(`Draft publication "${d.slug}" has page images in the production build.`)
  }
}

// ---- 2b. responsive images
// Smaller WebP copies of every published photo (see src/lib/image-variants.js). Made after the
// step above, so only photos the website uses get copies. The originals are not changed.
const photos = existsSync(join(DIST, 'media')) ? walk(join(DIST, 'media')).filter(isPhoto) : []
// Four photos at a time (GitHub's runners have 4 cores); each photo's copies are the same as when they
// were made one at a time. Problems are reported in the order of the photos, as before.
let copies = 0
// Copies made by an earlier build are reused when the photo has not changed (the workflows keep
// .image-cache between runs). A copy is named by the photo's contents, its width and the settings,
// so a changed photo or setting always gets a new copy. Copies no longer used are removed below.
const IMAGE_CACHE = process.env.IMAGE_CACHE || ''
const VARIANT_SETTINGS = 'q82e5'
const usedInCache = new Set()
let reused = 0
if (IMAGE_CACHE) mkdirSync(IMAGE_CACHE, { recursive: true })
const unreadable = new Array(photos.length)
let nextPhoto = 0
const makeCopies = async () => {
  while (nextPhoto < photos.length) {
    const i = nextPhoto++
    const file = photos[i]
    const path = `/${relative(DIST, file).split('\\').join('/')}`
    const { width } = await sharp(file).metadata()
    if (!width) { unreadable[i] = `Could not read the size of ${path}`; continue }
    // Only photos from the public repository are cached (never private ones, such as the Bin board's).
    const cacheable = IMAGE_CACHE && existsSync(join('public', path))
    const hash = cacheable && createHash('sha256').update(readFileSync(file)).digest('hex')
    for (const w of widthsFor(width)) {
      const out = join(DIST, variantPath(path, w))
      const cached = cacheable && join(IMAGE_CACHE, `${hash}-${w}-${VARIANT_SETTINGS}.webp`)
      if (cached && existsSync(cached)) { cpSync(cached, out); reused++ }
      else {
        await sharp(file).resize({ width: w }).webp({ quality: 82, effort: 5 }).toFile(out)
        if (cached) cpSync(out, cached)
      }
      if (cached) usedInCache.add(cached)
      copies++
    }
  }
}
await Promise.all(Array.from({ length: Math.min(4, photos.length) }, makeCopies))
for (const e of unreadable) if (e) errors.push(e)
if (IMAGE_CACHE) {
  for (const name of readdirSync(IMAGE_CACHE)) if (!usedInCache.has(join(IMAGE_CACHE, name))) rmSync(join(IMAGE_CACHE, name))
  console.log(`Responsive images: ${reused} of ${copies} copies reused from earlier builds.`)
}

// ---- 3. the website editor (Sveltia CMS) at /admin
// Served from this website rather than a third-party CDN, at the exact version pinned in
// package.json (its download is checked against bun.lock). The page loads it with an integrity
// hash, so the browser refuses a file that differs from the one built here.
const CMS = 'node_modules/@sveltia/cms/dist'
const ADMIN = join(DIST, 'admin')
const CMS_VERSION = JSON.parse(readFileSync('node_modules/@sveltia/cms/package.json', 'utf8')).version
cpSync(CMS, ADMIN, { recursive: true, filter: (f) => !/\.(map|mjs)$/.test(f) })
const sri = (file) => `sha384-${createHash('sha384').update(readFileSync(file)).digest('base64')}`
const integrity = sri(join(CMS, 'sveltia-cms.js'))
// WebP converter for Safari (see src/admin/webp-fallback.js). Published from node_modules at the
// pinned versions, beside the editor, so no code is fetched from another website.
const VENDOR = join(ADMIN, 'vendor')
const WEBP = 'node_modules/@jsquash/webp'
for (const f of ['encode.js', 'meta.js', 'utils.js', 'LICENSE']) cpSync(join(WEBP, f), join(VENDOR, 'jsquash-webp', f))
cpSync(join(WEBP, 'codec/enc'), join(VENDOR, 'jsquash-webp/codec/enc'), { recursive: true, filter: (f) => !/\.d\.ts$|README/.test(f) })
cpSync('node_modules/wasm-feature-detect/dist/esm/index.js', join(VENDOR, 'wasm-feature-detect/index.js'))
// The encoder names its one dependency by package name; point it at the copy published here.
const encodeJs = join(VENDOR, 'jsquash-webp/encode.js')
const encodeSource = readFileSync(encodeJs, 'utf8')
if (!encodeSource.includes("from 'wasm-feature-detect'")) errors.push('The WebP converter has changed shape: update the copy step in scripts/postbuild.mjs.')
writeFileSync(encodeJs, encodeSource.replace("from 'wasm-feature-detect'", "from '../wasm-feature-detect/index.js'"))
cpSync('src/admin/webp-fallback.js', join(ADMIN, 'webp-fallback.js'))
cpSync('src/admin/admin-links.js', join(ADMIN, 'admin-links.js'))
// Book pages for the editor's "Cover artwork" field (src/admin/book-cover.js): for each book this
// build publishes, its page-image version, page count and title, so the editor shows the same page
// image the website uses for a book:<publication>/<page> cover.
cpSync('src/admin/book-cover.js', join(ADMIN, 'book-cover.js'))
writeFileSync(join(ADMIN, 'book-pages.json'), JSON.stringify({ site: SITE_URL, books: Object.fromEntries(livePubs.filter((p) => p.kind === 'Book' && bookPages[p.slug]).map((p) => [p.slug, { version: bookPages[p.slug].version, pages: bookPages[p.slug].pages.length, title: p.title }])) }))
cpSync('src/admin/books-link.js', join(ADMIN, 'books-link.js'))
// Publish status (src/admin/publish-status.js, with the shared rules in publish-core.js): follows the
// latest save until the website serves it, or says why not. Loaded in the website editor and in Publication PDFs.
cpSync('src/admin/publish-core.js', join(ADMIN, 'publish-core.js'))
cpSync('src/admin/publish-status.js', join(ADMIN, 'publish-status.js'))
const publishStatus = `<link rel="modulepreload" href="/admin/publish-core.js" integrity="${sri('src/admin/publish-core.js')}" crossorigin="anonymous" />
    <script type="module" src="/admin/publish-status.js" integrity="${sri('src/admin/publish-status.js')}" crossorigin="anonymous"></script>`
for (const f of ['jsquash-webp/codec/enc/webp_enc.wasm', 'jsquash-webp/codec/enc/webp_enc_simd.wasm']) if (!existsSync(join(VENDOR, f))) errors.push(`The WebP converter is missing ${f}`)
// Libraries Sveltia 5 loads on demand from unpkg.com (Immutable.js at start-up, the others when an
// image, SVG, slug or rich text needs them). The exact versions it asks for come installed with it, so
// they are published here and an import map sends each unpkg address to this copy: no code is fetched
// from another website. A version that does not match stops the build, so an upgrade cannot leave the
// editor half working.
const UNPKG_LIBS = {
  immutable: ['dist/immutable.es.js'],
  '@sindresorhus/transliterate': ['index.js', 'replacements.js', 'locale-replacements.js'],
  exifr: ['dist/lite.esm.mjs'],
  svgo: ['dist/svgo.browser.js'],
  turndown: ['lib/turndown.browser.es.js'],
}
const cmsSource = readFileSync(join(CMS, 'sveltia-cms.js'), 'utf8')
const importMap = { imports: {} }
for (const [name, files] of Object.entries(UNPKG_LIBS)) {
  const wanted = cmsSource.match(new RegExp(`"?${name.replace(/[/@]/g, (c) => `\\${c}`)}"?:\`[\\^~]?([\\d.]+)\``))?.[1]
  const installed = JSON.parse(readFileSync(join('node_modules', name, 'package.json'), 'utf8')).version
  if (!wanted || wanted !== installed) { errors.push(`The website editor asks for ${name} ${wanted || '(not found)'}, but ${installed} is installed: update UNPKG_LIBS in scripts/postbuild.mjs.`); continue }
  const local = `/admin/vendor/unpkg/${name}@${installed}/`
  for (const f of files) cpSync(join('node_modules', name, f), join(DIST, local, f))
  importMap.imports[`https://unpkg.com/${name}@${installed}/`] = local
}
const importMapJson = JSON.stringify(importMap)
const importMapHash = `'sha256-${createHash('sha256').update(importMapJson).digest('base64')}'`
// The editor holds a GitHub sign-in, so the page may only run code from this site and talk to
// GitHub and the sign-in helper (Sveltia CMS Authenticator on Cloudflare), which renews it. Also allowed, as data only: the editor's fonts (jsDelivr), GitHub's status page, and
// the editor's version number and interface wording for its pinned version (unpkg.com).
// Extra code the editor would fetch from unpkg.com is refused. 'wasm-unsafe-eval' lets the
// browser compile WebAssembly, which the WebP converter for Safari uses; it does not allow eval()
// or any other way of running text as JavaScript, and the converter itself is served from here.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'wasm-unsafe-eval' ${importMapHash}`,
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "font-src 'self' https://cdn.jsdelivr.net",
  `img-src 'self' blob: data: https://*.githubusercontent.com ${SITE_URL}/book-covers/`,
  "media-src 'self' blob: https://*.githubusercontent.com",
  `connect-src 'self' blob: data: https://api.github.com https://*.githubusercontent.com https://sveltia-cms-auth.zafranzak98.workers.dev https://www.githubstatus.com https://unpkg.com/@sveltia/cms/package.json https://unpkg.com/@sveltia/cms@${CMS_VERSION}/locales/`,
  "worker-src 'self' blob:",
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')
writeFileSync(join(ADMIN, 'index.html'), `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${NOINDEX}
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <meta name="referrer" content="no-referrer" />
    <title>Website editor · ${esc(siteName)}</title>
    <script type="importmap">${importMapJson}</script>
  </head>
  <body>
    <script src="/admin/webp-fallback.js" integrity="${sri('src/admin/webp-fallback.js')}" crossorigin="anonymous"></script>
    <script src="/admin/sveltia-cms.js" integrity="${integrity}" crossorigin="anonymous"></script>
    <script src="/admin/admin-links.js" integrity="${sri('src/admin/admin-links.js')}" crossorigin="anonymous"></script>
    <script src="/admin/book-cover.js" integrity="${sri('src/admin/book-cover.js')}" crossorigin="anonymous"></script>
    ${publishStatus}
  </body>
</html>
`)
// The Publication PDF uploader at /admin/books/: the same editor and security policy, with its own
// settings (public/admin/books/config.yml) saving to the private repository portfolio-publications.
// It is not pointed at the staging branch: PDFs live only on that repository's main, and a PDF does
// nothing on the website until a Publication names it.
writeFileSync(join(ADMIN, 'books', 'index.html'), `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${NOINDEX}
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <meta name="referrer" content="no-referrer" />
    <title>Publication PDFs · ${esc(siteName)}</title>
  </head>
  <body>
    <script src="/admin/sveltia-cms.js" integrity="${integrity}" crossorigin="anonymous"></script>
    <script src="/admin/books-link.js" integrity="${sri('src/admin/books-link.js')}" crossorigin="anonymous"></script>
    ${publishStatus}
  </body>
</html>
`)
// The large PDF uploader at /admin/upload/ (src/admin/upload.js): sends a PDF of any size up to
// 1 GB to the private release "publications" in 25 MB parts, using the editor's own sign-in, then
// points the chosen Publication at it on the editor's branch. Same security policy as the editor.
cpSync('src/admin/upload.js', join(ADMIN, 'upload.js'))
mkdirSync(join(ADMIN, 'upload'), { recursive: true })
writeFileSync(join(ADMIN, 'upload', 'index.html'), `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${NOINDEX}
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <meta name="referrer" content="no-referrer" />
    <title>Upload a large PDF · ${esc(siteName)}</title>
    <style>
      body { font: 16px/1.5 system-ui, -apple-system, sans-serif; margin: 0; background: #f5f5f7; color: #1d1d1f; }
      main { max-width: 560px; margin: 40px auto; padding: 28px; background: #fff; border-radius: 14px; box-shadow: 0 1px 4px rgb(0 0 0 / 0.08); }
      h1 { font-size: 1.4rem; margin: 0 0 8px; }
      h2 { font-size: 1rem; margin: 28px 0 6px; }
      p, li { color: #3a3a3c; }
      label { display: block; font-weight: 600; margin: 18px 0 6px; }
      label.inline { display: flex; gap: 8px; align-items: center; font-weight: 400; }
      select, input[type=file] { width: 100%; font: inherit; min-height: 44px; }
      button { font: inherit; min-height: 44px; padding: 0 20px; margin-top: 20px; border: 0; border-radius: 8px; background: #0071e3; color: #fff; cursor: pointer; }
      button:disabled { background: #8e8e93; cursor: progress; }
      button.secondary { background: #e8e8ed; color: #1d1d1f; margin-left: 8px; }
      progress { width: 100%; height: 12px; margin-top: 16px; }
      #status { margin-top: 16px; min-height: 1.5em; }
      #status[data-kind=error] { color: #c00; }
      #status[data-kind=ok] { color: #1a7f37; font-weight: 600; }
      #size { font-size: 0.9rem; color: #6e6e73; }
      a { color: #0066cc; }
      @media (max-width: 600px) { main { margin: 0; border-radius: 0; min-height: 100vh; box-sizing: border-box; } }
    </style>
  </head>
  <body>
    <main>
      <h1>Upload a large PDF</h1>
      <p>For a Publication's PDF of any size up to 1 GB. The file goes to your private GitHub repository, never to the website, and the book's pages are made from it automatically.</p>
      <p id="signin" hidden><a href="/admin/">Open the website editor to sign in</a></p>
      <form id="form" hidden>
        <label for="book">Publication</label>
        <select id="book" required></select>
        <label for="pdf">PDF file</label>
        <input id="pdf" type="file" accept="application/pdf,.pdf" required />
        <div id="size" aria-live="polite"></div>
        <label class="inline"><input id="use" type="checkbox" checked /> Use this PDF for the Publication when it has uploaded</label>
        <button id="go" type="submit">Upload</button><button id="retry" class="secondary" type="button" hidden>Try again</button>
      </form>
      <progress id="progress" hidden></progress>
      <p id="status" role="status" aria-live="polite"></p>
      <h2>Already uploaded</h2>
      <p id="files-none" hidden>No PDFs yet.</p>
      <ul id="files"></ul>
      <p><a href="/admin/">Back to the website editor</a></p>
    </main>
    <script src="/admin/upload.js" integrity="${sri('src/admin/upload.js')}" crossorigin="anonymous"></script>
  </body>
</html>
`)
{
  const books = existsSync(join(ADMIN, 'books', 'config.yml')) ? readFileSync(join(ADMIN, 'books', 'config.yml'), 'utf8') : ''
  if (!/^\s+repo:\s*zafranzak98\/portfolio-publications\s*$/m.test(books)) errors.push('The PDF uploader (admin/books/config.yml) must save to the private repository zafranzak98/portfolio-publications.')
}
if (!existsSync(join(ADMIN, 'config.yml'))) errors.push('The website editor is missing its settings: admin/config.yml')
// Staging safety. The editor saves to the branch named under "backend" in its settings, which is
// main in public/admin/config.yml. A preview (staging) build points its own copy of the editor at
// the branch being built instead, so uploads made there stay on that branch and never reach main
// or the live site, and its title says "(staging)". Only the built copy changes: the source file
// always says main, so merging a branch into main can never point the live editor at staging.
// A production build checks that its editor saves to main, and stops otherwise.
if (existsSync(join(ADMIN, 'config.yml'))) {
  const configFile = join(ADMIN, 'config.yml')
  const config = readFileSync(configFile, 'utf8')
  const BRANCH_LINE = /^(backend:\n(?:(?:[ \t].*)?\n)*?[ \t]+branch:[ \t]*)(\S+)(.*)$/m
  const current = config.match(BRANCH_LINE)?.[2]?.replace(/^['"]|['"]$/g, '')
  if (!current) errors.push('The website editor settings (admin/config.yml) have no backend branch.')
  else if (PREVIEW) {
    let branch = process.env.CMS_BRANCH
    if (!branch) try { branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim() } catch { branch = '' }
    // A preview of main itself keeps saving to main, as the editor on main always has.
    if (branch === 'main') { /* unchanged */ }
    else if (!branch || branch === 'HEAD' || !/^[\w./-]+$/.test(branch))
      errors.push(`Staging build: could not tell which branch is being built (got "${branch || 'nothing'}"). Set CMS_BRANCH to the staging branch so the staging editor never saves to main.`)
    else {
      const staged = config
        .replace(BRANCH_LINE, (_, before, _old, after) => `${before}${branch}${after}`)
        .replace(/^app_title:[ \t]*(.*)$/m, (_, title) => `app_title: ${title.replace(/^['"]|['"]$/g, '')} (staging)`)
      writeFileSync(configFile, staged)
      if (staged.match(BRANCH_LINE)?.[2] !== branch) errors.push('Staging build: could not point the editor at the staging branch.')
    }
  } else if (current !== 'main') errors.push(`The website editor would save to the branch "${current}" instead of main. public/admin/config.yml must say "branch: main".`)
}

// ---- project colours
// The same assignment the website uses. Fails the build, leaving the published site as it was,
// if no arrangement keeps neighbouring projects distinct, and double-checks every listing.
try {
  const colours = assignColours(live)
  for (const { name, items } of listings(live))
    for (let i = 1; i < items.length; i++) {
      const [a, b] = [colours.get(items[i - 1].slug), colours.get(items[i].slug)]
      if (tooSimilar(a, b)) errors.push(`Project colours: "${items[i - 1].slug}" (${a}) and "${items[i].slug}" (${b}) are neighbours on ${name}.`)
    }
  for (const { name, items } of listings(live)) {
    const last = items[items.length - 1]
    if (last && colours.get(last.slug) === FOOTER) errors.push(`Project colours: "${last.slug}" is the last project on ${name} and would be ${FOOTER}, the same as the footer.`)
  }
  const changed = live.filter((p) => colours.get(p.slug) !== p.opening_colour)
  console.log(`Project colours: ${live.map((p) => `${p.slug} ${colours.get(p.slug)}`).join(', ')}`)
  for (const p of changed) console.log(`  ${p.slug}: preferred ${p.opening_colour}, shown as ${colours.get(p.slug)} (keeps neighbours distinct, avoids the footer colour on the last project of a page, and avoids a repeat on its category page)`)
} catch (e) {
  errors.push(e.message)
}

// ---- 4. sizes
const MB = 1024 * 1024
const size = (dir) => walk(dir).reduce((n, f) => n + statSync(f).size, 0)
// GitHub Pages lets browsers keep a page's HTML for 10 minutes, and that HTML names the scripts
// of the build it came from. Each build therefore also publishes the scripts of the builds before
// it (for a day), listed with the date they first appeared in assets-manifest.json.
const KEEP_ASSETS_FOR = 24 * 60 * 60 * 1000
const manifest = { files: {} }
const now = Date.now()
for (const name of readdirSync(join(DIST, 'assets'))) manifest.files[name] = new Date(now).toISOString()
if (process.env.GITHUB_ACTIONS) {
  try {
    const previous = await fetch(`${ORIGIN}/assets-manifest.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { files: {} }))
    let kept = 0
    const wanted = Object.entries(previous.files ?? {}).filter(([name, since]) => !manifest.files[name] && /^[\w.-]+$/.test(name) && now - Date.parse(since) <= KEEP_ASSETS_FOR)
    // Eight downloads at a time instead of one after another; the files kept are the same.
    const keepFiles = async () => {
      for (let entry = wanted.shift(); entry; entry = wanted.shift()) {
        const [name, since] = entry
        const res = await fetch(`${ORIGIN}/assets/${name}`)
        if (!res.ok) continue
        writeFileSync(join(DIST, 'assets', name), Buffer.from(await res.arrayBuffer()))
        manifest.files[name] = since
        kept++
      }
    }
    await Promise.all(Array.from({ length: 8 }, keepFiles))
    console.log(`Kept ${kept} script and style files from earlier builds.`)
  } catch (e) {
    warnings.push(`Could not keep the previous build's scripts (${e.message}). Pages saved in a browser in the last 10 minutes may need a refresh.`)
  }
}
writeFileSync(join(DIST, 'assets-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

const siteSize = size(DIST)
let repoSize = 0
try { repoSize = Number(execSync('git count-objects -v', { encoding: 'utf8' }).match(/size-pack: (\d+)/)?.[1] ?? 0) * 1024 } catch {}
const biggest = walk('public').map((f) => [f, statSync(f).size]).sort((a, b) => b[1] - a[1])
for (const [f, s] of biggest) {
  if (s > 20 * MB) warnings.push(`${f} is ${(s / MB).toFixed(1)} MB. GitHub blocks files over 100 MB and warns from 50 MB.`)
  // Large screens are sent the original, so an image over 1 MB still slows the site down there.
  else if (s > MB && /\.(jpe?g|png|webp|gif)$/i.test(f)) warnings.push(`${f} is ${(s / MB).toFixed(1)} MB. Images over 1 MB slow the site down.`)
}
// The smaller copies made in section 2b are what most visitors download: none should be over 1 MB.
for (const f of walk(join(DIST, 'media')).filter((f) => /-w\d+\.webp$/.test(f))) {
  const s = statSync(f).size
  if (s > MB) warnings.push(`${relative(DIST, f)} (a smaller copy for visitors) is ${(s / MB).toFixed(1)} MB. Images over 1 MB slow the site down.`)
}

// Original PDFs must never be in the website (supplementary check; see scripts/publications-check.mjs).
for (const problem of leakCheck(DIST)) errors.push(`Publications safety check: ${problem}`)
const bookBytes = books.copied.reduce((n, b) => n + b.bytes, 0)
// Hosting capacity (Zafran, 11 Dec; plan in the tracker, "Staging, access and maintenance" >
// Hosting capacity). The website and the repository are measured separately against GitHub's 1 GB.
// Early warning at 600 MB, serious at 750 MB; at 950 MB nothing is published. The warning text
// names the level, not the exact size, so the "Website warnings" email is sent once per level
// and not again on every build while the size creeps up.
const CAPACITY = { early: 600 * MB, serious: 750 * MB, stop: 950 * MB }
const level = (bytes) => (bytes > CAPACITY.serious ? 'serious' : bytes > CAPACITY.early ? 'early' : '')
const siteLevel = level(siteSize)
const repoLevel = level(repoSize)
if (siteSize > CAPACITY.stop) errors.push(`The website is ${(siteSize / MB).toFixed(0)} MB, too close to GitHub Pages' 1 GB limit. Nothing is published.`)
else if (siteLevel === 'serious') warnings.push('Hosting capacity, SERIOUS: the published website is over 750 MB of GitHub Pages\' 1 GB. Do not add more publications until images are optimised or the publication pages are moved (tracker: Hosting capacity, steps 2 and 3).')
else if (siteLevel === 'early') warnings.push('Hosting capacity, early warning: the published website is over 600 MB of GitHub Pages\' 1 GB. Plan image optimisation now (tracker: Hosting capacity, step 2).')
if (repoLevel === 'serious') warnings.push('Hosting capacity, SERIOUS: the repository is over 750 MB of the 1 GB GitHub recommends. Large source images should be made smaller before more are added (tracker: Hosting capacity).')
else if (repoLevel === 'early') warnings.push('Hosting capacity, early warning: the repository is over 600 MB of the 1 GB GitHub recommends (tracker: Hosting capacity).')
// What makes up the website, and roughly what a heavy visitor costs in bandwidth. GitHub does not
// report Pages bandwidth (soft limit 100 GB a month), so this is the build's own estimate: one
// visitor reading every publication page at laptop size ("read") once.
const dirSize = (d) => (existsSync(join(DIST, d)) ? size(join(DIST, d)) : 0)
const mediaBytes = dirSize('media')
const scriptBytes = dirSize('assets')
const readBytes = existsSync(join(DIST, 'books')) ? walk(join(DIST, 'books')).filter((f) => f.endsWith('-read.webp')).reduce((n, f) => n + statSync(f).size, 0) : 0
const avgBook = books.copied.length ? bookBytes / books.copied.length : 0
const roomTo = (limit) => (avgBook && siteSize < limit ? Math.floor((limit - siteSize) / avgBook) : 0)

const security = securityCheck()
if (security.warning) warnings.push(security.warning)

const report = [
  `Mode: ${PREVIEW ? 'preview (drafts shown)' : 'production (drafts excluded)'}`,
  `Projects: ${live.length} built, ${PREVIEW ? 0 : drafts.length} draft(s) excluded`,
  `Responsive images: ${copies} smaller copies of ${photos.length} photos`,
  `Publications: ${books.copied.map((b) => `${b.slug} ${b.pages} pages, ${(b.bytes / MB).toFixed(1)} MB`).join('; ') || 'none'} (${(bookBytes / MB).toFixed(1)} MB)`,
  `Published website: ${(siteSize / MB).toFixed(2)} MB of 1,024 MB (GitHub Pages limit)`,
  `Repository: ${(repoSize / MB).toFixed(2)} MB of 1,024 MB (GitHub recommendation)`,
  `Hosting capacity: website ${siteLevel || 'fine'}, repository ${repoLevel || 'fine'} (early warning 600 MB, serious 750 MB). Website made of publications ${(bookBytes / MB).toFixed(0)} MB, project images ${(mediaBytes / MB).toFixed(0)} MB, scripts and styles ${(scriptBytes / MB).toFixed(0)} MB, other ${((siteSize - bookBytes - mediaBytes - scriptBytes) / MB).toFixed(0)} MB.${avgBook ? ` Room for about ${roomTo(CAPACITY.early)} more publications of the current average (${(avgBook / MB).toFixed(0)} MB) before 600 MB, ${roomTo(CAPACITY.serious)} before 750 MB.` : ''}`,
  ...(readBytes ? [`Bandwidth estimate: reading every publication page once on a laptop downloads ${(readBytes / MB).toFixed(0)} MB, so GitHub Pages' 100 GB a month soft limit is about ${Math.floor((100 * 1024 * MB) / readBytes)} such complete read-throughs. Check real monthly traffic in Cloudflare.`] : []),
  security.note,
  `Largest file: ${biggest[0] ? `${biggest[0][0]} (${(biggest[0][1] / MB).toFixed(2)} MB; limit 100 MB)` : 'none'}`,
  ...warnings.map((w) => `WARNING: ${w}`),
  ...errors.map((e) => `ERROR: ${e}`),
]
console.log('\n' + report.join('\n') + '\n')
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Site check\n\n' + report.map((r) => `- ${r}`).join('\n') + '\n')
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `warnings<<EOF\n${warnings.join('\n')}\nEOF\n`)
await import('./icon-inventory.mjs').then((m) => m.iconInventory()).catch((e) => console.warn(`Icon inventory could not run: ${e.message}`)) // desktop and Dock icons: placeholder or installed (warnings only)
await import('./icon-inventory.mjs').then((m) => m.contactsInventory()).catch((e) => console.warn(`Contacts assets inventory could not run: ${e.message}`)) // Contacts window images: uploaded or built-in fallback (warnings only)
// Each error also as a GitHub error line, so the editors' publish status can show it in plain words.
if (process.env.GITHUB_ACTIONS) for (const e of errors) console.log(`::error title=Site check::${e.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`)
if (errors.length) process.exit(1)
