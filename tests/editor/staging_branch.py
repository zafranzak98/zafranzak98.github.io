# The design editor (U.V.E) on staging (Zafran, 6 Dec 17:54): real sign-in and saving on the staging
# address, and every write goes to the staging branch (desktop-redesign) or its own drafts branch,
# never main. A production build keeps saving to main and stays a demo on the staging address.
# GitHub is answered by this test, so nothing is really saved.
# Run from the repository root, with two builds served:
#   CMS_BRANCH=desktop-redesign bun run build:preview && cp -r dist /tmp/dist-staging && python3 tests/editor/serve_https.py /tmp/dist-staging 4303 &
#   bun run build && python3 tests/editor/serve_https.py dist 4304 &
#   python3 tests/editor/staging_branch.py
import json, sys
from playwright.sync_api import sync_playwright

STAGING = "zafran-desktop-staging.pages.dev"
BRANCH = "desktop-redesign"
STAGING_URL = f"https://{STAGING}:4303/admin/design/?project=about-face-beauty"
PROD_ON_STAGING = f"https://{STAGING}:4304/admin/design/?project=about-face-beauty"
PROD_URL = "https://zafranzak98.github.io:4304/admin/design/?project=about-face-beauty"
TOK = "ghu_" + "A" * 36
ENTRY = json.dumps({"backendName": "github", "id": 1, "login": "zafranzak98", "token": TOK, "refreshToken": "ghr_" + "R" * 60})

passed = failed = 0
def check(n, ok, d=""):
    global passed, failed
    ok = bool(ok); passed += ok; failed += not ok
    print(("PASS " if ok else "FAIL ") + n + (f"  [{str(d)[:300]}]" if d and not ok else ""))

calls = []  # (method, path, body)
def api(route):
    req = route.request; path = req.url.split("api.github.com")[1]; method = req.method
    body = req.post_data or ""
    calls.append((method, path, body))
    if path == "/user": return route.fulfill(status=200, json={"login": "zafranzak98"})
    repo = path.split("/repos/zafranzak98/zafranzak98.github.io")[-1]
    if method == "GET" and repo.startswith("/branches/"): return route.fulfill(status=404, json={"message": "Branch not found"})
    if method == "GET" and repo.startswith("/commits"): return route.fulfill(status=200, json=[])
    if method == "GET" and repo.startswith("/contents/"): return route.fulfill(status=404, json={"message": "Not Found"})
    if method == "PUT" and repo.startswith("/contents/"): return route.fulfill(status=200, json={"content": {"sha": "s1"}, "commit": {"sha": "c0"}})
    if method == "POST" and repo == "/git/refs": return route.fulfill(status=201, json={"ref": "x"})
    if method == "GET" and repo.startswith("/git/ref/heads/"): return route.fulfill(status=200, json={"object": {"sha": "base"}})
    if repo == "/git/commits/base": return route.fulfill(status=200, json={"tree": {"sha": "t0"}})
    if repo == "/git/trees": return route.fulfill(status=201, json={"sha": "t1"})
    if repo == "/git/commits": return route.fulfill(status=201, json={"sha": "c1"})
    if method == "PATCH": return route.fulfill(status=200, json={"object": {"sha": "c1"}})
    if repo.startswith("/actions/runs"): return route.fulfill(status=200, json={"workflow_runs": []})
    return route.fulfill(status=404, json={"message": "Not Found"})

def branches_written():
    out = []
    for m, path, body in calls:
        repo = path.split("/repos/zafranzak98/zafranzak98.github.io")[-1]
        if m == "PUT" and repo.startswith("/contents/"): out.append(("PUT", json.loads(body).get("branch")))
        if m == "DELETE": out.append(("DELETE", json.loads(body).get("branch")))
        if m == "PATCH" and repo.startswith("/git/refs/heads/"): out.append(("PATCH", repo.split("/git/refs/heads/")[1]))
        if m == "POST" and repo == "/git/refs": out.append(("NEWBRANCH", json.loads(body).get("ref")))
    return out
def reads_of(prefix): return [p for m, p, _ in calls if m == "GET" and prefix in p]

