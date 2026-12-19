import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { search, suggestions, type Evidence, type Result, type Segment, type SpotDoc, type Strength, type Who } from '#/lib/spotlight'
import { asset, cvUrl, imageProps, mailto, site } from '#/lib/site'
import { titleCase } from '#/lib/title-case'
import { Rich } from '#/components/rich'
import './spotlight.css'

// Recruiter Spotlight (Zafran, 19 Dec 2026): a Mac-style Spotlight panel over the desktop. Type a skill,
// a job requirement or a project; the list on the left gives each result with why it matches, and the
// pane on the right is a short case study made from the project's own fields. On narrow screens the case
// study opens as a second screen with a Back button. The search itself is in src/lib/spotlight.ts.

type Props = {
  initialQuery: string
  iconFor: (doc: SpotDoc) => string | undefined
  onClose: () => void
  onOpenPage: (href: string) => void // the full project or a book, in the page window
  onQuickLook?: (slug: string) => void // the project's small information window
  onOpenCv: () => void // Notes, on its CV tab
  onQueryChange?: (query: string) => void
}

const STRENGTH: Record<Strength, string> = { direct: 'Strongest evidence', team: 'Team work', related: 'Related, not direct evidence' }
const WHO: Record<Who, string> = { me: 'Mine', team: 'Team', context: 'Background' }

function Marked({ segments }: { segments: Segment[] }) {
  return <>{segments.map((s, i) => (s.hit ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>))}</>
}

const Glass = () => (
  <svg className="spot-glass" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <circle cx="8.3" cy="8.3" r="5.9" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M12.7 12.7l4.6 4.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
)

