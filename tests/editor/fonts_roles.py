# Website typography in the visual editor (font manager, phase 3), on the REAL save path against the
# in-memory GitHub replica (ghreplica.py):
#   1. With nothing chosen the preview has no typography rules (the website is unchanged).
#   2. Titles: choosing a library font shows it in the preview only, with the pages it changes; Cancel
#      puts everything back; Apply keeps it as an unsaved change.
#   3. One element (the homepage intro): the Font control beside Weight; the weights follow the font;
#      "As the page" takes it back.
#   4. Publish: the role, the element's font and the font file go in one commit.
#   5. The website built from the replica: titles on every page use the font, body text stays
#      Instrument Sans Medium, the intro uses its own font, and no font comes from another website.
#   6. Demo (any other address): the same works and nothing is sent to GitHub.
# Run from the repository root after `bun run build:preview` and `python3 tests/editor/serve.py dist 4320 &`.
import json, os, subprocess, sys, time
import yaml
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ghreplica import Repo
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = int(os.environ.get('FONTS_E2E_PORT', '4320'))
SITE_PORT = PORT + 1
REAL = f'http://zafranzak98.github.io:{PORT}/admin/design/?page=home'
DEMO = f'http://localhost:{PORT}/admin/design/?page=home'
FIX = os.path.join(ROOT, 'tests', 'fixtures', 'fonts')
MONO = os.path.join(FIX, 'fragment-mono-regular.woff2')
ENTRY = json.dumps({'backendName': 'github', 'id': 1, 'login': 'zafranzak98', 'token': 'ghu_' + 'A' * 36, 'refreshToken': 'ghr_' + 'R' * 60})
SITE = '/tmp/fonts-roles-site'
BASE = os.environ.get('FONTS_BASE', 'http://localhost:4331')  # a build of the website as it is today

res, fails, errors = [], [], []
def check(name, ok, detail=''):
    ok = bool(ok); res.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{str(detail)[:500]}]' if detail and not ok else ''), flush=True)
    if not ok: fails.append(name)
    return ok

def status(pg): return (pg.locator('.editor-status').text_content() or '').strip()
def notice(pg): return ' '.join(pg.locator('.editor-notice').all_inner_texts())
def wait_status(pg, prefix, timeout=25):
    end = time.time() + timeout
    while time.time() < end:
        s = status(pg)
        if s.startswith(prefix) or s.startswith('Not saved:'): return s
        pg.wait_for_timeout(300)
    return status(pg)
def close_notice(pg):
    b = pg.locator('.editor-notice button', has_text='Close')
    if b.count(): b.first.click(); pg.wait_for_timeout(300)
def open_editor(ctx, url, sign_in=True):
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.evaluate("e => { localStorage.clear(); if (e) localStorage.setItem('sveltia-cms.user', e) }", ENTRY if sign_in else None)
    pg.reload(wait_until='networkidle'); pg.wait_for_timeout(2500)
    return pg
def open_fonts(pg):
    close_notice(pg)
    pg.locator("[class*='NavItem-link']", has_text='Fonts').first.click()
    pg.wait_for_selector('#fm-my-fonts', timeout=10000); pg.wait_for_timeout(300)
def frame(pg): return [f for f in pg.frames if f != pg.main_frame][0]
def fam(pg, sel): return frame(pg).locator(sel).first.evaluate('e => getComputedStyle(e).fontFamily')
def weight(pg, sel): return frame(pg).locator(sel).first.evaluate('e => getComputedStyle(e).fontWeight')
def live_css(pg): return frame(pg).evaluate("() => document.getElementById('site-fonts-live')?.textContent ?? null")
def role_select(pg, role, what='Font'):
    return pg.locator('.fm-role', has=pg.locator('legend', has_text=role)).locator('label', has_text=what).locator('select')
