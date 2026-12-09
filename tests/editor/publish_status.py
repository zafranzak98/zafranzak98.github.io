# Publish status in the website editor (/admin) and Publication PDFs (/admin/books/), 7 Dec 2026.
# The real panel (src/admin/publish-status.js) on a real build, with GitHub and the website's
# /version.json answered by this test, so no real build runs. Sveltia itself is replaced by a stand-in
# that only records the panel's save hook, so a "save" can be fired at any moment; a last part loads the
# real Sveltia to check the panel sits beside it without breaking it.
# Checks the acceptance tests agreed with Zafran: Saved at once; Building; Published ONLY once the
# website serves the latest save (or a later one that includes it); a newer save supersedes an older
# one; failures with their reason and who needs to act; stuck builds; the state after a reload; staging
# vs website wording; read-only use of GitHub and its request limits; keyboard and screen readers (axe).
# Run after `CMS_BRANCH=desktop-redesign bun run build:preview` and `python3 tests/editor/serve.py dist 4390 &`.
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = os.environ.get('PS_BASE', 'http://localhost:4390')
AXE = os.environ.get('AXE', '/tmp/axe/package/axe.min.js')
TOK = 'ghu_' + 'A' * 36
ENTRY = json.dumps({'backendName': 'github', 'id': 1, 'login': 'zafranzak98', 'token': TOK, 'refreshToken': 'ghr_' + 'R' * 60})
STUB = "window.CMS={registerCustomPage(){},registerEventListener(l){(window.__ps=window.__ps||[]).push(l)}};"
res = []
def check(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{str(info)[:400]}]' if info and not ok else ''), flush=True)
sha = lambda c: c * 40
iso = lambda t: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(t))

