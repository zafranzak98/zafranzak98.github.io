// "Cover artwork" in the website editor (Zafran, 20 Dec 2026). A project cover can be a page of a
// published book, written as book:<publication file name>/<page number> (src/lib/book-image.js).
// The website turns that into the page image when it builds; Sveltia only sees the text, so its
// Image field shows a blank. This field type, added with Sveltia's documented
// CMS.registerFieldType, shows the same page image the website uses, and stores the address the
// build publishes it at (cover.artwork) so the project list can show it as a thumbnail. The cover
// keeps its book: reference; the website never reads cover.artwork.
// The page images and their versions come from /admin/book-pages.json, written by
// scripts/postbuild.mjs from the same book index the website uses.
;(() => {
  const { CMS, html } = window
  const React = globalThis.__SVELTIA_CMS_REACT__
  if (!CMS?.registerFieldType || !html || !React) return
  const REF = /^book:([a-z0-9-]+)\/([1-9]\d*)$/
  let pages
  const loadPages = () =>
    (pages ??= fetch('/admin/book-pages.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({})))

  // What to show for a cover value: an image address, or a short note.
  const describe = (value, data) => {
    const m = typeof value === 'string' ? REF.exec(value.trim()) : null
    if (!m) return { note: value ? 'The uploaded cover is shown in the Image field above.' : 'No cover image yet.' }
    if (!data) return { note: 'Loading the book page…' }
    const [, slug, n] = m
    const book = data.books?.[slug]
    if (!book) return { note: `"${slug}" is not a published book in Publications, so this cover cannot be shown yet.` }
    if (Number(n) > book.pages) return { note: `Page ${n} is not in this book (it has ${book.pages} pages).` }
    return {
      src: `/books/${slug}/${book.version}/p${String(n).padStart(3, '0')}-phone.webp`,
      note: `Page ${n} of the ${book.title || slug} PDF in Publications. The website shows this page as the cover.`,
    }
  }

  // The address the project list uses as this cover's thumbnail. It must match coverArtworkUrl in
  // scripts/postbuild.mjs, which publishes the image there. Empty for an uploaded cover.
  const thumbnailFor = (value, site) => {
    const m = typeof value === 'string' ? REF.exec(value.trim()) : null
    return m ? `${site}/books/${m[1]}/cover-p${m[2]}.webp` : ''
  }

  const coverValue = (entry) => {
    const v = entry?.getIn?.(['data', 'cover', 'image'])
    return typeof v === 'string' ? v : ''
  }

  const useBookData = () => {
    const [data, setData] = React.useState(undefined)
    React.useEffect(() => {
      let live = true
      loadPages().then((d) => live && setData(d))
      return () => {
        live = false
      }
    }, [])
    return data
  }

  const Artwork = ({ cover, data }) => {
    const { src, note } = describe(cover, data)
    return html`<div style="display:flex;gap:16px;align-items:flex-start">
      ${src ? html`<img src=${src} alt="" style="max-width:220px;max-height:220px;border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.12)" />` : null}
      <p style="margin:0;font-size:13px;line-height:1.4;opacity:.75">${note}</p>
    </div>`
  }

  // Shows the artwork and keeps its own value (the thumbnail address) in step with the cover. It
  // only ever writes this field; the cover's book: reference is never touched.
  const Control = ({ entry, value, onChange }) => {
    const data = useBookData()
    const cover = coverValue(entry)
    React.useEffect(() => {
      if (!data?.site) return
      const want = thumbnailFor(cover, data.site)
      if ((value || '') !== want) onChange(want || undefined)
    }, [cover, data, value])
    return html`<${Artwork} cover=${cover} data=${data} />`
  }

  const Preview = ({ entry }) => html`<${Artwork} cover=${coverValue(entry)} data=${useBookData()} />`

  CMS.registerFieldType({
    name: 'book_cover_preview',
    controlComponent: Control,
    previewComponent: Preview,
  })
})()
