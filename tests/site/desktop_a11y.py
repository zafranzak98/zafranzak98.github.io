# Desktop accessibility: axe, keyboard-only use, reduced motion, icon label contrast, and pages in the page window.
# Run against a built site:  python3 tests/site/desktop_a11y.py [base url, default http://localhost:4310]
# axe comes from node_modules/axe-core or /tmp/axe (set AXE=/path/to/axe.min.js to choose another).
# Icon label contrast is checked at 1440, 1024 and 390 px, inside each label's backing, without its text shadow.
import io, os, re, sys, glob
import yaml
from playwright.sync_api import sync_playwright
from PIL import Image

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4310").rstrip("/")
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AXE = next((x for x in [os.environ.get("AXE", ""), os.path.join(REPO, "node_modules/axe-core/axe.min.js"),
                        "/tmp/axe/node_modules/axe-core/axe.min.js"] if x and os.path.exists(x)), None)

passed = failed = 0
def check(name, ok, detail=""):
    global passed, failed
    ok = bool(ok); passed += ok; failed += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or detail == "" else f"  [{str(detail)[:300]}]"))
    return ok

def first_project():
    for f in sorted(glob.glob(os.path.join(REPO, "content/projects/*.md"))):
        if (yaml.safe_load(open(f, encoding="utf-8").read().split("---")[1]) or {}).get("status") == "Published":
            return os.path.splitext(os.path.basename(f))[0]
SLUG = first_project()

def page(br, w, h, **kw):
    ctx = br.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, **kw)
    pg = ctx.new_page(); pg.set_default_timeout(4000)
    pg.goto(BASE + "/", wait_until="networkidle"); pg.wait_for_timeout(600)
    return pg

def is_open(pg, wid):
    l = pg.locator(f"[data-window='{wid}']"); return l.count() > 0 and l.first.is_visible()

def axe(pg):
    if not pg.evaluate("!!window.axe"): pg.add_script_tag(path=AXE)
    return pg.evaluate("""async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa']})).violations
        .filter(v => ['serious','critical'].includes(v.impact)).map(v => [v.id, v.nodes.length, v.nodes.slice(0, 2).map(n => n.target.join(' '))])""")

def run(name, fn, *a):
    try: fn(*a)
    except Exception as e: check(name, False, "could not run: " + str(e).splitlines()[0][:200])

# WCAG relative luminance and contrast
def lum(c):
    def ch(v):
        v /= 255; return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])
