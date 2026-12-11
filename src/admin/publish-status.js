// Publish status panel for the website editor (/admin) and Publication PDFs (/admin/books/).
//
// Sveltia's own "Published" only means GitHub accepted the save. This panel follows what happens
// next, for the LATEST save on the editor's branch, whoever made it (this editor, the visual editor,
// the PDF uploader or Claude): Saved, Building, Published (only once the website itself serves that
// version, read from its /version.json), Failed with the reason and who needs to act, or Taking
// longer than usual. It shows the current state every time the editor opens, so you can publish,
// leave, and see the result when you come back.
//
// It only READS: the branch's latest commit, GitHub's record of its build and, after a failure, that
// build's error lines. It never starts, re-runs or cancels a build. It uses the editor's own sign-in
// when there is one (higher GitHub limits), else GitHub's public API (this repository is public).
// Loaded as a module after Sveltia, from the site itself (the page's security policy allows nothing else).
import { API, assess, describe, explain, place, WHO } from './publish-core.js'

const ACTIVE_EVERY = 10_000 // while a save is on its way
const IDLE_EVERY = 60_000 // once published or failed: watch for the next save
const books = location.pathname.startsWith('/admin/books')

let token = ''
const readToken = () => {
  try { token = JSON.parse(localStorage.getItem('sveltia-cms.user') || 'null')?.token || '' } catch { token = '' }
}
let anonymous = false // GitHub refused the sign-in for reading: use the public API from now on
let limitedUntil = 0 // GitHub's request limit was reached: wait until it resets

async function gh(path) {
  readToken()
  const ask = (auth) => fetch(`${API}${path}`, {
    cache: 'no-cache', // the browser revalidates with GitHub's ETag; unchanged answers do not count against limits
    headers: { Accept: 'application/vnd.github+json', ...(auth ? { Authorization: `Bearer ${token}` } : {}) },
  })
  let res = await ask(token && !anonymous)
  if (token && !anonymous && [401, 403, 404].includes(res.status) && res.headers.get('x-ratelimit-remaining') !== '0') {
    anonymous = true
    res = await ask(false)
  }
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    limitedUntil = Number(res.headers.get('x-ratelimit-reset') || 0) * 1000 || Date.now() + 15 * 60_000
    throw new Error('limited')
  }
  if (!res.ok) throw new Error(`GitHub ${res.status}`)
  return res.json()
}

async function editorBranch() {
  try {
    const yml = await (await fetch('/admin/config.yml', { cache: 'no-cache' })).text()
    const backend = yml.split(/\n(?=\S)/).find((block) => block.startsWith('backend:')) || ''
    return backend.match(/^\s+branch:\s*['"]?([\w./-]+)/m)?.[1] || 'main'
  } catch { return 'main' }
}

async function servedVersion() {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
    return res.ok ? (await res.json()).commit : undefined
  } catch { return undefined }
}

// ---- the panel
const root = document.createElement('section')
root.id = 'publish-status'
root.setAttribute('aria-label', 'Publishing status')
root.innerHTML = `
<style>
  #publish-status { position: fixed; left: 12px; bottom: 12px; z-index: 2147483000; max-width: min(380px, calc(100vw - 24px));
    font: 13px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #1d1d1f; }
  #publish-status .ps-pill { display: flex; align-items: center; gap: 8px; min-height: 36px; max-width: 100%; padding: 6px 12px;
    border: 1px solid rgb(0 0 0 / 0.14); border-radius: 18px; background: #fff; color: inherit; font: inherit; cursor: pointer;
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.12); text-align: left; }
  #publish-status .ps-pill:focus-visible { outline: 3px solid #0066cc; outline-offset: 2px; }
  #publish-status .ps-dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: #8e8e93; }
  #publish-status[data-tone=ok] .ps-dot { background: #1a7f37; }
  #publish-status[data-tone=busy] .ps-dot { background: #0066cc; animation: ps-pulse 1.6s ease-in-out infinite; }
  #publish-status[data-tone=warn] .ps-dot { background: #b25000; }
  #publish-status[data-tone=bad] .ps-dot { background: #c9190b; }
  #publish-status[data-tone=bad] .ps-pill { border-color: #c9190b; }
  @keyframes ps-pulse { 50% { opacity: 0.35; } }
  @media (prefers-reduced-motion: reduce) { #publish-status .ps-dot { animation: none !important; } }
  #publish-status .ps-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  #publish-status .ps-details { margin-bottom: 8px; padding: 12px 14px; border: 1px solid rgb(0 0 0 / 0.14); border-radius: 12px;
    background: #fff; box-shadow: 0 4px 18px rgb(0 0 0 / 0.16); max-height: min(60vh, 420px); overflow: auto; }
  #publish-status .ps-details p { margin: 0 0 8px; }
  #publish-status .ps-who { font-weight: 600; }
  #publish-status[data-who=you] .ps-who { color: #9b1209; }
  #publish-status .ps-lines { margin: 0 0 8px; padding-left: 18px; color: #3a3a3c; overflow-wrap: anywhere; }
  #publish-status .ps-links { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 0; }
  #publish-status a { color: #0066cc; }
  #publish-status .ps-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  #publish-status .ps-note { color: #3a3a3c; }
  @media (max-width: 799px) { #publish-status { left: 8px; bottom: calc(72px + env(safe-area-inset-bottom)); } }
</style>
<div class="ps-details" id="ps-details" hidden>
  <p class="ps-what"></p>
  <p class="ps-who" hidden></p>
  <ul class="ps-lines" hidden></ul>
  <p class="ps-todo" hidden></p>
  <p class="ps-note" hidden></p>
  <p class="ps-links"><a class="ps-run" target="_blank" rel="noopener">Open the build record</a><a class="ps-site" target="_blank" rel="noopener">Open the website</a></p>
</div>
<button type="button" class="ps-pill" aria-expanded="false" aria-controls="ps-details"><span class="ps-dot" aria-hidden="true"></span><span class="ps-label">Checking the latest save…</span></button>
<p class="ps-sr" role="status" aria-live="polite"></p>`
const $ = (sel) => root.querySelector(sel)
const pill = $('.ps-pill')
const setOpen = (open) => { $('#ps-details').hidden = !open; pill.setAttribute('aria-expanded', String(open)) }
pill.addEventListener('click', () => setOpen(pill.getAttribute('aria-expanded') !== 'true'))
root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pill.getAttribute('aria-expanded') === 'true') { setOpen(false); pill.focus() } })