class GitHub:
    """The branch, its builds and the website's version, as each test sets them."""
    def __init__(s, branch='desktop-redesign'):
        s.branch, s.head, s.head_at, s.served, s.runs = branch, sha('a'), time.time() - 600, sha('a'), []
        s.jobs, s.annotations, s.compare, s.limited, s.refuse_token = {}, {}, {}, False, False
        s.calls, s.writes, s.auth = [], [], []
    def save(s, c, at=None): s.head, s.head_at = sha(c), at or time.time()
    def run(s, c, status, conclusion=None, rid=None, started=None, updated=None):
        r = {'id': rid or (len(s.runs) + 100), 'head_sha': sha(c), 'status': status, 'conclusion': conclusion,
             'created_at': iso(started or time.time() - 30), 'run_started_at': iso(started or time.time() - 30),
             'updated_at': iso(updated or time.time()), 'html_url': f'https://github.com/zafranzak98/zafranzak98.github.io/actions/runs/{rid or len(s.runs) + 100}'}
        s.runs = [r] + [x for x in s.runs if x['head_sha'] != sha(c)]
        return r
    def api(s, route):
        req = route.request; url = req.url
        if req.method != 'GET': s.writes.append((req.method, url))
        s.calls.append(url); s.auth.append('authorization' in req.headers)
        if s.limited: return route.fulfill(status=403, headers={'x-ratelimit-remaining': '0', 'x-ratelimit-reset': str(int(time.time()) + 3600), 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset'}, json={'message': 'API rate limit exceeded'})
        if s.refuse_token and 'authorization' in req.headers: return route.fulfill(status=403, headers={'x-ratelimit-remaining': '4000', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-ratelimit-remaining'}, json={'message': 'Resource not accessible by integration'})
        ok = lambda data: route.fulfill(json=data, headers={'access-control-allow-origin': '*'})
        if re.search(r'/branches/', url): return ok({'name': s.branch, 'commit': {'sha': s.head, 'commit': {'message': 'Website editor: update Publication "vans"', 'committer': {'date': iso(s.head_at)}}}})
        if '/workflows/' in url: return ok({'workflow_runs': s.runs})
        m = re.search(r'/actions/runs/(\d+)/jobs', url)
        if m: return ok({'jobs': s.jobs.get(int(m.group(1)), [])})
        m = re.search(r'/check-runs/(\d+)/annotations', url)
        if m: return ok(s.annotations.get(int(m.group(1)), []))
        m = re.search(r'/compare/(\w+)\.\.\.(\w+)', url)
        if m: return ok({'status': s.compare.get((m.group(1), m.group(2)), 'behind')})
        return route.fulfill(status=404, json={'message': 'Not Found'})
    def version(s, route): route.fulfill(json={'commit': s.served}, headers={'cache-control': 'no-store'})
    def config(s, route):
        resp = route.fetch(); body = resp.text()
        route.fulfill(response=resp, body=re.sub(r'(?m)^(\s+branch:\s*)\S+', r'\g<1>' + s.branch, body, count=1))

def page_with(b, gh, path='/admin/', stub=True, width=1440, clock=False, axe=False):
    # axe is added by the test itself, which the page's security policy would refuse: only then is it bypassed.
    ctx = b.new_context(viewport={'width': width, 'height': 900}, bypass_csp=axe)
    ctx.route('https://api.github.com/**', gh.api)
    ctx.route('**/version.json*', gh.version)
    ctx.route('**/admin/config.yml', gh.config)
    if stub:
        ctx.route('**/admin/sveltia-cms.js', lambda r: r.fulfill(body=STUB, content_type='text/javascript'))
        # The stand-in cannot match Sveltia's integrity hash: only that one attribute is removed.
        def page(r):
            resp = r.fetch(); body = re.sub(r'(<script src="/admin/sveltia-cms.js") integrity="[^"]+"', r'\1', resp.text())
            r.fulfill(response=resp, body=body)
        ctx.route(re.compile(r'.*/admin/(books/)?(index\.html)?$'), page)
    ctx.add_init_script(f"localStorage.setItem('sveltia-cms.user', {json.dumps(ENTRY)});")
    # Every label the panel ever shows, to prove "Published" never appeared too early.
    ctx.add_init_script("window.__labels=[];new MutationObserver(()=>{const l=document.querySelector('#publish-status .ps-label');if(l&&window.__labels.at(-1)!==l.textContent)window.__labels.push(l.textContent)}).observe(document,{subtree:true,childList:true,characterData:true});")
    pg = ctx.new_page()
    if clock: pg.clock.install()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + path)
    pg.wait_for_selector('#publish-status .ps-label', timeout=10000)
    return ctx, pg, errors

label = lambda pg: pg.locator('#publish-status .ps-label').text_content()
details = lambda pg: pg.locator('#ps-details').inner_text() if pg.locator('#ps-details').is_visible() else ''
def wait_label(pg, pattern, timeout=25000):
    try: pg.wait_for_function("p=>new RegExp(p).test(document.querySelector('#publish-status .ps-label').textContent)", arg=pattern, timeout=timeout); return True
    except Exception: return False
fire_save = lambda pg: pg.evaluate("()=>window.__ps.filter(l=>l.name==='postSave').forEach(l=>l.handler({}))")
labels = lambda pg: pg.evaluate('window.__labels')

with sync_playwright() as p:
    b = p.chromium.launch()

    # 1. Publish -> Saved at once -> Building -> Published only once staging serves it.
    gh = GitHub(); ctx, pg, errs = page_with(b, gh)
    check('1a on opening: the latest save is shown as published when staging serves it', wait_label(pg, '^Published on staging$'), label(pg))
    t0 = time.time(); fire_save(pg)
    check('1b Publish shows "Saved" within a second, before GitHub lists the save', wait_label(pg, '^Saved', 1500) and time.time() - t0 < 1.5, label(pg))
    pg.wait_for_timeout(3500)
    check('1c still Saved (not Published) while GitHub still shows the previous version', label(pg).startswith('Saved'), label(pg))
    gh.save('b'); pg.wait_for_timeout(11000)
    check('1d new save, no build yet: "building starts shortly"', label(pg) == 'Saved · building starts shortly', label(pg))
    gh.run('b', 'queued'); pg.wait_for_timeout(10500)
    check('1e queued: waiting for GitHub', 'waiting for GitHub' in label(pg), label(pg))
    gh.run('b', 'in_progress', started=time.time() - 75); pg.wait_for_timeout(10500)
    check('1f running: "Building staging" with a timer and the usual time', re.match(r'^Building staging · \d+:\d\d \(about 2 min, or 10 if a PDF changed\)$', label(pg)), label(pg))
    a = label(pg); pg.wait_for_timeout(2100)
    check('1g the timer moves without asking GitHub', label(pg) != a, f'{a} / {label(pg)}')
    gh.run('b', 'completed', 'success'); pg.wait_for_timeout(10500)
    check('1h build finished but staging serves the old version: NOT published', label(pg).startswith('Built ·'), label(pg))
    gh.served = sha('b')
    check('1i published once staging serves the new version', wait_label(pg, '^Published on staging$', 12000), label(pg))
    seen = labels(pg); first_pub_after_save = [i for i, l in enumerate(seen) if l.startswith('Saved')]
    early = [l for l in seen[first_pub_after_save[0]:-1] if l.startswith('Published')] if first_pub_after_save else ['no Saved']
    check('1j "Published" never appeared between the save and staging serving it', not early, seen)
    pg.locator('.ps-pill').click()
    check('1k details say staging, and that the live website is unchanged until launch', 'live website is unchanged until launch' in details(pg), details(pg))
    check('1l no page errors', not errs, errs)
    ctx.close()

    # 2. Two quick saves: the first is included in the second, which is followed to Published.
    gh = GitHub(); gh.save('b', time.time() - 60); gh.run('b', 'in_progress', rid=201, started=time.time() - 50)
    ctx, pg, errs = page_with(b, gh)
    check('2a first save building', wait_label(pg, '^Building staging'), label(pg))
    gh.save('c'); gh.runs[0].update(status='completed', conclusion='cancelled', updated_at=iso(time.time())); gh.run('c', 'in_progress', rid=202, started=time.time() - 5)
    pg.wait_for_timeout(10500); pg.locator('.ps-pill').click()
    check('2b the panel follows the newer save, not the cancelled one', label(pg).startswith('Building staging') and 'failed' not in label(pg).lower(), label(pg))
    check('2c it says the earlier save is included', 'includes your earlier save' in details(pg), details(pg))
    gh.served = sha('b')  # staging still shows the first save only: not the latest
    pg.wait_for_timeout(10500)
    check('2d an older version on staging is never reported as published', not label(pg).startswith('Published'), label(pg))
    gh.run('c', 'completed', 'success', rid=202); gh.served = sha('c')
    check('2e published once staging serves the newer save', wait_label(pg, '^Published on staging$', 12000), label(pg))
    # A later version that includes the latest save also counts (GitHub compare says "ahead").
    gh.save('d'); gh.run('d', 'completed', 'success', rid=203); gh.served = sha('e'); gh.compare[(sha('d'), sha('e'))] = 'ahead'
    check('2f staging serving a later version that includes the save counts as published', wait_label(pg, '^Published on staging$', 70000) and labels(pg)[-1] == 'Published on staging', labels(pg)[-3:])
    ctx.close()

    # 3. A failed build: the reason in plain words, who acts, and a link to the record.
    gh = GitHub(); gh.save('b', time.time() - 200)
    gh.run('b', 'completed', 'failure', rid=301)
    gh.jobs[301] = [{'id': 9301, 'conclusion': 'failure', 'steps': [{'name': 'Set up job', 'conclusion': 'success'}, {'name': 'Preview build (editors save to desktop-redesign only)', 'conclusion': 'failure'}]}]
    gh.annotations[9301] = [{'annotation_level': 'failure', 'message': 'Validation failed on content/publications/vans.md: status: Invalid option: expected one of "Draft"|"Published"'}, {'annotation_level': 'failure', 'message': 'Process completed with exit code 1.'}]
    ctx, pg, errs = page_with(b, gh)
    check('3a failed build shown as not published', wait_label(pg, '^Not published · build failed'), label(pg))
    d = details(pg)
    check('3b details open by themselves', bool(d), d)
    check('3c says who needs to act (you, a content problem)', 'You need to act' in d and "does not fit the website's rules" in d, d)
    check('3d shows the build\'s own error line, naming the file and field', 'vans.md' in d and 'status' in d and 'exit code' not in d, d)
    check('3e links to the build record', pg.locator('.ps-run').get_attribute('href').endswith('/runs/301'))
    ctx.close()
    # The same failure in a code step goes to Claude Code.
    gh = GitHub(); gh.save('b', time.time() - 200); gh.run('b', 'completed', 'failure', rid=302)
    gh.jobs[302] = [{'id': 9302, 'conclusion': 'failure', 'steps': [{'name': 'Nothing private in the built site', 'conclusion': 'failure'}]}]
    gh.annotations[9302] = [{'annotation_level': 'failure', 'message': 'The original PDF vans.pdf is in the built site.'}]
    ctx, pg, errs = page_with(b, gh); wait_label(pg, '^Not published')
    check('3f a safety-check failure says Claude Code needs to act', 'Claude Code needs to act' in details(pg), details(pg))
    ctx.close()

    # 4. Stuck: queued for 21 minutes -> "Taking longer than usual", never Published. (A queued save gets
    # twice the usual patience, 20 minutes, because staging builds run one at a time: cdcb8db.)
    gh = GitHub(); gh.save('b', time.time() - 1260); gh.run('b', 'queued', started=time.time() - 1250)
    ctx, pg, errs = page_with(b, gh)
    check('4a stuck build: taking longer than usual', wait_label(pg, '^Taking longer than usual$'), label(pg))
    check('4b with what to do, and nobody at fault yet', 'Nobody needs to act' in details(pg) and 'githubstatus.com' in details(pg), details(pg))
    ctx.close()

    # 5. Reload mid-build, and after a failure: the status comes back from GitHub, not from this tab.
    gh = GitHub(); gh.save('b', time.time() - 90); gh.run('b', 'in_progress', rid=501, started=time.time() - 80)
    ctx, pg, errs = page_with(b, gh); wait_label(pg, '^Building')
    pg.reload(); pg.wait_for_selector('#publish-status')
    check('5a reloaded mid-build: still Building', wait_label(pg, '^Building staging'), label(pg))
    gh.run('b', 'completed', 'failure', rid=501); gh.jobs[501] = []
    wait_label(pg, '^Not published', 15000); pg.reload(); pg.wait_for_selector('#publish-status')
    check('5b reloaded after a failure: still shows the failure', wait_label(pg, '^Not published · build failed'), label(pg))
    ctx.close()
    # Leaving and coming back: a hidden tab asks nothing; becoming visible checks at once.
    gh = GitHub(); ctx, pg, errs = page_with(b, gh); wait_label(pg, '^Published')
    pg.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}")
    n = len(gh.calls); gh.save('b'); gh.run('b', 'in_progress', started=time.time() - 10); pg.wait_for_timeout(12000)
    check('5c a hidden tab does not ask GitHub', len(gh.calls) == n, f'{n} -> {len(gh.calls)}')
    pg.evaluate("()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}")
    check('5d coming back shows the new save at once', wait_label(pg, '^Building staging', 3000), label(pg))
    ctx.close()

    # 6. Wording follows where the editor saves: staging now, "your website" after launch (main).
    gh = GitHub(branch='main'); ctx, pg, errs = page_with(b, gh)
    check('6a saving to main: "Published on your website"', wait_label(pg, '^Published on your website$'), label(pg))
    check('6b and asks about the live deploy workflow, not staging', any('/workflows/deploy.yml/' in u for u in gh.calls) and not any('staging.yml' in u for u in gh.calls), [u for u in gh.calls if 'workflows' in u][:2])
    ctx.close()

    # 7. Safety: reads only; falls back without the sign-in; GitHub's limit pauses it, never "Published".
    gh = GitHub(); ctx, pg, errs = page_with(b, gh); wait_label(pg, '^Published'); fire_save(pg); gh.save('b'); gh.run('b', 'completed', 'failure', rid=701); pg.wait_for_timeout(12000)
    check('7a only GET requests to GitHub (nothing started, re-run or cancelled)', not gh.writes, gh.writes)
    check('7b uses the editor sign-in for reading', any(gh.auth), gh.auth[:3])
    ctx.close()
    gh = GitHub(); gh.refuse_token = True; ctx, pg, errs = page_with(b, gh)
    check('7c sign-in refused for reading: falls back to GitHub\'s public API', wait_label(pg, '^Published on staging$') and gh.auth[-1] is False, gh.auth[-4:])
    ctx.close()
    gh = GitHub(); gh.save('b'); ctx, pg, errs = page_with(b, gh); gh.limited = True
    wait_label(pg, 'paused|Saved|Building', 15000); gh.limited = True; pg.wait_for_timeout(11000)
    n = len(gh.calls); pg.wait_for_timeout(11000)
    check('7d GitHub\'s request limit: says the status is paused until a time', wait_label(pg, '^Status paused until \\d\\d:\\d\\d$', 15000), label(pg))
    check('7e and stops asking GitHub until then', len(gh.calls) == n, f'{n} -> {len(gh.calls)}')
    check('7f never says Published while it cannot check', not any(l.startswith('Published') for l in labels(pg)), labels(pg))
    ctx.close()

    # 8. Keyboard, screen readers, axe; phone size; Publication PDFs; real Sveltia beside it.
    gh = GitHub(); gh.save('b', time.time() - 300); gh.run('b', 'completed', 'failure', rid=801)
    gh.jobs[801] = [{'id': 9801, 'conclusion': 'failure', 'steps': [{'name': 'Publish to Cloudflare Pages (staging only)', 'conclusion': 'failure'}]}]
    gh.annotations[9801] = [{'annotation_level': 'failure', 'message': 'A request to the Cloudflare API failed.'}]
    ctx, pg, errs = page_with(b, gh, axe=True); wait_label(pg, '^Not published')
    live = pg.locator('#publish-status [role=status]').text_content()
    check('8a the change is announced to screen readers, with who acts', live.startswith('Publishing status: Not published') and 'Nobody needs to act' in live, live)
    pg.locator('.ps-pill').focus(); pg.keyboard.press('Escape')
    check('8b Escape closes the details and keeps focus on the button', not pg.locator('#ps-details').is_visible() and pg.evaluate("document.activeElement.className") == 'ps-pill')
    pg.keyboard.press('Enter')
    check('8c Enter opens them again (aria-expanded follows)', pg.locator('#ps-details').is_visible() and pg.locator('.ps-pill').get_attribute('aria-expanded') == 'true')
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("async()=>(await axe.run('#publish-status',{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']})).violations.map(v=>v.id+': '+v.nodes.length)")
    check('8d axe: no accessibility problems in the panel (details open)', not v, v)
    ctx.close()
    gh = GitHub(); ctx, pg, errs = page_with(b, gh, width=390); wait_label(pg, '^Published')
    box = pg.locator('.ps-pill').bounding_box()
    check('8e phone: the status fits the screen, above the editor\'s bottom bar', box['x'] >= 0 and box['x'] + box['width'] <= 390 and box['y'] + box['height'] <= 900 - 72, box)
    ctx.close()
    gh = GitHub(); ctx, pg, errs = page_with(b, gh, path='/admin/books/'); wait_label(pg, '^Published'); fire_save(pg); pg.wait_for_timeout(600)
    check('8f Publication PDFs: the panel follows the website, and a PDF save explains it does not rebuild the website by itself', label(pg) == 'Published on staging' and 'not rebuilt by this save' in details(pg), f'{label(pg)} | {details(pg)}')
    ctx.close()
    # The real Sveltia (signed out, so nothing reaches GitHub through it): its sign-in page still works.
    gh = GitHub(); ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx.route('https://api.github.com/**', gh.api); ctx.route('**/version.json*', gh.version)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    console = []; pg.on('console', lambda m: console.append(m.text) if m.type == 'error' else None)
    pg.goto(BASE + '/admin/'); pg.wait_for_selector('#publish-status .ps-label')
    check('8g real editor: the panel loads beside Sveltia (security policy and integrity accepted)', wait_label(pg, '^Published on staging$'), label(pg))
    check('8h real editor: Sveltia still shows its sign-in', pg.get_by_role('button', name=re.compile('Sign In', re.I)).count() > 0, pg.inner_text('body')[:200])
    check('8i no errors from the panel', not errs and not [c for c in console if 'publish' in c.lower() or 'integrity' in c.lower()], errs + console)
    ctx.close()
    b.close()
print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
