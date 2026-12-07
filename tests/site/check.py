# One command for the checks before a change goes to staging (Zafran's approved workflow, 7 Dec 2026).
#
#   python3 tests/site/check.py            # checks the working tree against what staging serves now
#   python3 tests/site/check.py --full     # every page, whatever changed
#
# What it does, in order, and the safeguard each step keeps:
#  1. Pulls the latest editor saves (origin/desktop-redesign) and stops if they can't be merged cleanly.
#  2. "Before" = the commit staging last published. A saved build of it is reused only if its recorded
#     commit matches and every file still matches its recorded checksum; otherwise it is rebuilt.
#  3. Builds the current version (always a fresh build).
#  4. Chooses the pages: a change only to project content checks that project's page, every page
#     that links to it (category, All Projects, home, previous/next, Also in). Anything else (code,
#     styles, settings, shared content) checks every page.
#  5. Runs the cover check (covers.py, every page) and the before/after screenshot comparison
#     (1440 and 390 px) at the same time. The clock is frozen at one moment in both versions, so the
#     menu-bar time can't differ; nothing on the page is hidden or masked.
#  6. Prints every result and failure, the real time each step took, and writes the report to
#     tests/site/last-check.md. Exit code 1 if anything failed or changed outside the expected pages.
#
# It does not replace the visual review in Chrome on macOS or the check of the real staging build.
import hashlib, json, os, re, subprocess, sys, time, glob, threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(os.environ.get('CHECK_CACHE', '/tmp/site-check'))
REPO = 'zafranzak98/zafranzak98.github.io'
BRANCH = 'desktop-redesign'
FULL = '--full' in sys.argv
times, report, failed = [], [], []

def run(cmd, cwd=ROOT, check=True, env=None):
    r = subprocess.run(cmd, cwd=cwd, shell=True, text=True, capture_output=True, env={**os.environ, **(env or {})})
    if check and r.returncode:
        raise SystemExit(f'FAILED: {cmd}\n{r.stdout[-3000:]}\n{r.stderr[-3000:]}')
    return r.stdout.strip()

class step:
    def __init__(s, name): s.name = name
    def __enter__(s): s.t = time.time(); print(f'▸ {s.name}…', flush=True)
    def __exit__(s, *a):
        d = time.time() - s.t; times.append((s.name, d)); print(f'  {s.name}: {d:.0f} s', flush=True)

def manifest(dist):
    h = {}
    for f in sorted(Path(dist).rglob('*')):
        if f.is_file(): h[str(f.relative_to(dist))] = hashlib.sha256(f.read_bytes()).hexdigest()
    return h

def build(cwd, out):
    run('CMS_BRANCH=desktop-redesign npm run build:preview', cwd=cwd)
    if Path(out).resolve() != (Path(cwd) / 'dist').resolve():
        run(f'rm -rf "{out}" && cp -r "{cwd}/dist" "{out}"')

start = time.time()
# 1. Editor saves
with step('Pull editor saves'):
    run(f'git fetch -q origin {BRANCH}')
    if subprocess.run('git merge-base --is-ancestor FETCH_HEAD HEAD', cwd=ROOT, shell=True).returncode:
        r = subprocess.run('git merge --no-edit FETCH_HEAD', cwd=ROOT, shell=True, text=True, capture_output=True)
        if r.returncode:
            run('git merge --abort', check=False)
            raise SystemExit('STOPPED: the latest editor saves conflict with this change. Merge them by hand first.')
        report.append('Merged the latest editor saves before building: ' + run('git log --oneline -1 FETCH_HEAD'))
    else:
        report.append('Editor saves: up to date (' + run('git rev-parse --short FETCH_HEAD') + ').')

# 2. Before = what staging last published
with step('Baseline (what staging serves)'):
    runs = json.loads(run(f'gh api "repos/{REPO}/actions/workflows/staging.yml/runs?branch={BRANCH}&status=success&per_page=1"'))
    base = runs['workflow_runs'][0]['head_sha']
    bdir = CACHE / 'baseline'
    meta = bdir / 'meta.json'
    reuse = False
    if meta.exists():
        m = json.loads(meta.read_text())
        reuse = m.get('commit') == base and manifest(bdir / 'dist') == m.get('files')
    if reuse:
        report.append(f'Baseline {base[:7]}: reused the saved build (commit and all {len(m["files"])} file checksums match).')
    else:
        wt = CACHE / 'worktree'
        run(f'git worktree remove --force "{wt}"', check=False); run(f'rm -rf "{wt}"')
        run(f'git worktree add -f --detach "{wt}" {base}')
        if not (wt / 'node_modules').exists(): os.symlink(ROOT / 'node_modules', wt / 'node_modules')
        if (ROOT / '.publications').exists(): run(f'cp -r "{ROOT}/.publications" "{wt}/"')
        bdir.mkdir(parents=True, exist_ok=True)
        build(wt, bdir / 'dist')
        meta.write_text(json.dumps({'commit': base, 'files': manifest(bdir / 'dist')}))
        report.append(f'Baseline {base[:7]}: rebuilt (no exact saved build).')

