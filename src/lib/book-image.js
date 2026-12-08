// A page of a published book, used as a project image without copying it (Zafran, 8 Dec 2026: the
// H&M and Vans entries reuse the PDFs uploaded in Publications rather than duplicates).
// Written in an image field as  book:<publication file name>/<page number>,
// for example  book:h-m-marketing-report/1  for the H&M report's front page.
// The page images are the ones scripts/publications.mjs makes for the flipbook (served at /books/).
// Shared by the website (src/lib/site.ts) and the build (scripts/postbuild.mjs).

export const BOOK_REF = /^book:([a-z0-9-]+)\/([1-9]\d*)$/

// Longest side in pixels of the page image sizes used here (scripts/publications.mjs, SIZES).
const PX = { phone: 1000, read: 1600 }

// books: { [slug]: { version, pages: [[w, h], ...] } }, as virtual:publications gives it.
// Returns undefined when the text is not a book reference, and null when the book or page is not
// there (for example a build made without the private PDFs), so the page shows a placeholder.
export function bookPage(ref, books) {
  const m = typeof ref === 'string' ? BOOK_REF.exec(ref) : null
  if (!m) return undefined
  const [, slug, n] = m
  const book = books?.[slug]
  const page = book?.pages?.[Number(n) - 1]
  if (!page) return null
  const [w, h] = page
  const fit = (px) => {
    const s = Math.min(1, px / Math.max(w, h))
    return [Math.round(w * s), Math.round(h * s)]
  }
  const base = `/books/${slug}/${book.version}/p${String(n).padStart(3, '0')}`
  return { slug, page: Number(n), read: `${base}-read.webp`, phone: `${base}-phone.webp`, readSize: fit(PX.read), phoneSize: fit(PX.phone) }
}
