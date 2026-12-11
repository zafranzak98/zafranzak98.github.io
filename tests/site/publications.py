# Publications processing and safety (approved 25 Nov 2026). Runs scripts/publications.mjs on test PDFs
# made here, and the website build on a temporary copy of the project:
#  A. Kinds of PDF: spreads split into pages, landscape slides kept whole, image-only pages, the
#     "Single pages" override, the text of each half of a spread.
#  B. Replacing, unchanged books, deleting, and failures (damaged, not a PDF, password-protected,
#     missing, no file name): the previous version stays untouched and nothing half-made is left.
#  C. Reading from GitHub, against a stand-in GitHub: the key goes to GitHub's API only, never to the
#     download server; neither the key nor the download address is printed; expired key, missing release,
#     incomplete download and a missing key all stop with a clear message.
#  D. The safety net (scripts/publications-check.mjs): PDFs in the website are caught.
#  E. Whole build on a copy: drafts left out of production, published books in, article links, and a
#     planted PDF stopping the build.
# Run from the project folder:  python3 tests/site/publications.py   (add --no-build to skip E)
import json, os, shutil, subprocess, sys, tempfile, threading, time, glob, hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageDraw

ROOT = os.getcwd()
passed = failed = 0
def check(name, ok, detail=""):
    global passed, failed
    passed += bool(ok); failed += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{str(detail)[:400]}]"))

# ---- test PDFs: text written as real PDF text, so the text extraction can be checked
def text_pdf(path, pages):
    """pages: list of (width, height, [(x, y, text)]) in points."""
    objs, kids = [], []
    font = 3
    objs.append(None); objs.append(None); objs.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    for w, h, items in pages:
        stream = "BT /F1 24 Tf " + " ".join(f"1 0 0 1 {x} {y} Tm ({t}) Tj" for x, y, t in items) + " ET"
        objs.append(f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream")
        content = len(objs)
        objs.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w} {h}] /Resources << /Font << /F1 {font} 0 R >> >> /Contents {content} 0 R >>")
        kids.append(len(objs))
    objs[0] = "<< /Type /Catalog /Pages 2 0 R >>"
    objs[1] = f"<< /Type /Pages /Kids [{' '.join(f'{k} 0 R' for k in kids)}] /Count {len(kids)} >>"
    out = b"%PDF-1.4\n"; offsets = []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out)); out += f"{i} 0 obj\n{o}\nendobj\n".encode("latin-1")
    xref = len(out)
    out += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode() + b"".join(f"{o:010d} 00000 n \n".encode() for o in offsets)
    out += f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    open(path, "wb").write(out)

A5 = (420, 595)
def spreads_pdf(path, spreads=3):
    pages = [(A5[0], A5[1], [(60, 300, "COVER PAGE")])]
    for s in range(spreads):
        l, r = 2 + 2 * s, 3 + 2 * s
        pages.append((A5[0] * 2, A5[1], [(60, 300, f"LEFT PAGE {l}"), (A5[0] + 60, 300, f"RIGHT PAGE {r}")]))
    pages.append((A5[0], A5[1], [(60, 300, "BACK PAGE")]))
    text_pdf(path, pages)

def image_pdf(path, n=3, size=(1200, 1700)):
    ims = []
    for i in range(n):
        im = Image.new("RGB", size, (200 - i * 30, 120, 90)); d = ImageDraw.Draw(im)
        for k in range(0, size[0], 40): d.line([(k, 0), (size[0] - k, size[1])], fill=(255, 255, 255), width=3)
        ims.append(im)
    ims[0].save(path, save_all=True, append_images=ims[1:], resolution=150)

def run(env, cwd=ROOT, timeout=900):
    e = {**os.environ, **env}
    r = subprocess.run(["node", "scripts/publications.mjs"], cwd=cwd, env=e, capture_output=True, text=True, timeout=timeout)
    return r.returncode, r.stdout + r.stderr

def entry(folder, slug, **fields):
    os.makedirs(folder, exist_ok=True)
    lines = ["---"] + [f"{k}: {json.dumps(v) if isinstance(v, str) else v}" for k, v in fields.items()] + ["---", ""]
    open(os.path.join(folder, f"{slug}.md"), "w").write("\n".join(lines))

