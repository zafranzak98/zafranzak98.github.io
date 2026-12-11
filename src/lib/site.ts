import { about, allCategories, allProjects, site } from '../../.content-collections/generated'
import { assignColours } from './project-colours.js'
import { isPhoto, variantPath, widthsFor } from './image-variants.js'
import imageWidths from 'virtual:image-widths'
import { croppedSizesFor } from './cover-image.js'
import { bookPage } from './book-image.js'
import books from 'virtual:publications'
import { plainText } from '#/components/rich'

export { about, site }
export type Project = (typeof allProjects)[number]
export type Category = (typeof allCategories)[number]
export type Img = { image?: string; alt?: string; caption?: string }

const byOrder = <T extends { order?: number; title?: string; name?: string }>(a: T, b: T) =>
  (a.order ?? 999) - (b.order ?? 999) || (a.title ?? a.name ?? '').localeCompare(b.title ?? b.name ?? '')

export const categories: Category[] = [...allCategories].sort(byOrder)
// Pages of a published book used as project images ("book:<publication>/<page>", src/lib/book-image.js)
// become the flipbook's own page images, with their sizes, so nothing is copied.
const base = () => import.meta.env.BASE_URL.replace(/\/$/, '')
const bookImages = new Map<string, { size: [number, number]; srcSet: string }>()
const fromBook = (path?: string) => {
  const pg = bookPage(path, books)
  if (pg === undefined) return path
  if (!pg) return undefined
  bookImages.set(pg.read, { size: pg.readSize, srcSet: `${base()}${pg.phone} ${pg.phoneSize[0]}w, ${base()}${pg.read} ${pg.readSize[0]}w` })
  return pg.read
}
const img = <T extends { image?: string } | undefined>(i: T): T => (i?.image?.startsWith('book:') ? { ...i, image: fromBook(i.image) } : i)
const imgs = <T extends { image?: string }>(list?: T[]) => list?.map(img)
const boards = <T extends { images: { image?: string }[] }>(list?: T[]) => list?.map((g) => ({ ...g, images: imgs(g.images) ?? [] }))
const withBookPages = (p: (typeof allProjects)[number]) => ({
  ...p,
  cover: img(p.cover),
  cover_before: img(p.cover_before),
  key_piece: img(p.key_piece),
  supporting: imgs(p.supporting),
  gallery: imgs(p.gallery),
  context: img(p.context),
  analysis: boards(p.analysis),
  work_groups: boards(p.work_groups),
  research: p.research && { ...p.research, moodboard: img(p.research.moodboard), moodboards: imgs(p.research.moodboards) },
  seo: p.seo && { ...p.seo, image: fromBook(p.seo.image) },
  desktop: p.desktop && { ...p.desktop, icon: fromBook(p.desktop.icon) },
})

export const projects: Project[] = [...allProjects].map(withBookPages).sort(byOrder)
// The homepage's own order (Zafran, 10 Dec 2026): Publications and All projects follow `order`, the homepage follows `homepage_order`.
export const homepageProjects: Project[] = [...projects].sort(
  (a, b) => (a.homepage_order ?? a.order ?? 999) - (b.homepage_order ?? b.order ?? 999) || a.title.localeCompare(b.title),
)
export const listIndex = (slug: string) => {
  const i = projects.findIndex((p) => p.slug === slug)
  return i < 0 ? projects.length : i
}
export const caseStudies = projects.filter((p) => p.page_type === 'Full case study')

export const categoryBySlug = (slug: string) => categories.find((c) => c.slug === slug)
export const projectsIn = (slug: string) => projects.filter((p) => p.category === slug)
// Finds a case study by its web address (the last part of its URL), not its file name.
export const projectByAddress = (address: string) => caseStudies.find((p) => p.address === address)
export const categoryName = (slug: string) => categoryBySlug(slug)?.name ?? slug
export const yearOf = (p: Project) => (p.year ? String(p.year) : plainText(p.when ?? ''))

