# The Dock's apps added 6 Dec (Zafran's decisions): Calendar, Stickies, Photos (archive of work) and
# Publications (real book covers), on a computer screen and on phones.
# Run against a built site:  python3 tests/site/desktop_apps.py [base url, default http://localhost:4310]
# Photos checks depend on the content: with no photos in content/desktop.yml it checks the empty window;
# with photos it checks albums, the grid and the large view.
import os, sys, re
from datetime import date
import yaml
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4310").rstrip("/")
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SETTINGS = yaml.safe_load(open(os.environ.get("DESKTOP_YML", os.path.join(REPO, "content/desktop.yml")), encoding="utf-8"))
PHOTOS = SETTINGS.get("photos") or []

passed = failed = 0
def check(name, ok, detail=""):
    global passed, failed
    ok = bool(ok); passed += ok; failed += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or detail == "" else f"  [{str(detail)[:300]}]"))
    return ok

errors = []
def new_page(br, w, h):
    ctx = br.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600)
    pg = ctx.new_page(); pg.set_default_timeout(4000)
    # Requests to other sites (web fonts, weather) are blocked in some test machines: not the page's fault.
    pg.on("console", lambda m: m.type == "error" and "ERR_TUNNEL" not in m.text and "ERR_PROXY" not in m.text and errors.append(m.text))
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(BASE + "/", wait_until="networkidle"); pg.wait_for_timeout(500)
    return pg
def settle(pg, ms=400): pg.wait_for_timeout(ms)
def win(pg, wid): return pg.locator(f"[data-window='{wid}']")
def dock(pg, key): return pg.locator(f"[data-dock='{key}']").first
def inside(r, w, h, tol=1): return r and r["x"] >= -tol and r["y"] >= -tol and r["x"] + r["width"] <= w + tol and r["y"] + r["height"] <= h + tol
def run(name, fn, *a):
    try: fn(*a)
    except Exception as e: check(name, False, "could not run: " + str(e).splitlines()[0][:200])

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

def t_calendar(pg, w, h):
    dock(pg, "calendar").click(); settle(pg)
    c = win(pg, "calendar")
    if not check(f"{w}: Calendar opens from the Dock", c.count() and c.first.is_visible()): return
    check(f"{w}: Calendar window fits the screen", inside(c.first.bounding_box(), w, h), c.first.bounding_box())
    today = date.today()
    title = lambda: " ".join(c.locator(".calendar-title").inner_text().split())
    check(f"{w}: Calendar opens on this month", title() == f"{MONTHS[today.month - 1]} {today.year}", title())
    cells = c.locator("td.calendar-day")
    check(f"{w}: six weeks of seven days", cells.count() == 42, cells.count())
    t = c.locator("td[aria-current='date']")
    check(f"{w}: exactly one day is marked as today, and it is today's date", t.count() == 1 and t.first.locator(".calendar-date").inner_text().strip() == str(today.day))
    bg = t.first.locator(".calendar-date").evaluate("e => getComputedStyle(e).backgroundColor") if t.count() else ""
    check(f"{w}: today is highlighted", bg not in ("", "rgba(0, 0, 0, 0)", "transparent"), bg)
    first = c.locator("tbody tr").first.locator("td").first.locator(".calendar-date").inner_text()
    heads = [x.strip() for x in c.locator("thead th").all_inner_texts()]
    check(f"{w}: weeks start on Monday", heads and heads[0].startswith("Mon"), heads)
    c.locator("button[aria-label='Next month']").click(); settle(pg, 150)
    nm = date(today.year + (today.month == 12), today.month % 12 + 1, 1)
    check(f"{w}: Next month goes forward", title() == f"{MONTHS[nm.month - 1]} {nm.year}", title())
    check(f"{w}: no day is marked today in another month", c.locator("td[aria-current='date']").count() == 0 or today.month == nm.month)
    for _ in range(2): c.locator("button[aria-label='Previous month']").click(); settle(pg, 100)
    pm = date(today.year - (today.month == 1), (today.month - 2) % 12 + 1, 1)
    check(f"{w}: Previous month goes back (across a year too)", title() == f"{MONTHS[pm.month - 1]} {pm.year}", title())
    c.locator(".calendar-today").click(); settle(pg, 150)
    check(f"{w}: Today returns to this month", title() == f"{MONTHS[today.month - 1]} {today.year}" and c.locator(".calendar-today").is_disabled(), title())
    # 12 steps forward is the same month next year.
    for _ in range(12): c.locator("button[aria-label='Next month']").click()
    settle(pg, 150)
    check(f"{w}: twelve months on is the same month next year", title() == f"{MONTHS[today.month - 1]} {today.year + 1}", title())
    sw = pg.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth")
    check(f"{w}: no sideways scroll with Calendar open", sw <= 1, f"{sw}px")
    t_calendar_events(pg, c, w, h, today)
    c.locator("button[aria-label^='Close']").first.click(); settle(pg)
    check(f"{w}: Calendar closes", not c.count())
    # Events stay in page memory while the window is closed (like Stickies).
    dock(pg, "calendar").click(); settle(pg)
    check(f"{w}: events are still there after closing and reopening Calendar", win(pg, "calendar").locator("td[aria-current='date'] .calendar-events li").count() == 1)
    win(pg, "calendar").locator("button[aria-label^='Close']").first.click(); settle(pg)