# 3. Current build
with step('Build this version'):
    build(ROOT, ROOT / 'dist')

# 4. Pages to compare
changed = run(f'git diff --name-only {base}').splitlines() + run('git ls-files --others --exclude-standard').splitlines()
projects = [f for f in changed if re.fullmatch(r'content/projects/[^/]+\.md', f)]
content_only = bool(changed) and all(re.fullmatch(r'content/projects/[^/]+\.md', f) or f.startswith('public/media/projects/') for f in changed)
all_pages = ['/' + str(Path(f).parent.relative_to(ROOT / 'dist')).strip('.').strip('/') for f in glob.glob(str(ROOT / 'dist/**/index.html'), recursive=True)]
all_pages = sorted({(p.rstrip('/') + '/').replace('//', '/') for p in all_pages if not p.startswith('/admin')})
srv = [subprocess.Popen([sys.executable, str(ROOT / 'tests/editor/serve.py'), str(d), str(port)]) for d, port in ((ROOT / 'dist', 4310), (CACHE / 'baseline/dist', 4311))]
time.sleep(1.5)
own = set()
if FULL or not content_only or not projects:
    pages, scope = all_pages, 'every page (--full)' if FULL else 'every page (code, styles or shared content changed)'
else:
    # A project's content shows on: its own page, every listing (home, All Projects, each category page)
    # and every page that links to it (previous/next and "Also in" link both ways). Found in the built
    # site itself, so the list follows the real layout.
    from playwright.sync_api import sync_playwright
    titles = [re.search(r"^title:\s*['\"]?(.*?)['\"]?\s*$", (ROOT / f).read_text(), re.M).group(1) for f in projects]
    want = {'/', '/projects/'} | {p for p in all_pages if p.count('/') == 3}
    with sync_playwright() as pw:
        b = pw.chromium.launch(); pg = b.new_page()
        pg.goto('http://localhost:4310/projects/', wait_until='networkidle')
        for t in titles:
            href = pg.evaluate("t => [...document.querySelectorAll('a')].find(a => a.textContent.trim().toLowerCase().includes(t.toLowerCase().slice(0, 20)))?.getAttribute('href')", t)
            if not href: raise SystemExit(f'STOPPED: could not find the page for "{t}" on All Projects; run with --full.')
            own.add(href); want.add(href)
            p2 = b.new_page(); p2.goto('http://localhost:4310' + href, wait_until='networkidle')
            want.update(h for h in p2.evaluate("() => [...document.querySelectorAll('a[href^=\"/projects/\"]')].map(a => a.getAttribute('href'))") if h.count('/') >= 3)
            p2.close()
        b.close()
    pages = sorted(p if p.endswith('/') else p + '/' for p in want)
    scope = f'{len(pages)} of {len(all_pages)} pages (content of ' + ', '.join(titles) + ' only: its page, every listing, and the pages that link to it)'
report.append(f'Changed files: {len(changed)}. Pages compared: {scope}.')

# 5. Cover check and before/after comparison, at the same time
results = {}
def covers():
    t = time.time(); r = subprocess.run([sys.executable, str(ROOT / 'tests/site/covers.py'), 'http://localhost:4310'], text=True, capture_output=True)
    results['covers'] = (r.returncode, r.stdout.strip().splitlines()[-1] if r.stdout.strip() else r.stderr[-500:], time.time() - t, [l for l in r.stdout.splitlines() if l.startswith('FAIL')])
def compare():
    t = time.time(); r = subprocess.run([sys.executable, str(ROOT / 'tests/site/compare.py'), json.dumps(pages)], text=True, capture_output=True)
    results['compare'] = (r.returncode, r.stdout.strip(), time.time() - t, [])
with step('Cover check + before/after comparison (in parallel)'):
    ths = [threading.Thread(target=f) for f in (covers, compare)]
    [t.start() for t in ths]; [t.join() for t in ths]
for p in srv: p.terminate()

code, last, d, fails = results['covers']
report.append(f'Cover check ({d:.0f} s): {last}'); report += fails
if code: failed.append('cover check')
code, out, d, _ = results['compare']
report.append(f'Before/after comparison ({d:.0f} s):\n{out}')
if code == 2: failed.append('before/after comparison could not run')
changed_pages = [l for l in out.splitlines() if l.startswith('CHANGED')]
expected = [l for l in changed_pages if any(o.rstrip('/') + '/' in l for o in own)]
unexpected = [p for p in changed_pages if p not in expected] if content_only else []
if unexpected: failed.append('pages changed outside the edited project')

times.append(('Total', time.time() - start))
text = '# Check before staging\n\n' + '\n'.join(f'- {r}' for r in report) + '\n\n## Timings\n' + '\n'.join(f'- {n}: {d:.0f} s' for n, d in times)
text += '\n\n## Result\n' + ('FAILED: ' + '; '.join(failed) if failed else 'Passed. Changed pages are listed above: review each one.') + '\n\nStill to do by hand: visual review in Chrome on macOS, then the real staging build.\n'
(ROOT / 'tests/site/last-check.md').write_text(text)
print('\n' + text)
sys.exit(1 if failed else 0)
