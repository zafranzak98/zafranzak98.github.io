import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Rich } from '#/components/rich'
import { MOCKUP, bookOf, mockupImage, publications, relatedProject } from '#/lib/publications'
import { desktopSettings } from '#/lib/desktop'
import { categoryName, imageProps, site } from '#/lib/site'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/publications/')({ component: Publications })

// All publications in an Apple Books-style window (Zafran, 9 Dec 2026, 15:45-16:00): a sidebar with Search,
// Library (All, Books, Articles) and Collections (the project categories the publications belong to), his
// Memoji and name at the foot linking to Contacts, and the covers straight on the white page, four to a row.
type Filter = 'all' | 'books' | 'articles' | `cat:${string}`
const ICONS = {
  search: <><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></>,
  all: <path d="M2 3h3v10H2zM6 3h3v10H6zM10.2 3.6l2.9-.8 2.4 9.7-2.9.8z" />,
  book: <path d="M8 4.5C6.8 3.4 5 3 2.5 3v9.5c2.5 0 4.3.4 5.5 1.5 1.2-1.1 3-1.5 5.5-1.5V3C11 3 9.2 3.4 8 4.5zM8 4.5V14" />,
  article: <path d="M4 2h6l3 3v9H4zM10 2v3h3M6 8h4M6 10.5h4" />,
  tag: <><path d="M2.5 2.5h5l6 6-5 5-6-6z" /><circle cx="5.5" cy="5.5" r="1" /></>,
}
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
)

