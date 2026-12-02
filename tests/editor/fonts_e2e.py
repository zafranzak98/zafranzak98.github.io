# End-to-end test of the font library in the visual editor (font manager, phase 2), on the REAL save
# path against the in-memory GitHub replica (ghreplica.py), plus the demo.
#   1. Upload: four fixture fonts and two files that are not fonts, through the Fonts panel.
#   2. Save draft: one commit on design-drafts with the record and the exact font bytes; main untouched.
#   3. Recovery: a reload brings the unsaved fonts back from this browser.
#   4. Another browser: the fonts draft is offered, opened, and published with the page in one commit;
#      only content/ files change, the font files are byte-identical.
#   5. The website is built from the published replica: no errors, no font files emitted (no role
#      uses the new fonts yet), so the website looks exactly as before.
#   6. Demo (any other address): the same panel works and nothing is sent to GitHub.
# Run from the repository root after `bun run build:preview` and
# `python3 tests/editor/serve.py dist 4320 &`. FONTS_E2E_SKIP_BUILD=1 skips step 5.
import json, os, subprocess, sys, time
import yaml
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ghreplica import Repo
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = int(os.environ.get('FONTS_E2E_PORT', '4320'))
REAL = f'http://zafranzak98.github.io:{PORT}/admin/design/?page=home'
DEMO = f'http://localhost:{PORT}/admin/design/?page=home'
FIX = os.path.join(ROOT, 'tests', 'fixtures', 'fonts')
FONTS = ['fragment-mono-regular.woff2', 'instrument-sans-variable.woff2', 'sporting-grotesque-bold.ttf', 'steps-mono.otf']
ENTRY = json.dumps({'backendName': 'github', 'id': 1, 'login': 'zafranzak98', 'token': 'ghu_' + 'A' * 36, 'refreshToken': 'ghr_' + 'R' * 60})
SCRATCH = '/tmp/fonts-e2e'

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
def open_editor(ctx, url, sign_in=True, clear=True):
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url)
    if clear: pg.evaluate("e => { localStorage.clear(); if (e) localStorage.setItem('sveltia-cms.user', e) }", ENTRY if sign_in else None)
    pg.reload(wait_until='networkidle'); pg.wait_for_timeout(2500)
    return pg
def open_fonts(pg):
    pg.locator("[class*='NavItem'] button, [class*='NavItem'] a, [class*='NavItem-link']", has_text='Fonts').first.click()
    pg.wait_for_selector('#fm-my-fonts', timeout=10000); pg.wait_for_timeout(300)
def close_notice(pg):
    b = pg.locator('.editor-notice button', has_text='Close')
    if b.count(): b.first.click(); pg.wait_for_timeout(300)
def panel(pg): return ' '.join(pg.locator('.fm-result, .fm-list').all_inner_texts())
def upload(pg, files):
    pg.locator("input[aria-label='Choose font files']").set_input_files(files)
    pg.wait_for_timeout(300)
    pg.wait_for_function("() => !document.querySelector('.fm-drop button')?.disabled", timeout=30000); pg.wait_for_timeout(800)

