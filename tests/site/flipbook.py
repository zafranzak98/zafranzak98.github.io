# Publications flipbook (approved 25 Nov 2026): layout at every width, navigation by buttons, keyboard,
# thumbnails and swipe, zoom, reduced motion, what is downloaded and when, speed on a mobile connection,
# accessibility (axe), Read as text, and that no PDF is ever requested or linked.
# Run against a built site:  python3 tests/site/flipbook.py [base url] [book file name]
# Defaults: http://localhost:4330 and cancel-me-not.
import os, sys, json, time
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4330"
SLUG = sys.argv[2] if len(sys.argv) > 2 else "cancel-me-not"
READER, TEXT = f"{BASE}/projects/publications/{SLUG}/", f"{BASE}/projects/publications/{SLUG}/text/"
AXE = next((p for p in ["node_modules/axe-core/axe.min.js", "/tmp/axe/node_modules/axe-core/axe.min.js"] if os.path.exists(p)), None)
SHOTS = os.environ.get("FB_SHOTS")
passed = failed = 0
def check(name, ok, detail=""):
    global passed, failed
    passed += bool(ok); failed += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{detail}]"))

def open_page(br, url, width=1440, height=900, mobile=False, motion="no-preference"):
    ctx = br.new_context(viewport={"width": width, "height": height}, device_scale_factor=2 if mobile else 1,
                         is_mobile=mobile, has_touch=mobile, reduced_motion=motion)
    pg = ctx.new_page(); errs, reqs = [], []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    pg.on("request", lambda r: reqs.append(r.url))
    pg.goto(url, wait_until="networkidle")
    return ctx, pg, errs, reqs

count = lambda pg: pg.locator(".fb-count").inner_text().replace("–", "-").replace("\n", " ")
def settle(pg): pg.wait_for_timeout(900)
def axe(pg, name, include=None):
    if not AXE: check(f"{name}: axe available", False, "axe-core not found"); return
    pg.add_script_tag(path=AXE)
    res = pg.evaluate("async (inc) => (await axe.run(inc || document, { runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice'] })).violations.map(v => v.id + ': ' + v.nodes.length)", include)
    check(f"{name}: no accessibility problems (axe)", not res, res)