const show = (el, text) => { el.textContent = text || ''; el.hidden = !text }
let current // { status, words, reason }
let announced = ''
let note = '' // shown after a save in Publication PDFs

function render() {
  if (!current) return
  const { s, reason } = current
  const words = describe(s, Date.now())
  const who = reason?.who || words.who
  root.dataset.tone = words.tone
  root.dataset.state = s.state
  root.dataset.who = who || ''
  $('.ps-label').textContent = words.label
  pill.title = words.label
  show($('.ps-what'), reason ? `${words.detail} ${reason.what}` : words.detail)
  show($('.ps-who'), who ? `${WHO[who]}.` : '')
  const list = $('.ps-lines')
  list.replaceChildren(...(reason?.lines || []).map((line) => Object.assign(document.createElement('li'), { textContent: line })))
  list.hidden = !reason?.lines?.length
  show($('.ps-todo'), reason?.todo || words.todo)
  show($('.ps-note'), note)
  $('.ps-run').href = s.link
  $('.ps-site').href = s.where.live ? 'https://zafranzak98.github.io/' : location.origin + '/'
  $('.ps-site').textContent = s.where.live ? 'Open your website' : 'Open staging'
  // Screen readers hear each change of state once, not every tick of the build timer.
  const say = `${words.label.replace(/ · \d+:\d\d.*$/, '')}. ${who ? `${WHO[who]}.` : ''}`
  if (say !== announced) { announced = say; $('.ps-sr').textContent = `Publishing status: ${say}` }
}

function showProblem(label, detail) {
  current = undefined
  root.dataset.tone = 'warn'; root.dataset.state = 'unknown'; root.dataset.who = ''
  $('.ps-label').textContent = label
  show($('.ps-what'), detail); show($('.ps-who'), ''); $('.ps-lines').hidden = true; show($('.ps-todo'), ''); show($('.ps-note'), note)
  $('.ps-run').href = 'https://github.com/zafranzak98/zafranzak98.github.io/actions'
  if (announced !== label) { announced = label; $('.ps-sr').textContent = `Publishing status: ${label}` }
}

// ---- following the branch
let branch = 'main'
let timer = 0
let busy = false
let lastHead = ''
let lastState = ''
let lastHeadDate = ''
let savedAt = 0 // when this editor last saved to the website's branch
let savedOver = '' // the latest commit before that save
const compared = new Map() // "head...served" -> includes
const reasons = new Map() // run id -> explanation