with sync_playwright() as pw:
    # The real website is https, a secure page; the test address is plain http, so Chrome is told to treat
    # it as secure too (the font fingerprint uses crypto.subtle, which only secure pages have).
    br = pw.chromium.launch(channel='chromium', args=['--host-resolver-rules=MAP zafranzak98.github.io 127.0.0.1', f'--unsafely-treat-insecure-origin-as-secure=http://zafranzak98.github.io:{PORT}'])
    repo = Repo(ROOT)
    start_main = repo.branches['main']; start_files = dict(repo.files('main'))
    ctx = br.new_context(viewport={'width': 1440, 'height': 900}); ctx.route('https://api.github.com/**', repo.handle)

    # 1. Upload.
    pg = open_editor(ctx, REAL)
    open_fonts(pg)
    check('Fonts panel opens from the left rail, Instrument Sans listed first as built in', 'Built in' in panel(pg) and pg.locator('.fm-row').first.inner_text().startswith('Instrument Sans'), panel(pg))
    os.makedirs(SCRATCH, exist_ok=True)
    photo = os.path.join(SCRATCH, 'holiday-photo.woff2')  # a PNG renamed to look like a font
    open(photo, 'wb').write(b'\x89PNG\r\n\x1a\n' + b'\0' * 2000)
    cut = os.path.join(SCRATCH, 'cut-off.ttf')
    open(cut, 'wb').write(open(os.path.join(FIX, 'sporting-grotesque-bold.ttf'), 'rb').read()[:3000])
    upload(pg, [os.path.join(FIX, f) for f in FONTS] + [photo, cut])
    text = panel(pg)
    check('four fonts added', text.lower().count(': added as a new font') == 4 and pg.locator('.fm-list .fm-row').count() == 5, text)
    check('the renamed photo is refused with a reason', 'holiday-photo.woff2: This is not a font file' in text, text)
    check('the cut-off font is refused with a reason', 'cut-off.ttf:' in text, text)
    check('the status says the fonts are not saved yet', status(pg).startswith('Not saved yet'), status(pg))
    # Uploading the same file again is refused as a duplicate.
    upload(pg, [os.path.join(FIX, 'steps-mono.otf')])
    check('the same file again is refused as already in the library', 'steps-mono.otf' in panel(pg) and pg.locator('.fm-list .fm-row').count() == 5, panel(pg))
    check('nothing was sent to GitHub while adding fonts', repo.branches['main'] == start_main and 'design-drafts' not in repo.branches)

    # 2. Save draft.
    pg.locator('.editor-save').click(); st = wait_status(pg, 'Draft saved')
    check('Save draft saves the fonts', st.startswith('Draft saved'), st + ' | ' + notice(pg))
    check('one message says the fonts were saved with the draft', 'with your font changes' in notice(pg) or 'Fonts draft saved' in notice(pg), notice(pg))
    draft = repo.files('design-drafts') or {}
    rec = yaml.safe_load(draft.get('content/typography.yml', '') or '{}') or {}
    ids = sorted(f['id'] for f in rec.get('families', []))
    check('the draft holds the record with four families', len(ids) == 4, ids)
    fixtures = {f: open(os.path.join(FIX, f), 'rb').read() for f in FONTS}
    saved = {p: d for p, d in draft.items() if p.startswith('content/fonts/') and isinstance(d, bytes)}
    check('the draft holds four font files, byte for byte', len(saved) == 4 and sorted(saved.values()) == sorted(fixtures.values()), sorted(saved))
    check('every font file is inside content/fonts/<family>/', all(p.split('/')[2] in ids for p in saved), sorted(saved))
    check('the record is still valid YAML with the explanation at the top', draft.get('content/typography.yml', '').startswith('# The website'))
    check('main (the website) is unchanged by a draft', repo.branches['main'] == start_main)
    pg.wait_for_timeout(1200)  # recovery keeps the work half a second after each change

    # 3. Recovery after a reload (the draft is saved but not published, so the work is still unpublished).
    pg.reload(wait_until='networkidle'); pg.wait_for_timeout(3000)
    check('after a reload, the unsaved font work is brought back', 'font changes are back' in notice(pg), notice(pg))
    open_fonts(pg)
    check('the four fonts are listed again', pg.locator('.fm-list .fm-row').count() == 5, panel(pg))
    pg.close(); ctx.close()

    # 4. Another browser: offered the draft, opens it, publishes.
    ctx = br.new_context(viewport={'width': 1440, 'height': 900}); ctx.route('https://api.github.com/**', repo.handle)
    pg = open_editor(ctx, REAL)
    open_fonts(pg)
    check('a fresh browser starts from the website library (built-in only)', pg.locator('.fm-list .fm-row').count() == 1, panel(pg))
    offer = pg.locator('.fm-offer button', has_text='Open the fonts draft')
    check('the saved fonts draft is offered', offer.count() == 1, panel(pg))
    if offer.count():
        offer.click(); pg.wait_for_timeout(2500)
    check('opening the draft lists the four fonts', pg.locator('.fm-list .fm-row').count() == 5, panel(pg))
    check('the opened draft counts as not published', status(pg).startswith('Not saved yet'), status(pg))
    before = repo.branches['main']
    pg.locator('.editor-bar-end .editor-primary').click()
    try: pg.wait_for_selector('.editor-panel .editor-primary:not([disabled])', timeout=15000)
    except Exception: pass
    pg.locator('.editor-panel .editor-primary').click(); st = wait_status(pg, 'Saved')
    check('Publish goes through', st.startswith('Saved') or 'Nothing to publish' not in notice(pg) and repo.branches['main'] != before, st + ' | ' + notice(pg))
    main = repo.files('main')
    check('published in one commit', repo.commits[repo.branches['main']]['parent'] == before)
    changedfiles = sorted(k for k in set(main) | set(start_files) if main.get(k) != start_files.get(k))
    check('only content/ files changed on the website', changedfiles and all(k.startswith('content/') for k in changedfiles), changedfiles)
    pub = {p: d for p, d in main.items() if p.startswith('content/fonts/') and isinstance(d, bytes)}
    check('the four font files are on the website, byte for byte (from the draft branch)', len(pub) == 4 and sorted(pub.values()) == sorted(fixtures.values()), sorted(pub))
    rec = yaml.safe_load(main['content/typography.yml'])
    check('the published record lists the four families and keeps the roles on Instrument Sans', len(rec['families']) == 4 and all(r.get('family', 'instrument-sans') == 'instrument-sans' for r in (rec.get('roles') or {}).values()), rec.get('roles'))
    pg.wait_for_timeout(1500)
    check('after publishing, the fonts count as saved', not status(pg).startswith('Not saved'), status(pg))

    # Removing a published font, then publishing, deletes its file on the website.
    close_notice(pg)
    row = pg.locator('.fm-list .fm-row').nth(1); name = row.locator('.fm-name').inner_text()
    row.locator('button').first.click(); pg.wait_for_timeout(500)
    pg.locator('button', has_text='Remove this font').click(); pg.locator('button.is-danger').click(); pg.wait_for_timeout(500)
    check(f'removing {name} leaves three fonts', pg.locator('.fm-list .fm-row').count() == 4, panel(pg))
    before = repo.branches['main']
    pg.locator('.editor-bar-end .editor-primary').click()
    try: pg.wait_for_selector('.editor-panel .editor-primary:not([disabled])', timeout=15000)
    except Exception: pass
    pg.locator('.editor-panel .editor-primary').click(); wait_status(pg, 'Saved'); pg.wait_for_timeout(800)
    main = repo.files('main')
    left = [p for p in main if p.startswith('content/fonts/') and isinstance(main[p], bytes)]
    check('publishing the removal deletes that font file only', len(left) == 3 and len(yaml.safe_load(main['content/typography.yml'])['families']) == 3, left)
    every = set()
    for sha, c in repo.commits.items():
        if c['parent']: every |= {k for k in set(c['files']) | set(repo.commits[c['parent']]['files']) if c['files'].get(k) != repo.commits[c['parent']]['files'].get(k)}
    check('across every commit of the run, nothing outside content/ was written or deleted', all(k.startswith('content/') for k in every), sorted(k for k in every if not k.startswith('content/')))
    check('no font file was ever written outside content/fonts/', all(not isinstance(c['files'].get(k), bytes) or k.startswith('content/fonts/') for c in repo.commits.values() for k in c['files']))
    pg.close(); ctx.close()

    # 6. Demo: works, and nothing goes to GitHub.
    calls = []
    ctx = br.new_context(viewport={'width': 1440, 'height': 900})
    ctx.route('https://api.github.com/**', lambda r: (calls.append(r.request.url), r.abort()))
    pg = open_editor(ctx, DEMO, sign_in=False)
    open_fonts(pg)
    upload(pg, [os.path.join(FIX, 'fragment-mono-regular.woff2')])
    check('demo: a font can be added', pg.locator('.fm-list .fm-row').count() == 2, panel(pg))
    pg.locator('.editor-save').click(); st = wait_status(pg, 'Draft saved')
    check('demo: Save draft keeps the fonts in this browser', 'in this browser, with your font changes' in notice(pg) or 'Fonts draft saved in this browser' in notice(pg), notice(pg))
    check('demo: nothing was sent to GitHub', not calls, calls[:3])
    # Phone width: the panel fits without sideways scrolling.
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.reload(wait_until='networkidle'); pg.wait_for_timeout(2500)
    try:
        check('phone width: the unsaved font is brought back after the reload', 'font changes are back' in notice(pg), notice(pg))
        close_notice(pg)
        open_fonts(pg)
        wide = pg.evaluate("() => { const p = document.querySelector('#fm-my-fonts').closest('[class*=Sidebar], aside, section') || document.body; return p.scrollWidth - p.clientWidth }")
        check('phone width: the Fonts panel opens and does not scroll sideways', wide <= 1, wide)
    except Exception as e:
        check('phone width: the Fonts panel opens', False, e)
    ctx.close()

    check('no script errors in the editor', not errors, errors[:5])
    br.close()

