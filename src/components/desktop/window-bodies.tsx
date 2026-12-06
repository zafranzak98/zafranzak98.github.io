import { useState, type ReactNode } from 'react'
import type { DesktopIcon, WindowInfo } from '#/lib/desktop'
import { desktopSettings } from '#/lib/desktop'
import { PageLink } from '#/components/page-link'
import { Rich } from '#/components/rich'
import { useFooterWords } from '#/lib/page-words'
import { about, asset, cvFileName, cvUrl, mailto, site } from '#/lib/site'

// The contents of each kind of window. The frame (title bar, buttons) is in window-frame.tsx.

// Text from the content may carry the editor's bold and italic marks, so it is drawn with <Rich>.
function Header({ image, title, subtitle, round, contain }: { image?: string; title: string; subtitle?: string; round?: boolean; contain?: boolean }) {
  return (
    <div className="info-head">
      {image && <img className={`info-thumb${round ? ' round' : ''}${contain ? ' contain' : ''}`} src={asset(image)} alt="" />}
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
      {images.map((m, i) => <img key={i} src={asset(m.src)} alt={m.alt} loading="lazy" decoding="async" />)}
    </div>
  )
}

export function ProjectBody({ icon, image, info }: { icon: DesktopIcon; image: string; info: WindowInfo }) {
  return (
    <>
      <Header image={image} title={info.title} subtitle={info.subtitle} contain={icon.kind !== 'project'} />
      <p className="info-summary"><Rich text={info.summary} /></p>
      <Section title="Details:">
        <Row label="Type"><Rich text={info.type} /></Row>
        {info.rows.map((r) => <Row key={r.label} label={r.label}><Rich text={r.value} /></Row>)}
        {info.caseStudyHref && (
          <Row label="Case study">
            <PageLink to={info.caseStudyHref} className="info-link">Open the full project</PageLink>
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

export function PhotosBody({ icon }: { icon?: string }) {
  const { photos } = desktopSettings()
  return (
    <>
      <Header image={icon} title="Photos" contain />
      {photos.length ? (
        <div className="photos">
          {photos.map((p, i) => (
            <figure key={i}>
              <img src={asset(p.image)} alt={p.alt} loading="lazy" decoding="async" />
              {p.credit && <figcaption>{p.credit}</figcaption>}
            </figure>
          ))}
        </div>
      ) : (
        <p className="info-empty">Photos will appear here.</p>
      )}
    </>
  )
}

const handle = (url?: string) => (url ? '@' + url.replace(/\/+$/, '').split('/').pop() : '')
const shortUrl = (url?: string) => (url ? url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '') : '')

export function ContactBody() {
  const [copied, setCopied] = useState(false)
  const words = useFooterWords()
  const place = about.portrait_caption || site.clock?.city
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <>
      <Header image={about.portrait?.image} title={site.name} subtitle={site.availability} round />
      <Section title="Details:">
        <Row label="Email"><a href={mailto}>{site.email}</a></Row>
        {site.instagram && <Row label="Instagram"><a href={site.instagram} target="_blank" rel="noreferrer">{handle(site.instagram)}</a></Row>}
        {site.linkedin && <Row label="LinkedIn"><a href={site.linkedin} target="_blank" rel="noreferrer">{shortUrl(site.linkedin)}</a></Row>}
        {place && <Row label="Based in">{place}</Row>}
      </Section>
      <div className="window-buttons">
        <a className="btn btn-primary" href={mailto}>Write an email</a>
        <button type="button" className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy address'}</button>
        <span className="visually-hidden" aria-live="polite">{copied ? 'Email address copied' : ''}</span>
      </div>
      <p className="window-credit">
        © {new Date().getFullYear()} {words.credit}
        {site.credit_name && (
          <>
            {' '}Original website development by{' '}
            <a href={site.credit_url} target="_blank" rel="noreferrer">{site.credit_name}</a>
          </>
        )}
      </p>
    </>
  )
}

export function PublicationsBody({ icon }: { icon?: string }) {
  return (
    <>
      <Header image={icon} title="Publications" contain />
      <div className="window-buttons">
        <PageLink to="/publications/" className="btn btn-primary">Open Publications</PageLink>
      </div>
    </>
  )
}

export function AllProjectsBody({ icons, onOpen }: { icons: DesktopIcon[]; onOpen: (icon: DesktopIcon, opener: HTMLElement) => void }) {
  return (
    <div className="list">
      <div className="list-head" aria-hidden="true">
        <span />
        <span>Name</span>
        <span>Kind</span>
        <span>Date</span>
      </div>
      <ul>
        {icons.map((icon) => {
          const info = icon.window!
          return (
            <li key={icon.id}>
              <button type="button" className="list-row" onClick={(e) => onOpen(icon, e.currentTarget)}>
                <img src={asset(icon.kind === 'document' ? desktopSettings().documentIcon : icon.image)} alt="" loading="lazy" />
                <span><Rich text={info.title} /></span>
                <span><Rich text={info.type.split(' > ')[0]} /></span>
                <span><Rich text={info.rows.find((r) => r.label === 'When')?.value ?? ''} /></span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ErrorBody({ icon, onClose }: { icon?: string; onClose: () => void }) {
  const { error } = desktopSettings()
  return (
    <div className="error-dialog">
      {icon && <img src={asset(icon)} alt="" />}
      <p>{error.text}</p>
      <button type="button" className="btn btn-primary" onClick={onClose}>{error.button}</button>
    </div>
  )
}

// The Bin: a Finder-style view of pretend files (names only, nothing to open or download), an Empty
// button, and a simple empty state afterwards.
export function BinBody({ empty, onEmpty }: { empty: boolean; onEmpty: () => void }) {
  const { binItems, binText } = desktopSettings()
  return (
    <div className="bin">
      <div className="bin-bar">
        <span>{empty ? 'No items' : `${binItems.length} items`}</span>
        <button type="button" className="bin-empty-button" disabled={empty} onClick={onEmpty}>
          Empty
        </button>
      </div>
      {empty ? (
        <p className="bin-empty">{binText}</p>
      ) : (
        <ul className="bin-files" aria-label="Files in the Bin (decorative, nothing to open)">
          {binItems.map((name) => (
            <li key={name} className="bin-file">
              <FileIcon name={name} />
              <span>{name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Generic file icons drawn for this site: a folder for names without an extension, otherwise a page
// with a coloured badge showing the extension.
const BADGE: Record<string, string> = { pdf: '#e2483d', zip: '#8e8e93', jpg: '#2fa86b', png: '#2fa86b', txt: '#6e6e73', fig: '#a259ff', docx: '#2f6fde' }
function FileIcon({ name }: { name: string }) {
  const ext = /\.([a-z0-9]{2,4})$/i.exec(name)?.[1]?.toLowerCase()
  if (!ext)
    return (
      <svg className="bin-icon" viewBox="0 0 72 58" aria-hidden="true">
        <path d="M3 8a4 4 0 0 1 4-4h18l5 5h35a4 4 0 0 1 4 4v38a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="#4a9be8" />
        <path d="M3 17a4 4 0 0 1 4-4h58a4 4 0 0 1 4 4v34a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="#7cc0f6" />
      </svg>
    )
  return (
    <svg className="bin-icon" viewBox="0 0 48 60" aria-hidden="true">
      <path d="M5 1.5h27l11.5 11.5v45.5H5z" fill="#fff" stroke="#c3c7cd" strokeWidth=".8" />
      <path d="M32 1.5v11.5h11.5z" fill="#e4e7eb" />
      <path d="M11 18h20M11 23h26M11 28h26M11 33h18" stroke="#ccd0d6" strokeWidth="1.5" />
      <rect x="8" y="40" width="32" height="11" rx="2.5" fill={BADGE[ext] ?? '#6e6e73'} />
      <text x="24" y="48.2" textAnchor="middle" fontFamily="Helvetica, Arial, sans-serif" fontWeight="700" fontSize="7.5" fill="#fff">{ext.toUpperCase()}</text>
    </svg>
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
    </ul>
  )
}
