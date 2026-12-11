// A plain-HTML copy of each page's content, written into the page's <div id="app"> by postbuild.mjs.
//
// Why (Zafran, 11 Dec 2026): the site is drawn by JavaScript, so a tool that reads pages without running
// scripts (ChatGPT's browser, link previews, some search tools) found only the title and an empty page.
// This copy gives those tools the same words, images and links as the real page.
//
// Visitors never see it: a style in the head hides it, and React replaces the whole of #app as soon as
// the page's script runs. Browsers with JavaScript turned off show it, as a simple readable page.
// It is built from the same content files as the site, so it never needs editing by hand. Drafts are
// never included in production, because postbuild.mjs passes only the pages it publishes.

const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// Formatting marks (**highlight**, *bold*) removed, as on the page itself.
const plain = (text) => String(text ?? '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '$1').trim()
const paras = (text) => plain(text).split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).map((s) => `<p>${esc(s)}</p>`).join('\n')

export const STATIC_STYLE = '<style>.static-copy{display:none}</style><noscript><style>.static-copy{display:block}</style></noscript>'
export const wrap = (inner) => `<div class="static-copy">\n${inner}\n</div>`

// Field names shown as headings in a project's copy (the same words the page uses where it has them).
const LABELS = {
  objective: 'Overview', what_i_did: 'What I did', what_team_did: 'What the team did', research: 'Research & thinking',
  moodboards: 'Moodboards', slides: 'Research slides', stats: 'Research in numbers', key_piece: 'Key piece', work_groups: 'The Work',
  supporting: 'Supporting work', analysis: 'Analysis', gallery: 'Gallery', results: 'Outcomes', outcome_note: 'Outcome',
  skills: 'Skills shown', design: 'Design', film: 'Film', interviews: 'Interviews', instagram: 'Instagram',
  related_research: 'Related research', spreads: 'Spreads', cover_before: 'Cover before', publication_link: 'Publication', link: 'Link',
}
// Settings for how the page is laid out, not content.
const SKIP = new Set(['status', 'order', 'homepage_order', 'page_type', 'category', 'featured', 'homepage_label', 'opening_colour',
  'year', 'rows', 'moodboard_layout', 'slideshow', 'seo', 'url', 'layout', 'results_label', 'title', 'summary', 'cover', 'role',
  'project_type', 'type_detail', 'when', 'deliverables', 'tools', 'project', 'project_label', 'tag', 'slug'])
const heading = (key) => LABELS[key] ?? key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

// image: an address from the content, or a book page ("book:<publication>/<page>"), resolved by the caller.
const figure = (item, img) => {
  const src = img(item.image ?? item.thumbnail)
  if (!src) return item.caption ? `<p>${esc(plain(item.caption))}</p>` : ''
  const cap = item.caption || item.label || item.title
  return `<figure><img src="${esc(encodeURI(src))}" alt="${esc(plain(item.alt ?? ''))}" loading="lazy" />${cap ? `<figcaption>${esc(plain(cap))}</figcaption>` : ''}</figure>`
}
const link = (url, label) => `<a href="${esc(url)}">${esc(plain(label || url))}</a>`