function Publications() {
  useTitle('Publications')
  const books = publications.filter((p) => p.kind === 'Book')
  const articles = publications.filter((p) => p.kind === 'Article link')
  const categoryOf = (slug: string) => {
    const project = relatedProject(publications.find((p) => p.slug === slug)!)
    return project ? categoryName(project.category) : undefined
  }
  const categories = [...new Set(publications.map((p) => categoryOf(p.slug)).filter((c): c is string => !!c))]
  const [filter, setFilter] = useState<Filter>('all')
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const searchBox = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (searching) searchBox.current?.focus()
  }, [searching])
  const q = query.trim().toLowerCase()
  const matches = (p: (typeof publications)[number]) => {
    if (filter === 'books' && p.kind !== 'Book') return false
    if (filter === 'articles' && p.kind !== 'Article link') return false
    if (filter.startsWith('cat:') && categoryOf(p.slug) !== filter.slice(4)) return false
    return !q || [p.title, p.description ?? '', p.source ?? '', String(p.year ?? ''), categoryOf(p.slug) ?? ''].some((t) => t.toLowerCase().includes(q))
  }
  const shownBooks = books.filter(matches)
  // Articles that sit under their book are listed on their own only when the book itself is not shown.
  const shownArticles = articles.filter(matches).filter((a) => !shownBooks.some((b) => b.project && b.project === a.project))
  const heading = filter === 'all' ? 'Publications' : filter === 'books' ? 'Books' : filter === 'articles' ? 'Articles' : filter.slice(4)
  const count = (f: Filter) => publications.filter((p) => (f === 'books' ? p.kind === 'Book' : f === 'articles' ? p.kind === 'Article link' : f === 'all' ? true : categoryOf(p.slug) === f.slice(4))).length
  const item = (f: Filter, icon: keyof typeof ICONS, label: string) => (
    <li key={f}>
      <button type="button" className={`pubs-side-item${filter === f ? ' on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
        <Icon name={icon} /><span>{label}</span><span className="pubs-side-count">{count(f)}</span>
      </button>
    </li>
  )
  const { contact } = desktopSettings()
  const article = (a: (typeof articles)[number]) => (
    <a key={a.slug} href={a.url} target="_blank" rel="noreferrer" className="pubs-article text-link">
      Read {a.source ? `${a.source} ` : 'the '}Article<span className="visually-hidden"> (opens in a new tab)</span> <span aria-hidden="true">↗</span>
    </a>
  )
  return (
    <main id="main" className="listing pubs">
      <nav className="pubs-side" aria-label="Publications">
        <ul className="pubs-side-top">
          <li>
            <button type="button" className={`pubs-side-item${searching ? ' on' : ''}`} aria-expanded={searching} aria-controls="pubs-search" onClick={() => { setSearching(!searching); if (searching) setQuery('') }}>
              <Icon name="search" /><span>Search</span>
            </button>
          </li>
        </ul>
        <label className="pubs-search" id="pubs-search" hidden={!searching}>
          <span className="visually-hidden">Search publications</span>
          <input ref={searchBox} type="search" value={query} placeholder="Search" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <h2 className="pubs-side-heading">Library</h2>
        <ul>
          {item('all', 'all', 'All')}
          {item('books', 'book', 'Books')}
          {articles.length > 0 && item('articles', 'article', 'Articles')}
        </ul>
        {categories.length > 0 && <>
          <h2 className="pubs-side-heading">Collections</h2>
          <ul>{categories.map((c) => item(`cat:${c}`, 'tag', c))}</ul>
        </>}
        <Link to="/contact/" className="pubs-side-me">
          {contact.photo && <img className="pubs-side-avatar" {...imageProps(contact.photo, '68px')} alt="" width="34" height="34" decoding="async" />}
          <span>{site.name}</span>
        </Link>
      </nav>
      <div className="pubs-main">
        <section className="listing-head">
          <h1 className="pubs-heading">{heading}</h1>
          {filter === 'all' && !q && site.publications_intro && <p className="listing-intro"><Rich text={site.publications_intro} /></p>}
        </section>
        {shownBooks.length > 0 && (
          <ul className="pubs-books">
            {shownBooks.map((p) => {
              const book = bookOf(p.slug)!
              return (
                <li key={p.slug} className="pubs-book">
                  <Link to="/publications/$slug/" params={{ slug: p.slug }} className="pubs-cover" tabIndex={-1} aria-hidden="true">
                    <img src={mockupImage(p.slug, book)} width={MOCKUP.width} height={MOCKUP.height} alt="" loading="lazy" decoding="async" />
                  </Link>
                  <div className="pubs-text">
                    <h2 className="pubs-title">
                      <Link to="/publications/$slug/" params={{ slug: p.slug }}>{p.title}</Link>
                      {p.status === 'Draft' && <span className="draft-badge">Draft</span>}
                    </h2>
                    <p className="pubs-meta">{book.pages.length} pages{p.year ? ` · ${p.year}` : ''}</p>
                    {articles.filter((a) => a.project && a.project === p.project).map(article)}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {shownArticles.length > 0 && (
          <section className="pubs-articles" aria-labelledby="pubs-articles">
            <h2 id="pubs-articles" className={`lab${filter === 'articles' ? ' visually-hidden' : ''}`}>Articles</h2>
            {/* Zafran, 9 Dec 2026 16:42: an article with a cover image is a card like a book, with the article's own picture. */}
            <ul className="pubs-books pubs-articles-grid">
              {shownArticles.map((p) => (
                <li key={p.slug} className="pubs-book">
                  {p.cover && (
                    <a href={p.url} target="_blank" rel="noreferrer" className="pubs-cover pubs-cover-article" tabIndex={-1} aria-hidden="true">
                      <img {...imageProps(p.cover, '(max-width: 599px) 50vw, 240px')} alt="" loading="lazy" decoding="async" />
                    </a>
                  )}
                  <div className="pubs-text">
                    <h2 className="pubs-title">
                      <a href={p.url} target="_blank" rel="noreferrer">{p.title}<span className="visually-hidden"> (opens in a new tab)</span></a>
                      {p.status === 'Draft' && <span className="draft-badge">Draft</span>}
                    </h2>
                    <p className="pubs-meta">{[p.source, p.year].filter(Boolean).join(' · ')}</p>
                    {article(p)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {shownBooks.length === 0 && shownArticles.length === 0 && <p className="pubs-empty">Nothing matches.</p>}
      </div>
    </main>
  )
}