// Opening colours, used for a project's band on the Projects pages and its case study opening.
// Text and secondary text are chosen per background for contrast (WCAG AA, measured):
// Olive 8.57 / 6.43, Off-white 8.57 / 5.94, Light sage 6.43 / 6.43, Terracotta 5.94 / 5.94.
// Sage tops out at 4.27 with olive, the strongest text colour in the palette on it.
export const OPENING: Record<Project['opening_colour'], { bg: string; fg: string; sub: string }> = {
  Olive: { bg: 'var(--olive)', fg: 'var(--off)', sub: 'var(--lsage)' },
  Sage: { bg: 'var(--sage)', fg: 'var(--olive)', sub: 'var(--olive)' },
  'Light sage': { bg: 'var(--lsage)', fg: 'var(--olive)', sub: 'var(--olive)' },
  'Off-white': { bg: 'var(--off)', fg: 'var(--olive)', sub: 'var(--terra)' },
  Terracotta: { bg: 'var(--terra)', fg: 'var(--off)', sub: 'var(--off)' },
}

// Each project's final colour: its Opening colour unless that would clash with a neighbouring
// project on the All or category pages (see project-colours.js). Same colour on every page.
const colours = assignColours(projects)
export const colourOf = (p: Project) => colours.get(p.slug) ?? p.opening_colour
export const openingOf = (p: Project) => OPENING[colourOf(p)]

// Small text on Sage sits on the Light sage highlight for contrast (see .on-sage in styles.css).
// AF-Binary and Evoke are deliberate exceptions at the owner's request (22 Nov 2026): on their bands
// and case study openings the text sits directly on Sage (4.27:1). Any other project keeps the highlight.
const NO_SAGE_HIGHLIGHT = ['about-face', 'evoke']
export const highlightOnSage = (p: Project) => colourOf(p) === 'Sage' && !NO_SAGE_HIGHLIGHT.includes(p.design ?? '')

// The address a file in /public is served from. Keeps working if the site ever sits in a sub-folder.
export const asset = (path?: string) => (path ? import.meta.env.BASE_URL.replace(/\/$/, '') + path : undefined)

// The original photo's size in pixels. With a srcset the browser no longer treats the photo's
// own pixel size as its natural size, so images whose size depends on it (the gallery, and
// images shown at their own proportions) use this instead. Undefined outside the built site.
export const photoSize = (path?: string) => {
  const size = path && (bookImages.get(path)?.size ?? (import.meta.env.PROD ? imageWidths[path] : undefined))
  return size ? { width: size[0], height: size[1] } : undefined
}

// A photo cropped to fill a frame of another shape needs more pixels than the frame's width
// (see src/lib/cover-image.js, shared with the build).
export const croppedSizes = (sizes: string, path?: string, frameRatio?: number): string => croppedSizesFor(sizes, photoSize(path), frameRatio)

// Everything an <img> needs to load a photo at the right size. `sizes` says how wide the image is
// shown (for example "(max-width: 899px) 100vw, 26vw"); the browser then picks the smallest copy
// that stays sharp on that screen. Only in the built website, where the copies exist.
export const imageProps = (path?: string, sizes?: string) => {
  const src = asset(path)
  const page = path ? bookImages.get(path) : undefined
  if (page && sizes) return { src, srcSet: page.srcSet, sizes }
  const width = path && import.meta.env.PROD && isPhoto(path) ? imageWidths[path]?.[0] : undefined
  if (!path || !width || !sizes) return { src }
  const srcSet = [...widthsFor(width).map((w) => `${asset(variantPath(path, w))} ${w}w`), `${src} ${width}w`].join(', ')
  return { src, srcSet, sizes }
}

export const mailto = `mailto:${site.email}`
export const cvUrl = asset(site.cv || undefined)
// The name the CV is saved under when downloaded from the menu (the file itself stays where it is).
export const cvFileName = 'Zafran-Zakaria-CV.pdf'