with sync_playwright() as p:
    b = p.chromium.launch(args=[f"--host-resolver-rules=MAP {STAGING} 127.0.0.1, MAP zafranzak98.github.io 127.0.0.1", "--proxy-server=direct://"])
    errors = []
    def fresh(url):
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, ignore_https_errors=True); ctx.route("https://api.github.com/**", api)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(url); pg.evaluate("e => { localStorage.clear(); localStorage.setItem('sveltia-cms.user', e) }", ENTRY)
        pg.reload(wait_until="networkidle"); pg.wait_for_timeout(2500)
        return ctx, pg
    frame = lambda pg: [f for f in pg.frames if f != pg.main_frame][0]
    def change(pg):
        f = frame(pg); el = f.locator("[data-el='line']").first; el.scroll_into_view_if_needed(); bx = el.bounding_box()
        pg.mouse.click(bx["x"] + 6, bx["y"] + bx["height"] / 2); pg.wait_for_timeout(300)
        pg.locator(".ctx button[aria-label='Larger text']").click(); pg.wait_for_timeout(600)
    demo = lambda pg: pg.locator(".editor-signin").count() == 0 and "demo" in pg.locator("body").inner_text().lower()

    # 1. Staging build on the staging address: real editor (signed in through the website editor), not a demo.
    ctx, pg = fresh(STAGING_URL)
    txt = pg.locator(".editor-bar, header, body").first.inner_text()
    check("Staging: the editor is real, not a demo (it checks the sign-in with GitHub)", any(p == "/user" for _, p, _ in calls), calls[:3])
    # 2. Save draft: goes to the staging drafts branch, made from desktop-redesign.
    calls.clear(); change(pg)
    pg.locator(".editor-save").click(); pg.wait_for_timeout(1500)
    w = branches_written()
    check("Staging: Save draft makes the drafts branch design-drafts-desktop-redesign from desktop-redesign",
          ("NEWBRANCH", f"refs/heads/design-drafts-{BRANCH}") in w and any(f"/git/ref/heads/{BRANCH}" in p for p in reads_of("/git/ref/heads/")), w)
    check("Staging: the draft is written to design-drafts-desktop-redesign", ("PUT", f"design-drafts-{BRANCH}") in w, w)
    # 3. Publish: commits to desktop-redesign.
    calls.clear()
    pg.get_by_role("button", name="Publish").first.click(); pg.wait_for_timeout(4500)
    if pg.locator(".editor-panel .editor-primary").count(): pg.locator(".editor-panel .editor-primary").click(); pg.wait_for_timeout(2000)
    w = branches_written()
    check("Staging: Publish moves desktop-redesign", ("PATCH", BRANCH) in w or ("PUT", BRANCH) in w, w)
    allw = w
    notice = " ".join(pg.locator(".editor-notice p").all_inner_texts())
    ctx.close()
    # 4. Never main, in anything the staging editor wrote or read as its base.
    check("Staging: nothing was written to main", not any(b_ in ("main", "refs/heads/main") for _, b_ in branches_written() + allw), branches_written() + allw)
    check("Staging: publishing never read main as its base", not reads_of("/git/ref/heads/main"), reads_of("/git/ref/heads/main"))

    # 5. A production build stays a demo on the staging address (only staging builds sign in there).
    calls.clear(); ctx, pg = fresh(PROD_ON_STAGING)
    check("Production build on the staging address: a demo, GitHub is never asked", not calls, calls[:3])
    ctx.close()
    # 6. A production build on the live address still publishes to main.
    calls.clear(); ctx, pg = fresh(PROD_URL); change(pg)
    pg.get_by_role("button", name="Publish").first.click(); pg.wait_for_timeout(4500)
    if pg.locator(".editor-panel .editor-primary").count(): pg.locator(".editor-panel .editor-primary").click(); pg.wait_for_timeout(2000)
    w = branches_written()
    check("Production build: Publish still goes to main", ("PATCH", "main") in w or ("PUT", "main") in w, w)
    ctx.close()
    check("No page errors", not errors, errors[:3])
    b.close()
print(f"{passed} of {passed + failed} passed")
sys.exit(1 if failed else 0)
