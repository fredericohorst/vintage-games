#!/usr/bin/env python3
"""Servidor de desenvolvimento: serve src/ sem cache (o navegador sempre pega a versão nova)."""
import functools
import http.server
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


handler = functools.partial(NoCacheHandler, directory=ROOT)
print(f"Vintage Games em http://localhost:{PORT}/portal/")
http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler).serve_forever()