# Events (Zafran, 11 Dec 2026): an interactive mock-up. Click a day to add, click an event to edit or delete.
def t_calendar_events(pg, c, w, h, today):
    c.locator(".calendar-today").click() if not c.locator(".calendar-today").is_disabled() else None; settle(pg, 150)
    day = c.locator("td[aria-current='date']")
    day.locator(".calendar-add").click(position={"x": 4, "y": 4}); settle(pg, 200)
    ed = c.locator(".calendar-editor")
    if not check(f"{w}: clicking a day opens the New event editor", ed.count() == 1 and "New event" in ed.inner_text()): return
    check(f"{w}: the editor fits the screen", inside(ed.bounding_box(), w, h), ed.bounding_box())
    check(f"{w}: the editor has the clicked day's date", ed.locator("input[name='date']").input_value() == today.isoformat())
    check(f"{w}: the title box has focus", pg.evaluate("document.activeElement?.name") == "title")
    pg.keyboard.type("Portfolio review")
    ed.locator("input[name='start']").fill("14:00"); ed.locator("input[name='end']").fill("15:30")
    ed.locator("select[name='cal']").select_option("shoots")
    ed.locator(".calendar-save").click(); settle(pg, 200)
    check(f"{w}: Add closes the editor", ed.count() == 0)
    ev = day.locator(".calendar-event")
    check(f"{w}: the event shows on its day", ev.count() == 1 and "Portfolio review" in (ev.first.get_attribute("aria-label") or ""), ev.count())
    check(f"{w}: the event keeps its times", "14:00 to 15:30" in (ev.first.get_attribute("aria-label") or ""))
    # Escape closes the editor but not the window.
    day.locator(".calendar-add").click(position={"x": 4, "y": 4}); settle(pg, 200)
    check(f"{w}: the editor lists the day's other events", c.locator(".calendar-editor-others .calendar-event").count() == 1)
    pg.keyboard.press("Escape"); settle(pg, 200)
    check(f"{w}: Escape closes the editor, not the Calendar", ed.count() == 0 and c.count() == 1)
    # Edit: on a computer by clicking the event, on a phone from the day's list.
    if w >= 600: ev.first.click()
    else: day.locator(".calendar-add").click(position={"x": 4, "y": 4}); settle(pg, 200); c.locator(".calendar-editor-others .calendar-event").first.click()
    settle(pg, 200)
    check(f"{w}: an event opens in the Edit event editor", ed.count() == 1 and "Edit event" in ed.inner_text() and ed.locator("input[name='title']").input_value() == "Portfolio review")
    ed.locator("input[name='title']").fill("Studio shoot"); ed.locator(".calendar-save").click(); settle(pg, 200)
    check(f"{w}: Save changes the event", "Studio shoot" in (day.locator(".calendar-event").first.get_attribute("aria-label") or ""))
    # A second event, then delete it.
    day.locator(".calendar-add").click(position={"x": 4, "y": 4}); settle(pg, 200)
    ed.locator("input[name='title']").fill("Delete me"); ed.locator("input[type='checkbox']").check()
    check(f"{w}: All day hides the times", ed.locator("input[name='start']").count() == 0)
    ed.locator(".calendar-save").click(); settle(pg, 200)
    check(f"{w}: the day shows two events, all-day first", day.locator(".calendar-event").count() == 2 and "Delete me" in (day.locator(".calendar-event").first.get_attribute("aria-label") or ""))
    if w >= 600: day.locator(".calendar-event").first.click()
    else: day.locator(".calendar-add").click(position={"x": 4, "y": 4}); settle(pg, 200); c.locator(".calendar-editor-others .calendar-event").first.click()
    settle(pg, 200); ed.locator(".calendar-delete").click(); settle(pg, 200)
    check(f"{w}: Delete removes the event", day.locator(".calendar-event").count() == 1)
    sw = pg.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth")
    check(f"{w}: no sideways scroll with events added", sw <= 1, f"{sw}px")

