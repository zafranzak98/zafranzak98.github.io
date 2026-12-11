import { allPublications } from '../../.content-collections/generated'
import books from 'virtual:publications'
import { asset, projects } from './site'

export type Publication = (typeof allPublications)[number]
export type Book = { version: string; pages: [number, number][] }
export type PageSize = 'thumb' | 'cover' | 'phone' | 'read' | 'zoom'
// Longest side of each image size in pixels (scripts/publications.mjs).
export const SIZE_PX: Record<PageSize, number> = { thumb: 240, cover: 500, phone: 1000, read: 1600, zoom: 2400 }

const byOrder = (a: Publication, b: Publication) => (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title)
// Books appear only once their pages have been made; article links always appear.
export const publications: Publication[] = [...allPublications]
  .filter((p) => p.kind === 'Article link' || books[p.slug])
  .sort(byOrder)
export const bookOf = (slug: string): Book | undefined => books[slug]
export const publicationBySlug = (slug: string) => publications.find((p) => p.slug === slug && p.kind === 'Book')
export const relatedProject = (p: Publication) => (p.project ? projects.find((x) => x.slug === p.project) : undefined)

// The address of page n (1-based) at a given size.
// The cover on the magazine mock-up (scripts/publications.mjs makeMockup), one per book, 680 x 933.
export const MOCKUP = { width: 680, height: 933 }
export const mockupImage = (slug: string, book: Book) => asset(`/books/${slug}/${book.version}/mockup.webp`)!

export const pageImage = (slug: string, book: Book, n: number, size: PageSize) =>
  asset(`/books/${slug}/${book.version}/p${String(n).padStart(3, '0')}-${size}.webp`)!

// The pixel size of page n at a given size (images are never enlarged).
export const pageSize = (book: Book, n: number, size: PageSize) => {
  const [w, h] = book.pages[n - 1]
  const s = Math.min(1, SIZE_PX[size] / Math.max(w, h))
  return { width: Math.round(w * s), height: Math.round(h * s) }
}

// srcset for showing a page: the phone and reading sizes, the browser picks by displayed width.
export const pageSrcSet = (slug: string, book: Book, n: number) =>
  (['phone', 'read'] as const).map((s) => `${pageImage(slug, book, n, s)} ${pageSize(book, n, s).width}w`).join(', ')

export type PageNote = NonNullable<Publication['pages']>[number]
export const noteFor = (p: Publication, n: number): PageNote | undefined => p.pages?.find((x) => x.page === n)