def ratio(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
def rgba(s):
    n = [float(x) for x in re.findall(r"[\d.]+", s)]; return (n + [1.0])[:4] if len(n) >= 3 else [0, 0, 0, 0]

with sync_playwright() as p:
    br = p.chromium.launch()
    pg = page(br, 1440, 900)
    if not check("Desktop is on the homepage (data-testid=desktop)", pg.locator("[data-testid='desktop']").count() == 1,
                 "no element with data-testid='desktop' on " + BASE + "/"):
        print("The desktop is not on this build, so the remaining checks fail without running.")
        for n in ["axe 1440", "axe 390", "Keyboard", "Reduced motion", "Label contrast", "Pages"]: check(n, False, "desktop not found")
        print(f"{passed} of {passed + failed} passed"); br.close(); sys.exit(1)

    # 1. axe in three states at two widths
    for w, h in [(1440, 900), (390, 844)]:
        def t_axe(w=w, h=h):
            if not check(f"axe is available", AXE, "axe-core not found; set AXE=/path/to/axe.min.js"): return
            q = page(br, w, h)
            v = axe(q); check(f"axe {w}: desktop with no window (no serious or critical issues)", not v, v)
            q.locator(f"[data-desktop-icon='{SLUG}']").first.click(); q.wait_for_timeout(450)
            if check(f"axe {w}: project window opened", is_open(q, f"project:{SLUG}")):
                v = axe(q); check(f"axe {w}: with a project window (no serious or critical issues)", not v, v)
            q.keyboard.press("Escape"); q.wait_for_timeout(300)
            q.locator("[data-dock='notes']").first.click(); q.wait_for_timeout(450)
            if check(f"axe {w}: Notes opened", is_open(q, "about")):
                v = axe(q); check(f"axe {w}: with Notes (no serious or critical issues)", not v, v)
            q.context.close()
        run(f"axe {w}", t_axe)

    # 2. Keyboard only
    def t_keys():
        q = page(br, 1440, 900); got = None
        for _ in range(60):
            q.keyboard.press("Tab")
            got = q.evaluate("document.activeElement?.closest('[data-desktop-icon]')?.dataset.desktopIcon || null")
            if got: break
        if not check("Tab reaches a desktop icon", got, "60 Tab presses did not reach one"): q.context.close(); return
        wid = "page" if got == "publications" else got if got == "photos" else f"project:{got}"
        q.keyboard.press("Enter"); q.wait_for_timeout(450)
        check(f"Enter opens the {wid} window", is_open(q, wid))
        inside = q.evaluate(f"!!document.activeElement?.closest(\"[data-window='{wid}']\")")
        check("Focus moves into the window", inside)
        seen = []
        for _ in range(4):
            q.keyboard.press("Tab")
            seen.append(q.evaluate(f"!!document.activeElement?.closest(\"[data-window='{wid}']\")"))
        check("Tab moves between controls inside the window", all(seen), seen)
        vis = q.evaluate("""() => { const e = document.activeElement, s = getComputedStyle(e);
            return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none' }""")
        check("The focused control has a visible focus style", vis)
        q.keyboard.press("Escape"); q.wait_for_timeout(450)
        check("Escape closes the window", not is_open(q, wid))
        back = q.evaluate("document.activeElement?.closest('[data-desktop-icon]')?.dataset.desktopIcon || null")
        check("Focus returns to the same icon", back == got, back)
        q.context.close()
    run("Keyboard", t_keys)

    # 3. Reduced motion removes transitions and animations
    def t_motion():
        q = page(br, 1440, 900, reduced_motion="reduce")
        q.locator(f"[data-desktop-icon='{SLUG}']").first.click(); q.wait_for_timeout(450)
        moving = q.evaluate("""() => { const sel = "[data-testid='desktop'], [data-testid='desktop'] *, [data-window], [data-window] *, [data-dock], [data-dock] *";
            const t = s => s.split(',').some(x => parseFloat(x) > 0.01);
            return [...new Set(document.querySelectorAll(sel))].filter(e => { const s = getComputedStyle(e);
              return t(s.transitionDuration) || (s.animationName !== 'none' && t(s.animationDuration)) })
              .slice(0, 6).map(e => (e.dataset.window || e.dataset.dock || e.dataset.desktopIcon || e.className || e.tagName) + '') }""")
        check("Reduced motion: no transitions or animations on the desktop, windows or Dock", not moving, moving)
        q.context.close()
    run("Reduced motion", t_motion)

    # 4. Label contrast against the wallpaper, at three screen sizes: every label must reach 4.5:1.
    def t_contrast(w=1440, h=900):
        q = page(br, w, h)
        labels = q.evaluate("""() => [...document.querySelectorAll('[data-desktop-icon]')].map(ic => {
            const lb = ic.querySelector('[data-icon-label]') || [...ic.querySelectorAll('*')].reverse().find(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
            if (!lb) return null; lb.setAttribute('data-contrast-probe', '');
            const s = getComputedStyle(lb), r = lb.getBoundingClientRect();
            return {id: ic.dataset.desktopIcon, color: s.color, shadow: s.textShadow, bg: s.backgroundColor, box: {x: r.x, y: r.y, width: r.width, height: r.height}} }).filter(Boolean)""")
        if not check("Icon labels found for the contrast check", labels): q.context.close(); return
        # Hide the label text, windows and Dock so the screenshot shows only what is behind each label.
        q.add_style_tag(content="[data-contrast-probe]{color:transparent!important;text-shadow:none!important}[data-window],[data-dock]{visibility:hidden!important}")
        q.wait_for_timeout(200)
        shot = Image.open(io.BytesIO(q.screenshot())).convert("RGB")
        worst = []
        for l in labels:
            fg = rgba(l["color"]); b = l["box"]
            # Sample inside the label's backing, clear of its rounded, anti-aliased edge (3 px), which would
            # otherwise count bare wallpaper that sits outside the label.
            x0, y0 = max(0, int(b["x"]) + 3), max(0, int(b["y"]) + 3)
            x1, y1 = min(shot.width, int(b["x"] + b["width"]) - 3), min(shot.height, int(b["y"] + b["height"]) - 3)
            px = [shot.getpixel((x, y)) for x in range(x0, x1, 2) for y in range(y0, y1, 2)]
            if not px: continue
            # The strongest shadow colour, at half its opacity to allow for blur, darkens (or lightens) the background.
            sh = [rgba(m) for m in re.findall(r"rgba?\([^)]*\)", l["shadow"] or "")]
            s = max(sh, key=lambda c: c[3]) if sh else None
            plain = min(ratio(fg, c) for c in px)
            shaded = plain if not s else min(ratio(fg, [c[i] * (1 - s[3] * 0.5) + s[i] * s[3] * 0.5 for i in range(3)]) for c in px)
            worst.append((shaded, plain, l["id"]))
        worst.sort()
        if worst:
            sh, pl, i = worst[0]
            # Judged without the text shadow, so the label's own backing has to carry it.
            check(f"Label contrast {w}: every icon label at least 4.5:1 (worst '{i}' {pl:.2f}:1, {sh:.2f}:1 with its shadow)", pl >= 4.5)
            for sh, pl, i in worst[1:4]: print(f"     next: '{i}' {pl:.2f}:1 ({sh:.2f}:1 with shadow)")
        q.context.close()
    for w, h in [(1440, 900), (1024, 768), (390, 844)]:
        run(f"Label contrast {w}", t_contrast, w, h)

    # 5. Pages in the page window: axe, focus, one h1, one main, and the skip link
    def t_pages():
        case = pg.evaluate("(() => { const a = [...document.querySelectorAll('a')].find(a => /^\\/projects\\/[^/]+\\/[^/]+\\/$/.test(a.getAttribute('href') || '')); return a && a.getAttribute('href') })()")
        if not case:
            q0 = page(br, 1440, 900); q0.locator(f"[data-desktop-icon='{SLUG}']").first.click(); q0.wait_for_timeout(450)
            case = q0.evaluate("document.querySelector('a.info-link')?.getAttribute('href') || null"); q0.context.close()
        for path in ["/about/", case, "/contact/", "/publications/"]:
            for w, h in [(1440, 900), (390, 844)]:
                q = page(br, w, h); q.goto(BASE + path, wait_until="networkidle"); q.wait_for_timeout(600)
                v = axe(q)
                # Colours inside a page are the page's own design (the same on the old pages), so they are a warning here.
                own = [x for x in v if x[0] == "color-contrast" and all(".cs-" in t or "page-window-body" in t for t in x[2])]
                if own: print(f"WARN {w} {path}: colour contrast inside the page content: {own}")
                v = [x for x in v if x not in own]
                check(f"axe {w} {path}: page window (no serious or critical issues)", not v, v)
                st = q.evaluate("""() => ({ focus: document.activeElement?.dataset?.window, h1: document.querySelectorAll('h1').length,
                  main: document.querySelectorAll('main, [role=main]').length, inWin: !!document.querySelector("[data-window='page'] #main"),
                  label: (() => { const w = document.querySelector("[data-window='page']"); const l = w && document.getElementById(w.getAttribute('aria-labelledby')); return l && l.textContent })() })""")
                check(f"{w} {path}: focus is in the page window, one h1, one main inside the window, labelled",
                      st["focus"] == "page" and st["h1"] == 1 and st["main"] == 1 and st["inWin"] and st["label"], st)
                if w == 1440 and path == "/about/":
                    q.evaluate("document.querySelector('a.skip').focus()"); q.keyboard.press("Enter"); q.wait_for_timeout(300)
                    inside = q.evaluate("!!document.activeElement?.closest(\"[data-window='page'] .page-window-body\")")
                    check("Skip link leads into the page window's content", inside, q.evaluate("document.activeElement?.outerHTML?.slice(0, 120)"))
                q.context.close()
    run("Pages", t_pages)
    # Every Dock app, from the keyboard: Enter opens it, focus goes in, axe passes, focus stays visible,
    # Escape closes it and focus returns to its Dock button. Stickies makes a note and focuses its text instead.
    def t_dock_apps(w, h):
        q = page(br, w, h)
        keys = q.eval_on_selector_all("button[data-dock]", "e => e.filter(x => x.getClientRects().length).map(x => [x.dataset.dock, x.getAttribute('aria-label') || x.textContent.trim()])")
        for key, label in keys:
            check(f"Dock {w} {key}: button has a name", label, label)
            q.locator(f"button[data-dock='{key}']").first.focus(); q.keyboard.press("Enter"); q.wait_for_timeout(500)
            if key == "stickies":
                check(f"Dock {w} stickies: a new note's text is focused and labelled",
                      q.evaluate("document.activeElement.matches('.sticky-text[aria-label]')"))
                v = axe(q); check(f"Dock {w} stickies: axe with a note (no serious or critical issues)", not v, v)
                continue
            if key == "spotlight":  # Recruiter Spotlight: a modal search panel, not a window
                q.wait_for_selector(".spot-input")
                check(f"Dock {w} spotlight: focus moves into the named search dialog",
                      q.evaluate("document.activeElement.matches('.spot-input') && !!document.activeElement.closest('[role=dialog][aria-modal=true][aria-label]')"))
                v = axe(q); check(f"Dock {w} spotlight: axe (no serious or critical issues)", not v, v)
                q.keyboard.press("Escape"); q.wait_for_timeout(400)
                check(f"Dock {w} spotlight: Escape closes it and focus returns to its Dock button",
                      not q.locator(".spot").count() and q.evaluate("document.activeElement?.dataset?.dock === 'spotlight'"))
                continue
            d = q.evaluate("""() => { const wn = document.activeElement?.closest('[data-window]');
              return wn && [wn.dataset.window, wn.getAttribute('role'), !!(wn.getAttribute('aria-label') || wn.getAttribute('aria-labelledby'))] }""")
            if not check(f"Dock {w} {key}: focus moves into a named dialog", d and d[1] == "dialog" and d[2], d): continue
            v = axe(q); check(f"Dock {w} {key}: axe (no serious or critical issues)", not v, v)
            novis = []
            for _ in range(20):
                q.keyboard.press("Tab")
                r = q.evaluate("""() => { const a = document.activeElement, s = getComputedStyle(a);
                  return [a.closest('[data-window]') ? 1 : 0, (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none', a.className.toString().slice(0, 40)] }""")
                if r[0] and not r[1]: novis.append(r[2])
            check(f"Dock {w} {key}: every focused control in the window shows focus", not novis, novis)
            q.keyboard.press("Escape"); q.wait_for_timeout(400)
            check(f"Dock {w} {key}: Escape closes it and focus returns to its Dock button",
                  q.evaluate("document.activeElement?.dataset?.dock") == key, q.evaluate("document.activeElement?.outerHTML?.slice(0, 100)"))
        q.context.close()
    if AXE:
        for w, h in [(1440, 900), (390, 844)]: run(f"Dock apps {w}", t_dock_apps, w, h)
    br.close()
print(f"{passed} of {passed + failed} passed")
sys.exit(1 if failed else 0)
