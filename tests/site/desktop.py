# The desktop: icons, windows, Dock, clock, phone layout, and every page shown in its page window.
# Run against a built site:  python3 tests/site/desktop.py [base url, default http://localhost:4310]
# Prints one PASS or FAIL line per check and "N of N passed". Exit code 1 if anything failed.
# If the desktop is not on the page yet, every check fails with a clear reason instead of crashing.
import os, re, sys, glob
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import yaml
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4310").rstrip("/")
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WAIT = 450  # ms for open, close and move animations to settle

passed = failed = 0
def check(name, ok, detail=""):
    global passed, failed
    ok = bool(ok); passed += ok; failed += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or detail == "" else f"  [{str(detail)[:300]}]"))
    return ok

def published_projects():
    out = []
    for f in sorted(glob.glob(os.path.join(REPO, "content/projects/*.md"))):
        fm = open(f, encoding="utf-8").read().split("---")[1]
        # Only the status line is needed; the full front matter has flow-style values that PyYAML is stricter about than the site's parser.
        m = re.search(r"^status:\s*(.+)$", fm, re.M)
        if m and m.group(1).strip().strip("'\"") == "Published":
            out.append(os.path.splitext(os.path.basename(f))[0])
    return out

PROJECTS = published_projects()
FOLDERS = ["publications", "photos"]
# The Graduate Portfolio shortcut (11 Dec 2026): present only when the build has that book's pages.
SHORTCUTS = ["book-zafran-zakaria-fashion-communicator-portfolio"]
DOCK_WINDOWS = {"publications": "page",  # 9 Dec 2026: Publications opens the page itself, no small window
                 "all-projects": "all-projects", "error": "error",
                "notes": "about", "calendar": "calendar", "photos": "photos", "mail": "contact", "bin": "bin"}
DOCK_GONE = ["instagram", "linkedin"]  # removed from the Dock 6 Dec (both are in Contacts)

ROOT = "[data-testid='desktop']"
def win(pg, wid): return pg.locator(f"[data-window='{wid}']")
def icon(pg, iid): return pg.locator(f"[data-desktop-icon='{iid}']")
def dock(pg, key): return pg.locator(f"[data-dock='{key}']")
def is_open(pg, wid): return win(pg, wid).count() > 0 and win(pg, wid).first.is_visible()
def is_focused(pg, wid):
    return is_open(pg, wid) and win(pg, wid).first.evaluate("e => e.classList.contains('focus')")
def zindex(pg, wid):
    return win(pg, wid).first.evaluate("e => { let n = e; while (n && n !== document.body) { const z = getComputedStyle(n).zIndex; if (z !== 'auto') return +z; n = n.parentElement } return 0 }")
def box(loc): return loc.first.bounding_box()
def focused_icon(pg): return pg.evaluate("document.activeElement?.closest('[data-desktop-icon]')?.dataset.desktopIcon || null")
def titlebar(pg, wid):
    w = win(pg, wid).first
    for sel in ["[data-titlebar]", "header"]:
        if w.locator(sel).count(): return w.locator(sel).first
    return None
def resizer(pg, wid):
    return win(pg, wid).first.locator("[data-resize], .rz, [class*='resize']")
def button(pg, wid, label): return win(pg, wid).first.locator(f"button[aria-label^='{label}']").first  # labels may name the window: "Close FC Yeah!"
def settle(pg, ms=WAIT): pg.wait_for_timeout(ms)
def clickable(pg, iid):
    # True if the middle of the icon is not covered by a window or the Dock.
    l = icon(pg, iid)
    if not l.count(): return False
    l.first.scroll_into_view_if_needed()
    return l.first.evaluate("e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && e.contains(h) }")
def open_icon(pg, iid):
    icon(pg, iid).first.click(); settle(pg)
def close_all(pg):
    # Escape for the focused window, then the Close button of anything still open.
    for _ in range(12):
        if not pg.locator("[data-window].focus").count(): break
        pg.keyboard.press("Escape"); settle(pg, 250)
    for w in pg.locator("[data-window]").all():
        if w.is_visible() and w.locator("button[aria-label^='Close']").count():
            w.locator("button[aria-label^='Close']").first.click(); settle(pg, 250)

