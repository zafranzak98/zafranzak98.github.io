import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { DesktopIcon, Photo, WindowInfo } from '#/lib/desktop'
import { PHOTO_ALBUMS, PHOTO_MONTHS, REFERENCE_SECTIONS, desktopSettings, photoProject } from '#/lib/desktop'
import { PageLink } from '#/components/page-link'
import { Rich, plainText } from '#/components/rich'
import { about, cvFileName, cvUrl, imageProps, mailto, site } from '#/lib/site'
import { BinBoard, binBoard } from './bin-board'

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

// Photos (Zafran, 6 Dec 17:54; layout 10 Dec 09:00): an archive of visual material from Zafran's work,
// laid out exactly like the Mac Photos app. A full-height sidebar holds the traffic lights, Library and the
// albums. The toolbar has the title and date range, zoom − / +, Years · Months · All Photos and Search.
// Years and Months are cover tiles that lead into the next view; All Photos is a grid of equal square
// tiles (Zafran, 10 Dec 09:13). A photo opens large in the window, never cropped.
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const photoAlbum = (p: Photo) => p.album ?? ''
const photoYear = (p: Photo) => (p.year ? String(p.year).trim() : '')
const photoMonth = (p: Photo) => (p.month ? PHOTO_MONTHS.indexOf(p.month as (typeof PHOTO_MONTHS)[number]) : -1)
const photoWhen = (p: Photo) => [photoMonth(p) >= 0 ? PHOTO_MONTHS[photoMonth(p)] : '', photoYear(p)].filter(Boolean).join(' ')

// "Jun – Jul 2022", "2021 – 2022" or "2022", from the photos that carry a date.
function dateRange(list: Photo[]) {
  const dated = list.filter(photoYear)
  if (!dated.length) return ''
  const key = (p: Photo) => Number(photoYear(p)) * 12 + Math.max(0, photoMonth(p))
  const sorted = [...dated].sort((a, b) => key(a) - key(b))
  const a = sorted[0]
  const b = sorted[sorted.length - 1]
  if (photoYear(a) !== photoYear(b)) return `${photoYear(a)} – ${photoYear(b)}`
  if (dated.every((p) => photoMonth(p) >= 0)) return photoMonth(a) === photoMonth(b) ? `${PHOTO_MONTHS[photoMonth(a)]} ${photoYear(a)}` : `${MONTH_SHORT[photoMonth(a)]} – ${MONTH_SHORT[photoMonth(b)]} ${photoYear(a)}`
  return photoYear(a)
}

const PhotosIcon = ({ d }: { d: ReactNode }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)
const ICON_LIBRARY = <><rect x="2.5" y="4.5" width="13" height="11" rx="2" /><path d="M5.5 2.5h11a1.5 1.5 0 0 1 1.5 1.5v9" /><path d="M4.5 13.5 8 10l2.5 2.5L12 11l2.5 2.5" /></>
const ICON_YEAR = <><rect x="3" y="4.5" width="14" height="12" rx="2" /><path d="M3 8.5h14M7 2.5v3M13 2.5v3" /></>
const ICON_SEARCH = <><circle cx="8.5" cy="8.5" r="5" /><path d="m12.5 12.5 4 4" /></>

type View = 'Years' | 'Months' | 'All Photos'