def t_stickies(pg, w, h):
    notes = pg.locator("[data-sticky]")
    check(f"{w}: no stickies at first", notes.count() == 0)
    dock(pg, "stickies").click(); settle(pg, 200)
    if not check(f"{w}: the Stickies Dock icon adds a note", notes.count() == 1): return
    n = notes.first
    check(f"{w}: the new note's text box has focus", pg.evaluate("document.activeElement?.classList.contains('sticky-text')"))
    pg.keyboard.type("Shoot list for Friday")
    check(f"{w}: typing writes in the note", n.locator("textarea").input_value() == "Shoot list for Friday")
    check(f"{w}: the note fits the screen", inside(n.bounding_box(), w, h), n.bounding_box())
    check(f"{w}: the Dock shows Stickies as running", dock(pg, "stickies").evaluate("e => e.classList.contains('open')"))
    # Move by dragging the bar.
    b0 = n.bounding_box(); bar = n.locator(".sticky-bar").bounding_box()
    sx, sy = bar["x"] + 50, bar["y"] + bar["height"] / 2  # between the Delete button and the colours
    pg.mouse.move(sx, sy); pg.mouse.down(); pg.mouse.move(sx - 40, sy + 60, steps=6); pg.mouse.up(); settle(pg, 150)
    b1 = n.bounding_box()
    check(f"{w}: dragging the bar moves the note", abs((b1["x"] - b0["x"]) + 40) <= 3 and abs((b1["y"] - b0["y"]) - 60) <= 3, f"{b0} -> {b1}")
    # Resize from the corner.
    rz = n.locator(".sticky-resize").bounding_box()
    pg.mouse.move(rz["x"] + rz["width"] / 2, rz["y"] + rz["height"] / 2); pg.mouse.down()
    pg.mouse.move(rz["x"] + rz["width"] / 2 + 30, rz["y"] + rz["height"] / 2 + 40, steps=6); pg.mouse.up(); settle(pg, 150)
    b2 = n.bounding_box()
    grew = b2["width"] > b1["width"] + 10 or w < 600 and b2["width"] >= b1["width"]
    check(f"{w}: dragging the corner resizes the note", grew and b2["height"] >= b1["height"] + 30, f"{b1} -> {b2}")
    # Keyboard: arrow keys move, Shift+arrows resize.
    n.locator(".sticky-bar").focus(); b3 = n.bounding_box()
    pg.keyboard.press("ArrowLeft"); pg.keyboard.press("Shift+ArrowDown"); settle(pg, 100)
    b4 = n.bounding_box()
    check(f"{w}: arrow keys move the note and Shift+arrows resize it", abs(b4["x"] - (b3["x"] - 10)) <= 1 and abs(b4["height"] - (b3["height"] + 10)) <= 1, f"{b3} -> {b4}")
    # Colours.
    sw = n.locator("button[role='radio']")
    check(f"{w}: six colours to choose from", sw.count() == 6, sw.count())
    before = n.evaluate("e => getComputedStyle(e).backgroundColor")
    n.locator("button[aria-label='Blue']").click(); settle(pg, 100)
    after = n.evaluate("e => getComputedStyle(e).backgroundColor")
    check(f"{w}: choosing Blue recolours the note", after != before and n.locator("button[aria-label='Blue']").get_attribute("aria-checked") == "true", f"{before} -> {after}")
    # A second note, stacking.
    dock(pg, "stickies").click(); settle(pg, 200)
    check(f"{w}: a second click adds a second note", notes.count() == 2)
    z = [x.evaluate("e => +e.style.zIndex") for x in notes.all()]
    check(f"{w}: the newest note is on top", z[1] > z[0], z)
    notes.first.dispatch_event("pointerdown")  # the first note may be partly under the second
    settle(pg, 100)
    z = [x.evaluate("e => +e.style.zIndex") for x in notes.all()]
    check(f"{w}: clicking a note brings it to the front", z[0] > z[1], z)
    # Delete.
    notes.nth(1).dispatch_event("pointerdown"); settle(pg, 100)  # bring the second note forward again
    notes.nth(1).locator(".sticky-delete").click(); settle(pg, 150)
    check(f"{w}: Delete removes that note only", notes.count() == 1 and notes.first.locator("textarea").input_value() == "Shoot list for Friday")
    notes.first.locator(".sticky-delete").click(); settle(pg, 150)
    check(f"{w}: deleting the last note leaves none, and the Dock stops showing it as running", notes.count() == 0 and not dock(pg, "stickies").evaluate("e => e.classList.contains('open')"))
    # Not saved: a refresh clears notes.
    dock(pg, "stickies").click(); settle(pg, 150); pg.keyboard.type("gone after refresh")
    stored = pg.evaluate("() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage), document.cookie].join('')")
    check(f"{w}: nothing is stored in the browser", "gone after refresh" not in stored)
    pg.reload(wait_until="networkidle"); settle(pg, 400)
    check(f"{w}: a refresh clears the notes", pg.locator("[data-sticky]").count() == 0)

