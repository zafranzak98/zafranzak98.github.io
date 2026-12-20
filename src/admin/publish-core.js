// Publish status, shared by the website editor (/admin) and Publication PDFs (/admin/books): what
// state the latest save is in, and why a build failed, in plain words.
// Pure functions only: no network, no page. src/admin/publish-status.js collects the facts (the
// branch's latest save, GitHub's record of its build, and the version the website itself serves
// from /version.json) and passes them here.
//
// "Published" is only ever said when the website serves the latest save, or a later version that
// includes it. A finished build, or GitHub accepting a save, is never enough.

export const REPO = 'zafranzak98/zafranzak98.github.io'
export const API = `https://api.github.com/repos/${REPO}`
export const ACTIONS = `https://github.com/${REPO}/actions`

const MIN = 60_000
// After this long without the website serving a save, the status says so instead of "Building".
export const SLOW = 10 * MIN
// A finished build normally reaches the website within a minute.
const SERVE_GRACE = 5 * MIN
// How GitHub reports a build that did not finish. "cancelled" is not here: on staging a newer save
// cancels the build before it, and that newer build includes the earlier change.
export const FAILED = ['failure', 'timed_out', 'startup_failure', 'action_required']
const RUNNING = ['queued', 'waiting', 'pending', 'requested', 'in_progress']

// Where saves go. The editors save to desktop-redesign until launch (staging), then to main (the website).
export function place(branch) {
  const live = branch === 'main'
  // The private editor preview (branch cms-preview) has its own workflow and never reaches staging or live.
  const preview = branch === 'cms-preview'
  return {
    live,
    name: live ? 'your website' : preview ? 'the editor preview' : 'staging',
    workflow: live ? 'deploy.yml' : preview ? 'cms-preview.yml' : 'staging.yml',
    // Typical build time, shown as a guide while building. Staging keeps the book pages in an encrypted
    // cache (9 Dec 2026), so a save builds in about 1.5 minutes; only a changed PDF forces the full ~10-minute rebuild.
    minutes: live ? 2 : 2,
    after: live ? '' : preview ? 'Staging and the live website are unchanged.' : 'The live website is unchanged until launch.',
  }
}

const time = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const clock = (ms) => `${Math.floor(ms / MIN)}:${String(Math.floor((ms % MIN) / 1000)).padStart(2, '0')}`

// The state of the latest save.
//   head      { sha, date, message } of the branch's latest commit
//   served    the commit the website serves (/version.json), or undefined if it could not be read
//   includes  true when the served version is newer than head and includes it (GitHub compare)
//   runs      GitHub's builds of this branch, newest first (only the fields GitHub returns)
//   now       Date.now()
export function assess({ branch, head, served, includes, runs = [], now }) {
  const where = place(branch)
  const age = now - Date.parse(head.date)
  const run = runs.find((r) => r.head_sha === head.sha)
  const base = { head, run, where, link: run?.html_url || ACTIONS }
  // An earlier save whose own build was stopped by this one: its change is included here.
  const earlier = runs.find((r) => r.head_sha !== head.sha && r.status === 'completed' && r.conclusion === 'cancelled' && (!run || Date.parse(r.created_at) <= Date.parse(run.created_at)))
  if (earlier && (!run || runs.indexOf(earlier) === runs.indexOf(run) + 1)) base.included = earlier.created_at

  if (served && (served === head.sha || includes)) return { ...base, state: 'published' }
  if (run?.status === 'completed') {
    if (FAILED.includes(run.conclusion)) return { ...base, state: 'failed', at: run.updated_at }
    if (run.conclusion === 'cancelled') return { ...base, state: 'cancelled', at: run.updated_at }
    // Built. Staging switches to it within moments; until it serves it, it is not published.
    if (served === undefined) return { ...base, state: 'unchecked' }
    if (now - Date.parse(run.updated_at) > SERVE_GRACE) return { ...base, state: 'slow', why: 'not-served' }
    return { ...base, state: 'finishing' }
  }
  if (!run) return age > SLOW ? { ...base, state: 'slow', why: 'not-started' } : { ...base, state: 'saved' }
  // A save can wait behind a running build (builds run one at a time and are no longer cancelled),
  // so "taking longer" is measured from when its own build started, not from the save.
  const since = run.run_started_at || run.created_at
  if (run.status === 'in_progress') return now - Date.parse(since) > SLOW ? { ...base, state: 'slow', why: 'running' } : { ...base, state: 'building', since }
  if (RUNNING.includes(run.status)) return age > 2 * SLOW ? { ...base, state: 'slow', why: 'running' } : { ...base, state: 'waiting' }
  return { ...base, state: 'building', since }
}

