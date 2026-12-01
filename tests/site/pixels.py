# Pixel comparison of two builds of the website: every page at six widths, screenshot by screenshot.
# Used to prove a change leaves the website exactly as it was (for example Phase 1 of the font manager).
# Serve the two builds first, then:
#   python3 tests/editor/serve.py /path/to/before/dist 4331 &
#   python3 tests/editor/serve.py dist 4332 &
#   python3 tests/site/pixels.py http://localhost:4331 http://localhost:4332 [out folder for differences]
# The clock is frozen, motion is reduced and requests to other websites (weather, films) are blocked,
# so both builds draw the same moment. Exit code 1 if any screenshot differs.
import os, sys
from io import BytesIO
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

BEFORE, AFTER = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else "/tmp/pixel-diffs"
WIDTHS = [1440, 1280, 1024, 768, 390, 360]
PAGES = ["/", "/about/", "/projects/", "/projects/brand-communications/", "/projects/brand-identity/", "/projects/editorial/",
         "/projects/trend-research/", "/projects/brand-communications/af-binary/", "/projects/brand-communications/bersihmalaysia/",
         "/projects/brand-communications/fc-yeah/", "/projects/brand-identity/evoke/", "/projects/editorial/cancel-me-not/",
         "/projects/editorial/we-matter-too-the-handbook-of-lgbtq/", "/projects/trend-research/beyondbinary/", "/no-such-page/"]
os.makedirs(OUT, exist_ok=True)

def shot(page, base, path):
    page.goto(base + path, wait_until="networkidle")
    # Photos load as they come into view: scroll through the page, then wait until every one is drawn.
    page.evaluate("""async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) }
      scrollTo(0, 0)
      await Promise.all([...document.images].map((i) => (i.loading = 'eager', i.complete ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = r }))))
      await document.fonts.ready
    }""")
    page.wait_for_timeout(300)
    return Image.open(BytesIO(page.screenshot(full_page=True))).convert("RGB")

same = differ = 0
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in WIDTHS:
        ctx = browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce", timezone_id="Europe/London")
        ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(("http://localhost", "data:", "blob:")) else r.abort())
        page = ctx.new_page()
        page.clock.set_fixed_time("2026-12-01T12:00:00Z")  # the homepage clock shows the same second in both
        for path in PAGES:
            a, b = shot(page, BEFORE, path), shot(page, AFTER, path)
            box = ImageChops.difference(a, b).getbbox() if a.size == b.size else (0, 0, *b.size)
            if box is None:
                same += 1
            else:
                differ += 1
                name = f"{width}{path.replace('/', '_')}"
                a.save(f"{OUT}/{name}-before.png"); b.save(f"{OUT}/{name}-after.png")
                print(f"DIFFERS {width}px {path}: sizes {a.size} / {b.size}, changed area {box}")
        ctx.close()
    browser.close()
print(f"{same} of {same + differ} screenshots identical")
sys.exit(1 if differ else 0)