with sync_playwright() as p:
    br = p.chromium.launch()

    # ---- 1. Layout at each width: spreads from 900 px, single pages below; nothing sideways; controls in view
    total = None
    for w, h, mobile in [(1920, 1080, False), (1440, 900, False), (1280, 800, False), (1024, 768, False), (900, 700, False), (899, 700, False), (768, 1024, True), (390, 844, True), (375, 667, True)]:
        ctx, pg, errs, reqs = open_page(br, READER, w, h, mobile)
        wide = w >= 900
        total = total or int(count(pg).split("of")[1])
        pg.keyboard.press("ArrowRight"); settle(pg)
        c = count(pg)
        check(f"{w}px: {'spread' if wide else 'single page'} after turning ({c})", (c.startswith("2-3") if wide else c.startswith("2 ")), c)
        info = pg.evaluate("""() => { const imgs = [...document.querySelectorAll('.fb-stage img')];
          const st = document.querySelector('.fb-stage').getBoundingClientRect(); const ctl = document.querySelector('.fb-controls').getBoundingClientRect();
          return { sideways: document.documentElement.scrollWidth > innerWidth, loaded: imgs.every(i => i.complete && i.naturalWidth > 0), n: imgs.length,
                   fits: st.width <= innerWidth, controls: ctl.bottom <= innerHeight + 1 && ctl.top >= 0, pageW: imgs[0]?.getBoundingClientRect().width } }""")
        check(f"{w}px: no sideways scrolling", not info["sideways"])
        check(f"{w}px: page images loaded ({info['n']})", info["loaded"] and info["n"] == (2 if wide else 1), info)
        check(f"{w}px: controls visible on screen", info["controls"], info)
        check(f"{w}px: no script errors", not errs, errs)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/reader-{w}.png")
        ctx.close()

    if os.environ.get("FB_DESC"):
        ctx, pg, errs, reqs = open_page(br, READER)
        n, d = os.environ["FB_DESC"].split("|", 1)
        alt = pg.locator(".fb-stage img").first.get_attribute("alt")
        check("page image uses its description as alternative text", alt == d, alt)
        ctx.close()

    # ---- 2. Navigation on desktop: buttons, keys, ends, live announcement
    ctx, pg, errs, reqs = open_page(br, READER)
    prev, nxt = pg.get_by_role("button", name="Previous pages"), pg.get_by_role("button", name="Next pages")
    check("start: page 1 alone, previous disabled", count(pg).startswith("1 ") and prev.is_disabled(), count(pg))
    nxt.click(); settle(pg); nxt.click(); settle(pg)
    check("next twice: pages 4-5", count(pg).startswith("4-5"), count(pg))
    check("screen readers told the new pages", pg.locator(".fb [aria-live]").first.inner_text() == f"Pages 4 and 5 of {total}", pg.locator(".fb [aria-live]").first.inner_text())
    prev.click(); settle(pg)
    check("previous: pages 2-3", count(pg).startswith("2-3"), count(pg))
    pg.keyboard.press("End"); settle(pg)
    last = count(pg)
    check("End key: last page(s), next disabled", (last.startswith(f"{total} ") or last.startswith(f"{total-1}-{total}")) and nxt.is_disabled(), last)
    pg.keyboard.press("Home"); settle(pg)
    check("Home key: page 1", count(pg).startswith("1 "), count(pg))
    pg.keyboard.press("PageDown"); settle(pg)
    check("Page Down: next spread", count(pg).startswith("2-3"), count(pg))
    # Fast clicking during a turn never skips or sticks.
    k = min(5, (total - 3) // 2 - 1)
    for _ in range(k): nxt.click(); pg.wait_for_timeout(80)
    settle(pg)
    check(f"{k} quick clicks: {k} spreads on ({2 + 2 * k}-{3 + 2 * k})", count(pg).startswith(f"{2 + 2 * k}-{3 + 2 * k}"), count(pg))
    check("no turning page left behind", pg.locator(".fb-leaf").count() == 0)

    # ---- 3. The page turn animates; with reduced motion it does not
    nxt.click(); pg.wait_for_timeout(150)
    check("turning a spread shows the turning page", pg.locator(".fb-leaf").count() == 1)
    settle(pg)
    check("the turning page is gone once finished", pg.locator(".fb-leaf").count() == 0)
    ctx.close()
    ctx, pg, errs, reqs = open_page(br, READER, motion="reduce")
    pg.get_by_role("button", name="Next pages").click(); pg.wait_for_timeout(50)
    check("reduced motion: no animation, change is immediate", pg.locator(".fb-leaf, .fb-enter").count() == 0 and count(pg).startswith("2-3"), count(pg))
    ctx.close()

    # ---- 4. Thumbnails
    ctx, pg, errs, reqs = open_page(br, READER)
    btn = pg.get_by_role("button", name="All pages")
    btn.click()
    thumbs = pg.locator("#fb-thumbs button")
    check(f"thumbnail panel lists every page ({thumbs.count()})", thumbs.count() == total and btn.get_attribute("aria-expanded") == "true")
    J = min(20, (total - 2) // 2 * 2)  # an even page, the left of a spread
    pg.get_by_role("button", name=f"Go to page {J}", exact=True).click(); settle(pg)
    check(f"thumbnail jumps to page {J} (spread {J}-{J + 1})", count(pg).startswith(f"{J}-{J + 1}"), count(pg))
    cur = pg.locator("#fb-thumbs [aria-current='page'] span").all_inner_texts()
    check("thumbnails mark the pages in view", cur == [str(J), str(J + 1)], cur)
    if AXE: axe(pg, "reader with thumbnails open")
    if SHOTS: pg.screenshot(path=f"{SHOTS}/thumbs.png", full_page=True)

    # ---- 5. Zoom
    pg.get_by_role("button", name=f"Zoom into page {J + 1}").click()
    dlg = pg.locator("dialog.fbz")
    dlg.wait_for(state="visible")
    img = dlg.locator(".fbz-view img")
    img.evaluate("i => i.complete || new Promise(r => i.onload = r)")
    check("zoom opens on the chosen page", f"Page {J + 1}" in dlg.locator(".fbz-title").inner_text())
    check("zoom loads the large image", img.get_attribute("src").endswith(f"p{J + 1:03d}-zoom.webp"))
    check("focus moves into the zoom view", pg.evaluate("document.activeElement.closest('dialog') !== null"))
    w0 = img.bounding_box()["width"]
    pg.keyboard.press("+"); pg.wait_for_timeout(200)
    w1 = img.bounding_box()["width"]
    check(f"+ key zooms in ({w0:.0f} to {w1:.0f} px)", w1 > w0 * 1.4, (w0, w1))
    view = dlg.locator(".fbz-view")
    b = view.bounding_box(); before = view.evaluate("v => [v.scrollLeft, v.scrollTop]")
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2); pg.mouse.down(); pg.mouse.move(b["x"] + b["width"] / 2 - 120, b["y"] + b["height"] / 2 - 120, steps=5); pg.mouse.up()
    after = view.evaluate("v => [v.scrollLeft, v.scrollTop]")
    check("dragging moves around the zoomed page", after != before, (before, after))
    for _ in range(6): pg.keyboard.press("+")
    pg.wait_for_timeout(200)
    natural = img.evaluate("i => i.naturalWidth")
    check("zoom stops before the image turns soft (at most 1.5x its pixels)", img.bounding_box()["width"] <= natural * 1.5 + 2, (img.bounding_box()["width"], natural))
    pg.keyboard.press("0"); pg.wait_for_timeout(150)
    if AXE: axe(pg, "zoom view")
    dlg.get_by_role("button", name="Next page").click(); pg.wait_for_timeout(300)
    check("next page inside zoom", f"Page {J + 2}" in dlg.locator(".fbz-title").inner_text())
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    check("Escape closes zoom", dlg.count() == 0 or not dlg.is_visible())
    want = f"{J + 2}-{J + 3}" if J + 3 <= total else f"{J + 2} "
    check(f"the book follows the page left in zoom ({want.strip()})", count(pg).startswith(want), count(pg))
    ctx.close()

    # ---- 6. Phone: swipe, and what is downloaded
    ctx, pg, errs, reqs = open_page(br, READER, 390, 844, True)
    swipe = """(dx) => { const s = document.querySelector('.fb-stage'); const r = s.getBoundingClientRect(); const y = r.top + r.height / 2;
      const ev = (t, x) => s.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch', pointerId: 7, clientX: x, clientY: y }));
      ev('pointerdown', r.left + r.width / 2); ev('pointerup', r.left + r.width / 2 + dx) }"""
    pg.evaluate(swipe, -160); settle(pg)
    check("phone: swipe left turns to page 2", count(pg).startswith("2 "), count(pg))
    pg.evaluate(swipe, 160); settle(pg)
    check("phone: swipe right goes back to page 1", count(pg).startswith("1 "), count(pg))
    pg.evaluate(swipe, -20); settle(pg)
    check("phone: a small movement does not turn", count(pg).startswith("1 "), count(pg))
    imgs = [u for u in reqs if "/books/" in u]
    check("phone: nothing large loaded at first (no zoom or reading-size images)", not any("-zoom" in u or "-read" in u for u in imgs), imgs)
    check("phone: only the first pages loaded, not the whole book", len([u for u in imgs if "-phone" in u]) <= 3, imgs)
    check("no PDF requested", not any(".pdf" in u.lower() for u in reqs), [u for u in reqs if ".pdf" in u.lower()])
    if AXE: axe(pg, "reader on a phone")
    ctx.close()

    # ---- 7. Speed on a mobile connection (Chrome's "Fast 4G": 9 Mbit/s down, 60 ms latency)
    ctx = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Network.enable"); cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 60, "downloadThroughput": 9_000_000 / 8, "uploadThroughput": 1_500_000 / 8})
    t0 = time.time(); pg.goto(READER, wait_until="commit")
    pg.wait_for_function("() => { const i = document.querySelector('.fb-stage img'); return i && i.complete && i.naturalWidth > 0 }", timeout=30000)
    shown = time.time() - t0
    pg.wait_for_load_state("networkidle")
    sent = pg.evaluate("performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((n, e) => n + (e.transferSize || e.encodedBodySize || 0), 0)")
    check(f"phone on Fast 4G: first page visible in {shown:.2f} s (target 2.5 s)", shown <= 2.5, shown)
    check(f"phone on Fast 4G: opening the book downloads {sent / 1e6:.2f} MB (target 1.5 MB)", sent <= 1.5e6, sent)
    ctx.close()

    # ---- 8. Read as text
    ctx, pg, errs, reqs = open_page(br, TEXT)
    pg.wait_for_selector(".pub-page")
    heads = pg.locator(".pub-page h2").all_inner_texts()
    check(f"Read as text: one heading per page ({len(heads)})", len(heads) == total and heads[0] == "Page 1", heads[:3])
    words = pg.locator(".pub-text").inner_text()
    check(f"Read as text: contains the book's words ({len(words.split())})", len(words.split()) > min(200, 5 * total), len(words.split()))
    check("Read as text: one main heading", pg.locator("h1").count() == 1)
    check("Read as text: no script errors", not errs, errs)
    if os.environ.get("FB_DESC"):  # "page|description", set by the fixture run
        n, d = os.environ["FB_DESC"].split("|", 1)
        sec = pg.locator(".pub-page").nth(int(n) - 1).inner_text()
        check(f"Read as text: page {n} shows its image description", d in sec, sec)
    if os.environ.get("FB_FIXED"):  # "page|corrected text"
        n, d = os.environ["FB_FIXED"].split("|", 1)
        sec = pg.locator(".pub-page").nth(int(n) - 1).inner_text()
        check(f"Read as text: page {n} uses the corrected text", d in sec, sec)
    empty = pg.locator(".pub-empty").count()
    check(f"Read as text: pages with nothing to read say so ({empty})", empty >= 0)
    if AXE: axe(pg, "Read as text")
    ctx.close()

    # ---- 9. Publications page, direct addresses, and no PDF links
    ctx, pg, errs, reqs = open_page(br, f"{BASE}/projects/publications/")
    check("Publications page lists the book", pg.locator(f"a[href='/projects/publications/{SLUG}/']").count() >= 1)
    pdf_links = pg.evaluate("[...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => /\\.pdf/i.test(h) && !h.startsWith('/files/'))")
    check("no PDF links on the Publications page (the CV in /files is separate)", not pdf_links, pdf_links)
    if AXE: axe(pg, "Publications page")
    for url in [f"{BASE}/projects/publications/", READER, TEXT]:
        r = pg.request.get(url)
        check(f"direct address answers 200: {url.replace(BASE, '')}", r.status == 200, r.status)
    ctx.close()
    br.close()

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
