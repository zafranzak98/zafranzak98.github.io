# A stand-in for the Fontsource catalogue (api.fontsource.org) and its font files (cdn.jsdelivr.net),
# for testing the editor's Discover without the real service. It answers the requests the editor makes,
# in the same shapes, with the test fonts in tests/fixtures/fonts, and can be told to fail.
#   python3 tests/editor/fontsource_stub.py [port, default 4350]
# Paths: /v1/fonts, /v1/fonts/<id>, /v1/variable/<id>, /fontsource/fonts/<id>@latest/<file>,
#        /npm/@fontsource/<id>/package.json
# Failure modes, for one request each, by query string: ?fail=500, ?fail=slow (no answer for 30 s),
# ?fail=shape (an unexpected answer), ?fail=cut (a font file cut off part-way).
import json, os, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

FIX = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fixtures", "fonts")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4350
BASE = f"http://localhost:{PORT}"
FONTS = {
    "fragment-mono": {"family": "Fragment Mono", "category": "monospace", "weights": [400], "styles": ["normal"], "variable": False,
                      "license": "OFL-1.1", "file": "fragment-mono-regular.woff2"},
    "instrument-sans": {"family": "Instrument Sans", "category": "sans-serif", "weights": [400, 500, 600, 700], "styles": ["normal"], "variable": True,
                        "license": "OFL-1.1", "file": "instrument-sans-variable.woff2", "axes": {"wdth": {"default": "100", "min": "75", "max": "100", "step": "1"}, "wght": {"default": "400", "min": "400", "max": "700", "step": "1"}}},
}

def summary(fid, f):
    return {"id": fid, "family": f["family"], "subsets": ["latin"], "weights": f["weights"], "styles": f["styles"], "defSubset": "latin",
            "variable": f["variable"], "lastModified": "2026-11-01", "category": f["category"], "license": f["license"], "type": "google"}

def detail(fid, f):
    url = f"{BASE}/fontsource/fonts/{fid}@latest/latin-{{w}}-normal.woff2"
    variants = {str(w): {"normal": {"latin": {"url": {"woff2": url.format(w=w)}}}} for w in f["weights"]}
    return {**summary(fid, f), "unicodeRange": {"latin": "U+0000-00FF"}, "version": "v5", "npmVersion": "5.3.0", "source": "https://github.com/example", "variants": variants}

class H(BaseHTTPRequestHandler):
    def send(self, code, body, kind="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlparse(self.path)
        fail = parse_qs(url.query).get("fail", [""])[0]
        if fail == "500": return self.send(500, {"error": "Internal Server Error"})
        if fail == "slow": time.sleep(30); return self.send(504, {"error": "timeout"})
        if fail == "shape": return self.send(200, {"unexpected": True})
        parts = url.path.strip("/").split("/")
        if parts == ["v1", "fonts"]: return self.send(200, [summary(i, f) for i, f in FONTS.items()])
        if len(parts) == 3 and parts[:2] == ["v1", "fonts"] and parts[2] in FONTS: return self.send(200, detail(parts[2], FONTS[parts[2]]))
        if len(parts) == 3 and parts[:2] == ["v1", "variable"] and FONTS.get(parts[2], {}).get("axes"):
            return self.send(200, {"family": FONTS[parts[2]]["family"], "axes": FONTS[parts[2]]["axes"]})
        if len(parts) == 4 and parts[:2] == ["fontsource", "fonts"]:
            fid = parts[2].split("@")[0]
            if fid in FONTS:
                data = open(os.path.join(FIX, FONTS[fid]["file"]), "rb").read()
                return self.send(200, data[:len(data) // 3] if fail == "cut" else data, "font/woff2")
        if len(parts) == 4 and parts[:2] == ["npm", "@fontsource"] and parts[3] == "package.json" and parts[2] in FONTS:
            return self.send(200, {"name": f"@fontsource/{parts[2]}", "version": "5.3.0", "license": FONTS[parts[2]]["license"]})
        self.send(404, {"error": "Not Found"})

    def log_message(self, *a): pass

if __name__ == "__main__":
    ThreadingHTTPServer(("", PORT), H).serve_forever()
