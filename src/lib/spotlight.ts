// Recruiter Spotlight (Zafran, 19 Dec 2026): search the portfolio for a skill, a job requirement or a
// project, and get the evidence behind each result.
//
// Nothing here is a second copy of the portfolio. The index is made from the content the site already
// shows: each project's own fields (content/projects), the experience entries in About, and the
// Publications list (titles and descriptions only, never the text of a book). content/spotlight.yml only
// says which words mean the same thing (for example Hootsuite counts as social media); it never links a
// skill to a project.
//
// Honesty rules, built in:
// - Every result shows the real sentence that matched, and which part of the page it came from.
// - What Zafran did himself, what a team did, and background (a brief, research about a client) are kept
//   apart. Only his own words count as direct evidence; a team's work is shown as team work, and
//   background or a looser word (such as "campaign" for "campaign planning") is shown as related only.
// - Proposals are labelled as proposals.
import { spotlight } from '../../.content-collections/generated'
import { about, categoryName, projects, type Project } from './site'
import { publications, type Publication } from './publications'
import { pagePath } from './project-urls.js'
import { plainText } from '#/components/rich'

export type Who = 'me' | 'team' | 'context'
export type Strength = 'direct' | 'team' | 'related'
type Field = { label: string; who: Who; text: string; weight: number }
export type Experience = NonNullable<typeof about.experience>[number]

export type SpotDoc = {
  id: string
  kind: 'project' | 'experience' | 'publication'
  title: string
  subtitle: string
  labels: string[] // Solo project, Team member, Proposal, Live brief, Experience...
  when?: string
  proposal: boolean
  team: boolean
  fields: Field[]
  href?: string // the full project page, a book's flipbook, or an article's address
  external?: boolean
  project?: Project
  experience?: Experience
  publication?: Publication
}

export type Segment = { text: string; hit: boolean }
export type Evidence = { label: string; who: Who; related: boolean; segments: Segment[] }
export type Result = { doc: SpotDoc; score: number; strength: Strength; evidence: Evidence[]; reason: string; matched: string[] }
export type Search = {
  query: string
  term?: string // the recruiter term the query was read as, such as "Social media"
  results: Result[]
  closest: boolean // nothing matched the whole query: these are the closest results, word by word
}

export const suggestions: string[] = spotlight.suggestions ?? []

// ---------- the index ----------