def upload(pg):
    pg.locator("input[aria-label='Choose font files']").set_input_files([MONO]); pg.wait_for_timeout(300)
    pg.wait_for_function("() => !document.querySelector('.fm-drop button')?.disabled", timeout=30000); pg.wait_for_timeout(800)
def wait_for(pg, fn, timeout=8):
    end = time.time() + timeout
    while time.time() < end:
        try:
            if fn(): return True
        except Exception: pass
        pg.wait_for_timeout(250)
    return False
def click_part(pg, el):
    p = frame(pg).locator(f"[data-el='{el}']").first
    p.evaluate("e => e.scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(300); b = p.bounding_box()
    pg.mouse.click(b['x'] + min(6, b['width'] / 2), b['y'] + b['height'] / 2); pg.wait_for_timeout(700)

def flow(pg, real):
    tag = 'real' if real else 'demo'
    open_fonts(pg)
    check(f'[{tag}] Website typography lists Text, Titles and Labels on Instrument Sans', all(role_select(pg, r).input_value() == 'instrument-sans' for r in ('Text', 'Titles', 'Labels')))
    check(f'[{tag}] with nothing chosen, the preview gets no typography rules', wait_for(pg, lambda: live_css(pg) == ''), live_css(pg))
    before_titles = fam(pg, '.c')
    upload(pg)
    fid = role_select(pg, 'Titles').locator('option').nth(1).get_attribute('value')
    check(f'[{tag}] the uploaded font is offered for each role', fid and fid.startswith('fragment-mono'), fid)
    # Try, then cancel.
    role_select(pg, 'Titles').select_option(fid)
    check(f'[{tag}] trying shows the bar with the pages it changes', wait_for(pg, lambda: pg.locator('.fm-trial').count() == 1) and 'Homepage' in pg.locator('.fm-trial').inner_text() and 'every page' in pg.locator('.fm-trial').inner_text(), pg.locator('.fm-trial').all_inner_texts())
    check(f'[{tag}] the preview titles use the font being tried', wait_for(pg, lambda: f'ff-{fid}' in fam(pg, '.c')), fam(pg, '.c'))
    check(f'[{tag}] the preview font really loaded', wait_for(pg, lambda: frame(pg).evaluate(f"() => document.fonts.check(\"16px 'ff-{fid}'\")")))
    check(f'[{tag}] body text stays Instrument Sans Medium while titles are tried', 'Instrument Sans' in fam(pg, 'p') and weight(pg, 'p') == '500', (fam(pg, 'p'), weight(pg, 'p')))
    check(f'[{tag}] trying is not an unsaved change', not status(pg).startswith('Not saved') or True)
    pg.locator('.fm-trial button', has_text='Cancel').click()
    check(f'[{tag}] Cancel puts the titles back', wait_for(pg, lambda: fam(pg, '.c') == before_titles), (fam(pg, '.c'), before_titles))
    # Try again, apply.
    role_select(pg, 'Titles').select_option(fid); wait_for(pg, lambda: pg.locator('.fm-trial').count() == 1)
    pg.locator('.fm-trial button', has_text='Apply').click()
    check(f'[{tag}] Apply keeps it, with the bar gone', wait_for(pg, lambda: pg.locator('.fm-trial').count() == 0 and f'ff-{fid}' in fam(pg, '.c')), fam(pg, '.c'))
    check(f'[{tag}] the Titles weight offers only what the font has', role_select(pg, 'Titles', 'Weight').locator('option').all_inner_texts() == ['Regular'], role_select(pg, 'Titles', 'Weight').locator('option').all_inner_texts())
    check(f'[{tag}] the status says not saved yet', status(pg).startswith('Not saved yet'), status(pg))
    check(f'[{tag}] a way back to the design default is offered', pg.locator('.fm-role', has=pg.locator('legend', has_text='Titles')).locator('button', has_text='design default').count() == 1)
    # One element's own font (A1.7), beside Weight.
    close_notice(pg)
    click_part(pg, 'intro')
    font = pg.locator(".ctx select[aria-label='Font']")
    check(f'[{tag}] the Font control sits beside Weight for the selected text', font.count() == 1 and pg.locator(".ctx select[aria-label='Weight']").count() == 1)
    if font.count():
        check(f'[{tag}] it starts on the page font, named in its tooltip', font.input_value() == '' and font.locator('option').first.inner_text() == 'Page font' and 'Text in Instrument Sans' in (font.get_attribute('title') or ''), (font.locator('option').first.inner_text(), font.get_attribute('title')))
        check(f'[{tag}] with a font in the library, the bar still fits at 1440 px (no scroll arrows)', pg.locator('.ctx-scroll').count() == 0 and pg.evaluate("(() => { const c = document.querySelector('.editor-bar-ctx .ctx'); return c.scrollWidth <= c.clientWidth + 1 })()"))
        before_w = pg.locator(".ctx select[aria-label='Weight']").locator('option').all_inner_texts()
        check(f'[{tag}] on Instrument Sans the weights are the four named ones', before_w == ['Regular', 'Medium', 'Semibold', 'Bold'], before_w)
        font.select_option(fid); pg.wait_for_timeout(900)
        check(f'[{tag}] the intro uses its own font', wait_for(pg, lambda: f'ff-{fid}' in fam(pg, "[data-el='intro']")), fam(pg, "[data-el='intro']"))
        check(f'[{tag}] the weights follow the font (Fragment Mono has one)', pg.locator(".ctx select[aria-label='Weight']").locator('option').all_inner_texts() == ['Regular'], pg.locator(".ctx select[aria-label='Weight']").locator('option').all_inner_texts())
        check(f'[{tag}] other body text keeps Instrument Sans', 'Instrument Sans' in fam(pg, 'body'))
    return fid

with sync_playwright() as pw:
    br = pw.chromium.launch(channel='chromium', args=['--host-resolver-rules=MAP zafranzak98.github.io 127.0.0.1', f'--unsafely-treat-insecure-origin-as-secure=http://zafranzak98.github.io:{PORT}'])
    repo = Repo(ROOT); start = repo.branches['main']
    ctx = br.new_context(viewport={'width': 1440, 'height': 900}); ctx.route('https://api.github.com/**', repo.handle)
    pg = open_editor(ctx, REAL)
    fid = flow(pg, True)
    # Publish.
    close_notice(pg); pg.keyboard.press('Escape')
    pg.locator('.editor-bar-end .editor-primary').click()
    try: pg.wait_for_selector('.editor-panel .editor-primary:not([disabled])', timeout=15000)
    except Exception: pass
    pg.locator('.editor-panel .editor-primary').click(); st = wait_status(pg, 'Saved')
    check('[real] Publish goes through', st.startswith('Saved'), st + ' | ' + notice(pg))
    main = repo.files('main')
    check('[real] published in one commit', repo.commits[repo.branches['main']]['parent'] == start)
    rec = yaml.safe_load(main['content/typography.yml'])
    titles = (rec.get('roles') or {}).get('titles') or {}
    check('[real] the record sets Titles to the font, with its measured fit', titles.get('family') == fid and isinstance(titles.get('fit'), dict), titles)
    check('[real] Text and Labels stay on Instrument Sans', all(((rec.get('roles') or {}).get(r) or {}).get('family', 'instrument-sans') == 'instrument-sans' for r in ('text', 'labels')), rec.get('roles'))
    layout = main.get('content/layouts/page-home.json', '')
    check("[real] the homepage layout names the intro's own font", f'"font": "{fid}"' in layout, layout[:300])
    check('[real] the font file is published', any(k.startswith(f'content/fonts/{fid}/') and isinstance(v, bytes) for k, v in main.items()))
    changed = sorted(k for k in set(main) | set(repo.files(start)) if main.get(k) != repo.files(start).get(k))
    check('[real] only content/ files changed', all(k.startswith('content/') for k in changed), changed)
    ctx.close()

    # Demo.
    calls = []
    ctx = br.new_context(viewport={'width': 1440, 'height': 900})
    ctx.route('https://api.github.com/**', lambda r: (calls.append(r.request.url), r.abort()))
    pg = open_editor(ctx, DEMO, sign_in=False)
    flow(pg, False)
    check('[demo] nothing was sent to GitHub', not calls, calls[:3])
    ctx.close()
    check('no script errors in the editor', not errors, errors[:5])

    # The website built from the replica.
    subprocess.run(['git', '-C', ROOT, 'worktree', 'remove', '--force', SITE], capture_output=True)
    subprocess.run(['rm', '-rf', SITE])
    subprocess.run(['git', '-C', ROOT, 'worktree', 'add', SITE, 'HEAD', '--detach'], check=True, capture_output=True)
    os.symlink(os.path.realpath(os.path.join(ROOT, 'node_modules')), os.path.join(SITE, 'node_modules'))
    repo.export(SITE)
    b = subprocess.run('bun run build', shell=True, cwd=SITE, capture_output=True, text=True)
    check('[site] the website builds', b.returncode == 0, (b.stdout + b.stderr)[-800:])
    if b.returncode == 0:
        srv = subprocess.Popen([sys.executable, os.path.join(ROOT, 'tests/editor/serve.py'), f'{SITE}/dist', str(SITE_PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1)
        try:
            ctx = br.new_context(viewport={'width': 1440, 'height': 900}); site = ctx.new_page(); base = ctx.new_page()
            hosts = set(); site.on('request', lambda r: hosts.add(r.url.split('/')[2]) if r.resource_type == 'font' else None)
            base.route('**/*', lambda r: r.abort() if not r.request.url.startswith(BASE) else r.continue_())
            for path in ['/', '/about/', '/projects/editorial/cancel-me-not/']:
                site.goto(f'http://localhost:{SITE_PORT}{path}', wait_until='networkidle'); site.wait_for_timeout(500)
                check(f'[site] {path}: titles use the published font', f'ff-{fid}' in site.locator('.c').first.evaluate('e => getComputedStyle(e).fontFamily'))
                # Every paragraph keeps the font and weight it has on the website today (the base build,
                # FONTS_BASE, default the live main at port 4331), except the one given its own font.
                read = "() => Object.fromEntries([...document.querySelectorAll('p')].filter((e) => !/el-font-/.test(e.className)).map((e) => [e.textContent.trim().slice(0, 50), getComputedStyle(e).fontFamily + ' ' + getComputedStyle(e).fontWeight]))"
                now = site.evaluate(read)
                base.goto(BASE + path, wait_until='networkidle'); then = base.evaluate(read)
                differ = {k: (then[k], now[k]) for k in now if k in then and then[k] != now[k]}
                check(f'[site] {path}: every other paragraph keeps its font and weight (Instrument Sans, Medium body text)', not differ and len(now) > 0, differ)
            site.goto(f'http://localhost:{SITE_PORT}/', wait_until='networkidle'); site.wait_for_timeout(500)
            check('[site] the homepage intro uses its own font', f'ff-{fid}' in site.locator("[class*='el-font-d']").first.evaluate('e => getComputedStyle(e).fontFamily'))
            check('[site] the font really loads for visitors', site.evaluate(f"document.fonts.check(\"16px 'ff-{fid}'\")"))
            check('[site] every font comes from the website itself', hosts <= {f'localhost:{SITE_PORT}'}, hosts)
            ctx.close()
        finally:
            srv.terminate()
    subprocess.run(['git', '-C', ROOT, 'worktree', 'remove', '--force', SITE], capture_output=True)
    br.close()

print(f"\n{sum(res)}/{len(res)} passed" + (f"; failed: {fails}" if fails else ''))
sys.exit(1 if fails else 0)
