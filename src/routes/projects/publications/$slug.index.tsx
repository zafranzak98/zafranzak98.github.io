import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import Flipbook from '#/components/flipbook'
import { Rich } from '#/components/rich'
import { bookOf, publicationBySlug, relatedProject } from '#/lib/publications'
import { useTitle } from '#/lib/title'

// One book, read as a flipbook. There is no download: the original PDF never leaves its private storage.
export const Route = createFileRoute('/projects/publications/$slug/')({
  loader: ({ params }) => {
    const pub = publicationBySlug(params.slug)
    const book = pub && bookOf(pub.slug)
    if (!pub || !book) throw notFound()
    return { pub, book }
  },
  component: Reader,
})

function Reader() {
  const { pub, book } = Route.useLoaderData()
  useTitle(pub.title)
  const project = relatedProject(pub)
  return (
    <main id="main" className="pub">
      <header className="pub-head">
        <p className="pub-crumb"><Link to="/projects/publications/">Publications</Link></p>
        <h1 className="c pub-title">{pub.title}{pub.status === 'Draft' && <span className="draft-badge">Draft</span>}</h1>
        <p className="pub-meta">
          {book.pages.length} pages{pub.year ? ` · ${pub.year}` : ''}
          {project && project.page_type === 'Full case study' && <> · From <Link to="/projects/$projectCat/$projectId/" params={{ projectCat: project.category, projectId: project.address }}>{project.title}</Link></>}
        </p>
        {pub.description && <p className="pub-desc"><Rich text={pub.description} /></p>}
        <p className="pub-alt"><Link to="/projects/publications/$slug/text/" params={{ slug: pub.slug }} className="text-link">Read as text</Link> <span>All the words and image descriptions, page by page, for screen readers and easier reading.</span></p>
      </header>
      <Flipbook key={pub.slug} pub={pub} book={book} />
    </main>
  )
}