// Any content value as simple HTML: text as paragraphs, lists as lists, images as figures, links as links.
const render = (value, img, depth = 3) => {
  if (value == null || value === '' || typeof value === 'boolean') return ''
  if (typeof value === 'string' || typeof value === 'number') return paras(value)
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === 'string' || typeof v === 'number')) return `<ul>${value.map((v) => `<li>${esc(plain(v))}</li>`).join('')}</ul>`
    return value.map((v) => render(v, img, depth)).join('\n')
  }
  if (value.figure !== undefined && value.label !== undefined) return `<p><strong>${esc(value.figure)}</strong> ${esc(plain(value.label))}</p>`
  if (value.time !== undefined && value.label !== undefined) return `<p>${esc(value.time)}: ${esc(plain(value.label))}</p>`
  const parts = []
  if (value.title || value.name) parts.push(`<h${Math.min(depth, 6)}>${esc(plain(value.title || value.name))}</h${Math.min(depth, 6)}>`)
  if (value.role) parts.push(`<p>${esc(plain(value.role))}</p>`)
  if (value.image || value.thumbnail) parts.push(figure(value, img))
  if (value.url && !value.image) parts.push(`<p>${link(value.url, value.label || (value.title ? `Watch: ${value.title}` : value.caption))}</p>`)
  else if (value.url) parts.push(`<p>${link(value.url, value.label || 'Open')}</p>`)
  for (const [k, v] of Object.entries(value)) {
    if (['title', 'name', 'role', 'image', 'thumbnail', 'alt', 'caption', 'url', 'label'].includes(k) || SKIP.has(k)) continue
    const body = render(v, img, depth + 1)
    if (!body) continue
    parts.push(typeof v === 'object' && LABELS[k] ? `<h${Math.min(depth + 1, 6)}>${esc(heading(k))}</h${Math.min(depth + 1, 6)}>\n${body}` : body)
  }
  return parts.join('\n')
}

// The site's navigation, on every page: every published page, so a reader can reach all of them.
export const nav = ({ projects, categories, publications, cv, pathOf, pubPath }) => `<nav aria-label="Site">
<ul>
<li><a href="/">Home</a></li>
<li><a href="/about/">About</a></li>
<li><a href="/projects/">All projects</a><ul>${categories.map((c) => `<li><a href="/projects/${esc(c.slug)}/">${esc(c.name)}</a><ul>${
  projects.filter((p) => p.category === c.slug).map((p) => `<li><a href="${esc(pathOf(p))}">${esc(p.title)}</a></li>`).join('')}</ul></li>`).join('')}</ul></li>
${publications.length ? `<li><a href="/publications/">Publications</a><ul>${publications.map((p) => `<li>${pubPath(p) ? `<a href="${esc(pubPath(p))}">${esc(p.title)}</a>` : link(p.url, p.title)}</li>`).join('')}</ul></li>` : ''}
${cv ? `<li><a href="${esc(encodeURI(cv))}">CV (PDF)</a></li>` : ''}
<li><a href="/contact/">Contact</a></li>
</ul>
</nav>`