def book(out, slug):
    idx = json.load(open(os.path.join(out, "index.json")))
    v = idx[slug]["version"]
    return v, json.load(open(os.path.join(out, slug, v, "book.json")))

def no_pdf_left(*dirs):
    found = []
    for d in dirs:
        for f in glob.glob(os.path.join(d, "**", "*"), recursive=True):
            if os.path.isfile(f) and (f.lower().endswith(".pdf") or open(f, "rb").read(5) == b"%PDF-"): found.append(f)
    return found

T = tempfile.mkdtemp(prefix="pubtest-")
SRC, CONTENT, OUT, TMP = (os.path.join(T, d) for d in ("src", "content", "out", "tmp"))
for d in (SRC, CONTENT, OUT, TMP): os.makedirs(d)
base_env = {"PUBLICATIONS_CONTENT": CONTENT, "PUBLICATIONS_CACHE": OUT, "PUBLICATIONS_LOCAL": SRC, "RUNNER_TEMP": TMP}

# ---- A. kinds of PDF
spreads_pdf(os.path.join(SRC, "zine.pdf"), 3)
text_pdf(os.path.join(SRC, "slides.pdf"), [(842, 595, [(60, 300, f"SLIDE {i}")]) for i in range(1, 4)])
image_pdf(os.path.join(SRC, "photos.pdf"))
entry(CONTENT, "zine", title="Zine", status="Published", original="zine.pdf")
entry(CONTENT, "slides", title="Slides", status="Published", original="slides.pdf")
entry(CONTENT, "photos", title="Photos", status="Draft", original="photos.pdf")
entry(CONTENT, "article", title="An article", status="Published", kind="Article link", url="https://www.linkedin.com/pulse/example")
code, log = run(base_env)
check("A. three books made", code == 0 and "3 book(s) ready" in log, log)
v, z = book(OUT, "zine")
check(f"A. spreads split into single pages (8 from 5 PDF pages: {len(z['pages'])})", len(z["pages"]) == 8, [p["part"] for p in z["pages"]])
check("A. split pages are portrait, longest side 2,400 px", all(p["h"] == 2400 and p["w"] < 2400 for p in z["pages"]), [(p["w"], p["h"]) for p in z["pages"]])
check("A. each half of a spread keeps only its own words", z["pages"][1]["text"] == ["LEFT PAGE 2"] and z["pages"][2]["text"] == ["RIGHT PAGE 3"], [p["text"] for p in z["pages"][:4]])
check("A. cover and back page kept whole", z["pages"][0]["part"] == "whole" and z["pages"][-1]["part"] == "whole" and z["pages"][-1]["text"] == ["BACK PAGE"])
files = sorted(os.listdir(os.path.join(OUT, "zine", v)))
check("A. four sizes of every page, plus book.json", len(files) == 8 * 4 + 1, files[:6])
for size, edge in [("thumb", 240), ("phone", 1000), ("read", 1600), ("zoom", 2400)]:
    dims = [Image.open(os.path.join(OUT, "zine", v, f"p{n:03d}-{size}.webp")).size for n in range(1, 9)]
    check(f"A. {size} images are {edge} px on their longest side", all(max(d) == edge for d in dims), dims[:2])
_, s = book(OUT, "slides")
check("A. landscape slides are not split (3 pages, wide)", len(s["pages"]) == 3 and all(p["w"] == 2400 and p["h"] < 2400 for p in s["pages"]), [(p["w"], p["h"]) for p in s["pages"]])
_, ph = book(OUT, "photos")
check("A. image-only pages have no text", all(p["text"] == [] for p in ph["pages"]) and len(ph["pages"]) == 3)
check("A. drafts are made too (they show on the test site)", os.path.isdir(os.path.join(OUT, "photos")))
check("A. article links are not processed", not os.path.exists(os.path.join(OUT, "article")))
entry(CONTENT, "zine", title="Zine", status="Published", original="zine.pdf", pdf_layout="Single pages")
code, log = run(base_env)
v2, z2 = book(OUT, "zine")
check("A. 'Single pages' setting keeps spreads whole (5 pages) as a new version", code == 0 and len(z2["pages"]) == 5 and v2 != v, (len(z2["pages"]), v, v2))
entry(CONTENT, "zine", title="Zine", status="Published", original="zine.pdf")
code, log = run(base_env)
v, z = book(OUT, "zine")

