# The font library end to end: a full build of a scratch copy of the repository with test fonts in
# the library, then the built website and the design editor in a browser.
#   python3 tests/site/fonts.py
# Proves: library fonts reach the pages (Text, Titles, one element), the Instrument Sans preload
# gives way to the library fonts, a missing font is reported without stopping the build, an unused
# font is not published, and the editor's page preview shows the same fonts.
import os, re, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FIX = os.path.join(ROOT, "tests/fixtures/fonts")
passed = failed = 0
def check(name, ok, detail=""):
    global passed, failed
    passed += bool(ok); failed += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{detail}]"), flush=True)

work = tempfile.mkdtemp(prefix="fonts-site-")
copy = os.path.join(work, "repo")
shutil.copytree(ROOT, copy, ignore=shutil.ignore_patterns("node_modules", "dist", "__pycache__"), symlinks=True)
os.symlink(os.path.realpath(os.path.join(ROOT, "node_modules")), os.path.join(copy, "node_modules"))
for fam, src in [("fragment-mono", "fragment-mono-regular.woff2"), ("sporting", "sporting-grotesque-bold.ttf"), ("variable", "instrument-sans-variable.woff2"), ("unused", "steps-mono.otf")]:
    os.makedirs(os.path.join(copy, "content/fonts", fam), exist_ok=True)
    shutil.copy(os.path.join(FIX, src), os.path.join(copy, "content/fonts", fam, src))
open(os.path.join(copy, "content/typography.yml"), "w").write("""version: 1
roles:
  text: {family: fragment-mono}
  titles: {family: sporting}
  labels: {family: gone}
families:
  - {id: fragment-mono, name: Fragment Mono, category: monospace, files: [{file: fragment-mono/fragment-mono-regular.woff2, weight: 400, style: normal}]}
  - {id: sporting, name: Sporting Grotesque, files: [{file: sporting/sporting-grotesque-bold.ttf, weight: 700, style: normal}]}
  - {id: variable, name: Variable Sans, files: [{file: variable/instrument-sans-variable.woff2, weight: [400, 700], stretch: [75, 100], style: normal}]}
  - {id: unused, name: Unused, files: [{file: unused/steps-mono.otf, weight: 400, style: normal}]}
  - {id: gone, name: Gone, files: [{file: gone/gone.woff2, weight: 400, style: normal}]}
""")
# One element on the homepage uses a library font: the introduction, on every screen size.
home = os.path.join(copy, "content/layouts/page-home.json")
text = open(home).read()
open(home, "w").write(text.replace('"id": "HomeIntro-standard"', '"id": "HomeIntro-standard",\n        "elements": { "intro": { "desktop": { "font": "variable", "weight": 650 } } }', 1))

build = subprocess.run(["bun", "run", "build:preview"], cwd=copy, capture_output=True, text=True, timeout=900)
log = build.stdout + build.stderr
check("The build passes with a missing font in the library", build.returncode == 0, log[-800:])
check("The missing font is reported in plain words", "Gone (gone.woff2) was not published: the file is missing from content/fonts" in log, log[-1500:])
fonts = sorted(os.listdir(os.path.join(copy, "dist/assets/fonts"))) if build.returncode == 0 else []
check("Only fonts in use are published", [re.sub(r"-[0-9a-f]{8}\.", ".", f) for f in fonts] == ["fragment-mono-400.woff2", "sporting-700.woff2", "variable-400-700.woff2"], fonts)
check("No working file is left in the published site", not os.path.exists(os.path.join(copy, "dist/fonts.json")))
html = open(os.path.join(copy, "dist/index.html")).read() if build.returncode == 0 else ""
pre = re.findall(r'<link rel="preload" href="([^"]+)" as="font"', html)
check("Text and Titles fonts are preloaded, Instrument Sans no longer", len(pre) == 2 and all("/assets/fonts/" in h for h in pre), pre)
check("Every page has the same preloads", pre == re.findall(r'<link rel="preload" href="([^"]+)" as="font"', open(os.path.join(copy, "dist/about/index.html")).read()))

if build.returncode == 0:
    srv = subprocess.Popen([sys.executable, os.path.join(ROOT, "tests/editor/serve.py"), os.path.join(copy, "dist"), "4341"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(viewport={"width": 1440, "height": 900})
            errors, fonts_loaded = [], []
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("response", lambda r: fonts_loaded.append((r.url, r.status)) if "/assets/fonts/" in r.url else None)
            pg.goto("http://localhost:4341/", wait_until="networkidle")
            pg.evaluate("document.fonts.ready")
            # Browsers report family names with or without quotes; compare the first name only.
            first = lambda value: value.split(",")[0].strip().strip('"\'')
            fam = lambda sel: first(pg.evaluate(f"getComputedStyle(document.querySelector({sel!r})).fontFamily"))
            TEXT = "main p:not(.el-font-d):not(.el-font-d p)"
            check("Text uses Fragment Mono", fam(TEXT) == "ff-fragment-mono", fam(TEXT))
            check("Titles use Sporting Grotesque", fam(".c") == "ff-sporting", fam(".c"))
            check("Labels keep Instrument Sans because their font is missing", fam(".lab") == "Instrument Sans Variable", fam(".lab"))
            check("An element set to a library font uses it, at its own weight", fam(".el-font-d") == "ff-variable" and pg.evaluate("getComputedStyle(document.querySelector('.el-font-d')).fontWeight") == "650", fam(".el-font-d"))
            check("The font files load", fonts_loaded and all(s == 200 for _, s in fonts_loaded), fonts_loaded)
            check("The fonts are in use on the page", pg.evaluate("[...document.fonts].filter(f => f.family.startsWith('ff-') && f.status === 'loaded').map(f => f.family).sort().join()") == "ff-fragment-mono,ff-sporting,ff-variable")
            check("No script errors on the website", not errors, errors)
            pg.goto("http://localhost:4341/projects/", wait_until="networkidle")
            check("The fonts apply on other pages too", fam(".c") == "ff-sporting", fam(".c"))
            # The design editor (a demo on localhost): its page preview copies the editor page's styles.
            ed = b.new_page(viewport={"width": 1440, "height": 900})
            ed_errors = []
            ed.on("pageerror", lambda e: ed_errors.append(str(e)))
            ed.goto("http://localhost:4341/admin/design/?page=home", wait_until="networkidle")
            ed.wait_for_selector("#preview-frame", timeout=20000)
            frame = ed.frame_locator("#preview-frame")
            frame.locator(".c").first.wait_for(timeout=20000)
            ff = lambda sel: first(frame.locator(sel).first.evaluate("e => getComputedStyle(e).fontFamily"))
            check("The editor's page preview shows the library fonts", ff(".c") == "ff-sporting" and ff(".lab") == "Instrument Sans Variable" and ff(".home-line, footer p") == "ff-fragment-mono", (ff(".c"), ff(".lab"), ff(".home-line, footer p")))
            # On localhost the editor is a demo and shows each page's standard layout, not the saved one,
            # so the element font above is checked on the website only.
            check("No script errors in the editor", not ed_errors, ed_errors)
            b.close()
    finally:
        srv.terminate()
shutil.rmtree(work, ignore_errors=True)
print(f"{passed} of {passed + failed} passed")
sys.exit(1 if failed else 0)