export default function Spotlight({ initialQuery, iconFor, onClose, onOpenPage, onQuickLook, onOpenCv, onQueryChange }: Props) {
  const [query, setQuery] = useState(initialQuery)
  const [active, setActive] = useState(0)
  const [viewing, setViewing] = useState(false) // narrow screens: the case study is showing instead of the list
  const [copied, setCopied] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const listId = useId()
  const result = useMemo(() => search(query), [query])
  const results = result.results
  const current: Result | undefined = results[Math.min(active, results.length - 1)]

  useEffect(() => { input.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { setActive(0); setViewing(false); onQueryChange?.(query.trim()) }, [query]) // eslint-disable-line react-hooks/exhaustive-deps
  // Keep the chosen row in view while moving with the arrow keys.
  useEffect(() => { panel.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [active])

  const narrow = () => !!panel.current && panel.current.offsetWidth < 720
  const open = (r: Result | undefined) => {
    if (!r) return
    if (narrow()) return setViewing(true)
    primary(r)
  }
  const primary = (r: Result) => {
    if (r.doc.kind === 'experience') return onOpenCv()
    if (r.doc.href && r.doc.external) return void window.open(r.doc.href, '_blank', 'noopener,noreferrer')
    if (r.doc.href) return onOpenPage(r.doc.href)
    if (r.doc.project && onQuickLook) onQuickLook(r.doc.project.slug)
  }

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      e.nativeEvent.stopImmediatePropagation()
      if (viewing) { setViewing(false); requestAnimationFrame(() => input.current?.focus()) }
      else onClose()
      return
    }
    // Keep Tab inside the panel while it is open.
    if (e.key === 'Tab' && panel.current) {
      const items = [...panel.current.querySelectorAll<HTMLElement>('input, button:not([disabled]), a[href], [tabindex="0"]')].filter((el) => el.offsetParent !== null)
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
    }
  }
  const onInputKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!results.length) return
      e.preventDefault()
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      open(current)
    }
  }

  const shareLink = () => {
    const url = new URL(asset('/') ?? '/', location.origin)
    if (query.trim()) url.searchParams.set('q', query.trim())
    return url.toString()
  }
  const copy = () => {
    navigator.clipboard?.writeText(shareLink()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500) }, () => {})
  }

  // Results grouped by how strong the evidence is.
  const groups = (['direct', 'team', 'related'] as Strength[]).map((s) => ({ s, items: results.map((r, i) => ({ r, i })).filter(({ r }) => r.strength === s) })).filter((g) => g.items.length)
  const onlyRelated = results.length > 0 && results.every((r) => r.strength === 'related')
  const optionId = (i: number) => `${listId}-o${i}`

  return (
    <div className="spot-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        className={`spot${query.trim() ? ' spot-has-query' : ''}${viewing ? ' spot-viewing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={`Spotlight: search ${site.name}'s experience`}
        onKeyDown={onKey}
      >
        <div className="spot-bar">
          <Glass />
          <input
            ref={input}
            className="spot-input"
            type="text"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={current ? optionId(results.indexOf(current)) : undefined}
            aria-autocomplete="list"
            aria-label="Search skills, experience and projects"
            placeholder="Search skills, experience and projects"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKey}
          />
          {query && (
            <button type="button" className="spot-clear" aria-label="Clear search" onClick={() => { setQuery(''); input.current?.focus() }}>
              {/* The Mac's clear button: a grey circle with a white cross, drawn so it sits exactly centred. */}
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <circle cx="8" cy="8" r="8" fill="currentColor" />
                <path d="M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <button type="button" className="spot-close" onClick={onClose}>Close</button>
        </div>

        {!query.trim() ? (
          <Intro onPick={(s) => setQuery(s)} />
        ) : (
          <div className="spot-body">
            <div className="spot-results" tabIndex={0} role="region" aria-label="Search results">
              <p className="spot-status" role="status">
                {results.length === 0
                  ? `No results for “${result.query}”.`
                  : `${results.length} result${results.length === 1 ? '' : 's'}${result.term ? ` for ${result.term}` : ''}.`}
              </p>
              {(onlyRelated || result.closest) && (
                <p className="spot-note">
                  {result.closest ? <>Nothing matches every word of “{result.query}”. These are the closest matches, word by word.</> : <>No direct evidence of “{result.term ?? result.query}” in the portfolio. These results are related, not proof of the skill.</>}
                </p>
              )}
              {results.length === 0 ? (
                <NoResults query={result.query} onPick={(s) => setQuery(s)} />
              ) : (
                <ul id={listId} className="spot-list" role="listbox" aria-label="Results">
                  {groups.map((g) => (
                    <li key={g.s} role="presentation">
                      <h3 className="spot-group" aria-hidden="true">{STRENGTH[g.s]}</h3>
                      <ul role="group" aria-label={STRENGTH[g.s]}>
                        {g.items.map(({ r, i }) => (
                          <li
                            key={r.doc.id}
                            id={optionId(i)}
                            role="option"
                            aria-selected={r === current}
                            className="spot-row"
                            onPointerMove={() => i !== active && !narrow() && setActive(i)}
                            onClick={() => { setActive(i); if (narrow()) setViewing(true) }}
                            onDoubleClick={() => primary(r)}
                          >
                            <RowIcon src={iconFor(r.doc)} />
                            <span className="spot-row-text">
                              <span className="spot-row-title">{r.doc.title}</span>
                              <Badges doc={r.doc} small />
                              {r.doc.subtitle && <span className="spot-row-sub">{r.doc.subtitle}</span>}
                              <span className="spot-row-reason">{r.reason}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {current && (
              <section className="spot-view" aria-label={`${current.doc.title}: why it matches`} tabIndex={-1}>
                <button type="button" className="spot-back" onClick={() => { setViewing(false); requestAnimationFrame(() => input.current?.focus()) }}>‹ Results</button>
                <Viewer r={current} term={result.term ?? result.query} icon={iconFor(current.doc)} onPrimary={() => primary(current)} onQuickLook={onQuickLook} onOpenPage={onOpenPage} onOpenCv={onOpenCv} />
              </section>
            )}
          </div>
        )}

        <footer className="spot-foot">
          <span className="spot-foot-lead">Shortlisting?</span>
          {cvUrl && <a className="spot-foot-link" href={cvUrl} target="_blank" rel="noopener noreferrer">Download CV</a>}
          <a className="spot-foot-link" href={mailto}>Email me</a>
          {site.linkedin && <a className="spot-foot-link" href={site.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
          {query.trim() && <button type="button" className="spot-foot-link spot-copy" onClick={copy} aria-live="polite">{copied ? 'Link copied' : 'Copy link to this search'}</button>}
          <span className="spot-keys" aria-hidden="true">↑↓ to move · ↵ to open · esc to close</span>
        </footer>
      </div>
    </div>
  )
}

function RowIcon({ src }: { src?: string }) {
  if (!src) return <span className="spot-row-icon" aria-hidden="true" />
  return <img className="spot-row-icon" {...imageProps(src, '40px')} alt="" width="32" height="40" draggable={false} />
}

function Badges({ doc, small }: { doc: SpotDoc; small?: boolean }) {
  return (
    <span className={`spot-badges${small ? ' spot-badges-s' : ''}`}>
      {doc.labels.map((l) => (
        <span key={l} className={`spot-badge${l === 'Proposal' ? ' spot-badge-proposal' : ''}`} title={l === 'Proposal' ? 'A proposal: it was not commissioned or carried out' : undefined}>{l}</span>
      ))}
    </span>
  )
}

function Intro({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="spot-intro">
      <p className="spot-intro-lead">Search my experience for a skill, a job requirement or a project. Each result shows the evidence and says why it matches.</p>
      {suggestions.length > 0 && (
        <>
          <h3 className="spot-group">Try</h3>
          <div className="spot-chips">
            {suggestions.map((s) => <button key={s} type="button" className="spot-chip" onClick={() => onPick(s)}>{s}</button>)}
          </div>
        </>
      )}
      <p className="spot-intro-small">“Mine” marks my own work, “Team” a team's, and “Proposal” work that was proposed but not carried out.</p>
    </div>
  )
}

function NoResults({ query, onPick }: { query: string; onPick: (s: string) => void }) {
  return (
    <div className="spot-empty">
      <p>I couldn't find evidence of “{query}” in this portfolio. It may still be something I can do: email me to ask.</p>
      {suggestions.length > 0 && (
        <>
          <h3 className="spot-group">Or try</h3>
          <div className="spot-chips">
            {suggestions.slice(0, 6).map((s) => <button key={s} type="button" className="spot-chip" onClick={() => onPick(s)}>{s}</button>)}
          </div>
        </>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="spot-section">
      <h4>{title}</h4>
      {children}
    </div>
  )
}

function Why({ evidence, term }: { evidence: Evidence[]; term: string }) {
  return (
    <div className="spot-why">
      <h4>Why this matches “{term}”</h4>
      <ul>
        {evidence.slice(0, 3).map((e, i) => (
          <li key={i} className={e.related ? 'spot-why-related' : undefined}>
            <span className={`spot-who spot-who-${e.who}`}>{WHO[e.who]}</span>
            <span>
              <span className="spot-why-from">{e.label}{e.related ? ', related' : ''}:</span>{' '}
              <q><Marked segments={e.segments} /></q>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

type ViewerProps = { r: Result; term: string; icon?: string; onPrimary: () => void; onQuickLook?: (slug: string) => void; onOpenPage: (href: string) => void; onOpenCv: () => void }

function Viewer({ r, term, icon, onPrimary, onQuickLook, onOpenPage, onOpenCv }: ViewerProps) {
  const { doc } = r
  const head = (
    <header className="spot-view-head">
      {icon && <img {...imageProps(icon, '56px')} alt="" width="44" height="60" draggable={false} />}
      <div>
        <h2>{doc.title}</h2>
        {doc.subtitle && <p>{doc.subtitle}</p>}
        {doc.when && <p className="spot-when">{doc.when}</p>}
        <Badges doc={doc} />
      </div>
    </header>
  )

  if (doc.kind === 'experience' && doc.experience) {
    const e = doc.experience
    return (
      <>
        {head}
        <Why evidence={r.evidence} term={term} />
        {e.note && <Section title="What I did"><p><Rich text={e.note} /></p></Section>}
        <div className="spot-actions">
          <button type="button" className="btn btn-primary" onClick={onOpenCv}>Open my CV in Notes</button>
          {cvUrl && <a className="btn" href={cvUrl} target="_blank" rel="noopener noreferrer">Download CV (PDF)</a>}
        </div>
      </>
    )
  }

  if (doc.kind === 'publication' && doc.publication) {
    const p = doc.publication
    return (
      <>
        {head}
        <Why evidence={r.evidence} term={term} />
        {p.description && <Section title="About it"><p>{p.description}</p></Section>}
        <div className="spot-actions">
          <button type="button" className="btn btn-primary" onClick={onPrimary}>{doc.external ? `Read on ${p.source ?? 'the web'} ↗` : 'Read it in Publications'}</button>
        </div>
      </>
    )
  }

  const p = doc.project!
  const matched = new Set(r.matched)
  const skillHit = (s: string) => [...matched].some((m) => s.toLowerCase().includes(m))
  const results = p.results ?? []
  return (
    <>
      {head}
      <Why evidence={r.evidence} term={term} />
      <Section title="Overview">
        <p><Rich text={p.summary} /></p>
        {p.objective && <p className="spot-objective"><span>Brief:</span> <Rich text={p.objective} /></p>}
      </Section>
      {p.what_i_did && (
        <Section title={doc.team ? 'My contribution' : 'What I did'}>
          <p><Rich text={p.what_i_did} /></p>
        </Section>
      )}
      {doc.team && p.what_team_did && (
        <Section title="What the team did">
          <p><Rich text={p.what_team_did} /></p>
        </Section>
      )}
      {!!p.skills?.length && (
        <Section title="Skills shown">
          <ul className="spot-tags">{p.skills.map((s) => <li key={s} className={skillHit(s) ? 'hit' : undefined}>{titleCase(s)}</li>)}</ul>
        </Section>
      )}
      {!!p.deliverables?.length && (
        <Section title={doc.team ? 'Deliverables (team)' : 'Deliverables'}>
          <ul className="spot-tags">{p.deliverables.map((s) => <li key={s}>{titleCase(s)}</li>)}</ul>
        </Section>
      )}
      {(results.length > 0 || p.outcome_note) && (
        <Section title={doc.team ? 'Results (team)' : 'Results'}>
          {results.length > 0 && (
            <ul className="spot-figures">
              {results.map((f) => <li key={f.label}><strong>{f.figure}</strong> {f.label}</li>)}
            </ul>
          )}
          {p.outcome_note && <p><Rich text={p.outcome_note} /></p>}
        </Section>
      )}
      <div className="spot-actions">
        {doc.href && <button type="button" className="btn btn-primary" onClick={() => onOpenPage(doc.href!)}>Open the full project</button>}
        {p.publication_link && <button type="button" className="btn" onClick={() => onOpenPage(p.publication_link!.url)}>{p.publication_link.label}</button>}
        {onQuickLook && <button type="button" className="btn" onClick={() => onQuickLook(p.slug)}>Quick look</button>}
      </div>
    </>
  )
}