// One project, in the order its page shows it.
export const projectCopy = (p, category, img) => {
  const facts = [
    ['Category', category?.name], ['My role', p.role], ['Type', [p.project_type, p.type_detail].filter(Boolean).join(' · ')], ['When', p.when],
    ['Deliverables', (p.deliverables ?? []).join(', ')], ['Tools', (p.tools ?? []).join(', ')],
  ].filter(([, v]) => v)
  const sections = Object.entries(p).filter(([k]) => !SKIP.has(k)).map(([k, v]) => {
    const body = render(v, img, 3)
    return body ? `<section>\n<h2>${esc(heading(k))}</h2>\n${body}\n</section>` : ''
  }).filter(Boolean)
  return [
    `<h1>${esc(p.title)}</h1>`,
    p.summary ? paras(p.summary) : '',
    p.cover?.image ? figure(p.cover, img) : '',
    facts.length ? `<dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(plain(v))}</dd>`).join('')}</dl>` : '',
    ...sections,
  ].filter(Boolean).join('\n')
}

// A list of projects with their summaries and covers (Projects and its category pages, and Home).
export const projectList = (list, pathOf, img, level = 2) => list.map((p) => [
  `<h${level}><a href="${esc(pathOf(p))}">${esc(p.title)}</a></h${level}>`,
  p.summary ? paras(p.summary) : '',
  p.cover?.image ? figure({ ...p.cover, caption: undefined }, img) : '',
].filter(Boolean).join('\n')).join('\n')

export const aboutCopy = (about, img) => [
  '<h1>About</h1>',
  paras(about.intro), paras(about.intro_more),
  about.portrait?.image ? figure({ ...about.portrait, caption: about.portrait_caption }, img) : '',
  about.languages?.length ? `<h2>Languages</h2><ul>${about.languages.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '',
  about.skills?.length ? `<h2>Skills</h2>\n${render(about.skills, img, 3)}` : '',
  about.education?.length ? `<h2>Education</h2>\n${about.education.map((e) => `<h3>${esc([e.qualification, e.course].filter(Boolean).join(' '))}</h3><p>${esc([e.institution, e.years, e.result].filter(Boolean).join(' · '))}</p>${paras(e.note)}`).join('\n')}` : '',
  about.experience?.length ? `<h2>Experience</h2>\n<ul>${about.experience.map((x) => `<li>${esc([x.years, x.role, x.organisation, x.note].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : '',
].filter(Boolean).join('\n')

export const contactCopy = (site) => [
  '<h1>Contact</h1>',
  site.availability ? `<p>${esc(site.availability)}</p>` : '',
  '<ul>',
  site.email ? `<li>Email: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>` : '',
  site.linkedin ? `<li>LinkedIn: ${link(site.linkedin)}</li>` : '',
  site.instagram ? `<li>Instagram: ${link(site.instagram)}</li>` : '',
  site.cv ? `<li><a href="${esc(encodeURI(site.cv))}">CV (PDF)</a></li>` : '',
  '</ul>',
].filter(Boolean).join('\n')

// A book: its description, a link to its text, and every page as an image.
export const bookCopy = (p, book, pageImage) => [
  `<h1>${esc(p.title)}</h1>`,
  paras(p.description),
  `<p><a href="/publications/${esc(p.slug)}/text/">Read the text of every page</a></p>`,
  book?.pages?.length ? `<h2>Pages</h2>\n${book.pages.map((_, i) => `<figure><img src="${esc(pageImage(i + 1))}" alt="${esc(`${p.title}, page ${i + 1}`)}" loading="lazy" /><figcaption>Page ${i + 1}</figcaption></figure>`).join('\n')}` : '',
].filter(Boolean).join('\n')

// A book's words, page by page: the editor's corrections and image descriptions first, as on the page.
export const textCopy = (p, pages) => [
  `<h1>${esc(p.title)}: text</h1>`,
  `<p><a href="/publications/${esc(p.slug)}/">Back to the flipbook</a></p>`,
  ...(pages ?? []).map((pg, i) => {
    const n = i + 1
    const note = p.pages?.find((x) => x.page === n)
    const words = note?.text ? note.text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean) : pg.text ?? []
    return `<section>\n<h2>Page ${n}</h2>\n${note?.description ? `<p>Image: ${esc(note.description)}</p>\n` : ''}${words.map((t) => `<p>${esc(t)}</p>`).join('\n') || (note?.description ? '' : '<p>Image only.</p>')}\n</section>`
  }),
].join('\n')

// /llms.txt: a short plain-text index of the site for AI tools (the llmstxt.org format).
export const llmsTxt = ({ site, origin, projects, categories, publications, pathOf, pubPath }) => `# ${site.name}

> ${plain(site.home_intro)} ${plain(site.home_byline)}. ${plain(site.projects_intro)}

The website is an interactive desktop drawn with JavaScript. Every page below also contains its full text and image addresses in plain HTML, so it can be read without running scripts. Publications have a text version of every page.

## Pages

- [Home](${origin}/)
- [About](${origin}/about/)
- [Contact](${origin}/contact/)
- [All projects](${origin}/projects/)
${site.cv ? `- [CV (PDF)](${origin}${encodeURI(site.cv)})\n` : ''}
## Projects

${categories.map((c) => projects.filter((p) => p.category === c.slug).map((p) => `- [${p.title}](${origin}${pathOf(p)}): ${c.name}. ${plain(p.summary)}`).join('\n')).filter(Boolean).join('\n')}

## Publications

${publications.map((p) => pubPath(p) ? `- [${p.title}](${origin}${pubPath(p)}) ([text of every page](${origin}${pubPath(p)}text/)): ${plain(p.description)}` : `- [${p.title}](${p.url}): ${p.source ?? 'article'}`).join('\n')}
`
