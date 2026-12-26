"""Local dev server. Same as `python -m http.server`, but never caches,
so edits to the JS modules always show up on refresh."""
import http.server
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # so a connection can be used again

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the page asks for everything at once, and the usual 5 turns some of that away


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
print(f"Mannequin running at http://localhost:{port}", flush=True)
Server(("127.0.0.1", port), Handler).serve_forever()