def overlaps(boxes):
    bad = []
    for i in range(len(boxes)):
        for j in range(i + 1, len(boxes)):
            (a, ra), (b, rb) = boxes[i], boxes[j]
            w = min(ra["x"] + ra["width"], rb["x"] + rb["width"]) - max(ra["x"], rb["x"])
            h = min(ra["y"] + ra["height"], rb["y"] + rb["height"]) - max(ra["y"], rb["y"])
            if w > 1 and h > 1: bad.append(f"{a}/{b}")
    return bad

def icon_boxes(pg):
    # Page coordinates, so icons below the fold on a phone are measured correctly.
    return pg.evaluate("""() => [...document.querySelectorAll('[data-desktop-icon]')].filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed')
      .map(e => { const r = e.getBoundingClientRect(); return [e.dataset.desktopIcon, {x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height}] })""")

def inside_viewport(r, vw, vh, tol=1):
    return r and r["x"] >= -tol and r["y"] >= -tol and r["x"] + r["width"] <= vw + tol and r["y"] + r["height"] <= vh + tol

errors = []
def watch(pg):
    pg.on("console", lambda m: m.type == "error" and not re.search(r"ERR_TUNNEL|ERR_NAME|ERR_CONNECTION|ERR_PROXY|ERR_SOCKET_NOT_CONNECTED", m.text) and errors.append(m.text[:200]))
    pg.on("pageerror", lambda e: errors.append("uncaught: " + str(e)[:200]))

def new_page(br, w, h, **kw):
    ctx = br.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, **kw)
    pg = ctx.new_page(); pg.set_default_timeout(4000); watch(pg)
    pg.goto(BASE + "/", wait_until="networkidle"); settle(pg, 600)
    return pg

def run(name, fn, *a):
    """Runs one group of checks. A missing element or a timeout fails the group with its reason."""
    try:
        fn(*a)
    except Exception as e:
        check(name, False, "could not run: " + str(e).splitlines()[0][:200])
    try: close_all(pg)  # start the next group from a clear desktop
    except Exception: pass