// The words for a state, for the status pill (label), screen readers and the details (detail).
export function describe(s, now) {
  const where = s.where.name
  const saved = `your latest save (${time(s.head.date)})`
  const tag = s.included ? ` It includes your earlier save from ${time(s.included)}, whose own build was stopped when this one started.` : ''
  switch (s.state) {
    case 'published': return {
      label: `Published on ${where}`, tone: 'ok',
      detail: `${where === 'staging' ? 'Staging' : 'Your website'} shows ${saved}. ${s.where.after}`.trim(),
    }
    case 'saved': return {
      label: 'Saved · building starts shortly', tone: 'busy',
      detail: `GitHub has ${saved}. The build for ${where} starts in a few seconds.${tag} You can leave the editor: the build finishes on its own.`,
    }
    case 'waiting': return {
      label: 'Saved · waiting for GitHub to start the build', tone: 'busy',
      detail: `GitHub has ${saved} and will build ${where} as soon as the build before it has finished (builds run one at a time, usually about 2 minutes each, up to 10 when a PDF changed).${tag} You can leave the editor.`,
    }
    case 'building': return {
      label: `Building ${where} · ${clock(now - Date.parse(s.since))} (about ${s.where.minutes} min, or 10 if a PDF changed)`, tone: 'busy', ticking: true,
      detail: `Building ${where} from ${saved}.${tag} You can leave the editor: the build finishes on its own, and this shows the result when you come back.`,
    }
    case 'finishing': return {
      label: `Built · ${where} is switching to it`, tone: 'busy',
      detail: `The build for ${saved} finished. ${where === 'staging' ? 'Staging' : 'Your website'} serves it within a minute.`,
    }
    case 'unchecked': return {
      label: `Built · ${where} not checked yet`, tone: 'busy',
      detail: `The build for ${saved} finished, but this page could not ask ${where} which version it serves. It tries again shortly.`,
    }
    case 'cancelled': return {
      label: 'Not published · build cancelled', tone: 'bad', who: 'you',
      detail: `The build for ${saved} was stopped before it finished, and no newer save replaced it, so ${where} still shows an earlier version.`,
      todo: 'Save again (any small change) to start a new build.',
    }
    case 'slow': return {
      label: 'Taking longer than usual', tone: 'warn',
      who: s.why === 'not-served' ? 'claude' : 'nobody',
      detail: s.why === 'not-started'
        ? `GitHub has ${saved}, but after ${Math.round((now - Date.parse(s.head.date)) / 60_000)} minutes it has not started the build. GitHub may be busy or having problems.`
        : s.why === 'running'
          ? `The build for ${saved} has been running for over ${Math.round((now - Date.parse(s.head.date)) / 60_000)} minutes (usually about ${s.where.minutes}). It stops on its own after 20 minutes.`
          : `The build for ${saved} finished, but ${where} still shows an earlier version after 5 minutes.`,
      todo: s.why === 'not-served'
        ? 'Tell Claude Code: the build finished but the new version did not reach the website. Saving again will not help.'
        : 'Nothing to do yet. If it is still like this in 15 minutes, check githubstatus.com, then save again.',
    }
    case 'failed': return {
      label: `Not published · build failed ${time(s.at)}`, tone: 'bad',
      detail: `The build for ${saved} failed, so ${where} still shows the version before it. Nothing changed on ${where}.`,
    }
    default: return { label: 'Checking…', tone: 'busy', detail: '' }
  }
}

