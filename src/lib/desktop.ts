// The desktop homepage's data: project icons and their windows, the Dock and the desktop settings.
// Everything comes from the content (content/projects, content/desktop.yml), so a project added
// in the editor appears on the desktop, with its own window, with no code change.
//
// Image paths are returned as saved in the content (/media/...). Pass them through imageProps()
// or asset() from site.ts when drawing them. Text may contain the editor's bold and italic marks:
// draw it with <Rich>.
import { desktop } from '../../.content-collections/generated'
import { categoryName, homepageProjects, projects, type Img, type Project } from './site'
import { pagePath } from './project-urls.js'
import { plainText } from '#/components/rich'
import { bookOf, publicationBySlug } from './publications'

export type WindowInfo = {
  title: string
  subtitle: string
  summary: string
  type: string
  rows: { label: string; value: string }[]
  preview: { src: string; alt: string }[]
  caseStudyHref?: string
}
export type DesktopIcon = {
  id: string
  kind: 'project' | 'folder' | 'document' | 'book'
  label: string
  image: string
  x: number
  y: number
  opens?: 'publications' | 'photos'
  href?: string // a book's flipbook (kind 'book' only)
  window?: WindowInfo
}
// Photos window albums (Zafran, 10 Dec 09:02), in the order the window lists them (the same list as content-collections.ts and the editor).
export const PHOTO_ALBUMS = ['INTI Subang', 'Sheffield Hallam University'] as const
// A photo's month (optional, for the Months view). Same list as content-collections.ts and the editor.
export const PHOTO_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const
// References (the Bin in the Dock): other people's work Zafran admires, each credited. Same list as content-collections.ts.
// Six sections, each with its own types (Zafran, 6 Dec 2026). A reference's type is stored as "<section>: <type>".
export const REFERENCE_SECTIONS = [
  { name: 'Music', types: ['Album artwork', 'Music videos', 'Visual eras'] },
  { name: 'Fashion', types: ['Campaigns', 'Editorials', 'Styling'] },
  { name: 'Photography', types: ['Composition', 'Lighting', 'Visual storytelling'] },
  { name: 'Design', types: ['Typography', 'Layouts', 'Visual identities'] },
  { name: 'Culture', types: ['Films', 'Art', 'Publications'] },
  { name: 'Other', types: ['Interesting creative ideas', 'Miscellaneous references and inspiration'] },
] as const
export type Reference = { image: string; alt: string; title: string; type: string; by: string; year?: string | number; note?: string; link?: string }
export type Photo = { image: string; alt: string; title?: string; album?: string; year?: string | number; month?: string; project?: string; credit?: string }
export type DockItem = { key: string; label: string; opens: string; icon: string; iconEmpty?: string; group: number }

// Icon centres as a percentage of the screen, given to projects in the site's project order.
const LAYOUT: [number, number][] = [
  [38.9, 13.3], [53.5, 19.6], [67.1, 12.4], [79.9, 21.8], [47.9, 39.1], [52.8, 61.8],
  [66.7, 52.2], [83, 68.5], [90.3, 46.7], [60, 30], [72, 36], [85, 30],
]
const FOLDERS = { publications: [92.4, 11.1], photos: [70.1, 73.3] } as const

// Beyond LAYOUT: the first free point of a loose grid inside x 40 to 92, y 12 to 75. A point is free
// when it is at least 9 across or 13 down from every icon already placed. If the desktop is full,
// the point furthest from the others is used, so icons never land exactly on top of each other.
const GAP_X = 9
const GAP_Y = 13
const clear = ([x, y]: [number, number], used: [number, number][]) => used.every(([ux, uy]) => Math.abs(x - ux) >= GAP_X || Math.abs(y - uy) >= GAP_Y)
function nextFree(used: [number, number][]): [number, number] {
  const grid: [number, number][] = []
  for (let y = 12; y <= 75; y += 3) for (let x = 40; x <= 92; x += 2) grid.push([x, y])
  const free = grid.find((p) => clear(p, used))
  if (free) return free
  const distance = ([x, y]: [number, number]) => Math.min(...used.map(([ux, uy]) => Math.max(Math.abs(x - ux) / GAP_X, Math.abs(y - uy) / GAP_Y)))
  return grid.reduce((best, p) => (distance(p) > distance(best) ? p : best))
}