def t_photos(pg, w, h):
    dock(pg, "photos").click(); settle(pg)
    p = win(pg, "photos")
    if not check(f"{w}: Photos opens from the Dock", p.count() and p.first.is_visible()): return
    check(f"{w}: Photos window fits the screen", inside(p.first.bounding_box(), w, h), p.first.bounding_box())
    if not PHOTOS:
        check(f"{w}: with no photos yet, Photos says so (no stand-in pictures)", p.locator(".photos-empty").count() == 1 and p.locator("img").count() == 0)
    else:
        thumbs = p.locator(".photos-thumb")
        check(f"{w}: every photo is in the grid", thumbs.count() == len(PHOTOS), thumbs.count())
        albums = ["INTI Subang", "Sheffield Hallam University"]
        btns = [" ".join(t.split()) for t in p.locator(".photos-side-item").all_inner_texts()]
        check(f"{w}: the sidebar lists Library, each year (Pinned) and both albums", [re.sub(r" \d+$", "", b) for b in btns] == ["Library"] + sorted({str(x.get("year")) for x in PHOTOS if x.get("year")}) + albums, btns)
        sizes = p.locator(".photos-thumb img").evaluate_all("els => els.map(i => { const r = i.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })")
        check(f"{w}: every grid photo is the same size, square", len({tuple(x) for x in sizes}) == 1 and abs(sizes[0][0] - sizes[0][1]) <= 1, sizes)
        years = sorted({str(x.get("year")) for x in PHOTOS if x.get("year")})
        p.locator(".photos-view", has_text="Years").click(); settle(pg, 150)
        tiles = [" ".join(t.split()) for t in p.locator(".photos-tile-label b").all_inner_texts()]
        check(f"{w}: Years shows one tile per year", tiles[:len(years)] == years, tiles)
        p.locator(".photos-tile").first.click(); settle(pg, 200)
        check(f"{w}: a year tile opens Months", p.locator(".photos-view[aria-pressed='true']").inner_text() == "Months")
        p.locator(".photos-tile").first.click(); settle(pg, 200)
        check(f"{w}: a month tile opens All Photos", p.locator(".photos-view[aria-pressed='true']").inner_text() == "All Photos" and thumbs.count() == len(PHOTOS))
        if albums:
            a = albums[0]; p.locator(".photos-side-item", has_text=a).click(); settle(pg, 150)
            want = sum(x.get("album") == a for x in PHOTOS)
            check(f"{w}: choosing an album shows only its photos", thumbs.count() == want, thumbs.count())
            p.locator(".photos-side-item", has_text="Library").click(); settle(pg, 150)
        thumbs.first.click(); settle(pg, 300)
        big = p.locator(".photos-large img")
        check(f"{w}: a photo opens large inside the window", big.count() == 1 and big.first.evaluate("i => i.complete && i.naturalWidth > 0"))
        fit = big.first.evaluate("i => getComputedStyle(i).objectFit") if big.count() else ""
        check(f"{w}: the large view is never cropped", fit == "contain", fit)
        if len(PHOTOS) > 1:
            src0 = big.first.get_attribute("src"); pg.keyboard.press("ArrowRight"); settle(pg, 150)
            check(f"{w}: the right arrow key shows the next photo", big.first.get_attribute("src") != src0)
        p.locator(".photos-back").click(); settle(pg, 150)
        check(f"{w}: Back returns to the grid, focus on the photo that was open", thumbs.count() == len(PHOTOS) and pg.evaluate("document.activeElement?.classList.contains('photos-thumb')"))
    sw = pg.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth")
    check(f"{w}: no sideways scroll with Photos open", sw <= 1, f"{sw}px")
    p.locator("button[aria-label^='Close']").first.click(); settle(pg)

