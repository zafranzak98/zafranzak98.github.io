import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { DesktopIcon, WindowInfo } from '#/lib/desktop'
import { PHOTO_ALBUMS, REFERENCE_SECTIONS, desktopSettings, photoProject } from '#/lib/desktop'
import { MOCKUP, bookOf, mockupImage, publications } from '#/lib/publications'
import { PageLink } from '#/components/page-link'
import { Rich, plainText } from '#/components/rich'
import { useFooterWords } from '#/lib/page-words'
import { about, cvFileName, cvUrl, imageProps, mailto, site } from '#/lib/site'

// The contents of each kind of window. The frame (title bar, buttons) is in window-frame.tsx.

// Text from the content may carry the editor's bold and italic marks, so it is drawn with <Rich>.
function Header({ image, title, subtitle, round, contain }: { image?: string; title: string; subtitle?: string; round?: boolean; contain?: boolean }) {
  return (
    <div className="info-head">
      {image && <img className={`info-thumb${round ? ' round' : ''}${contain ? ' contain' : ''}`} {...imageProps(image, '64px')} alt="" />}
      <div>
        <b>{title}</b>
        {subtitle && <span><Rich text={subtitle} /></span>}
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open>
      <summary>{title}</summary>
      {children}
    </details>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="info-row">
      <span>{label}:</span>
      <span>{children}</span>
    </div>
  )
}

function Preview({ images }: { images: { src: string; alt: string }[] }) {
  if (!images.length) return <p className="info-empty">Material to be added.</p>
  return (
    <div className="info-preview">
      {images.map((m, i) => <img key={i} {...imageProps(m.src, '544px')} alt={m.alt} loading="lazy" decoding="async" />)}
    </div>
  )
}

export function ProjectBody({ icon, image, info, replace }: { icon: DesktopIcon; image: string; info: WindowInfo; replace?: boolean }) {
  return (
    <>
      <Header image={image} title={info.title} subtitle={info.subtitle} contain={icon.kind !== 'project'} />
      <p className="info-summary"><Rich text={info.summary} /></p>
      <Section title="Details:">
        <Row label="Type"><Rich text={info.type} /></Row>
        {info.rows.map((r) => <Row key={r.label} label={r.label}><Rich text={r.value} /></Row>)}
        {info.caseStudyHref && (
          <Row label="Case study">
            <PageLink to={info.caseStudyHref} replace={replace} className="info-link">Open the full project</PageLink>
          </Row>
        )}
      </Section>
      <Section title="Preview:">
        <Preview images={info.preview} />
      </Section>
    </>
  )
}

// "I can do..." lists only what the content already says: the areas of focus from Site settings.
const canDo = site.areas_of_focus.map((a) => a.label)
const education = about.education ?? []
const experience = about.experience ?? []
const isPlaceholder = (text?: string) => !text || text.trim().startsWith('[')

type NotesTab = 'about' | 'cv' | 'interests'