# ---- B. replacing, unchanged, deleting, failures
stamp = os.path.getmtime(os.path.join(OUT, "zine", v, "book.json"))
code, log = run(base_env)
check("B. unchanged book is not made again", code == 0 and "unchanged" in log and os.path.getmtime(os.path.join(OUT, "zine", v, "book.json")) == stamp, log)
time.sleep(1.1)
spreads_pdf(os.path.join(SRC, "zine.pdf"), 4)  # a new edition: one more spread
code, log = run(base_env)
v3, z3 = book(OUT, "zine")
check("B. replaced PDF: new version with the new pages (10)", code == 0 and v3 != v and len(z3["pages"]) == 10, (v, v3, len(z3["pages"])))
check("B. the old version's images are removed", os.listdir(os.path.join(OUT, "zine")) == [v3], os.listdir(os.path.join(OUT, "zine")))
good = json.load(open(os.path.join(OUT, "index.json")))

def failure(name, make, expect):
    time.sleep(1.1)
    make()
    code, log = run(base_env)
    check(f"B. {name}: build stops", code != 0, log)
    check(f"B. {name}: clear message", expect in log, log)
    check(f"B. {name}: previous version untouched", os.listdir(os.path.join(OUT, "zine")) == [v3] and json.load(open(os.path.join(OUT, "index.json"))) == good)
    check(f"B. {name}: nothing half-made left", not glob.glob(os.path.join(OUT, ".staging-*")))
    check(f"B. {name}: no PDF left in temporary or output folders", not no_pdf_left(OUT, TMP), no_pdf_left(OUT, TMP))
    spreads_pdf(os.path.join(SRC, "zine.pdf"), 4)
    entry(CONTENT, "zine", title="Zine", status="Published", original="zine.pdf")

