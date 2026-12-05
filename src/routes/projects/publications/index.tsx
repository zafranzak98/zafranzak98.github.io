import { Link, createFileRoute } from '@tanstack/react-router'
import CategoryIndex from '#/components/category-index'
import { Rich } from '#/components/rich'
import { bookOf, pageImage, pageSize, publications, relatedProject } from '#/lib/publications'
import { site } from '#/lib/site'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/projects/publications/')({ component: Publications })

// Publications sit inside Projects, as one of its categories.
// All publications: books (read as flipbooks on this site) first, then articles published elsewhere.
function Publications() {
  useTitle('Publications')
  const books = publications.filter((p) => p.kind === 'Book')
  const articles = publications.filter((p) => p.kind === 'Article link')
  return (
    <main id="main" className="listing listing-cat pubs">
      <section className="listing-head">
        <span className="lab cat-count">Category · {publications.length} {publications.length === 1 ? 'publication' : 'publications'}</span>
        <h1 className="c listing-title cat-title">Publications</h1>
        {site.publications_intro && <p className="listing-intro"><Rich text={site.publications_intro} /></p>}
        <CategoryIndex current="publications" />
      </section>
      {books.length > 0 && (
        <ul className="pubs-books">
          {books.map((p) => {
            const book = bookOf(p.slug)!
            const cover = p.cover_page && p.cover_page <= book.pages.length ? p.cover_page : 1
            const size = pageSize(book, cover, 'phone')
            const project = relatedProject(p)
            return (
              <li key={p.slug} className="pubs-book">
                <Link to="/projects/publications/$slug/" params={{ slug: p.slug }} className="pubs-cover" tabIndex={-1} aria-hidden="true">
                  <img src={pageImage(p.slug, book, cover, 'phone')} width={size.width} height={size.height} alt="" loading="lazy" decoding="async" />
                </Link>
                <div className="pubs-text">
                  <h2 className="pubs-title">
                    <Link to="/projects/publications/$slug/" params={{ slug: p.slug }}>{p.title}</Link>
                    {p.status === 'Draft' && <span className="draft-badge">Draft</span>}
                  </h2>
                  <p className="pubs-meta">{book.pages.length} pages{p.year ? ` · ${p.year}` : ''}</p>
                  {p.description && <p className="pubs-desc"><Rich text={p.description} /></p>}
                  {project && project.page_type === 'Full case study' && (
                    <p className="pubs-project">From the project <Link to="/projects/$projectCat/$projectId/" params={{ projectCat: project.category, projectId: project.address }}>{project.title}</Link></p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {articles.length > 0 && (
        <section className="pubs-articles" aria-labelledby="pubs-articles">
          <h2 id="pubs-articles" className="lab">Articles</h2>
          <ul>
            {articles.map((p) => (
              <li key={p.slug}>
                <a href={p.url} target="_blank" rel="noreferrer" className="pubs-article">
                  <span className="pubs-title">{p.title}</span>
                  <span className="pubs-meta">{[p.source, p.year].filter(Boolean).join(' · ')}<span className="visually-hidden"> (opens in a new tab)</span></span>
                </a>
                {p.status === 'Draft' && <span className="draft-badge">Draft</span>}
                {p.description && <p className="pubs-desc"><Rich text={p.description} /></p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
