// The publish status rules (src/admin/publish-core.js), without a browser: every state of the latest
// save, and every kind of build failure with who needs to act. Run: node tests/editor/publish_core.mjs
import { assess, describe, explain } from '../../src/admin/publish-core.js'

let passed = 0, failed = 0
const check = (name, ok, info = '') => { ok ? passed++ : failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && info ? `  [${info}]` : ''}`) }
const now = Date.parse('2026-12-07T11:00:00Z')
const ago = (min) => new Date(now - min * 60_000).toISOString()
const head = (min = 1, sha = 'b'.repeat(40)) => ({ sha, date: ago(min), message: 'Website editor: update X' })
const run = (o) => ({ id: 1, head_sha: 'b'.repeat(40), status: 'completed', conclusion: 'success', created_at: ago(1), run_started_at: ago(1), updated_at: ago(0.5), html_url: 'https://github.com/run/1', ...o })
const st = (o) => assess({ branch: 'desktop-redesign', now, ...o })

// States
check('served = latest save -> published', st({ head: head(), served: 'b'.repeat(40) }).state === 'published')
check('served newer and includes it -> published', st({ head: head(), served: 'c'.repeat(40), includes: true }).state === 'published')
check('served older -> never published', st({ head: head(), served: 'a'.repeat(40), runs: [run()] }).state !== 'published')
check('successful build but website not serving it yet -> finishing, not published', st({ head: head(), served: 'a'.repeat(40), runs: [run()] }).state === 'finishing')
check('website unreadable after a successful build -> unchecked, not published', st({ head: head(), served: undefined, runs: [run()] }).state === 'unchecked')
check('built 6 minutes ago, still not served -> slow (Claude Code)', (() => { const s = st({ head: head(8), served: 'a'.repeat(40), runs: [run({ updated_at: ago(6) })] }); return s.state === 'slow' && describe(s, now).who === 'claude' })())
check('no build yet -> saved', st({ head: head(0.2), served: 'a'.repeat(40) }).state === 'saved')
check('queued -> waiting', st({ head: head(), served: 'a'.repeat(40), runs: [run({ status: 'queued', conclusion: null })] }).state === 'waiting')
check('in progress -> building with a timer', (() => { const s = st({ head: head(2), served: 'a'.repeat(40), runs: [run({ status: 'in_progress', conclusion: null, run_started_at: ago(1.5) })] }); return s.state === 'building' && /1:30/.test(describe(s, now).label) })())
check('queued for 11 minutes -> taking longer than usual', st({ head: head(11), served: 'a'.repeat(40), runs: [run({ status: 'queued', conclusion: null })] }).state === 'slow')
check('never started after 11 minutes -> slow, not started', st({ head: head(11), served: 'a'.repeat(40) }).why === 'not-started')
check('failed -> failed', st({ head: head(), served: 'a'.repeat(40), runs: [run({ conclusion: 'failure' })] }).state === 'failed')
check('own build cancelled, no newer save -> cancelled (you: save again)', (() => { const s = st({ head: head(), served: 'a'.repeat(40), runs: [run({ conclusion: 'cancelled' })] }); return s.state === 'cancelled' && describe(s, now).who === 'you' })())
check('earlier save cancelled by this one -> "includes your earlier save"', (() => {
  const s = st({ head: head(1), served: 'a'.repeat(40), runs: [run({ status: 'in_progress', conclusion: null, created_at: ago(1) }), run({ id: 2, head_sha: 'e'.repeat(40), conclusion: 'cancelled', created_at: ago(2) })] })
  return s.state === 'building' && /includes your earlier save/.test(describe(s, now).detail)
})())
check('staging wording: published on staging, live website unchanged', (() => { const d = describe(st({ head: head(), served: 'b'.repeat(40) }), now); return d.label === 'Published on staging' && /live website is unchanged until launch/.test(d.detail) })())
check('after launch (main): published on your website', describe(assess({ branch: 'main', now, head: head(), served: 'b'.repeat(40) }), now).label === 'Published on your website')

// Failures: who needs to act
const job = (step) => ({ steps: [{ name: 'Set up job', conclusion: 'success' }, { name: step, conclusion: 'failure' }] })
const ann = (...m) => m.map((message) => ({ annotation_level: 'failure', message }))
const why = (o) => explain({ run: { conclusion: 'failure' }, ...o })
let r = why({ job: job('Preview build (editors save to desktop-redesign only)'), annotations: ann('Validation failed on content/publications/vans.md: status: Invalid option: expected one of "Draft"|"Published"', 'Process completed with exit code 1.') })
check('content error -> you, with the file and field', r.who === 'you' && r.lines.length === 1 && /vans\.md/.test(r.lines[0]), JSON.stringify(r))
r = why({ job: job('Preview build (editors save to desktop-redesign only)'), annotations: ann('Publications: "Vans": the PDF vans.pdf is not in the private repository or the release.') })
check('publication PDF missing -> you', r.who === 'you' && /publication/i.test(r.what), JSON.stringify(r))
r = why({ job: job('Preview build (editors save to desktop-redesign only)'), annotations: ann('Publications: GitHub refused the publications key (PUBLICATIONS_TOKEN). It has probably expired.') })
check('expired PDF key -> you, renew the key', r.who === 'you' && /key/.test(r.what), JSON.stringify(r))
r = why({ job: job('Publish to Cloudflare Pages (staging only)'), annotations: ann('Authentication error [code: 10000]') })
check('Cloudflare key refused -> you', r.who === 'you' && /Cloudflare/.test(r.what), JSON.stringify(r))
r = why({ job: job('Publish to Cloudflare Pages (staging only)'), annotations: ann('A request to the Cloudflare API failed. fetch failed') })
check('Cloudflare hiccup -> nobody', r.who === 'nobody', JSON.stringify(r))
r = why({ job: job('Run bun install'), annotations: ann('error: GET https://registry.npmjs.org/react - 503') })
check('install hiccup -> nobody', r.who === 'nobody', JSON.stringify(r))
r = why({ run: { conclusion: 'timed_out' } })
check('timed out -> nobody', r.who === 'nobody', JSON.stringify(r))
r = why({ job: job('Nothing private in the built site'), annotations: ann('The original PDF vans.pdf is in the built site.') })
check('safety check -> Claude Code, not you', r.who === 'claude', JSON.stringify(r))
r = why({ job: job('Run bun run build:preview'), annotations: ann('src/components/desktop/dock.tsx(12,3): error TS2322: Type string is not assignable') })
check('code error -> Claude Code', r.who === 'claude', JSON.stringify(r))
r = why({ job: undefined, annotations: undefined })
check('no details available -> Claude Code, says it did not say why', r.who === 'claude' && /without saying why/.test(r.what), JSON.stringify(r))
r = why({ job: job('Preview build'), annotations: ann('x'.repeat(600)) })
check('long error lines are shortened', r.lines[0].length <= 300)

console.log(`\n${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