# 5. The website built from the published replica.
if not os.environ.get('FONTS_E2E_SKIP_BUILD'):
    site = os.path.join(SCRATCH, 'site')
    subprocess.run(['git', '-C', ROOT, 'worktree', 'remove', '--force', site], capture_output=True)
    subprocess.run(['rm', '-rf', site])
    subprocess.run(['git', '-C', ROOT, 'worktree', 'add', site, 'HEAD', '--detach'], check=True, capture_output=True)
    os.symlink(os.path.realpath(os.path.join(ROOT, 'node_modules')), os.path.join(site, 'node_modules'))
    repo.export(site)
    b = subprocess.run('bun run build', shell=True, cwd=site, capture_output=True, text=True)
    check('the website builds from the published library', b.returncode == 0, (b.stdout + b.stderr)[-800:])
    assets = [n for n in os.listdir(os.path.join(site, 'dist', 'assets')) if n.startswith('fonts') or n.split('.')[-1] in ('woff2', 'ttf', 'otf') and not n.startswith('instrument')] if b.returncode == 0 else []
    fontdir = os.path.join(site, 'dist', 'assets', 'fonts')
    check('no library font is shipped while no role uses it', not os.path.isdir(fontdir) or not os.listdir(fontdir), os.listdir(fontdir) if os.path.isdir(fontdir) else '')
    subprocess.run(['git', '-C', ROOT, 'worktree', 'remove', '--force', site], capture_output=True)

print(f"\n{sum(res)}/{len(res)} passed" + (f"; failed: {fails}" if fails else ''))
sys.exit(1 if fails else 0)
