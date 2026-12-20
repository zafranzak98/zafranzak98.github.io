import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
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

const NARROW = '(max-width: 820px)' // keep in step with spotlight.css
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
  // Touch screens: no row looks selected until the arrow keys are used (or a row is tapped beside the case study).
  const [showSel, setShowSel] = useState(() => !matchMedia('(hover: none)').matches)
  const keyboard = useRef(false) // was the last step taken with the keyboard?
  const results_ = useRef<HTMLDivElement>(null)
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

  // One column (the list, then the case study with a Back button) on phones and tablets in portrait.
  const narrow = () => matchMedia(NARROW).matches
  const view = () => {
    setViewing(true)
    // Move focus to the case study: this also closes a phone's keyboard, which would otherwise cover it.
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('.spot-view')?.focus({ preventScroll: true }))
  }
  const back = () => {
    setViewing(false)
    requestAnimationFrame(() => (keyboard.current ? input.current?.focus() : results_.current?.focus({ preventScroll: true })))
  }
  const open = (r: Result | undefined) => {
    if (!r) return
    if (narrow()) return view()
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
      if (viewing) { keyboard.current = true; back() }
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
      keyboard.current = true
      setShowSel(true)
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      keyboard.current = true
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
        className={`spot${query.trim() ? ' spot-has-query' : ''}${viewing ? ' spot-viewing' : ''}${showSel ? '' : ' spot-nosel'}`}
        role="dialog"
        aria-modal="true"
        aria-label={`Spotlight: search ${site.name}'s experience`}
        onKeyDown={onKey}
        onPointerDown={() => { keyboard.current = false }}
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
            <div ref={results_} className="spot-results" tabIndex={0} role="region" aria-label="Search results">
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
                            onPointerMove={(e) => e.pointerType === 'mouse' && i !== active && !narrow() && setActive(i)}
                            onClick={() => { setActive(i); if (narrow()) view(); else setShowSel(true) }}
                            onDoubleClick={() => primary(r)}
                          >
                            <RowIcon src={iconFor(r.doc)} />
                            <span className="spot-row-text">
                              <span className="spot-row-title">{r.doc.title}</span>
                              <RowMeta doc={r.doc} />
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
                <button type="button" className="spot-back" onClick={back}>‹ Results</button>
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

// A result's second line, like Finder's grey detail text: the role, then what kind of work it was.
// "Proposal" keeps its yellow label so it is never mistaken for work that was carried out.
function RowMeta({ doc }: { doc: SpotDoc }) {
  const plain = doc.labels.filter((l) => l !== 'Proposal')
  const proposal = doc.labels.includes('Proposal')
  const role = useRef<HTMLSpanElement>(null)
  // A long role is shortened by whole words with "…" here rather than by CSS, which leaves a gap
  // between the "…" and the " · " that follows it.
  useLayoutEffect(() => {
    const el = role.current
    const text = doc.subtitle
    if (!el || !text) return
    el.textContent = text
    if (el.scrollWidth <= el.clientWidth) return
    const words = text.split(' ')
    let n = words.length - 1
    while (n >= 1) {
      el.textContent = words.slice(0, n).join(' ').replace(/[\s,;:&·-]+$/, '') + '…'
      if (el.scrollWidth <= el.clientWidth) break
      n--
    }
  }, [doc.subtitle])
  return (
    <span className="spot-row-meta">
      {doc.subtitle && <span ref={role} className="spot-row-role" title={doc.subtitle} aria-hidden="true">{doc.subtitle}</span>}
      {doc.subtitle && <span className="visually-hidden">{doc.subtitle}</span>}
      {plain.length > 0 && <span className="spot-row-kind">{doc.subtitle ? '\u00a0· ' : ''}{plain.join(' · ')}</span>}
      {proposal && <span className="spot-badge spot-badge-proposal" title="A proposal: it was not commissioned or carried out">Proposal</span>}
    </span>
  )
}

function RowIcon({ src }: { src?: string }) {
  if (!src) return <span className="spot-row-icon" aria-hidden="true" />
  return <img className="spot-row-icon" {...imageProps(src, '40px')} alt="" width="28" height="36" draggable={false} />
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
