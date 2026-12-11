"""Left-edge alignment of the Publications views (Zafran, 9 Dec 2026).

In every Publications view (All, Books, Articles, each Collection), on desktop and phone, the heading,
the divider under it and the first cover share one left edge; the Dock icon opens that same page (9 Dec: no
small Publications window). Run against a served build: python3 tests/site/alignment.py http://localhost:4310
"""
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://localhost:4310'
EDGES = '''() => {
  const L = (e) => e && Math.round(e.getBoundingClientRect().left)
  const out = { heading: L(document.querySelector('.pubs-heading')) }
  const book = document.querySelector('.pubs-books:not(.pubs-articles-grid) li')
  if (book) out.cover = L(book)
  const section = document.querySelector('.pubs-articles')
  if (section) { out.divider = L(section); out.article = L(document.querySelector('.pubs-articles-grid li')) }
  return out
}'''
failed = []
def check(name, edges):
    values = set(edges.values())
    ok = len(values) == 1
    print(('ok  ' if ok else 'FAIL'), name, edges)
    if not ok: failed.append(name)

with sync_playwright() as p:
    br = p.chromium.launch()
    for w, h, mobile in [(1440, 900, False), (1440, 669, False), (390, 844, True)]:
        c = br.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile)
        pg = c.new_page(); pg.goto(f'{BASE}/publications/'); pg.wait_for_timeout(1200)
        labels = pg.locator('.pubs-side-item').all_inner_texts()
        for label in [l.split('\n')[0] for l in labels if not l.startswith('Search')]:
            pg.locator('.pubs-side-item', has_text=label).first.click(); pg.wait_for_timeout(250)
            check(f'{w}x{h} {label}', pg.evaluate(EDGES))
        c.close()
    c = br.new_context(viewport={'width': 1440, 'height': 900}); pg = c.new_page(); pg.goto(BASE + '/'); pg.wait_for_timeout(1200)
    pg.locator("[data-dock='publications']").first.click(); pg.wait_for_timeout(1200)
    dock = pg.evaluate(EDGES); dock['path'] = pg.evaluate('location.pathname')
    ok = dock['path'] == '/publications/' and pg.locator("[data-window='publications']").count() == 0 and dock.get('heading') == dock.get('cover')
    print(('ok  ' if ok else 'FAIL'), 'Dock opens the Publications page (no small window)', dock)
    if not ok: failed.append('Dock')
    br.close()
print('\n' + ('FAILED: ' + ', '.join(failed) if failed else 'All Publications views share one left edge.'))
sys.exit(1 if failed else 0)