// Placeholder text still waiting for real words, such as "[Tools used]", is never shown.
const real = (text?: string) => {
  const t = text?.trim()
  return t && !/^\[.*\]$/s.test(plainText(t).trim()) ? t : undefined
}

const TEAM: Partial<Record<Project['project_type'], string>> = {
  'Individual project': 'Solo project',
  'Team project (lead)': 'Team lead',
  'Team project (member)': 'Team member',
}

function previewOf(p: Project): { src: string; alt: string }[] {
  const images: Img[] = [p.cover, p.key_piece, ...(p.supporting ?? []), ...(p.gallery ?? [])].filter((i): i is Img => !!i)
  const out: { src: string; alt: string }[] = []
  for (const i of images) {
    if (!i.image || out.some((o) => o.src === i.image)) continue
    out.push({ src: i.image, alt: real(i.alt) ?? '' })
    if (out.length === 6) break
  }
  return out
}

function windowOf(p: Project): WindowInfo {
  const rows = [
    { label: 'Role', value: real(p.role) },
    { label: 'When', value: real(p.when) },
    { label: 'Team', value: TEAM[p.project_type] },
  ].filter((r): r is { label: string; value: string } => !!r.value)
  return {
    title: p.title,
    subtitle: real(p.homepage_label) ?? categoryName(p.category),
    summary: p.summary,
    type: `${categoryName(p.category)} > ${p.project_type}`,
    rows,
    preview: previewOf(p),
    caseStudyHref: p.page_type === 'Full case study' ? `/${pagePath(p.category, p.address)}/` : undefined,
  }
}

// Every project the build includes (drafts only in preview builds), in the site's project order,
// then the Publications and Photos folders.
export function desktopIcons(): DesktopIcon[] {
  const placed = (p: Project): [number, number] | undefined =>
    p.desktop?.x != null && p.desktop?.y != null ? [p.desktop.x, p.desktop.y] : undefined
  // Folders and hand-placed icons keep their places. The layout's points are used in order, skipping
  // any that would sit on one of those; every icon placed so far is avoided by the grid beyond it.
  const reserved: [number, number][] = [[...FOLDERS.publications], [...FOLDERS.photos], ...homepageProjects.map(placed).filter((x): x is [number, number] => !!x)]
  const used = [...reserved]
  let slot = 0
  const position = (p: Project): [number, number] => {
    const own = placed(p)
    if (own) return own
    while (slot < LAYOUT.length) {
      const candidate = LAYOUT[slot++]
      if (clear(candidate, reserved)) {
        used.push(candidate)
        return candidate
      }
    }
    const free = nextFree(used)
    used.push(free)
    return free
  }

  const icons: DesktopIcon[] = homepageProjects.map((p) => {
    const [x, y] = position(p)
    const image = p.desktop?.icon || p.cover?.image
    return {
      id: p.slug,
      kind: image ? 'project' : 'document',
      label: p.desktop?.label || p.title,
      image: image || desktop.document_icon,
      x,
      y,
      window: windowOf(p),
    }
  })
  const folder = (id: 'publications' | 'photos', label: string): DesktopIcon => ({
    id,
    kind: 'folder',
    label,
    image: desktop[`${id}_icon`] || desktop.dock.find((d) => d.opens === id)?.icon || defaultDockIcon(id),
    x: FOLDERS[id][0],
    y: FOLDERS[id][1],
    opens: id,
  })
  return [...icons, folder('publications', 'Publications'), folder('photos', 'Photos'), ...graduatePortfolio()]
}

