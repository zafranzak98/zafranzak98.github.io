# Whole-site regression crawl. Opens every page of a built site at 1440, 1280 and 390 px and records
# status, console errors, failed requests, broken images and sideways overflow.
#
#   python3 tests/site/regression.py BASE_URL [--dist dist] [--baseline old.json] [--save new.json] [--shots folder]
#
# Pages come from the HTML files in dist/ (404.html is checked as /no-such-page) plus /contact and /publications/.
# With --baseline, the results are compared with a saved run and the differences are listed.
# Exit code 1 if a page has a problem that the baseline did not have (or any problem, without a baseline).
import argparse, json, os, sys, time
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("base", nargs="?", default="http://localhost:4310")
ap.add_argument("--dist", default="dist")
ap.add_argument("--baseline")
ap.add_argument("--save")
ap.add_argument("--shots")
a = ap.parse_args()
BASE = a.base.rstrip("/")

def routes(dist):
    out = set()
    for root, _, files in os.walk(dist):
        for f in files:
            if not f.endswith(".html"): continue
            rel = os.path.relpath(os.path.join(root, f), dist).replace(os.sep, "/")
            if rel == "404.html": out.add("/no-such-page"); continue
            out.add("/" + (rel[:-len("index.html")] if rel.endswith("index.html") else rel))
    return sorted(out | {"/contact", "/publications/"})

def key(r):  # '/publications' and '/publications/' are the same page
    return r if r == "/" else r.rstrip("/")

ROUTES = routes(a.dist)
VIEWS = [("1440", 1440, 900), ("1280", 1280, 800), ("390", 390, 844)]
NOISE = ("ERR_TUNNEL", "ERR_NAME", "ERR_PROXY", "ERR_CONNECTION")  # outside sites that this sandbox cannot reach
if a.shots: os.makedirs(a.shots, exist_ok=True)

res = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for name, w, h in VIEWS:
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600)
        for r in ROUTES:
            p = ctx.new_page(); errs = []; fails = []
            p.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
            p.on("pageerror", lambda e: errs.append("uncaught: " + str(e)[:200]))
            p.on("requestfailed", lambda q: fails.append(q.url[:150]))
            t = time.time()
            try:
                resp = p.goto(BASE + r, wait_until="networkidle", timeout=30000); st = resp.status if resp else None
                p.wait_for_timeout(300)
                info = p.evaluate("""() => ({title: document.title, url: location.pathname,
                  overflow: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0) > innerWidth + 1,
                  h1: (document.querySelector('h1') || {}).textContent || '',
                  broken: [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map(i => i.src.split('/').slice(-2).join('/'))})""")
            except Exception as e:
                st = "error: " + str(e).splitlines()[0][:80]; info = dict(title="", url="", overflow=False, h1="", broken=[])
            ms = int((time.time() - t) * 1000)
            ext = [f for f in fails if not f.startswith(BASE)]
            fails = [f for f in fails if f.startswith(BASE)]
            errs = [e for e in errs if not any(n in e for n in NOISE)]
            if a.shots and name in ("1440", "390") and not r.startswith("/admin"):
                slug = r.strip("/").replace("/", "_") or "home"
                try: p.screenshot(path=f"{a.shots}/{slug}-{name}.png")
                except Exception: pass
            res.append(dict(view=name, route=r, status=st, ms=ms, title=info["title"][:60], final=info["url"], overflow=info["overflow"],
                            h1=info["h1"].strip()[:50], broken=info["broken"], errors=errs[:5], failed=fails[:5], external_blocked=len(ext)))
            p.close()
        ctx.close()
    b.close()

if a.save: json.dump(res, open(a.save, "w"), indent=1)

def problems(x):
    out = []
    if x["status"] not in (200, 404) or (x["route"] == "/no-such-page") != (x["status"] == 404): out.append(f"status {x['status']}")
    if x["overflow"]: out.append("sideways overflow")
    out += [f"broken image {i}" for i in x["broken"]]
    # A 404 page always logs its own 404 once; that is not a separate problem.
    out += [f"console: {e}" for e in x["errors"] if not (x["status"] == 404 and "status of 404" in e)]
    out += [f"failed request {f}" for f in x["failed"]]
    return out

print(f"Pages: {len(ROUTES)} at {len(VIEWS)} widths = {len(res)} checks")
now_bad = [(x, problems(x)) for x in res if problems(x)]
print(f"With problems: {len(now_bad)}")
for x, pr in now_bad: print(f"  {x['view']} {x['route']}: " + "; ".join(pr)[:300])

new_issues = len(now_bad)
if a.baseline:
    old = {(x["view"], key(x["route"])): x for x in json.load(open(a.baseline))}
    cur = {(x["view"], key(x["route"])): x for x in res}
    print(f"\nCompared with {a.baseline} ({len(old)} checks)")
    added = sorted(set(cur) - set(old)); removed = sorted(set(old) - set(cur))
    if added: print(f"New pages (not in baseline): {len(added)}"); [print(f"  {v} {r}") for v, r in added]
    if removed: print(f"Pages in baseline but not crawled now: {len(removed)}"); [print(f"  {v} {r}") for v, r in removed]
    new_issues = 0; fixed = 0; changed = []
    for k in sorted(set(cur) & set(old)):
        o, c = old[k], cur[k]; po, pc = set(problems(o)), set(problems(c))
        if pc - po: new_issues += 1; print(f"  NEW PROBLEM {k[0]} {k[1]}: " + "; ".join(sorted(pc - po))[:300])
        if po - pc: fixed += 1; print(f"  fixed {k[0]} {k[1]}: " + "; ".join(sorted(po - pc))[:300])
        for f in ("title", "h1", "final"):
            norm = (lambda v: key(v or "")) if f == "final" else (lambda v: v or "")
            if norm(o.get(f)) != norm(c.get(f)): changed.append(f"  changed {k[0]} {k[1]} {f}: {o.get(f)!r} -> {c.get(f)!r}")
    for line in changed: print(line)
    for k in added:  # new pages count as regressions only if they have problems
        if problems(cur[k]): new_issues += 1
    print(f"\nNew problems: {new_issues}. Fixed since baseline: {fixed}. Text or address changes: {len(changed)}.")
print("RESULT: " + ("PASS" if new_issues == 0 else "FAIL"))
sys.exit(1 if new_issues else 0)
