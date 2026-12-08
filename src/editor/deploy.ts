// After publishing: follows the website update until the new version is live, or it fails.
//
// Live means the website itself now serves the new version: every build writes the version it was
// made from to /version.json, which the editor reads from the same website (no sign-in, no GitHub
// limit). GitHub's public record of the update run (no sign-in needed, this repository is public)
// says whether it is waiting, running or has failed, and why. Nothing here can change the website.
// The reasons and their wording are shared with the website editor's publish status (src/admin/publish-core.js).
import { API, FAILED, explain, type Reason } from '../admin/publish-core.js'

const EVERY = 5_000 // how often the website is asked which version it serves
const RUN_EVERY = 3 // GitHub is asked about the update run every third time (every 15 seconds)

export type Update =
  | { state: 'waiting' } // GitHub has not started the update yet
  | { state: 'updating' }
  | { state: 'superseded' } // a newer save stopped this update; its own update includes this change
  | { state: 'slow' }
  | { state: 'live'; seconds: number }
  | { state: 'failed'; link: string; reason: Reason }
  | { state: 'unknown' } // no answer after the time limit: the change is saved, the website may still update

const get = async (url: string) => {
  const res = await fetch(url, { cache: 'no-store', headers: url.startsWith(API) ? { Accept: 'application/vnd.github+json' } : {} })
  return res.ok ? res.json() : null
}

// Staging builds take about four minutes (the books are made there), the live website about one.
export function followUpdate(commit: string, show: (u: Update) => void, staging = false): () => void {
  const SLOW = (staging ? 8 : 3) * 60_000 // later than this is unusual
  const GIVE_UP = (staging ? 15 : 10) * 60_000
  const start = Date.now()
  let stopped = false
  let polls = 0
  let runLink = `https://github.com/zafranzak98/zafranzak98.github.io/actions`
  let askGitHub = true // stops asking if GitHub limits requests without a sign-in
  let before: string | undefined // the version the website served when following started
  let compared: string | undefined
  let superseded = false
  // Builds run one at a time, so a save can wait behind the build before it. "Slow" and "give up" are
  // measured from when its own build started (while it waits, from the save, with twice the patience).
  let started: number | undefined
  let queued = false

  const check = async () => {
    if (stopped) return
    polls++
    const elapsed = Date.now() - start
    const busy = started ? Date.now() - started : elapsed
    const patience = !started && queued ? 2 : 1
    try {
      const served = (await get(`/version.json?t=${Date.now()}`))?.commit as string | undefined
      // Live: the website serves this version, or a later one that includes it (two quick publishes
      // are built together, so the first one's own update is replaced by the second's).
      let live = served === commit
      before ??= served
      // GitHub is asked only once for each newer version the website starts serving.
      if (!live && served && served !== before && served !== compared && askGitHub) {
        compared = served
        const compare = await get(`${API}/compare/${commit}...${served}`)
        live = compare?.status === 'ahead'
      }
      if (live) { stopped = true; show({ state: 'live', seconds: Math.round(elapsed / 1000) }); return }
      if (askGitHub && polls % RUN_EVERY === 1) {
        const res = await fetch(`${API}/actions/runs?head_sha=${commit}&per_page=1`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } })
        if (res.status === 403 || res.status === 429) askGitHub = false
        const run = res.ok ? (await res.json()).workflow_runs?.[0] : undefined
        if (run?.html_url) runLink = run.html_url
        if (run?.status === 'completed' && FAILED.includes(run.conclusion)) {
          stopped = true
          // Why, in plain words: the failed step and its error lines (two more public requests, once).
          let job, annotations
          try {
            job = ((await get(`${API}/actions/runs/${run.id}/jobs`))?.jobs ?? []).find((j: { conclusion?: string }) => j.conclusion === 'failure')
            if (job) annotations = await get(`${API}/check-runs/${job.id}/annotations`)
          } catch { /* the reason stays general; the link still opens the record */ }
          show({ state: 'failed', link: runLink, reason: explain({ run, job, annotations }) })
          return
        }
        // Cancelled: a newer save started its own update, which includes this change. Keep following.
        if (run?.status === 'completed' && run.conclusion === 'cancelled') { superseded = true; if (elapsed < SLOW) show({ state: 'superseded' }) }
        else if (!run || run.status === 'queued' || run.status === 'waiting' || run.status === 'pending') { queued = Boolean(run); if (elapsed < SLOW * patience && !superseded) show({ state: 'waiting' }) }
        else { started ??= Date.parse(run.run_started_at || run.created_at) || start; if (busy < SLOW && !superseded) show({ state: 'updating' }) }
      }
    } catch { /* a missed answer is asked again next time */ }
    if (busy >= GIVE_UP * patience) { stopped = true; show({ state: 'unknown' }); return }
    if (busy >= SLOW * patience) show({ state: 'slow' })
    setTimeout(check, EVERY)
  }
  setTimeout(check, EVERY)
  return () => { stopped = true }
}