// The Graduate Portfolio shortcut (Zafran, 11 Dec 2026): one icon, for this one book only, that opens its
// flipbook in Publications straight away, with no project entry or information window. It shows the book's
// cover page, is labelled "Graduate Portfolio" and comes after every other icon, so no other icon moves.
// It is left out when the build has no such book (a draft, or a build without the books).
const GRADUATE_PORTFOLIO = 'zafran-zakaria-fashion-communicator-portfolio'
const GRADUATE_PORTFOLIO_AT: [number, number] = [92.4, 29]
function graduatePortfolio(): DesktopIcon[] {
  const pub = publicationBySlug(GRADUATE_PORTFOLIO)
  const book = bookOf(GRADUATE_PORTFOLIO)
  if (!pub || !book) return []
  const page = String(Math.min(pub.cover_page ?? 1, book.pages.length)).padStart(3, '0')
  // A fixed place under the Publications folder, clear of every other icon at all desktop sizes.
  const [x, y] = GRADUATE_PORTFOLIO_AT
  return [{
    id: `book-${GRADUATE_PORTFOLIO}`,
    kind: 'book',
    label: 'Graduate Portfolio',
    image: `/books/${GRADUATE_PORTFOLIO}/${book.version}/p${page}-thumb.webp`,
    x,
    y,
    href: `/publications/${GRADUATE_PORTFOLIO}/`,
  }]
}

// The Dock, left to right in the order of content/desktop.yml. Icons with the same group sit
// together, with a divider between groups. An icon left empty in the editor shows its built-in default,
// public/media/desktop/dock/dock-<key>.png.
export const defaultDockIcon = (key: string) => `/media/desktop/dock/dock-${key}.png`
// The Bin comes last, after a divider, with its full and empty images from its own settings. It opens "Bin of References & Ideas".
export function dockItems(): DockItem[] {
  const items: DockItem[] = desktop.dock
    // Music shows once a playlist link is set; preview builds (staging) always show it, so the editor field can be tried there.
    .filter(({ opens }) => opens !== 'music' || !!desktop.music?.playlist || import.meta.env.VITE_SITE_MODE === 'preview')
    .map(({ key, label, opens, icon, group }) => ({ key, label, opens, icon: icon || defaultDockIcon(key), group }))
  const group = Math.max(0, ...items.map((i) => i.group)) + 1
  const bin = desktop.bin
  items.push({ key: 'bin', label: bin?.label || 'Bin', opens: 'bin', icon: bin?.icon_full || defaultDockIcon('bin'), iconEmpty: bin?.icon_empty || defaultDockIcon('bin-empty'), group })
  return items
}

// The case study a photo belongs to (its "Related project" in the editor), when that project has a page.
export function photoProject(slug?: string): { title: string; href: string } | undefined {
  const p = slug ? projects.find((x) => x.slug === slug) : undefined
  return p && p.page_type === 'Full case study' ? { title: p.title, href: `/${pagePath(p.category, p.address)}/` } : undefined
}

export function desktopSettings() {
  return {
    wallpaper: desktop.wallpaper as { desktop: string; phone: string; alt?: string },
    photos: (desktop.photos ?? []) as Photo[],
    interests: desktop.interests ?? [],
    error: desktop.error as { title: string; text: string; button: string },
    references: (desktop.references ?? []) as Reference[],
    contact: {
      descriptor: desktop.contact?.descriptor,
      emailIcon: desktop.contact?.email_icon,
      instagramIcon: desktop.contact?.instagram_icon,
      linkedinIcon: desktop.contact?.linkedin_icon,
      photo: desktop.contact?.photo,
    },
    documentIcon: desktop.document_icon,
    music: {
      playlist: desktop.music?.playlist || '',
      title: desktop.music?.title || 'Music',
      cover: desktop.music?.cover || '',
      line: desktop.music?.line || '',
      artists: desktop.music?.artists ?? [],
      theme: (desktop.music?.theme ?? 'light') as 'light' | 'dark',
    },
  }
}
