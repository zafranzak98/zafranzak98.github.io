# Before/after screenshots: each page from the baseline build (port 4311) and the new build (port 4310),
# at 1440 and 390 px, scrolled through its scrolling area, compared pixel for pixel.
# The clock is frozen at the same moment in both, so the menu-bar time never differs; nothing is hidden.
#   python3 tests/site/compare.py '["/", "/projects/"]'      (used by tests/site/check.py)
# Prints "SAME" or "CHANGED" per page and width. Screenshots go to /tmp/site-check/shots.
import asyncio, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright
from PIL import Image, ImageChops

PAGES = json.loads(sys.argv[1])
OUT = Path('/tmp/site-check/shots'); OUT.mkdir(parents=True, exist_ok=True)
FROZEN = '2026-12-07T21:00:00Z'
FIND = """() => { let best = document.scrollingElement, d = best.scrollHeight - best.clientHeight
  for (const e of document.querySelectorAll('*')) { const s = getComputedStyle(e).overflowY
    if ((s == 'auto' || s == 'scroll') && e.scrollHeight - e.clientHeight > d) { best = e; d = e.scrollHeight - e.clientHeight } }
  best.setAttribute('data-scroller', '1'); return [best.scrollHeight, best.clientHeight] }"""

async def shots(ctx, base, path, tag):
    p = await ctx.new_page()
    await p.goto(base + path, wait_until='networkidle'); await p.wait_for_timeout(400)
    sh, ch = await p.evaluate(FIND); files = []; y = 0
    while True:
        await p.evaluate(f"() => {{ document.querySelector('[data-scroller]').scrollTop = {y} }}")
        await p.wait_for_timeout(350)
        f = OUT / f'{tag}_{len(files)}.png'; await p.screenshot(path=str(f)); files.append(f)
        if y + ch >= sh or len(files) > 40: break
        y += ch
    await p.close(); return files, sh

async def one(b, w, h, path, sem, out):
    async with sem:
        ctx = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
        await ctx.clock.set_fixed_time(FROZEN)
        n = re.sub(r'\W+', '_', path) + f'_{w}'
        (A, ha), (B, hb) = await asyncio.gather(shots(ctx, 'http://localhost:4311', path, 'before' + n), shots(ctx, 'http://localhost:4310', path, 'after' + n))
        diff = [i for i, (x, y) in enumerate(zip(A, B)) if ImageChops.difference(Image.open(x).convert('RGB'), Image.open(y).convert('RGB')).getbbox()]
        same = ha == hb and len(A) == len(B) and not diff
        out.append((path, w, 'SAME' if same else f'CHANGED {path} at {w} px: page height {ha} -> {hb}, screens {diff or "(length)"}'))
        await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); sem = asyncio.Semaphore(4); out = []
        await asyncio.gather(*(one(b, w, h, p, sem, out) for p in PAGES for w, h in ((1440, 900), (390, 844))))
        await b.close()
    for path, w, r in sorted(out):
        print(r if r != 'SAME' else f'SAME {path} at {w} px')
try:
    asyncio.run(main())
except Exception as e:
    print('ERROR', e); sys.exit(2)
