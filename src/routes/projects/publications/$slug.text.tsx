import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { asset } from '#/lib/site'
import { bookOf, noteFor, publicationBySlug } from '#/lib/publications'
import { useTitle } from '#/lib/title'

// Read as text: every page of the book as text, with descriptions of its images. The words come from
// the PDF (scripts/publications.mjs); the editor's corrections and image descriptions are used first.
export const Route = createFileRoute('/projects/publications/$slug/text')({
  loader: ({ params }) => {
    const pub = publicationBySlug(params.slug)
    const book = pub && bookOf(pub.slug)
    if (!pub || !book) throw notFound()
    return { pub, book }
  },
  component: TextVersion,
})

type Page = { text: string[] }

function TextVersion() {
  const { pub, book } = Route.useLoaderData()
  useTitle(`${pub.title}: text`)
  const [pages, setPages] = useState<Page[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    fetch(asset(`/books/${pub.slug}/${book.version}/book.json`)!)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((b) => live && setPages(b.pages))
      .catch(() => live && setFailed(true))
    return () => { live = false }
  }, [pub.slug, book.version])

  return (
    <main id="main" className="pub pub-textpage">
      <header className="pub-head">
        <p className="pub-crumb"><Link to="/projects/publications/">Publications</Link> / <Link to="/projects/publications/$slug/" params={{ slug: pub.slug }}>{pub.title}</Link></p>
        <h1 className="c pub-title">{pub.title}: text</h1>
        <p className="pub-desc">The words of each of the {book.pages.length} pages, with descriptions of the images. <Link to="/projects/publications/$slug/" params={{ slug: pub.slug }} className="text-link">Back to the flipbook</Link></p>
      </header>
      {failed && <p role="alert" className="pub-desc">The text could not be loaded. Please refresh the page.</p>}
      {!pages && !failed && <p className="pub-desc" aria-live="polite">Loading the text…</p>}
      {pages && (
        <div className="pub-text">
          {pages.map((pg, i) => {
            const n = i + 1
            const note = noteFor(pub, n)
            const words = note?.text ? note.text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean) : pg.text
            return (
              <section key={n} aria-labelledby={`page-${n}`} className="pub-page">
                <h2 id={`page-${n}`} className="lab">Page {n}</h2>
                {note?.description && <p className="pub-image"><span className="visually-hidden">Image: </span>{note.description}</p>}
                {words.map((t, k) => <p key={k}>{t}</p>)}
                {!words.length && !note?.description && <p className="pub-empty">Image only.</p>}
              </section>
            )
          })}
        </div>
      )}
    </main>
  )
}
