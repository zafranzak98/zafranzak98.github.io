# The test server over HTTPS with a throwaway certificate, for addresses browsers only open over HTTPS
# (every *.dev address, such as the staging site). Usage: python3 tests/editor/serve_https.py <folder> <port>
import os, ssl, subprocess, sys, tempfile, runpy, http.server
d = tempfile.mkdtemp()
subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost",
                "-keyout", f"{d}/k.pem", "-out", f"{d}/c.pem"], check=True, capture_output=True)
real = http.server.ThreadingHTTPServer
class TLS(real):
    def server_bind(self):
        super().server_bind()
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(f"{d}/c.pem", f"{d}/k.pem")
        self.socket = ctx.wrap_socket(self.socket, server_side=True)
http.server.ThreadingHTTPServer = TLS
runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "serve.py"), run_name="__main__")