export function PhotosBody() {
  const { photos } = desktopSettings()
  const pinned = [...new Set(photos.map(photoYear).filter(Boolean))].sort() // Pinned: one entry per year (Zafran, 10 Dec 09:02)
  const [album, setAlbum] = useState<string>('Library')
  const [view, setView] = useState<View>('All Photos')
  const [cols, setCols] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 600 ? 3 : 5))
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<number | null>(null) // index in the shown list
  const [jump, setJump] = useState<string | null>(null) // after a Years/Months tile: scroll to this group
  const lastThumb = useRef<number | null>(null)
  const main = useRef<HTMLDivElement>(null)

  const q = query.trim().toLowerCase()
  // `album` is the sidebar choice: Library, a year under Pinned, or an album.
  const inAlbum = album === 'Library' ? photos : pinned.includes(album) ? photos.filter((p) => photoYear(p) === album) : photos.filter((p) => photoAlbum(p) === album)
  const shown = q ? inAlbum.filter((p) => [p.title, p.alt, photoAlbum(p), photoWhen(p), p.credit].some((t) => t && plainText(t).toLowerCase().includes(q))) : inAlbum
  const library = album === 'Library' && !q
  const sub = q ? `${shown.length} ${shown.length === 1 ? 'result' : 'results'}` : !shown.length ? 'No photos yet' : dateRange(shown)

  useEffect(() => {
    // Back to the grid: focus returns to the photo that was open.
    if (open === null && lastThumb.current !== null) {
      main.current?.querySelectorAll<HTMLButtonElement>('.photos-thumb')[lastThumb.current]?.focus()
      lastThumb.current = null
    }
  }, [open])
  useEffect(() => {
    if (!jump) return
    const el = main.current?.querySelector<HTMLElement>(`[data-group="${jump}"]`)
    if (el) { el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }) }
    setJump(null)
  }, [jump, view])

  if (!photos.length) return <p className="info-empty photos-empty">Photos will appear here.</p>

  const photo = open !== null ? shown[open] : undefined
  const project = photo && photoProject(photo.project)
  const step = (d: number) => setOpen((i) => (i === null ? i : (i + d + shown.length) % shown.length))
  const pick = (a: string) => { setAlbum(a); setOpen(null); setQuery(''); setSearching(false); if (a === 'Library') setView('All Photos') }

  // Groups for the Years and Months tiles, oldest first like Photos. Photos without a year come last.
  const group = (by: (p: Photo) => string) => {
    const out: { key: string; items: Photo[]; first: number }[] = []
    shown.forEach((p, i) => {
      const k = by(p)
      const g = out.find((x) => x.key === k)
      if (g) g.items.push(p)
      else out.push({ key: k, items: [p], first: i })
    })
    const rank = (k: string) => { const [y, m] = k.split('-'); return (y ? Number(y) : 1e6) * 13 + (m ? Number(m) : 12) }
    return out.sort((a, b) => rank(a.key) - rank(b.key))
  }
  const years = group(photoYear)
  const months = group((p) => (photoYear(p) ? `${photoYear(p)}${photoMonth(p) >= 0 ? '-' + photoMonth(p) : ''}` : ''))
  const monthLabel = (k: string) => { if (!k) return 'No date'; const [y, m] = k.split('-'); return m === undefined ? `More from ${y}` : `${PHOTO_MONTHS[Number(m)]} ${y}` }
  const groupOfPhoto = (p: Photo) => (photoYear(p) ? `${photoYear(p)}${photoMonth(p) >= 0 ? '-' + photoMonth(p) : ''}` : '')
  const title = album

  const tile = (key: string, label: string, items: Photo[], onOpen: () => void, big?: boolean) => (
    <li key={key || 'none'}>
      <button type="button" className={`photos-tile${big ? ' big' : ''}`} data-group={big ? undefined : key} onClick={onOpen} aria-label={`${label}, ${items.length} ${items.length === 1 ? 'photo' : 'photos'}`}>
        <img {...imageProps(items[0].image, big ? '(max-width: 599px) 100vw, 700px' : '(max-width: 599px) 50vw, 360px')} alt="" loading="lazy" decoding="async" />
        <span className="photos-tile-label"><b>{label}</b><span>{items.length} {items.length === 1 ? 'photo' : 'photos'}</span></span>
      </button>
    </li>
  )

  return (
    <div className="photos-app">
      <nav className="photos-side" aria-label="Photos library">
        <button type="button" className={`photos-side-item${album === 'Library' ? ' on' : ''}`} aria-pressed={album === 'Library'} onClick={() => pick('Library')}>
          <PhotosIcon d={ICON_LIBRARY} /><span>Library</span>
        </button>
        <p className="photos-side-heading">Pinned</p>
        <ul>
          {pinned.map((y) => (
            <li key={y}>
              <button type="button" className={`photos-side-item${album === y ? ' on' : ''}`} aria-pressed={album === y} onClick={() => pick(y)}>
                <PhotosIcon d={ICON_YEAR} /><span>{y}</span><span className="photos-count">{photos.filter((p) => photoYear(p) === y).length}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="photos-side-heading">Albums</p>
        <ul>
          {PHOTO_ALBUMS.map((a) => {
            const items = photos.filter((p) => photoAlbum(p) === a)
            return (
              <li key={a}>
                <button type="button" className={`photos-side-item${album === a ? ' on' : ''}`} aria-pressed={album === a} onClick={() => pick(a)}>
                  {items.length ? <img className="photos-side-thumb" {...imageProps(items[0].image, '28px')} alt="" /> : <span className="photos-side-thumb empty" aria-hidden="true" />}
                  <span>{a}</span><span className="photos-count">{items.length}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
      <div className="photos-main" ref={main}>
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
            <div className="photos-toolbar">
              <button type="button" className="photos-tool photos-back" autoFocus onClick={() => setOpen(null)}>‹ {title}</button>
              {/* Like the Mac Photos single-photo header (Zafran's reference, 10 Dec 09:23): bold place or title, then date · n of total. */}
              <span className="photos-title photos-photo-title"><b>{photo.title ? plainText(photo.title) : photoAlbum(photo) || photoWhen(photo)}</b><span>{[photoWhen(photo), `${open! + 1} of ${shown.length}`].filter(Boolean).join('  ·  ')}</span></span>
              {shown.length > 1 && (
                <span className="photos-tools">
                  <button type="button" className="photos-tool" aria-label="Previous photo" onClick={() => step(-1)}>‹</button>
                  <button type="button" className="photos-tool" aria-label="Next photo" onClick={() => step(1)}>›</button>
                </span>
              )}
            </div>
            <figure className="photos-large">
              <img {...imageProps(photo.image, '(max-width: 599px) 100vw, 900px')} alt={photo.alt} decoding="async" />
              {((photo.title && photoAlbum(photo)) || photo.credit || project) && (
                <figcaption>
                  {photo.title && photoAlbum(photo) && <span>{photoAlbum(photo)}</span>}
                  {photo.credit && <span>{photo.credit}</span>}
                  {project && <PageLink to={project.href} className="info-link">Open the project: {plainText(project.title)}</PageLink>}
                </figcaption>
              )}
            </figure>
          </div>
        ) : (
          <>
            <div className="photos-toolbar">
              <h3 className="photos-title"><b>{title}</b><span>{sub}</span></h3>
              {view === 'All Photos' || !library ? (
                <span className="photos-tools photos-zoom">
                  <button type="button" className="photos-tool" aria-label="Zoom out (smaller photos)" disabled={cols >= 9} onClick={() => setCols(cols + 1)}>−</button>
                  <button type="button" className="photos-tool" aria-label="Zoom in (larger photos)" disabled={cols <= 2} onClick={() => setCols(cols - 1)}>+</button>
                </span>
              ) : <span className="photos-tools photos-zoom" aria-hidden="true" />}
              {library && (
                <span className="photos-views" role="group" aria-label="View">
                  {(['Years', 'Months', 'All Photos'] as View[]).map((v) => (
                    <button key={v} type="button" className="photos-view" aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>
                  ))}
                </span>
              )}
              <span className={`photos-tools photos-find${searching ? ' open' : ''}`}>
                {searching && (
                  <label className="photos-search">
                    <span className="visually-hidden">Search photos</span>
                    <input type="search" placeholder="Search" value={query} autoFocus onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); setSearching(false) } }} />
                  </label>
                )}
                <button type="button" className="photos-tool" aria-label={searching ? 'Close search' : 'Search photos'} aria-expanded={searching} onClick={() => { setSearching(!searching); if (searching) setQuery('') }}>
                  <PhotosIcon d={ICON_SEARCH} />
                </button>
              </span>
            </div>
            {!shown.length && <p className="photos-none">{q ? `No photos match “${query.trim()}”.` : 'Photos added to this album in the editor will appear here.'}</p>}
            {library && view === 'Years' && (
              <ul className="photos-tiles years">{years.map((g) => tile(g.key, g.key || 'No date', g.items, () => { setView('Months'); setJump(months.find((m) => m.key.split('-')[0] === g.key)?.key ?? null) }, true))}</ul>
            )}
            {library && view === 'Months' && (
              <ul className="photos-tiles months">{months.map((g) => tile(g.key, monthLabel(g.key), g.items, () => { setView('All Photos'); lastThumb.current = null; setJump(`p${g.first}`) }))}</ul>
            )}
            {(!library || view === 'All Photos') && (
              <div className="photos-grid" style={{ '--photos-cols': cols } as CSSProperties}>
                {shown.map((p, i) => (
                  <button
                    key={`${album}-${i}`}
                    type="button"
                    className="photos-thumb"
                    data-group={`p${i}`}
                    title={[p.title && plainText(p.title), photoWhen(p)].filter(Boolean).join(' · ') || undefined}
                    aria-label={`${p.title ? plainText(p.title) + ': ' : ''}${p.alt}${groupOfPhoto(p) ? ', ' + photoWhen(p) : ''}`}
                    onClick={() => { lastThumb.current = i; setOpen(i) }}
                  >
                    <img {...imageProps(p.image, `(max-width: 599px) 33vw, ${Math.round(1000 / cols)}px`)} alt="" loading="lazy" decoding="async" />
                  </button>
                ))}
              </div>
            )}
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
        {/* No copyright line (Zafran, 9 Dec 17:40: none anywhere on the site). The developer credit stays if one is set. */}
        {site.credit_name && (
          <p className="contacts-credit">
            Original website development by{' '}
            <a href={site.credit_url} target="_blank" rel="noopener noreferrer">{site.credit_name}</a>
          </p>
        )}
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

// A build that has the investigation board shows it in place of the list (staging from 10 Dec 2026,
// the live website from 11 Dec 2026, both Zafran's decisions). A build without it shows the list.
export function ReferencesBody() {
  return binBoard ? <BinBoard board={binBoard} /> : <ReferencesList />
}

function ReferencesList() {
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