with sync_playwright() as p:
    br = p.chromium.launch()
    pg = new_page(br, 1440, 900)
    present = check("Desktop is on the homepage (data-testid=desktop, class desktop)",
                    pg.locator(ROOT).count() == 1 and pg.locator(ROOT).first.evaluate("e => e.classList.contains('desktop')"),
                    "no element with data-testid='desktop' and class 'desktop' on " + BASE + "/")
    if not present:
        print("The desktop is not on this build, so the remaining checks fail without running.")
        for n in ["Wallpaper", "Icons", "No overlaps", "Open", "Stacking", "Drag", "Resize", "Minimise", "Zoom", "Close and Escape",
                  "Dock", "CV link and removed icons", "Clock", "Case study links", "Window addresses", "Pages in the page window", "Phone 390", "Phone 360", "No console errors"]:
            check(n, False, "desktop not found")
        print(f"{passed} of {passed + failed} passed"); br.close(); sys.exit(1)

    def t_wallpaper():
        has = pg.evaluate("""() => { const root = document.querySelector("[data-testid='desktop']");
          const big = e => { const r = e.getBoundingClientRect(); return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9 };
          const els = [document.documentElement, document.body, ...document.querySelectorAll('body *')];
          if (els.some(e => /url\\(/.test(getComputedStyle(e).backgroundImage) && (e === document.body || e === document.documentElement || big(e)))) return true;
          return [...document.images].some(i => i.naturalWidth > 0 && i.getBoundingClientRect().width >= innerWidth * 0.9 && i.getBoundingClientRect().height >= innerHeight * 0.9) }""")
        check("Wallpaper is shown (background image or full-screen image)", has)
    run("Wallpaper", t_wallpaper)

    def t_icons():
        ids = pg.evaluate("[...document.querySelectorAll('[data-desktop-icon]')].map(e => e.dataset.desktopIcon)")
        want = PROJECTS + FOLDERS
        missing = [i for i in want if i not in ids]; extra = [i for i in ids if i not in want + SHORTCUTS]
        dupes = sorted({i for i in ids if ids.count(i) > 1})
        check(f"One icon per published project ({len(PROJECTS)}) plus the 2 folders", not missing and not dupes,
              f"missing {missing}, duplicated {dupes}")
        check("No unexpected icons (drafts may appear only on preview builds)", not extra, f"extra {extra}")
    run("Icons", t_icons)

    for w, h in [(1440, 900), (1280, 800), (1024, 768)]:
        def t_overlap(w=w, h=h):
            q = new_page(br, w, h); b = icon_boxes(q); bad = overlaps(b)
            check(f"No icon overlaps another at {w}x{h} ({len(b)} icons)", b and not bad, bad or "no icons found")
            off = [i for i, r in b if not inside_viewport(r, w, h)]
            check(f"Every icon is on screen at {w}x{h}", b and not off, off or "no icons found")
            q.context.close()
        run(f"No overlaps at {w}", t_overlap)

    def t_open():
        slug = PROJECTS[0]; open_icon(pg, slug)
        check(f"Clicking the {slug} icon opens its window, focused", is_focused(pg, f"project:{slug}"))
        check("The window is a dialog with Close, Minimise and Zoom buttons",
              win(pg, f"project:{slug}").first.get_attribute("role") == "dialog"
              and all(button(pg, f"project:{slug}", l).count() for l in ["Close", "Minimise", "Zoom"]))
        close_all(pg)
    run("Open", t_open)

    def t_stack():
        # Open three windows, each from an icon that is not covered by a window already open.
        ids = []
        for i in PROJECTS + FOLDERS:
            if len(ids) == 3: break
            if clickable(pg, i): open_icon(pg, i); ids.append(i)
        if not check("Three icons can be clicked in turn (not hidden behind the windows they open)", len(ids) == 3, ids): return
        wids = [f"project:{i}" if i in PROJECTS else "page" if i == "publications" else i for i in ids]
        check("Three windows open at once", all(is_open(pg, w) for w in wids), [is_open(pg, w) for w in wids])
        zs = [zindex(pg, w) for w in wids]
        check("The last one opened is on top and the only one focused",
              zs[2] > max(zs[:2]) and is_focused(pg, wids[2]) and not is_focused(pg, wids[0]) and not is_focused(pg, wids[1]), zs)
        # click a visible part of the back window
        pt = win(pg, wids[0]).first.evaluate("""w => { const r = w.getBoundingClientRect();
          for (let y = r.top + 6; y < r.bottom - 4; y += 12) for (let x = r.left + 80; x < r.right - 4; x += 12) {
            const e = document.elementFromPoint(x, y); if (e && w.contains(e) && !e.closest('button,a,input')) return [x, y] } return null }""")
        if not check("Part of the back window is visible to click", pt):
            close_all(pg); return
        pg.mouse.click(*pt); settle(pg, 250)
        zs2 = [zindex(pg, w) for w in wids]
        check("Clicking the back window brings it to the front and focuses it",
              zs2[0] > max(zs2[1:]) and is_focused(pg, wids[0]) and not is_focused(pg, wids[2]), zs2)
        pg.keyboard.press("Escape"); settle(pg)
        check("Escape closes only the focused window", not is_open(pg, wids[0]) and is_open(pg, wids[1]) and is_open(pg, wids[2]),
              [is_open(pg, w) for w in wids])
        close_all(pg)
    run("Stacking", t_stack)

    def t_drag():
        wid = f"project:{PROJECTS[0]}"; open_icon(pg, PROJECTS[0])
        tb = titlebar(pg, wid)
        if not check("Window has a title bar (header or data-titlebar)", tb is not None): close_all(pg); return
        b0 = box(win(pg, wid)); t = tb.bounding_box()
        sx, sy = t["x"] + t["width"] * 0.6, t["y"] + t["height"] / 2
        pg.mouse.move(sx, sy); pg.mouse.down(); pg.mouse.move(sx - 120, sy + 60, steps=8); pg.mouse.up(); settle(pg, 200)
        b1 = box(win(pg, wid))
        check("Dragging the title bar moves the window", abs(b1["x"] - b0["x"] + 120) <= 8 and abs(b1["y"] - b0["y"] - 60) <= 8,
              f"{b0['x']:.0f},{b0['y']:.0f} -> {b1['x']:.0f},{b1['y']:.0f}")
        for dx, dy, where in [(-3000, -3000, "top left"), (3000, 3000, "bottom right")]:
            t = tb.bounding_box()
            if not inside_viewport(t, 1440, 900):
                check(f"Dragged far to the {where}, the title bar stays on screen", False, "not run: the title bar is already off screen"); continue
            sx, sy = t["x"] + t["width"] * 0.6, t["y"] + t["height"] / 2
            pg.mouse.move(sx, sy); pg.mouse.down(); pg.mouse.move(sx + dx, sy + dy, steps=10); pg.mouse.up(); settle(pg, 200)
            check(f"Dragged far to the {where}, the title bar stays on screen", inside_viewport(tb.bounding_box(), 1440, 900), tb.bounding_box())
        close_all(pg)
    run("Drag", t_drag)

    def t_resize():
        wid = f"project:{PROJECTS[0]}"; open_icon(pg, PROJECTS[0])
        rz = resizer(pg, wid)
        if not check("Corner resize handle at 1440 (data-resize)", rz.count() and rz.first.is_visible()): close_all(pg); return
        b0 = box(win(pg, wid)); r = rz.first.bounding_box()
        sx, sy = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
        pg.mouse.move(sx, sy); pg.mouse.down(); pg.mouse.move(sx + 120, sy + 80, steps=8); pg.mouse.up(); settle(pg, 200)
        b1 = box(win(pg, wid))
        check("Dragging the corner makes the window larger", b1["width"] - b0["width"] >= 100 and b1["height"] - b0["height"] >= 60,
              f"{b0['width']:.0f}x{b0['height']:.0f} -> {b1['width']:.0f}x{b1['height']:.0f}")
        close_all(pg)
        for w, h in [(834, 1112), (390, 844)]:
            q = new_page(br, w, h); open_icon(q, PROJECTS[0])
            ok = is_open(q, wid)
            rz = resizer(q, wid)
            check(f"No resize handle at {w}", ok and not (rz.count() and rz.first.is_visible()), "window did not open" if not ok else "handle visible")
            q.context.close()
    run("Resize", t_resize)

    def t_minimise():
        dock(pg, "notes").first.click(); settle(pg)
        if not check("Notes opens from the Dock", is_focused(pg, "about")): close_all(pg); return
        button(pg, "about", "Minimise").click(); settle(pg)
        check("Minimise hides the window", not is_open(pg, "about"))
        dot = dock(pg, "notes").first.evaluate("""d => [...d.querySelectorAll('[data-dock-dot], .dot, .run, [class*=dot]')].some(e => {
            const s = getComputedStyle(e), r = e.getBoundingClientRect();
            return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.1 && r.width > 0 && r.height > 0 })""")
        check("The Dock shows a dot under Notes while it is minimised", dot)
        dock(pg, "notes").first.click(); settle(pg)
        check("Clicking Notes in the Dock brings the window back, focused", is_focused(pg, "about"))
        close_all(pg)
    run("Minimise", t_minimise)

    def t_zoom():
        wid = f"project:{PROJECTS[0]}"; open_icon(pg, PROJECTS[0])
        b0 = box(win(pg, wid)); button(pg, wid, "Zoom").click(); settle(pg)
        b1 = box(win(pg, wid))
        check("Zoom fills the screen", b1["width"] >= 1440 * 0.9 and b1["height"] >= 900 * 0.75, f"{b1['width']:.0f}x{b1['height']:.0f}")
        button(pg, wid, "Zoom").click(); settle(pg)
        b2 = box(win(pg, wid))
        check("Zoom again restores the size and place", all(abs(b2[k] - b0[k]) <= 4 for k in b0), f"{b0} -> {b2}")
        close_all(pg)
    run("Zoom", t_zoom)

    def t_close():
        slug = PROJECTS[0]; wid = f"project:{slug}"
        open_icon(pg, slug); button(pg, wid, "Close").click(); settle(pg)
        check("Close button closes the window", not is_open(pg, wid))
        check("Focus returns to the icon after Close", focused_icon(pg) == slug, focused_icon(pg))
        open_icon(pg, slug); pg.keyboard.press("Escape"); settle(pg)
        check("Escape closes the focused window", not is_open(pg, wid))
        check("Focus returns to the icon after Escape", focused_icon(pg) == slug, focused_icon(pg))
    run("Close and Escape", t_close)

    def t_dock():
        for key, wid in DOCK_WINDOWS.items():
            if not dock(pg, key).count():
                check(f"Dock {key} opens {wid}", False, f"no [data-dock='{key}']"); continue
            dock(pg, key).first.click(); settle(pg)
            check(f"Dock {key} opens {wid}, focused", is_focused(pg, wid))
            close_all(pg)
    run("Dock", t_dock)

    def t_links():
        for key in DOCK_GONE:
            check(f"Dock has no {key} icon (it is in Contacts)", dock(pg, key).count() == 0)
        a = dock(pg, "cv").first.evaluate("e => e.tagName === 'A' ? [e.getAttribute('href'), e.target, e.rel] : null") if dock(pg, "cv").count() else None
        check("Dock CV is a link to the CV PDF, opening in a new tab", a and a[0].endswith(".pdf") and a[1] == "_blank" and "noopener" in (a[2] or ""), a)
        if a:
            r = pg.request.get(BASE + a[0] if a[0].startswith("/") else a[0])
            check("The CV PDF exists", r.ok and "pdf" in r.headers.get("content-type", ""), f"{r.status} {r.headers.get('content-type')}")
    run("CV link and removed icons", t_links)

    def t_clock():
        # Other test pages may have covered this one; a hidden page's timers pause, and the clock catches up as soon
        # as the page is shown again (visibilitychange). Bringing it to the front checks that too.
        pg.bring_to_front(); pg.wait_for_timeout(400)
        c = pg.locator("[data-testid='clock']")
        if not check("Clock is shown", c.count() and c.first.is_visible()): return
        # Text as written in the page (textContent), so a CSS capitals style does not matter; spacing is normalised.
        txt = " ".join(c.first.evaluate("e => e.textContent").split())
        txt = re.sub(r"([A-Za-z])(\d{2}:\d{2})$", r"\1 \2", txt)
        check("Clock format like 'Sun 6 Dec 13:02'", re.fullmatch(r"(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{2}:\d{2}", txt, re.I), txt)
        now = datetime.now(ZoneInfo("Europe/London"))
        ok = [f"{d:%a} {d.day} {d:%b} {d:%H:%M}".lower() for d in (now - timedelta(minutes=1), now, now + timedelta(minutes=1))]
        check("Clock shows Europe/London time within a minute", txt.lower() in ok, f"{txt} vs {ok[1]}")
    run("Clock", t_clock)

    def t_clock_live():
        # A fake clock set to 10:59:58 London time: two seconds later the menu bar must show 11:00.
        ctx = br.new_context(viewport={"width": 1440, "height": 900})
        q = ctx.new_page(); q.set_default_timeout(4000)
        q.clock.install(time=datetime(2026, 12, 7, 10, 59, 58, tzinfo=ZoneInfo("Europe/London")))
        q.goto(BASE + "/", wait_until="domcontentloaded"); q.wait_for_selector("[data-testid='clock']")
        a = " ".join(q.locator("[data-testid='clock']").first.evaluate("e => e.textContent").split())
        q.clock.run_for(3000)
        b = " ".join(q.locator("[data-testid='clock']").first.evaluate("e => e.textContent").split())
        check("Clock is live: the minute changes on time (10:59 then 11:00)", a.endswith("10:59") and b.endswith("11:00"), f"{a} then {b}")
        ctx.close()
    run("Clock is live", t_clock_live)

    def t_weather():
        # Menu bar weather (kept by Zafran, 6 Dec 2026). Open-Meteo is never contacted: the test answers every request.
        import json, time as _t
        def ctx_with(answer, w=1440, h=900):
            ctx = br.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600)
            ctx.route("https://api.open-meteo.com/**", answer)
            q = ctx.new_page(); q.set_default_timeout(4000)
            q.goto(BASE + "/", wait_until="networkidle"); q.wait_for_timeout(800)
            return ctx, q
        ok = lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"current": {"time": int(_t.time() - 300), "temperature_2m": 7.4, "weather_code": 2, "wind_speed_10m": 10, "is_day": 1}}))
        for w, h in [(1440, 900), (390, 844)]:
            ctx, q = ctx_with(ok, w, h)
            wx = q.locator("[data-testid='menubar-weather']")
            shown = wx.count() and wx.first.is_visible()
            check(f"{w}: weather shows in the menu bar", shown)
            if shown:
                txt = " ".join(wx.first.evaluate("e => e.textContent").split())
                check(f"{w}: weather reads the temperature, with words for screen readers", "7" in txt and "degrees Celsius" in txt, txt)
                a, b = wx.first.bounding_box(), q.locator("[data-testid='clock']").first.bounding_box()
                check(f"{w}: weather sits beside the clock without overlapping", a and b and a["x"] + a["width"] <= b["x"] + 1 and abs(a["y"] + a["height"] / 2 - (b["y"] + b["height"] / 2)) < 4, (a, b))
                sw = q.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth")
                check(f"{w}: no sideways scroll with weather shown", sw <= 1, f"{sw}px")
            ctx.close()
        ctx, q = ctx_with(lambda r: r.fulfill(status=500, body="error"))
        check("Weather service failing: weather is left out quietly, clock still shown",
              q.locator("[data-testid='menubar-weather']").count() == 0 and q.locator("[data-testid='clock']").first.is_visible())
        ctx.close()
    run("Menu bar weather", t_weather)

    def t_bin_refs():
        # The Bin keeps its name in the Dock and opens "Bin of References & Ideas": six sections in a fixed
        # order (Zafran, 6 Dec 2026). References come only from the website editor; none are invented.
        d = dock(pg, "bin").first
        check("The Bin keeps its name in the Dock", "Bin" in (d.get_attribute("aria-label") or d.inner_text()), d.get_attribute("aria-label"))
        d.click(); settle(pg)
        w = win(pg, "bin").first
        check("The Bin opens 'Bin of References & Ideas'", is_open(pg, "bin") and "Bin of References & Ideas" in w.inner_text(), w.inner_text()[:80] if is_open(pg, "bin") else "not open")
        heads = [h.inner_text() for h in w.locator(".refs-section h3").all()]
        check("Six sections in order: Music, Fashion, Photography, Design, Culture, Other", heads == ["Music", "Fashion", "Photography", "Design", "Culture", "Other"], heads)
        side = [b.inner_text().split("\n")[0] for b in w.locator(".refs-side-item").all()]
        check("The sidebar lists the same six sections", side == heads, side)
        cards, empties = w.locator(".refs-card").count(), w.locator(".refs-none").count()
        check("Each section shows its references, or says it has none yet", cards > 0 or empties == 6, f"{cards} cards, {empties} empty sections")
        if cards:
            w.locator(".refs-card").first.click(); settle(pg)
            check("A reference opens large with whose work it is", w.locator(".refs-look .refs-by").count() == 1 and w.locator(".refs-look img").count() == 1)
            pg.keyboard.press("Escape"); settle(pg)
            check("Escape goes back to the sections, the window stays open", is_open(pg, "bin") and w.locator(".refs-section").count() == 6)
    run("Bin of References & Ideas", t_bin_refs)


    def t_case():
        for slug in PROJECTS:
            wid = f"project:{slug}"; open_icon(pg, slug)
            if not is_open(pg, wid):
                check(f"Case study link for {slug}", False, "window did not open"); continue
            hrefs = win(pg, wid).first.evaluate("w => [...w.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => h.startsWith('/projects/'))")
            if not hrefs:
                check(f"Case study link for {slug}", False, "no link to /projects/ in the window"); close_all(pg); continue
            r = pg.request.get(BASE + hrefs[0], max_redirects=0)
            check(f"Case study link for {slug} returns 200", r.status == 200, f"{hrefs[0]} -> {r.status}")
            close_all(pg)
    run("Case study links", t_case)

    def page_state(q):
        return q.evaluate("""() => { const w = document.querySelector("[data-window='page']"), b = w && w.querySelector('.page-window-body');
          const r = w && !w.hidden ? w.getBoundingClientRect() : null;
          return { path: location.pathname, open: !!w && !w.hidden, focused: !!w && w.classList.contains('focus'),
            title: w ? w.querySelector('.window-title').textContent : null, doc: document.title, app: document.querySelector('.menubar-app')?.textContent,
            kind: b ? b.dataset.page : null, h1: document.querySelectorAll('h1').length, desktops: document.querySelectorAll("[data-testid='desktop']").length,
            old: document.querySelectorAll('.site-header, footer').length, box: r && { x: r.x, y: r.y, width: r.width, height: r.height } } }""")

    def t_address():
        # Project windows leave the address alone; their "Open the full project" link opens the case study,
        # a real page, in the page window. Back, Forward, Close and Escape return to the desktop.
        found = None
        for slug in PROJECTS:
            open_icon(pg, slug); w = win(pg, f"project:{slug}")
            h = w.first.evaluate("w => w.querySelector('a.info-link')?.getAttribute('href') || null") if w.count() else None
            if h: found = (slug, h); break
            close_all(pg)
        if not check("A project window has an 'Open the full project' link", found): return
        slug, href = found; wid = f"project:{slug}"
        check("D5: opening a project window shows its project's address", pg.evaluate("location.pathname") == href, pg.evaluate("location.pathname"))
        win(pg, wid).first.locator("a.info-link").click(); settle(pg, 700)
        s = page_state(pg)
        check("'Open the full project' opens the case study in the page window, focused", s["path"] == href and s["open"] and s["focused"] and s["kind"] == "project", s)
        check("The desktop stays: one desktop, the project window still open", s["desktops"] == 1 and is_open(pg, wid))
        check("Page window title, document title and menu bar name agree", s["title"] and s["doc"].startswith(s["title"]) and s["app"] == s["title"], s)
        dock(pg, "notes").first.click(); settle(pg)
        check("The Dock still works while a page window is open", is_focused(pg, "about"))
        button(pg, "about", "Close").click(); settle(pg)
        free = [i for i in PROJECTS + FOLDERS if clickable(pg, i)]
        if check("Some desktop icons stay uncovered beside the page window", free, "every icon is under a window"):
            other = next((i for i in free if i != slug), free[0]); open_icon(pg, other)
            check("Clicking a desktop icon while a page window is open opens its window", is_focused(pg, f"project:{other}" if other in PROJECTS else "page" if other == "publications" else other))
            close_all_but_page = [w for w in pg.locator("[data-window]").all() if w.get_attribute("data-window") not in ("page", wid)]
            for w in close_all_but_page: w.locator("button[aria-label^='Close']").first.click(); settle(pg, 250)
        pg.go_back(); settle(pg)
        s = page_state(pg)
        check("Back returns to the homepage desktop with the page window closed", s["path"] == "/" and not s["open"] and s["desktops"] == 1, s)
        check("D5: Back also closes the project window that lent its address", not is_open(pg, wid))
        pg.go_forward(); settle(pg)
        check("Forward opens the case study again", page_state(pg)["path"] == href and page_state(pg)["open"])
        pg.go_back(); settle(pg)
        s = page_state(pg)
        check("The red button closes the page window and returns to the homepage", s["path"] == "/" and not s["open"], s)
        close_all(pg)
        # The mark and name in the menu bar open About in the page window; Escape closes it; Minimise hides it and the
        # Window menu restores it. File holds the site's pages; there is no Go menu.
        check("No Go menu; File lists Projects, Publications and Contact",
              pg.locator(".menubar-menu button", has_text="Go").count() == 0 and
              (pg.locator(".menubar-menu button", has_text="File").first.click() or True) and
              all(pg.locator(".menu-list [role='menuitem']", has_text=n).count() for n in ["Projects", "Publications", "Contact"]))
        pg.keyboard.press("Escape"); settle(pg, 200)
        pg.locator("button.menubar-about").first.click(); settle(pg, 700)
        s = page_state(pg)
        check("The mark and name in the menu bar open About in the page window", s["path"] == "/about/" and s["open"] and s["kind"] == "about" and s["desktops"] == 1, s)
        button(pg, "page", "Minimise").click(); settle(pg)
        check("Minimise hides the page window and keeps the address", not page_state(pg)["open"] and page_state(pg)["path"] == "/about/")
        pg.locator(".menubar-menu button", has_text="Window").first.click(); pg.locator(".menu-list [role='menuitemcheckbox']", has_text="About").first.click(); settle(pg)
        check("The Window menu brings the page window back", page_state(pg)["open"])
        win(pg, "page").first.focus(); pg.keyboard.press("Escape"); settle(pg)
        s = page_state(pg)
        check("Escape closes the page window and returns to the homepage", s["path"] == "/" and not s["open"], s)
        close_all(pg)
    run("Window addresses", t_address)

    def t_direct():
        # Loading a page's address directly shows the desktop with that page open in the page window.
        case = None
        for slug in PROJECTS:
            open_icon(pg, slug); w = win(pg, f"project:{slug}")
            case = w.first.evaluate("w => w.querySelector('a.info-link')?.getAttribute('href') || null") if w.count() else None
            close_all(pg)
            if case: break
        for path, kind in [("/about/", "about"), (case, "project"), ("/publications/", "publications"), ("/contact/", "contact"), ("/projects/", "projects"), ("/no-such-page", "notfound")]:
            if not path: check("Direct load of a case study", False, "no case study link found"); continue
            q = new_page(br, 1440, 900); n = len(errors); q.goto(BASE + path, wait_until="networkidle"); settle(q, 600)
            if kind == "notfound": errors[n:] = [e for e in errors[n:] if "status of 404" not in e]  # the 404 page's own status
            s = page_state(q)
            check(f"Direct load of {path}: desktop with the page window open and focused", s["desktops"] == 1 and s["open"] and s["focused"] and s["kind"] == kind, s)
            check(f"Direct load of {path}: window title is the page title", s["title"] and s["doc"].startswith(s["title"] + " · "), [s["title"], s["doc"]])
            check(f"Direct load of {path}: no old header or footer, exactly one h1", s["old"] == 0 and s["h1"] == 1, s)
            b = s["box"]
            if kind in ("contact", "notfound"):  # short pages: the window is as tall as its content
                check(f"Direct load of {path}: window fits its content, below the menu bar and above the Dock",
                      b and b["y"] >= 28 and b["height"] < 500 and b["y"] + b["height"] <= 900 - 90, b)
            else:
                check(f"Direct load of {path}: large window between the menu bar and the Dock",
                      b and b["width"] >= 980 and b["y"] >= 28 and b["y"] + b["height"] <= 900 - 90, b)
            if path == "/about/":
                button(q, "page", "Close").click(); settle(q)
                s = page_state(q)
                check("Closing a directly loaded page goes to the homepage desktop", s["path"] == "/" and not s["open"] and s["desktops"] == 1 and s["h1"] == 1, s)
            q.context.close()
        q = new_page(br, 390, 844); q.goto(BASE + "/about/", wait_until="networkidle"); settle(q, 600)
        s = page_state(q); b = s["box"]
        check("Phone 390: the page window fills the screen", s["open"] and b and inside_viewport(b, 390, 844) and b["width"] >= 360 and b["height"] >= 760, b)
        sw = q.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth")
        check("Phone 390: no sideways scroll with a page open", sw <= 1, f"{sw}px too wide")
        q.context.close()
    run("Pages in the page window", t_direct)

    for w, h in [(390, 844), (360, 780)]:
        def t_phone(w=w, h=h):
            q = new_page(br, w, h)
            d = q.evaluate("""() => [...document.querySelectorAll('[data-dock]')].filter(e => e.getBoundingClientRect().width > 0)
                .map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.x, r.y, r.right, r.bottom] })""")
            vertical = len(d) > 2 and max(x[0] for x in d) - min(x[0] for x in d) < 8 and max(x[1] for x in d) - min(x[1] for x in d) > 100
            check(f"Phone {w}: the Dock is vertical", vertical, f"{len(d)} Dock items")
            b = icon_boxes(q); bad = overlaps(b)
            check(f"Phone {w}: no icon overlaps another ({len(b)} icons)", b and not bad, bad or "no icons found")
            if d:
                dk = {"x": min(x[2] for x in d), "y": min(x[3] for x in d) + q.evaluate("scrollY")}
                dk.update(width=max(x[4] for x in d) - dk["x"], height=max(x[5] for x in d) + q.evaluate("scrollY") - dk["y"])
                under = [i for i, r in b if overlaps([("dock", dk), (i, r)])]
                check(f"Phone {w}: icons are clear of the Dock", not under, under)
            sw = q.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth")
            check(f"Phone {w}: no sideways scroll", sw <= 1, f"{sw}px too wide")
            for opener, wid in [(lambda: open_icon(q, PROJECTS[0]), f"project:{PROJECTS[0]}"), (lambda: (dock(q, "notes").first.click(), settle(q)), "about")]:
                opener()
                r = box(win(q, wid)) if is_open(q, wid) else None
                check(f"Phone {w}: the {wid} window fits the screen", inside_viewport(r, w, h), r or "window did not open")
                sw = q.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth")
                check(f"Phone {w}: no sideways scroll with {wid} open", sw <= 1, f"{sw}px too wide")
                close_all(q)
            q.context.close()
        run(f"Phone {w}", t_phone)

    check("No console errors", not errors, errors[:5])
    br.close()
print(f"{passed} of {passed + failed} passed")
sys.exit(1 if failed else 0)