def t_publications(pg, w, h):
    # 9 Dec 2026 (Zafran): the Dock icon opens the Publications page itself (sidebar + covers), no small window.
    dock(pg, "publications").click(); settle(pg, 900)
    p = win(pg, "page")
    if not check(f"{w}: Publications opens the Publications page from the Dock", p.count() and p.first.is_visible() and pg.evaluate("location.pathname") == "/publications/", pg.evaluate("location.pathname")): return
    check(f"{w}: no small Publications window", win(pg, "publications").count() == 0)
    books = p.locator(".pubs-books:not(.pubs-articles-grid) li")
    names = [" ".join(t.split()) for t in p.locator(".pubs-books:not(.pubs-articles-grid) li .pubs-title").all_inner_texts()]
    built = os.path.isdir(os.path.join(REPO, "dist/books/cancel-me-not"))
    if built:
        # The shelf follows Zafran's publication order (10 Dec), so find Cancel Me, Not! by its title, not its place.
        cmn = books.filter(has_text="Cancel Me, Not!").first
        check(f"{w}: Cancel Me, Not! is on the page with its real cover", "Cancel Me, Not!" in names and cmn.locator("img").evaluate("i => i.complete && i.naturalWidth > 0 && i.src.includes('/books/cancel-me-not/')"), names)
        cmn.locator("a").first.click(); settle(pg, 900)
        check(f"{w}: the cover opens the flipbook in the page window", pg.evaluate("location.pathname").rstrip("/").endswith("/publications/cancel-me-not") and win(pg, "page").count() == 1, pg.evaluate("location.pathname"))
    else:
        check(f"{w}: without the book's pages, no stand-in book is shown", books.count() == 0, names)
    pg.goto(BASE + "/", wait_until="networkidle"); settle(pg)

MUSIC = SETTINGS.get("music") or {}
PLAYLIST = (MUSIC.get("playlist") or "").strip()

def t_dock(pg, w):
    keys = pg.evaluate("[...document.querySelectorAll('[data-dock]')].map(e => e.dataset.dock)")
    # Music sits after Photos; it is left out of production builds while no playlist link is set.
    base = ["publications", "all-projects", "cv", "error", "notes", "calendar", "stickies", "photos", "mail", "bin"]
    check(f"{w}: Dock order", [k for k in keys if k != "music"] == base and (keys.index("music") == keys.index("photos") + 1 if "music" in keys else not PLAYLIST), keys)
    imgs = pg.evaluate("[...document.querySelectorAll('[data-dock] img')].map(i => i.complete && i.naturalWidth > 0)")
    check(f"{w}: every Dock icon loads", imgs and all(imgs), imgs)