// Why a build failed and who needs to act, from GitHub's record of it.
//   run          the failed build
//   job          its failed job (GitHub's /jobs), or undefined
//   annotations  the job's error lines (GitHub's check-run annotations), or undefined
// Returns { who: 'you' | 'claude' | 'nobody', what, todo, lines, step }.
export function explain({ run, job, annotations }) {
  const step = job?.steps?.find((x) => x.conclusion === 'failure')?.name || ''
  const lines = [...new Set((annotations || [])
    .filter((a) => a.annotation_level === 'failure')
    .map((a) => String(a.message || '').replace(/\s+/g, ' ').trim())
    .filter((m) => m && !/^Process completed with exit code \d+\.?$/.test(m)))]
    .slice(0, 5).map((m) => (m.length > 300 ? `${m.slice(0, 297)}…` : m))
  const text = `${step}\n${lines.join('\n')}`
  const r = (who, what, todo) => ({ who, what, todo, lines, step })

  if (run?.conclusion === 'timed_out') return r('nobody', 'The build ran out of time (it is stopped after 20 minutes).', 'Usually a slow day at GitHub. Save again. If it happens twice in a row, tell Claude Code.')
  if (run?.conclusion === 'startup_failure') return r('claude', 'GitHub could not start the build. This is a problem with the build settings, not your content.', 'Tell Claude Code. Saving again will not help.')
  if (/PUBLICATIONS_TOKEN|publications key/i.test(text)) return r('you', 'The key that lets the build read your private PDFs was refused. It has probably expired.', 'Make a new read-only key for portfolio-publications and save it in the "staging" environment as STAGING_PUBLICATIONS_TOKEN (README, "Publications"). Saving again will not help until then.')
  if (/Publish to Cloudflare/i.test(step)) {
    if (/auth|token|\b10000\b|\b401\b|\b403\b/i.test(text)) return r('you', 'Cloudflare refused the staging key (CLOUDFLARE_API_TOKEN). It has probably expired (it was made to last until 6 March 2027).', 'Make a new Cloudflare API token with "Cloudflare Pages: Edit" and save it in the "staging" environment. Saving again will not help until then.')
    return r('nobody', 'Cloudflare did not accept the new version this time. Your content is fine.', 'Usually temporary. Save again in a few minutes.')
  }
  if (/could not be reached|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up|\b50[234]\b|rate limit|Internal Server Error|network/i.test(text)
    || /^(Set up job|Run actions\/checkout|Run oven-sh\/setup-bun|Poppler|Run bun install|Settings present\?|Is staging behind)/i.test(step))
    return r('nobody', 'A temporary problem at GitHub or Cloudflare stopped the build. Your content is fine.', 'Save again, or just wait: your next save builds everything.')
  if (/Nothing private/i.test(step)) return r('claude', 'A safety check stopped the build because a private file would have been published. Nothing was published.', 'Tell Claude Code. Saving again will not help.')
  if (/Validation failed|content\/|frontmatter|schema/i.test(text)) return r('you', 'Something saved in the editor does not fit the website\'s rules.', 'Open the item named below in the website editor, correct the field it names, then save.')
  if (/Publication|\bPDF\b|\bbook\b/i.test(text)) return r('you', 'A problem with a publication stopped the build.', 'Open the publication named below in the website editor, check its PDF file name (or upload the PDF again), then save.')
  return r('claude', lines.length ? 'A check in the build failed. This is a code problem, not your content.' : `The build stopped at "${step || 'an unknown step'}" without saying why. This is most likely a code problem, not your content.`, 'Tell Claude Code. Saving again will not help.')
}

export const WHO = { you: 'You need to act', claude: 'Claude Code needs to act', nobody: 'Nobody needs to act' }