data = open(os.path.join(SRC, "zine.pdf"), "rb").read()
failure("damaged PDF (cut short)", lambda: open(os.path.join(SRC, "zine.pdf"), "wb").write(data[: len(data) // 2]), "could not be opened")
failure("not a PDF", lambda: Image.new("RGB", (10, 10)).save(os.path.join(SRC, "zine.pdf"), "JPEG"), "is not a PDF")
failure("password-protected PDF", lambda: subprocess.run(["qpdf", "--encrypt", "user", "owner", "256", "--", "/dev/stdin" if False else os.path.join(T, "plain.pdf"), os.path.join(SRC, "zine.pdf")], check=True) if (open(os.path.join(T, "plain.pdf"), "wb").write(data) or True) else None, "password-protected")
failure("missing file", lambda: entry(CONTENT, "zine", title="Zine", status="Published", original="zine-v2.pdf"), "Files available:")
failure("no file name", lambda: entry(CONTENT, "zine", title="Zine", status="Published"), "no PDF file name")
code, log = run(base_env)
check("B. after fixing, the book is unchanged (no reprocessing needed)", code == 0, log)
os.remove(os.path.join(CONTENT, "photos.md"))
code, log = run(base_env)
check("B. deleted entry: its images and index entry are removed", code == 0 and not os.path.exists(os.path.join(OUT, "photos")) and "photos" not in json.load(open(os.path.join(OUT, "index.json"))))
check("B. temporary folders cleaned up", not os.listdir(TMP), os.listdir(TMP))

# ---- C. reading from GitHub (a stand-in GitHub on this computer)
TOKEN, SIG = "test-token-Zx81", "SIGNATURE-a91f"
seen = {"api_auth": [], "dl_auth": [], "mode": "ok"}
pdf_bytes = open(os.path.join(SRC, "zine.pdf"), "rb").read()
class Download(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        seen["dl_auth"].append(self.headers.get("Authorization"))
        body = pdf_bytes[: len(pdf_bytes) // 3] if seen["mode"] == "short" else pdf_bytes
        self.send_response(200); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
dl = ThreadingHTTPServer(("127.0.0.1", 0), Download)
class Api(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        seen["api_auth"].append(self.headers.get("Authorization"))
        if self.headers.get("Authorization") != f"Bearer {TOKEN}" or seen["mode"] == "401": self.send_response(401); self.end_headers(); return
        if seen["mode"] == "404" or not self.path.startswith("/repos/zafranzak98/portfolio-publications/"): self.send_response(404); self.end_headers(); return
        if seen.get("uploads") and self.path.endswith("/contents/pdfs"):
            body = json.dumps([{"type": "file", "name": "up.pdf", "size": len(pdf_bytes), "sha": "abc123"}, {"type": "dir", "name": "old", "size": 0, "sha": "d"}]).encode()
            self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(body); return
        if seen.get("uploads") and self.path.endswith("/contents/pdfs/up.pdf"):
            seen["raw_accept"] = self.headers.get("Accept")
            self.send_response(200); self.send_header("Content-Length", str(len(pdf_bytes))); self.end_headers(); self.wfile.write(pdf_bytes); return
        if seen.get("no_release") and "/releases/" in self.path: self.send_response(404); self.end_headers(); return
        if self.path.endswith("/releases/tags/publications"):
            body = json.dumps({"assets": [{"id": 77, "name": "zine.pdf", "size": len(pdf_bytes), "updated_at": "2026-11-25T11:00:00Z"}]}).encode()
            self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(body); return
        if self.path.endswith("/releases/assets/77"):
            self.send_response(302); self.send_header("Location", f"http://127.0.0.1:{dl.server_port}/file?sig={SIG}"); self.end_headers(); return
        self.send_response(404); self.end_headers()
api = ThreadingHTTPServer(("127.0.0.1", 0), Api)
for s in (dl, api): threading.Thread(target=s.serve_forever, daemon=True).start()
gh_content = os.path.join(T, "gh-content"); gh_out = os.path.join(T, "gh-out")
entry(gh_content, "zine", title="Zine", status="Published", original="zine.pdf")
gh_env = {"PUBLICATIONS_CONTENT": gh_content, "PUBLICATIONS_CACHE": gh_out, "PUBLICATIONS_LOCAL": "", "RUNNER_TEMP": TMP, "PUBLICATIONS_API": f"http://127.0.0.1:{api.server_port}", "PUBLICATIONS_TOKEN": TOKEN}
code, log = run(gh_env)
check("C. book made from the GitHub release", code == 0 and "made 10 pages" in log, log)
check("C. the key was sent to GitHub's API", all(a == f"Bearer {TOKEN}" for a in seen["api_auth"]) and seen["api_auth"])
check("C. the key was never sent to the download server", seen["dl_auth"] and all(a is None for a in seen["dl_auth"]), seen["dl_auth"])
check("C. neither the key nor the download address appears in the log", TOKEN not in log and SIG not in log and "127.0.0.1" not in log, log)
code, log = run(gh_env)
check("C. unchanged on GitHub: recognised without downloading again", code == 0 and "unchanged" in log and len(seen["dl_auth"]) == 1, (log, len(seen["dl_auth"])))
for mode, expect in [("401", "has probably expired"), ("404", "could not find release")]:
    seen["mode"] = mode; shutil.rmtree(gh_out, ignore_errors=True)
    code, log = run(gh_env)
    check(f"C. GitHub answers {mode}: stops with '{expect}'", code != 0 and expect in log and TOKEN not in log, log)
seen["mode"] = "short"; shutil.rmtree(gh_out, ignore_errors=True)
code, log = run(gh_env)
check("C. incomplete download: stops", code != 0 and "incomplete" in log, log)
check("C. incomplete download: no PDF left behind", not no_pdf_left(gh_out, TMP), no_pdf_left(gh_out, TMP))
seen["mode"] = "ok"
code, log = run({**gh_env, "PUBLICATIONS_TOKEN": ""})
check("C. no key set: stops with a clear message", code != 0 and "PUBLICATIONS_TOKEN" in log, log)
# PDFs uploaded through the Book PDF uploader (/admin/books/) into the private repository's pdfs/ folder
seen["uploads"] = True; seen["no_release"] = True
up_content = os.path.join(T, "up-content"); up_out = os.path.join(T, "up-out")
entry(up_content, "up", title="Uploaded", status="Published", original="up.pdf")
up_env = {**gh_env, "PUBLICATIONS_CONTENT": up_content, "PUBLICATIONS_CACHE": up_out}
code, log = run(up_env)
check("C. book made from a PDF uploaded in the editor (no release needed)", code == 0 and "made 10 pages" in log, log)
check("C. uploaded PDF read as raw bytes from GitHub's API", seen.get("raw_accept") == "application/vnd.github.raw", seen.get("raw_accept"))
code, log = run(up_env)
check("C. unchanged upload: recognised without downloading again", code == 0 and "unchanged" in log, log)
entry(up_content, "up", title="Uploaded", status="Published", original="missing.pdf")
code, log = run(up_env)
check("C. a name matching no upload: stops and lists the uploads", code != 0 and "up.pdf" in log, log)
seen["uploads"] = False; seen["no_release"] = False
api.shutdown(); dl.shutdown()

# ---- D. the safety net
check_js = """import { leakCheck } from './scripts/publications-check.mjs'; const [dist, hashes] = process.argv.slice(1); console.log(JSON.stringify(leakCheck(dist, JSON.parse(hashes))))"""
def leak(dist, hashes):
    r = subprocess.run(["node", "--input-type=module", "-e", check_js, dist, json.dumps(hashes)], cwd=ROOT, capture_output=True, text=True)
    return json.loads(r.stdout or "null") if r.returncode == 0 else r.stderr
D = os.path.join(T, "dist"); os.makedirs(os.path.join(D, "files")); os.makedirs(os.path.join(D, "books", "zine", "a" * 12))
shutil.copy(os.path.join(SRC, "zine.pdf"), os.path.join(D, "files", "cv.pdf"))
Image.new("RGB", (20, 20)).save(os.path.join(D, "books", "zine", "a" * 12, "p001-read.webp"), "WEBP")
check("D. a clean website passes (the CV in /files is allowed)", leak(D, []) == [], leak(D, []))
orig = hashlib.sha256(pdf_bytes).hexdigest()
r = leak(D, [orig])
check("D. an original's exact copy is caught, even in /files", any("original publication PDF" in p for p in r), r)
os.remove(os.path.join(D, "files", "cv.pdf"))
shutil.copy(os.path.join(SRC, "zine.pdf"), os.path.join(D, "books", "zine", "a" * 12, "p002-zoom.webp"))
r = leak(D, [])
check("D. a PDF disguised as an image is caught", any("contains a PDF" in p for p in r), r)
os.remove(os.path.join(D, "books", "zine", "a" * 12, "p002-zoom.webp"))
os.makedirs(os.path.join(D, "media")); shutil.copy(os.path.join(SRC, "slides.pdf"), os.path.join(D, "media", "x.pdf"))
r = leak(D, [])
check("D. a PDF outside /files is caught", any("outside /files" in p for p in r), r)
os.remove(os.path.join(D, "media", "x.pdf")); open(os.path.join(D, "books", "zine", "a" * 12, "notes.txt"), "w").write("x")
r = leak(D, [])
check("D. unexpected files among book pages are caught", any("Unexpected file" in p for p in r), r)

# ---- E. whole build on a copy of the project
if "--no-build" not in sys.argv:
    P = os.path.join(T, "project")
    shutil.copytree(ROOT, P, ignore=shutil.ignore_patterns("node_modules", "dist", ".content-collections", ".publications", ".git"), symlinks=True)
    os.symlink(os.path.join(ROOT, "node_modules"), os.path.join(P, "node_modules"))
    subprocess.run(["git", "init", "-q"], cwd=P); subprocess.run(["git", "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "t", "--allow-empty"], cwd=P)
    shutil.rmtree(os.path.join(P, "content", "publications"), ignore_errors=True)
    pc = os.path.join(P, "content", "publications")
    os.makedirs(pc, exist_ok=True)
    open(os.path.join(pc, "zine.md"), "w").write("""---
title: Test zine
status: Published
original: zine.pdf
project: cancel-me-not
description: A published test zine.
order: 1
pages:
  - page: 1
    description: A red cover with the title in large letters.
  - page: 2
    text: Corrected words for page two.
---
""")
    entry(pc, "secret-draft", title="Unreleased draft book", status="Draft", original="photos.pdf", description="Draft description that must stay hidden.")
    entry(pc, "article", title="Test article", status="Published", kind="Article link", url="https://www.linkedin.com/pulse/example", source="LinkedIn")
    image_pdf(os.path.join(SRC, "photos.pdf"))
    benv = {"PUBLICATIONS_LOCAL": SRC, "RUNNER_TEMP": TMP, "PUBLICATIONS_CONTENT": "", "PUBLICATIONS_CACHE": ""}
    benv = {k: v for k, v in benv.items() if v}
    e = {k: v for k, v in os.environ.items() if k not in ("PUBLICATIONS_CONTENT", "PUBLICATIONS_CACHE", "GITHUB_ACTIONS")}
    r = subprocess.run(["node", "scripts/publications.mjs"], cwd=P, env={**e, **benv}, capture_output=True, text=True)
    check("E. processing on the project copy", r.returncode == 0, r.stdout + r.stderr)
    r = subprocess.run(["bun", "run", "build"], cwd=P, env=e, capture_output=True, text=True, timeout=900)
    out = r.stdout + r.stderr
    check("E. production build passes", r.returncode == 0, out[-1500:])
    dist = os.path.join(P, "dist")
    check("E. production: published book's pages are in /books/", os.path.isdir(os.path.join(dist, "books", "zine")))
    check("E. production: the draft book has no pages, page or address", not os.path.exists(os.path.join(dist, "books", "secret-draft")) and not os.path.exists(os.path.join(dist, "publications", "secret-draft")))
    blob = "".join(open(f, errors="ignore").read() for f in glob.glob(os.path.join(dist, "**", "*.*"), recursive=True) if f.endswith((".js", ".html", ".json")) and "/admin/" not in f)
    check("E. production: the draft's title and description appear nowhere", "Unreleased draft book" not in blob and "Draft description that must stay hidden" not in blob)
    check("E. production: pages for direct links exist", all(os.path.exists(os.path.join(dist, *p.split("/"), "index.html")) for p in ["publications", "publications/zine", "publications/zine/text"]))
    check("E. production: the article link is in the site", "linkedin.com/pulse/example" in blob)
    check("E. production: no PDF anywhere except the CV", [f for f in glob.glob(os.path.join(dist, "**", "*.pdf"), recursive=True) if "/files/" not in f] == [])
    r = subprocess.run(["bun", "run", "build:preview"], cwd=P, env=e, capture_output=True, text=True, timeout=900)
    check("E. preview build passes", r.returncode == 0, (r.stdout + r.stderr)[-1500:])
    check("E. preview: the draft book is included", os.path.isdir(os.path.join(dist, "books", "secret-draft")))
    check("E. preview: pages without text or description are reported", "no text and no description" in r.stdout + r.stderr)
    # A PDF planted in the website's files must stop the build.
    shutil.copy(os.path.join(SRC, "zine.pdf"), os.path.join(P, "public", "planted.pdf"))
    r = subprocess.run(["bun", "run", "build"], cwd=P, env=e, capture_output=True, text=True, timeout=900)
    check("E. a planted PDF stops the build", r.returncode != 0 and "Publications safety check" in r.stdout + r.stderr, (r.stdout + r.stderr)[-800:])
    os.remove(os.path.join(P, "public", "planted.pdf"))
    r = subprocess.run(["bun", "run", "build:preview"], cwd=P, env=e, capture_output=True, text=True, timeout=900)
    print(f"\nFixture preview build ready for the browser test: {dist}" if r.returncode == 0 else "fixture preview failed")
    open(os.path.join(ROOT, ".publications-test-dist"), "w").write(dist)

shutil.rmtree(TMP, ignore_errors=True)
print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