const SOLO = new Set<Project['project_type']>(['Individual project', 'Freelance', 'University project', 'Personal project'])
const WORK_LABEL: Record<Project['project_type'], string> = {
  'Individual project': 'Solo project',
  'Team project (lead)': 'Team lead',
  'Team project (member)': 'Team member',
  Freelance: 'Freelance',
  'University project': 'University project',
  'Personal project': 'Personal project',
}
const SENTENCE = /(?<=[.!?])\s+(?=[A-Z0-9"“‘(])/
const clean = (text?: string) => (text ? plainText(text).replace(/\s+/g, ' ').trim() : '')
const isPlaceholder = (text?: string) => !text || /^\[.*\]$/s.test(clean(text))

export const isProposal = (p: Project) => /proposal|speculative/i.test(`${p.type_detail ?? ''} ${p.title}`)
export const isTeam = (p: Project) => !SOLO.has(p.project_type)
export const projectHref = (p: Project) => (p.page_type === 'Full case study' ? `/${pagePath(p.category, p.address)}/` : undefined)

function projectDoc(p: Project): SpotDoc {
  const team = isTeam(p)
  const mine: Who = team ? 'team' : 'me' // the project's own outputs: his alone, or a team's
  const brief: Who = team ? 'context' : 'me' // what the project set out to do
  // In a team project, a sentence in the first person singular ("I wrote...") is his own; one with "we" or
  // "our" is the team's. Other sentences keep the part's own reading.
  const f = (label: string, who: Who, weight: number, text?: string): Field[] => {
    if (isPlaceholder(text)) return []
    const t = clean(text)
    if (!team || who === 'me') return [{ label, who, weight, text: t }]
    return t.split(SENTENCE).map((s) => ({ label, weight, text: s, who: /\b(I|my|I've|I'm)\b/.test(s) ? 'me' : /\b(we|our|us)\b/i.test(s) ? 'team' : who }))
  }
  const list = (items?: string[]) => (items?.length ? items.join('. ') + '.' : undefined)
  const fields: Field[] = [
    ...f('Skills shown', 'me', 5, list(p.skills)),
    ...f('What I did', 'me', 5, p.what_i_did),
    ...f('My role', 'me', 4, p.role),
    ...f('Deliverables', mine, 3, list(p.deliverables)),
    ...f('Results', mine, 3, list(p.results?.map((r) => `${r.figure} ${r.label}`))),
    ...f('Tools', 'me', 2, list(p.tools)),
    ...f('What the team did', 'team', 2, p.what_team_did),
    ...f('Summary', brief, 2, p.summary),
    ...f('Brief', brief, 2, p.objective),
    ...f('Research', mine, 2, list(p.research?.stats?.map((s) => `${s.figure} ${s.label}`))),
    ...f('Research', brief, 1, p.research?.text),
    ...f('Research', brief, 1, p.research?.extra),
    ...(p.work_groups ?? []).flatMap((g) => f('The work', mine, 1, [g.title, g.note].filter(Boolean).join('. '))),
    ...f('Outcome', brief, 2, p.outcome_note),
    ...f('Project type', 'context', 1, p.type_detail),
  ]
  const labels = [WORK_LABEL[p.project_type]]
  if (isProposal(p)) labels.push('Proposal')
  else if (/live/i.test(p.type_detail ?? '')) labels.push('Live brief')
  return {
    id: `project:${p.slug}`,
    kind: 'project',
    title: clean(p.title),
    subtitle: clean(p.role),
    labels,
    when: clean(p.when),
    proposal: isProposal(p),
    team,
    fields,
    href: projectHref(p),
    project: p,
  }
}

function experienceDoc(e: Experience, i: number): SpotDoc {
  const fields: Field[] = [
    { label: 'Role', who: 'me', weight: 4, text: clean(e.role) },
    ...(isPlaceholder(e.note) ? [] : [{ label: 'What I did', who: 'me' as Who, weight: 5, text: clean(e.note) }]),
    ...(e.organisation ? [{ label: 'Organisation', who: 'context' as Who, weight: 1, text: clean(e.organisation) }] : []),
  ]
  return {
    id: `experience:${i}`,
    kind: 'experience',
    title: clean(e.organisation) || clean(e.role),
    subtitle: clean(e.role),
    labels: ['Experience'],
    when: e.years,
    proposal: false,
    team: false,
    fields,
    experience: e,
  }
}

function publicationDoc(p: Publication): SpotDoc {
  const article = p.kind === 'Article link'
  return {
    id: `publication:${p.slug}`,
    kind: 'publication',
    title: clean(p.title),
    subtitle: article ? `Article${p.source ? ` on ${p.source}` : ''}` : 'Book',
    labels: [article ? 'Article' : 'Publication'],
    when: p.year ? String(p.year) : undefined,
    proposal: /proposal/i.test(p.title),
    team: false,
    // Titles and descriptions only: they are already public on the Publications page. A book's own text is never indexed.
    fields: [
      { label: 'Title', who: article ? 'me' : 'context', weight: 2, text: clean(p.title) },
      ...(p.description ? [{ label: 'Description', who: 'context' as Who, weight: 1, text: clean(p.description) }] : []),
    ],
    href: article ? p.url : `/publications/${p.slug}/`,
    external: article,
    publication: p,
  }
}

export const docs: SpotDoc[] = [
  ...projects.map(projectDoc),
  ...(about.experience ?? []).map(experienceDoc),
  ...publications.map(publicationDoc),
]

// ---------- matching ----------

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const words = (s: string) => s.toLowerCase().replace(/&/g, ' and ').split(/[^a-z0-9+#]+/).filter(Boolean)
// A phrase matches as whole words, in order, with anything that is not a letter or digit between them,
// and with an optional plural ending: "focus group" matches "focus groups" and "focus-group".
function phraseRegex(phrase: string, prefix = false) {
  const w = words(phrase)
  if (!w.length) return null
  const last = prefix ? `${esc(w[w.length - 1])}[a-z0-9]*` : `${esc(w[w.length - 1])}(?:e?s)?`
  return new RegExp(`(?<![a-z0-9])${[...w.slice(0, -1).map(esc), last].join('[^a-z0-9]+')}(?![a-z0-9])`, 'gi')
}

const GENERIC = new Set(['management', 'manager', 'skills', 'skill', 'experience', 'work', 'working', 'team', 'project', 'projects', 'and', 'the', 'of', 'in', 'for', 'with', 'to', 'a', 'an', 'officer', 'assistant', 'executive', 'coordinator', 'specialist', 'role', 'job', 'junior', 'senior', 'entry', 'level', 'graduate'])
type Phrase = { text: string; re: RegExp; related: boolean }
const norm = (s: string) => words(s).join(' ')

// How the query is read: a recruiter term from content/spotlight.yml (its own name, or one of its other
// names), else the words as typed.
function readQuery(query: string): { term?: string; phrases: Phrase[]; all: Phrase[][] | null } {
  const q = norm(query)
  const terms = spotlight.terms
  const names = (t: (typeof terms)[number]) => [t.term, ...(t.also ?? [])].map(norm)
  const make = (list: string[], related: boolean) => list.map((text) => ({ text, re: phraseRegex(text)!, related })).filter((p) => p.re)
  const of = (list: (typeof terms)[number][]) => {
    const direct = make(list.flatMap((t) => [t.term, ...t.words]), false)
    const related = make(list.flatMap((t) => t.related ?? []), true).filter((r) => !direct.some((d) => d.text === r.text))
    return { term: list.map((t) => t.term).join(' + '), phrases: [...direct, ...related], all: null }
  }
  // The query is a term's own name (or another name for it), or the start of one while typing ("even").
  const exact = terms.find((t) => names(t).includes(q))
  const typed = exact ?? (q.length >= 3 ? terms.find((t) => norm(t.term).startsWith(q)) : undefined)
  if (typed) return of([typed])
  // A job title or a line from a job advert: every term named inside it, ignoring generic words
  // ("Social media manager" is Social media; "events and social media" is both).
  const padded = ` ${words(query).filter((w) => !GENERIC.has(w) || w === 'and').join(' ')} `
  const inside = terms.filter((t) => names(t).some((n) => n.length > 1 && padded.includes(` ${n} `)))
  if (inside.length) return of(inside)
  // Free text: every word must be found somewhere in a result; the last word may be half typed.
  const w = words(query).filter((x) => x.length > 1 || /\d/.test(x))
  const each = w.map((x, i) => [{ text: x, re: phraseRegex(x, i === w.length - 1 && x.length >= 2)!, related: false }])
  const whole = w.length > 1 ? [{ text: w.join(' '), re: phraseRegex(w.join(' '))!, related: false }] : []
  return { phrases: [...whole, ...each.flat()], all: each }
}

function snippet(text: string, re: RegExp[]): Segment[] {
  const sentences = text.split(SENTENCE)
  const hits = (s: string) => re.some((r) => { r.lastIndex = 0; return r.test(s) })
  let s = sentences.find(hits) ?? sentences[0]
  // Long sentences are cut to the words around the first match (whole words only), so the quote points
  // at the evidence instead of repeating the paragraph that the case study shows in full underneath.
  const MAX = 130
  if (s.length > MAX + 20) {
    let at = Infinity
    for (const r of re) { r.lastIndex = 0; const m = r.exec(s); if (m && m.index < at) at = m.index }
    if (at === Infinity) at = 0
    let start = Math.max(0, Math.min(at - 45, s.length - MAX))
    let end = Math.min(s.length, start + MAX)
    if (start > 0) { const sp = s.indexOf(' ', start); if (sp > 0 && sp < at) start = sp + 1 }
    if (end < s.length) { const sp = s.lastIndexOf(' ', end); if (sp > at) end = sp }
    s = (start > 0 ? '…' : '') + s.slice(start, end).replace(/(\s+(the|a|an|and|or|of|to|its|his|her|for|with|in|on|at|by))+$/i, '').replace(/[\s,;:]+$/, '') + (end < s.length ? '…' : '')
  }
  // Split into marked and unmarked parts (rendered as text, never as HTML).
  const marks: [number, number][] = []
  for (const r of re) {
    r.lastIndex = 0
    for (let m = r.exec(s); m; m = r.exec(s)) { marks.push([m.index, m.index + m[0].length]); if (!m[0].length) r.lastIndex++ }
  }
  marks.sort((a, b) => a[0] - b[0])
  const out: Segment[] = []
  let pos = 0
  for (const [a, b] of marks) {
    if (b <= pos) continue
    const from = Math.max(a, pos)
    if (from > pos) out.push({ text: s.slice(pos, from), hit: false })
    out.push({ text: s.slice(from, b), hit: true })
    pos = b
  }
  if (pos < s.length) out.push({ text: s.slice(pos), hit: false })
  return out
}

const RANK: Record<Strength, number> = { direct: 0, team: 1, related: 2 }
const WHO_ORDER: Record<Who, number> = { me: 0, team: 1, context: 2 }

function score(doc: SpotDoc, phrases: Phrase[], all: Phrase[][] | null): Result | null {
  const test = (p: Phrase, text: string) => { p.re.lastIndex = 0; return p.re.test(text) }
  // Free text: every word has to appear somewhere in the result.
  if (all && !all.every((group) => group.some((p) => doc.fields.some((f) => test(p, f.text))))) return null
  let total = 0
  const found: { field: Field; direct: Phrase[]; related: Phrase[] }[] = []
  for (const field of doc.fields) {
    const direct = phrases.filter((p) => !p.related && test(p, field.text))
    const related = phrases.filter((p) => p.related && test(p, field.text))
    if (!direct.length && !related.length) continue
    found.push({ field, direct, related })
  }
  if (!found.length) return null
  // A strong result is one where Zafran's own words match directly.
  const strength: Strength = found.some((x) => x.direct.length && x.field.who === 'me')
    ? 'direct'
    : found.some((x) => x.direct.length && x.field.who === 'team')
      ? 'team'
      : 'related'
  // The strongest single piece of evidence counts most; more places that mention it add a little, so a
  // long page that mentions a word often does not outrank one clear piece of evidence.
  const parts = found.map((x) => {
    const whoFactor = x.field.who === 'me' ? 1 : x.field.who === 'team' ? 0.6 : 0.3
    return x.field.weight * whoFactor * (x.direct.length ? 1 + 0.25 * Math.min(x.direct.length - 1, 3) : 0.3)
  }).sort((a, b) => b - a)
  total = parts[0] + 0.35 * parts.slice(1).reduce((a, b) => a + b, 0)
  // Real roles (work, freelance, part-time) rank a little above coursework with the same evidence.
  if (doc.kind === 'experience') total *= 1.5
  // Evidence: his own words first, then the team's, then background; direct before related; one per part of the page.
  const seen = new Set<string>()
  const evidence: Evidence[] = []
  for (const x of [...found].sort((a, b) => Number(!a.direct.length) - Number(!b.direct.length) || WHO_ORDER[a.field.who] - WHO_ORDER[b.field.who] || b.field.weight - a.field.weight)) {
    const key = `${x.field.label}|${x.field.who}`
    if (seen.has(key)) continue
    seen.add(key)
    const res = (x.direct.length ? x.direct : x.related).map((p) => p.re)
    evidence.push({ label: x.field.label, who: x.field.who, related: !x.direct.length, segments: snippet(x.field.text, res) })
  }
  const matched = [...new Set(found.flatMap((x) => [...x.direct, ...x.related].map((p) => p.text.toLowerCase())))]
  return { doc, score: total, strength, evidence, reason: reasonOf(strength, found, doc), matched }
}

// One line saying why a result is there, in plain words.
function reasonOf(strength: Strength, found: { field: Field; direct: Phrase[]; related: Phrase[] }[], doc: SpotDoc): string {
  const labels = (list: typeof found) => [...new Set(list.map((x) => x.field.label))].slice(0, 2).join(' and ')
  const quoted = (list: Phrase[]) => [...new Set(list.map((p) => p.text.toLowerCase()))].slice(0, 2).map((t) => `“${t}”`).join(', ')
  if (strength === 'direct') return `${doc.kind === 'experience' ? 'In this role' : 'My own work'}: ${labels(found.filter((x) => x.direct.length && x.field.who === 'me'))}`
  if (strength === 'team') return `Team work, not mine alone: ${labels(found.filter((x) => x.direct.length && x.field.who === 'team'))}`
  return `Related only: mentions ${quoted(found.flatMap((x) => [...x.direct, ...x.related]))}`
}

export function search(query: string): Search {
  const q = query.trim()
  if (!q) return { query: q, results: [], closest: false }
  const { term, phrases, all } = readQuery(q)
  const rank = (list: Result[]) => list.sort((a, b) => RANK[a.strength] - RANK[b.strength] || b.score - a.score)
  let results = rank(docs.map((d) => score(d, phrases, all)).filter((r): r is Result => !!r))
  let closest = false
  // Nothing has every word: show what matches any of the meaningful ones, all marked as related. Generic
  // words alone ("management", "skills") are not a match: better to say nothing was found.
  const meaningful = all?.filter((g) => !GENERIC.has(g[0].text)) ?? []
  if (!results.length && all && all.length > 1 && meaningful.length) {
    results = rank(docs.map((d) => score(d, meaningful.flat(), null)).filter((r): r is Result => !!r)).map((r) => ({ ...r, strength: 'related' as Strength, reason: `Closest match: mentions ${r.matched.slice(0, 2).map((t) => `“${t}”`).join(', ')}` }))
    closest = results.length > 0
  }
  return { query: q, term, results: results.slice(0, 24), closest }
}

export const categoryOf = (p: Project) => categoryName(p.category)