# Music (Zafran, 11 Dec 2026): a Music-app style window around Apple's free player, loaded only on request.
def t_music(pg, w, h):
    if not dock(pg, "music").count():
        check(f"{w}: Music left out of the Dock (no playlist link, production build)", not PLAYLIST); return
    apple = []
    pg.on("request", lambda r: "apple.com" in r.url and apple.append(r.url))
    dock(pg, "music").click(); settle(pg)
    m = win(pg, "music")
    check(f"{w}: Music window opens", m.is_visible())
    check(f"{w}: Music window fits the screen", inside(m.bounding_box(), w, h))
    title = MUSIC.get("title") or "Music"
    check(f"{w}: Music shows the playlist name", m.locator(".music-title").inner_text().strip() == title)
    if w >= 600:
        want = next((d.get("icon") for d in SETTINGS.get("dock", []) if d.get("opens") == "music"), "") or ""
        src = m.locator(".music-side-icon").get_attribute("src") or ""
        stem = os.path.splitext(os.path.basename(want))[0]
        check(f"{w}: sidebar shows the Music icon from the Dock, and it loads", stem and stem in src and m.locator(".music-side-icon").evaluate("i => i.complete && i.naturalWidth > 0"), src)
    check(f"{w}: sidebar shown on computers, hidden on phones", m.locator(".music-side").is_visible() == (w >= 600))
    if not PLAYLIST:
        check(f"{w}: without a link, the window says where to add one", "Desktop and Dock" in m.locator(".music-empty").inner_text()); pg.keyboard.press("Escape"); settle(pg); return
    check(f"{w}: nothing from Apple loads before Load is pressed", m.locator("iframe").count() == 0 and not apple, apple[:3])
    if MUSIC.get("cover"):
        c = m.locator("img.music-cover-image")
        ok = c.count() == 1 and c.evaluate("i => i.complete && i.naturalWidth > 0 && Math.abs(i.clientWidth - i.clientHeight) <= 1")
        check(f"{w}: the uploaded playlist cover shows, square and loaded", ok)
    else:
        check(f"{w}: without a cover, the stand-in square shows", m.locator("div.music-cover").count() == 1)
    load = m.get_by_role("button", name="Load Apple Music player")
    check(f"{w}: Load button is a real button with a clear name", load.count() == 1)
    b = load.bounding_box(); check(f"{w}: Load button is at least 36 px tall", b and b["height"] >= 36, b)
    check(f"{w}: subscription note shown before loading", "Apple Music subscribers" in m.locator(".music-note").inner_text())
    pre = "document.querySelectorAll('link[rel=preconnect][data-music-preconnect]').length"
    check(f"{w}: no connection to Apple is opened before the pointer reaches Load", pg.evaluate(pre) == 0)
    load.hover(); settle(pg, 100)
    check(f"{w}: hovering Load opens one early connection to Apple, without loading the player", pg.evaluate(pre) == 1 and m.locator("iframe").count() == 0)
    load.click(); settle(pg, 300)
    f = m.locator("iframe")
    src = f.get_attribute("src") or ""
    check(f"{w}: Apple's player loads after Load", f.count() == 1 and re.match(r"^https://embed\.music\.apple\.com/[a-z]{2}/playlist/[^/]+/pl\.[\w.-]+\?theme=(light|dark)$", src), src)
    check(f"{w}: player sends the site's address to Apple (it stays blank without it)", f.get_attribute("referrerpolicy") == "strict-origin-when-cross-origin")
    check(f"{w}: player has a title for screen readers", (f.get_attribute("title") or "").startswith("Apple Music player"))
    check(f"{w}: player may play full songs and open Apple's sign-in", "encrypted-media" in (f.get_attribute("allow") or "") and "allow-popups" in (f.get_attribute("sandbox") or ""))
    check(f"{w}: nothing autoplays (no autoplay in the address)", "autoplay" not in src)
    check(f"{w}: focus moves to the player's box after Load", m.evaluate("e => document.activeElement === e.querySelector('.music-player')"))
    fb = f.bounding_box(); check(f"{w}: player is at least 300 px tall and inside the window", fb and fb["height"] >= 300 and inside(fb, w, h), fb)
    pg.keyboard.press("Escape"); settle(pg)
    check(f"{w}: Music window closes", not win(pg, "music").count() or not win(pg, "music").is_visible())
    dock(pg, "music").click(); settle(pg)
    check(f"{w}: reopening starts unloaded again", win(pg, "music").locator("iframe").count() == 0)
    win(pg, "music").locator(".light-close").click(); settle(pg)

with sync_playwright() as pw:
    br = pw.chromium.launch()
    for w, h in [(1440, 900), (1024, 768), (390, 844)]:
        pg = new_page(br, w, h)
        run(f"{w}: Dock", t_dock, pg, w)
        run(f"{w}: Calendar", t_calendar, pg, w, h)
        run(f"{w}: Photos", t_photos, pg, w, h)
        run(f"{w}: Publications", t_publications, pg, w, h)
        run(f"{w}: Music", t_music, pg, w, h)
        run(f"{w}: Stickies", t_stickies, pg, w, h)
        pg.context.close()
    check("No console errors", not errors, errors[:5])
    br.close()
print(f"{passed} of {passed + failed} passed")
sys.exit(1 if failed else 0)
