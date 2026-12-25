import http.server, time

class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/hang'):
            time.sleep(25)
            self.send_response(200); self.end_headers(); self.wfile.write(b'x'); return
        return super().do_GET()

http.server.ThreadingHTTPServer(('127.0.0.1', 8931), H).serve_forever()
