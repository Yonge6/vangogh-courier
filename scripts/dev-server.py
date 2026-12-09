"""Local preview with the leaderboard: serves the game and passes /api/lb/ to the leaderboard service on 127.0.0.1:8797 (as nginx does on the server).
Usage: python3 scripts/dev-server.py [port]   (start server/leaderboard/lb_server.py with LB_DB=/some/tmp.db first)"""
import http.server, os, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UP = 'http://127.0.0.1:8797'

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def _proxy(self):
        n = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(n) if n else None
        hd = {k: v for k, v in self.headers.items() if k.lower() in ('content-type', 'x-lb-token')}
        hd['X-Real-IP'] = self.client_address[0]
        req = urllib.request.Request(UP + self.path, data=body, headers=hd, method=self.command)
        try: r = urllib.request.urlopen(req, timeout=10); code, data, ct = r.status, r.read(), r.headers.get('Content-Type')
        except urllib.error.HTTPError as e: code, data, ct = e.code, e.read(), e.headers.get('Content-Type')
        except Exception: code, data, ct = 502, b'{"ok":false,"why":"upstream"}', 'application/json'
        self.send_response(code); self.send_header('Content-Type', ct or 'application/json'); self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path.startswith('/api/lb/'): return self._proxy()
        return super().do_GET()
    def do_POST(self):
        if self.path.startswith('/api/lb/'): return self._proxy()
        self.send_error(405)

http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8792), H).serve_forever()