async function check() {
  clearTimeout(timer)
  if (busy) return
  if (document.hidden) return // checked again as soon as the tab is visible
  busy = true
  let next = IDLE_EVERY
  try {
    if (Date.now() < limitedUntil) {
      const at = new Date(limitedUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      showProblem('Status paused until ' + at, `GitHub limits how often this page may ask about builds. It asks again at ${at}. Your saves and the builds are not affected.`)
      next = Math.max(limitedUntil - Date.now(), 30_000)
      return
    }
    const [b, served] = await Promise.all([gh(`/branches/${encodeURIComponent(branch)}`), servedVersion()])
    const head = { sha: b.commit.sha, date: b.commit.commit.committer.date, message: b.commit.commit.message }
    let includes = false
    let runs = []
    if (served !== head.sha) {
      if (served) {
        const key = `${head.sha}...${served}`
        if (!compared.has(key)) compared.set(key, ['ahead', 'identical'].includes((await gh(`/compare/${key}`).catch(() => ({}))).status))
        includes = compared.get(key)
      }
      if (!includes) runs = (await gh(`/actions/workflows/${place(branch).workflow}/runs?branch=${encodeURIComponent(branch)}&per_page=10`)).workflow_runs || []
    }
    if (served === head.sha || includes) runs = (await gh(`/actions/workflows/${place(branch).workflow}/runs?branch=${encodeURIComponent(branch)}&per_page=3`).catch(() => ({}))).workflow_runs || []
    const s = assess({ branch, head, served, includes, runs, now: Date.now() })
    // Just saved here, and GitHub does not list the new commit yet: it is saved, not published.
    if (savedAt && head.sha === savedOver && Date.now() - savedAt < 2 * 60_000) { s.state = 'saved'; s.head = { ...head, date: new Date(savedAt).toISOString() } }
    else if (head.sha !== savedOver) savedAt = 0
    // A newer save arrived while the last one was still on its way: say the earlier one is included.
    if (lastHead && lastHead !== head.sha && !['published', 'failed', 'cancelled', ''].includes(lastState) && !s.included) s.included = lastHeadDate
    let reason
    if (s.state === 'failed' && s.run) {
      if (!reasons.has(s.run.id)) {
        let job, annotations
        try {
          job = ((await gh(`/actions/runs/${s.run.id}/jobs`)).jobs || []).find((j) => j.conclusion === 'failure')
          if (job) annotations = await gh(`/check-runs/${job.id}/annotations`)
        } catch { /* the reason stays general; the link still opens the record */ }
        reasons.set(s.run.id, explain({ run: s.run, job, annotations }))
      }
      reason = reasons.get(s.run.id)
    }
    const changed = s.state !== lastState || head.sha !== lastHead
    if (head.sha !== lastHead) lastHeadDate = head.date
    lastHead = head.sha
    lastState = s.state
    current = { s, reason }
    render()
    // A failure opens the details by itself, so the reason is seen without a click.
    if (changed && ['failed', 'cancelled', 'slow'].includes(s.state)) setOpen(true)
    if (changed && s.state === 'published') note = ''
    next = ['published', 'failed', 'cancelled'].includes(s.state) ? IDLE_EVERY : ACTIVE_EVERY
  } catch (e) {
    if (e.message === 'limited') { busy = false; return check() }
    showProblem('Status unavailable right now', navigator.onLine === false
      ? 'This computer is offline. The status comes back when the connection does. Saves already made still build on GitHub.'
      : 'GitHub did not answer. This page asks again shortly. Saves already made still build on GitHub.')
    next = 30_000
  } finally {
    busy = false
  }
  timer = setTimeout(check, next)
}
// The building timer ticks every second without asking GitHub.
setInterval(() => { if (current?.s.state === 'building' && !document.hidden) render() }, 1000)
document.addEventListener('visibilitychange', () => { if (!document.hidden) check() })
addEventListener('online', () => check())

// A save in this editor: show "Saved" at once and follow it closely.
function saved() {
  if (books) {
    // Publication PDFs saves to the private repository: the website is not rebuilt by this save.
    note = 'This PDF is saved privately and the website is not rebuilt by this save. It appears on the website once a publication names it in the website editor ("PDF file name"); that save starts a build, shown here. If a publication already names this exact file, the new PDF is used at the next build.'
    render(); setOpen(true)
    return
  }
  savedAt = Date.now()
  savedOver = lastHead
  if (current) { current.s = { ...current.s, state: 'saved', head: { ...current.s.head, date: new Date(savedAt).toISOString() } }; render() }
  // GitHub needs a moment to list the new commit; ask now and again shortly.
  check(); setTimeout(check, 3000)
}
;(function hook(tries) {
  if (window.CMS && typeof window.CMS.registerEventListener === 'function') {
    for (const name of ['postSave', 'postPublish', 'postUnpublish']) {
      try { window.CMS.registerEventListener({ name, handler: () => { saved() } }) } catch { /* older editor: the status still updates within a minute */ }
    }
  } else if (tries < 100) setTimeout(() => hook(tries + 1), 100)
})(0)

;(async () => {
  branch = await editorBranch()
  document.body.append(root)
  check()
})()