export function NotesBody({ start }: { start: NotesTab }) {
  const [tab, setTab] = useState<NotesTab>(start)
  const { interests } = desktopSettings()
  const tabs: { key: NotesTab; label: string; count: number }[] = [
    { key: 'about', label: 'About me', count: canDo.length },
    { key: 'cv', label: 'CV', count: education.length + experience.length },
    { key: 'interests', label: 'Interests', count: interests.length },
  ]
  return (
    <div className="notes">
      <div className="notes-tabs" role="tablist" aria-label="Notes">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'on' : undefined} onClick={() => setTab(t.key)}>
            {t.label}
            <span aria-hidden="true">{t.count}</span>
          </button>
        ))}
      </div>
      <div className="notes-page" role="tabpanel" aria-label={tabs.find((t) => t.key === tab)!.label}>
        {tab === 'about' && (
          <>
            <p><Rich text={about.intro} /></p>
            {!isPlaceholder(about.intro_more) && <p><Rich text={about.intro_more} /></p>}
            <p><Rich text={site.home_intro} /></p>
            {canDo.length > 0 && (
              <>
                <p className="notes-lead">I can do...</p>
                <ul className="dot-list">{canDo.map((s) => <li key={s}>{s}</li>)}</ul>
              </>
            )}
            {!!about.languages?.length && (
              <>
                <p className="notes-lead">Languages</p>
                <ul className="dot-list">{about.languages.map((l) => <li key={l}>{l}</li>)}</ul>
              </>
            )}
          </>
        )}
        {tab === 'cv' && (
          <>
            {education.length > 0 && (
              <>
                <p className="notes-lead">Education</p>
                <ul className="dot-list">
                  {education.map((e, i) => (
                    <li key={i}>
                      <b>{[e.qualification, e.course].filter(Boolean).join(' ')}</b>
                      {[e.institution, e.years].filter(Boolean).map((t) => `, ${t}`).join('')}
                      {e.result && `. ${e.result}`}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {experience.length > 0 && (
              <>
                <p className="notes-lead">Experience</p>
                <ul className="dot-list">
                  {experience.map((e, i) => (
                    <li key={i}>
                      <b>{e.role}</b>
                      {[e.organisation, e.years].filter(Boolean).map((t) => `, ${t}`).join('')}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {cvUrl && (
              <p><a className="info-link" href={cvUrl} download={cvFileName}>Download CV (PDF)</a></p>
            )}
          </>
        )}
        {tab === 'interests' && <ul className="dot-list">{interests.map((s) => <li key={s}>{s}</li>)}</ul>}
      </div>
    </div>
  )
}

// Photos (Zafran, 6 Dec 17:54): an archive of visual material from Zafran's work, laid out like the Mac
// Photos app. A sidebar lists the albums that have photos; the grid shows square thumbnails; a photo opens
// large inside the window, never cropped, with its title, year and project. Order is the editor's order.
export function PhotosBody() {
  const { photos } = desktopSettings()
  const albums = PHOTO_ALBUMS.filter((a) => photos.some((p) => (p.album ?? 'Other creative work') === a))
  const [album, setAlbum] = useState<string>('All photos')
  const [open, setOpen] = useState<number | null>(null) // index in the shown list
  const shown = album === 'All photos' ? photos : photos.filter((p) => (p.album ?? 'Other creative work') === album)
  const lastThumb = useRef<number | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Back to the grid: focus returns to the photo that was open.
    if (open === null && lastThumb.current !== null) {
      grid.current?.querySelectorAll<HTMLButtonElement>('.photos-thumb')[lastThumb.current]?.focus()
      lastThumb.current = null
    }
  }, [open])

  if (!photos.length) return <p className="info-empty photos-empty">Photos will appear here.</p>

  const photo = open !== null ? shown[open] : undefined
  const project = photo && photoProject(photo.project)
  const step = (d: number) => setOpen((i) => (i === null ? i : (i + d + shown.length) % shown.length))

  return (
    <div className="photos-app">
      <nav className="photos-side" aria-label="Albums">
        <p className="photos-side-heading">Library</p>
        {['All photos', ...albums].map((a) => {
          const count = a === 'All photos' ? photos.length : photos.filter((p) => (p.album ?? 'Other creative work') === a).length
          return (
            <button key={a} type="button" className="photos-album" aria-pressed={album === a} onClick={() => { setAlbum(a); setOpen(null) }}>
              <span>{a}</span><span className="photos-count">{count}</span>
            </button>
          )
        })}
      </nav>
      <div className="photos-main">
        {photo ? (
          <div
            className="photos-viewer"
            role="group"
            aria-label={`Photo ${open! + 1} of ${shown.length}`}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
              if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
            }}
          >
            <div className="photos-viewer-bar">
              <button type="button" className="btn" autoFocus onClick={() => setOpen(null)}>‹ {album}</button>
              <span className="photos-viewer-count" aria-hidden="true">{open! + 1} of {shown.length}</span>
              {shown.length > 1 && (
                <span className="photos-viewer-steps">
                  <button type="button" className="btn" aria-label="Previous photo" onClick={() => step(-1)}>‹</button>
                  <button type="button" className="btn" aria-label="Next photo" onClick={() => step(1)}>›</button>
                </span>
              )}
            </div>
            <figure className="photos-large">
              <img {...imageProps(photo.image, '(max-width: 599px) 100vw, 900px')} alt={photo.alt} decoding="async" />
              <figcaption>
                {photo.title && <b><Rich text={photo.title} /></b>}
                <span>{[photo.album ?? 'Other creative work', photo.year].filter(Boolean).join(' · ')}</span>
                {photo.credit && <span>{photo.credit}</span>}
                {project && <PageLink to={project.href} className="info-link">Open the project: {plainText(project.title)}</PageLink>}
              </figcaption>
            </figure>
          </div>
        ) : (
          <>
            <h3 className="photos-heading">{album}</h3>
            <div className="photos-grid" ref={grid}>
              {shown.map((p, i) => (
                <button
                  key={`${album}-${i}`}
                  type="button"
                  className="photos-thumb"
                  aria-label={`${p.title ? plainText(p.title) + ': ' : ''}${p.alt}`}
                  onClick={() => { lastThumb.current = i; setOpen(i) }}
                >
                  <img {...imageProps(p.image, '(max-width: 599px) 33vw, 180px')} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

const handle = (url?: string) => (url ? '@' + url.replace(/\/+$/, '').split('/').pop() : '')

// Contacts window, laid out like the Mac Contacts app (Zafran's mock-up, 6 December): a narrow
// sidebar with the one contact, and a card with initial, name, a descriptor line and three rows.
// Brand icon images are optional slots in content/desktop.yml; without them, simple drawn icons show.
export function ContactBody() {
  const words = useFooterWords()
  const { contact } = desktopSettings()
  const first = site.name.split(' ')[0]
  const rows = [
    { key: 'email', label: 'Email', value: site.email || 'Email address to be added', href: site.email ? mailto : undefined, icon: contact.emailIcon },
    { key: 'instagram', label: 'Instagram', value: site.instagram ? handle(site.instagram) : 'Instagram to be added', href: site.instagram, icon: contact.instagramIcon },
    { key: 'linkedin', label: 'LinkedIn', value: site.linkedin ? site.name : 'LinkedIn to be added', href: site.linkedin, icon: contact.linkedinIcon },
  ]
  return (
    <div className="contacts">
      <aside className="contacts-side">
        <p className="contacts-heading">Contacts</p>
        <p className="contacts-person"><PersonGlyph />{first}</p>
        <p className="contacts-credit">
          © {new Date().getFullYear()} {words.credit}
          {site.credit_name && (
            <>
              {' '}Original website development by{' '}
              <a href={site.credit_url} target="_blank" rel="noopener noreferrer">{site.credit_name}</a>
            </>
          )}
        </p>
      </aside>
      <div className="contacts-card">
        {/* The photo from Site settings > Contacts assets, cropped to the circle; until one is
            uploaded, the first letter of the name. alt is empty: the name is right beside it. */}
        {contact.photo ? (
          <div className="contacts-avatar contacts-avatar-photo">
            <img {...imageProps(contact.photo, '108px')} alt="" width="54" height="54" decoding="async" />
          </div>
        ) : (
          <div className="contacts-avatar" aria-hidden="true">{site.name.charAt(0)}</div>
        )}
        <p className="contacts-name">{site.name}</p>
        {contact.descriptor && <p className="contacts-descriptor">{contact.descriptor}</p>}
        <ul className="contacts-rows">
          {rows.map((row) => {
            const inner = (
              <>
                <span className={row.icon ? 'contacts-icon contacts-icon-image' : `contacts-icon contacts-icon-${row.key}`} aria-hidden="true">
                  {row.icon ? <img {...imageProps(row.icon, '32px')} alt="" width="32" height="32" /> : <ContactGlyph kind={row.key} />}
                </span>
                <span className="contacts-text">
                  <span className="contacts-label">{row.label}</span>
                  <span className="contacts-value">{row.value}</span>
                </span>
                {row.href && <ExternalGlyph />}
              </>
            )
            return (
              <li key={row.key}>
                {row.href ? (
                  <a className="contacts-row" href={row.href} {...(row.key === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })} aria-label={`${row.label}: ${row.value}${row.key === 'email' ? '' : ' (opens in a new tab)'}`}>
                    {inner}
                  </a>
                ) : (
                  <div className="contacts-row contacts-row-missing">{inner}</div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function PersonGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <circle cx="8" cy="5" r="3" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M2.5 14.5c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}
function ExternalGlyph() {
  return (
    <svg className="contacts-external" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M9.5 2.5h4v4M13.5 2.5 8 8M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
// Simple drawn icons used until official brand icons are added as images.
function ContactGlyph({ kind }: { kind: string }) {
  if (kind === 'email')
    return (
      <svg viewBox="0 0 24 24" width="22" height="22">
        <rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M3.5 7l8.5 6 8.5-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    )
  if (kind === 'instagram')
    return (
      <svg viewBox="0 0 24 24" width="22" height="22">
        <path d="M4 8.5a2 2 0 0 1 2-2h2l1.4-2h5.2l1.4 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="12" cy="12.5" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    )
  return (
    <svg viewBox="0 0 24 24" width="22" height="22">
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

// Publications (Zafran, 6 Dec 17:54): the books, each shown by its real cover, opening its flipbook. A book
// appears only once its pages have been made from its PDF (scripts/publications.mjs); there are no stand-ins.
export function PublicationsBody() {
  const books = publications.filter((p) => p.kind === 'Book')
  const articles = publications.filter((p) => p.kind === 'Article link')
  return (
    <>
      {/* No folder icon in the window (Zafran, 6 Dec 2026): the title and book count only. */}
      <Header title="Publications" subtitle={books.length ? `${books.length} ${books.length === 1 ? 'book' : 'books'}` : undefined} contain />
      {books.length > 0 && (
        <ul className="pubs-shelf">
          {books.map((p) => {
            const book = bookOf(p.slug)!
            return (
              <li key={p.slug}>
                <PageLink to={`/publications/${p.slug}/`} className="pubs-shelf-book">
                  {/* The cover on Zafran's magazine mock-up (9 Dec 2026), four to a row. */}
                  <img src={mockupImage(p.slug, book)} width={MOCKUP.width} height={MOCKUP.height} alt="" loading="lazy" decoding="async" />
                  <span className="pubs-shelf-title">{p.title}</span>
                  <span className="pubs-shelf-meta">{book.pages.length} pages{p.year ? ` · ${p.year}` : ''}</span>
                </PageLink>
                {/* An article about this book (Zafran, 9 Dec 2026, 12:46): a plain-text link directly under the book. */}
                {articles.filter((a) => a.project && a.project === p.project).map((a) => (
                  <a key={a.slug} className="info-link pubs-shelf-article" href={a.url} target="_blank" rel="noopener noreferrer">
                    Read {a.source ? `${a.source} ` : 'the '}Article<span className="visually-hidden"> (opens in a new tab)</span> <span aria-hidden="true">↗</span>
                  </a>
                ))}
              </li>
            )
          })}
        </ul>
      )}
      {/* Articles with no book of their own (Zafran, 9 Dec 2026): one plain-text row each beneath the shelf. */}
      {articles.filter((a) => !books.some((b) => b.project && b.project === a.project)).length > 0 && (
        <ul className="pubs-articles-rows" aria-label="Articles">
          {articles.filter((a) => !books.some((b) => b.project && b.project === a.project)).map((p) => (
            <li key={p.slug} className="pubs-article-row">
              <span className="pubs-shelf-title">{p.title}</span>
              <a className="info-link" href={p.url} target="_blank" rel="noopener noreferrer">
                Read {p.source ? `${p.source} ` : 'the '}Article<span className="visually-hidden"> (opens in a new tab)</span> <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="window-buttons">
        <PageLink to="/publications/" className={`btn${books.length ? '' : ' btn-primary'}`}>Open Publications</PageLink>
      </div>
    </>
  )
}

// All projects: a light Finder-style list (Zafran, 9 Dec 2026). A sidebar filters by category or year,
// the toolbar has the search field, the rows keep the existing Name / Kind / Date list with a small cover
// thumbnail, and the status bar counts what is shown. Phones get the filters as chips above the list.
const yearOf = (info: WindowInfo) => info.rows.find((r) => r.label === 'When')?.value.match(/\b(19|20)\d{2}\b/g)?.pop()
export function AllProjectsBody({ icons, onOpen }: { icons: DesktopIcon[]; onOpen: (icon: DesktopIcon, opener: HTMLElement) => void }) {
  const [filter, setFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const categories = [...new Set(icons.map((i) => plainText(i.window!.type.split(' > ')[0])))]
  const years = [...new Set(icons.map((i) => yearOf(i.window!)).filter((y): y is string => !!y))].sort().reverse()
  const q = query.trim().toLowerCase()
  const shown = icons.filter((icon) => {
    const info = icon.window!
    const category = plainText(info.type.split(' > ')[0])
    if (filter.startsWith('cat:') && category !== filter.slice(4)) return false
    if (filter.startsWith('year:') && yearOf(info) !== filter.slice(5)) return false
    if (!q) return true
    return [info.title, info.type, info.summary ?? '', ...info.rows.map((r) => r.value)].some((t) => plainText(t).toLowerCase().includes(q))
  })
  const heading = filter === 'all' ? 'All projects' : filter.slice(filter.indexOf(':') + 1)
  const side = (key: string, label: string) => (
    <li key={key}>
      <button type="button" className={`finder-item${filter === key ? ' on' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
    </li>
  )
  return (
    <div className="finder">
      <nav className="finder-side" aria-label="Filter projects">
        <h3>Favourites</h3>
        <ul>{side('all', 'All projects')}</ul>
        <h3>Categories</h3>
        <ul>{categories.map((c) => side(`cat:${c}`, c))}</ul>
        {years.length > 0 && <>
          <h3>Years</h3>
          <ul>{years.map((y) => side(`year:${y}`, y))}</ul>
        </>}
      </nav>
      <div className="finder-main">
        <div className="finder-bar">
          <span className="finder-nav" aria-hidden="true"><span>‹</span><span>›</span></span>
          <h2 className="finder-title">{heading}</h2>
          <label className="finder-search">
            <span className="visually-hidden">Search projects</span>
            <input type="search" value={query} placeholder="Search" onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
        <div className="list">
          <div className="list-head" aria-hidden="true">
            <span />
            <span>Name</span>
            <span>Kind</span>
            <span>Date</span>
          </div>
          <ul>
            {shown.map((icon) => {
              const info = icon.window!
              return (
                <li key={icon.id}>
                  <button type="button" className="list-row" onClick={(e) => onOpen(icon, e.currentTarget)}>
                    <img {...imageProps(icon.kind === 'document' ? desktopSettings().documentIcon : icon.image, '40px')} alt="" loading="lazy" />
                    <span><Rich text={info.title} /></span>
                    <span><Rich text={info.type.split(' > ')[0]} /></span>
                    <span><Rich text={info.rows.find((r) => r.label === 'When')?.value ?? ''} /></span>
                  </button>
                </li>
              )
            })}
          </ul>
          {shown.length === 0 && <p className="finder-empty">No projects match.</p>}
        </div>
        <p className="finder-status" aria-live="polite">{shown.length} {shown.length === 1 ? 'project' : 'projects'}</p>
      </div>
    </div>
  )
}

export function ErrorBody({ icon, onClose }: { icon?: string; onClose: () => void }) {
  const { error } = desktopSettings()
  return (
    <div className="error-dialog">
      {icon && <img {...imageProps(icon, '64px')} alt="" />}
      <p>{error.text}</p>
      <button type="button" className="btn btn-primary" onClick={onClose}>{error.button}</button>
    </div>
  )
}

// The Bin of References & Ideas (Zafran, 6 Dec 2026): other people's work that inspires Zafran, in six
// sections (Music, Fashion, Photography, Design, Culture, Other), each with its own types. Kept apart from
// Photos (his own work): a Finder-style window with the sections in a sidebar and, in the main area, one
// editorial section per category. A reference opens in a Quick Look-style view: large image, who made it,
// the note, and a link to the source. Everything comes from the website editor (content/desktop.yml).
const sectionId = (name: string) => `refs-${name.toLowerCase()}`
const splitType = (type: string) => {
  const i = type.indexOf(': ')
  return { section: type.slice(0, i), type: type.slice(i + 2) }
}

export function ReferencesBody() {
  const { references } = desktopSettings()
  const [open, setOpen] = useState<number | null>(null) // index in `references`
  const main = useRef<HTMLDivElement>(null)
  const lastCard = useRef<number | null>(null)
  useEffect(() => {
    // Back to the sections: focus returns to the reference that was open.
    if (open === null && lastCard.current !== null) {
      main.current?.querySelector<HTMLButtonElement>(`[data-ref="${lastCard.current}"]`)?.focus()
      lastCard.current = null
    }
  }, [open])

  const inSection = (name: string) => references.map((r, i) => ({ r, i })).filter(({ r }) => splitType(r.type).section === name)

  if (open !== null && references[open]) {
    const ref = references[open]
    const { section, type } = splitType(ref.type)
    const siblings = inSection(section).map(({ i }) => i)
    const at = siblings.indexOf(open)
    const step = (d: number) => setOpen(siblings[(at + d + siblings.length) % siblings.length])
    return (
      <div
        className="refs-look"
        role="group"
        aria-label={`${ref.title}, ${at + 1} of ${siblings.length} in ${section}`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); setOpen(null) } // back to the sections, not closing the window
          else if (e.key === 'ArrowRight' && siblings.length > 1) { e.preventDefault(); step(1) }
          else if (e.key === 'ArrowLeft' && siblings.length > 1) { e.preventDefault(); step(-1) }
        }}
      >
        <div className="refs-look-bar">
          <button type="button" className="refs-back" onClick={() => setOpen(null)} autoFocus>
            <span aria-hidden="true">‹</span> {section}
          </button>
          {siblings.length > 1 && (
            <span className="refs-look-steps">
              <button type="button" onClick={() => step(-1)} aria-label="Previous reference">‹</button>
              <span>{at + 1} of {siblings.length}</span>
              <button type="button" onClick={() => step(1)} aria-label="Next reference">›</button>
            </span>
          )}
        </div>
        <div className="refs-look-body">
          <div className="refs-look-image">
            <img {...imageProps(ref.image, '(max-width: 599px) 100vw, 560px')} alt={ref.alt} />
          </div>
          <div className="refs-look-info">
            <p className="refs-kicker">{section} · {type}</p>
            <h3>{ref.title}</h3>
            <p className="refs-by">{ref.by}{ref.year ? `, ${ref.year}` : ''}</p>
            {ref.note && <p className="refs-note">{ref.note}</p>}
            {ref.link && (
              <a className="info-link" href={ref.link} target="_blank" rel="noopener noreferrer">
                View the source<span className="visually-hidden"> (opens in a new tab)</span> <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        </div>
      </div>
    )
  }

  const go = (name: string) => main.current?.querySelector(`#${sectionId(name)}`)?.scrollIntoView({ block: 'start' })
  return (
    <div className="refs-app">
      <nav className="refs-side" aria-label="Sections">
        <p className="refs-side-heading">Bin</p>
        {REFERENCE_SECTIONS.map((s) => (
          <button key={s.name} type="button" className="refs-side-item" onClick={() => go(s.name)}>
            <span>{s.name}</span><span className="refs-count">{inSection(s.name).length || ''}</span>
          </button>
        ))}
      </nav>
      <div className="refs-main" ref={main} tabIndex={0} role="region" aria-label="References and ideas">
        {REFERENCE_SECTIONS.map((s, n) => {
          const items = inSection(s.name)
          return (
            <section key={s.name} id={sectionId(s.name)} className="refs-section" aria-labelledby={`${sectionId(s.name)}-h`}>
              <header className="refs-section-head">
                <span className="refs-num">{String(n + 1).padStart(2, '0')}</span>
                <h3 id={`${sectionId(s.name)}-h`}>{s.name}</h3>
                <p>{s.types.join(' · ')}</p>
              </header>
              {items.length ? (
                s.types.map((t) => {
                  const ofType = items.filter(({ r }) => splitType(r.type).type === t)
                  if (!ofType.length) return null
                  return (
                    <div key={t} className="refs-group">
                      <h4>{t}</h4>
                      <ul className="refs-grid">
                        {ofType.map(({ r, i }) => (
                          <li key={i}>
                            <button type="button" className="refs-card" data-ref={i} onClick={() => { lastCard.current = i; setOpen(i) }}>
                              <span className="refs-card-image"><img {...imageProps(r.image, '(max-width: 599px) 45vw, 180px')} alt="" loading="lazy" decoding="async" /></span>
                              <span className="refs-card-title">{r.title}</span>
                              <span className="refs-card-by">{r.by}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })
              ) : (
                <p className="refs-none">Nothing in {s.name} yet.</p>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

export function HelpBody() {
  return (
    <ul className="help-list">
      <li>Click an icon to open its window. Each project has one.</li>
      <li>Drag a window by its title bar. On a computer, drag its bottom right corner to resize it.</li>
      <li>The red button closes a window, amber hides it in the Dock, green makes it fill the screen. Escape closes the front window.</li>
      <li>The Dock at the bottom opens About, CV, Photos, Publications and Contact.</li>
      <li>Prefer a list? Open All projects from the Dock or the File menu.</li>
      <li>The weather in the menu bar is from <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a>.</li>
    </ul>
  )
}
