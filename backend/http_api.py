"""Local HTTP interface for the campus demo."""

import json
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler
from io import BytesIO
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import segno

from .notices import preview
from .storage import ROOMS, NoticeError, approve, set_documents, state

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
PUBLIC = {
    "index.html",
    "qr.html",
    "buet.html",
    "js/guide.js",
    "js/qr.js",
    "js/campus.js",
    "js/buet.js",
    "js/voice.js",
    "assets/icon.svg",
    "assets/campus-art.svg",
    "css/style.css",
}
ADMIN = {"admin.html", "js/admin.js"}
TYPES = {
    ".svg": "image/svg+xml",
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
}


class Handler(BaseHTTPRequestHandler):
    def send(self, status, data, mime="application/json"):
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
        )
        self.end_headers()
        self.wfile.write(data)

    def local(self):
        return self.client_address[0] == "127.0.0.1" and self.headers.get("Host") in {
            f"{h}:{self.server.server_port}" for h in ("127.0.0.1", "localhost")
        }

    def do_GET(self):
        u = urlsplit(self.path)
        page = u.path[1:] or "index.html"
        if page in PUBLIC or (page in ADMIN and self.local()):
            path = FRONTEND / page
            return self.send(200, path.read_bytes(), TYPES[path.suffix])
        if page == "api/state" or (page == "api/admin" and self.local()):
            with closing(sqlite3.connect(self.server.db)) as db:
                data = state(db, page == "api/admin")
                data["admin"] = self.local()
                data["base"] = self.server.base
                return self.send(200, data)
        if page == "qr.svg":
            room = parse_qs(u.query).get("room", [""])[0]
            if room in (*ROOMS, "gate"):
                output = BytesIO()
                segno.make_qr(self.server.base + "#" + room, error="m").save(
                    output, kind="svg", scale=6, light="white"
                )
                return self.send(200, output.getvalue(), "image/svg+xml")
        self.send(404, {"error": "Not found"})

    def do_POST(self):
        if not (
            self.local()
            and self.headers.get("Origin") == "http://" + self.headers["Host"]
            and self.headers.get("X-Campus") == "admin"
        ):
            return self.send(403, {"error": "Open the admin page on localhost."})
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n <= 2_000_000:
                return self.send(413, {"error": "Upload up to 2 MB."})
            raw = self.rfile.read(n)
            if self.path == "/api/preview":
                return self.send(200, preview(raw))
            data = json.loads(raw)
            with closing(sqlite3.connect(self.server.db)) as db, db:
                if self.path == "/api/approve":
                    approve(db, data)
                elif self.path == "/api/revoke":
                    db.execute(
                        "UPDATE notice SET revoked=1 WHERE id=?", (int(data["id"]),)
                    )
                elif self.path == "/api/docs":
                    set_documents(db, data["service"], data["docs"].strip())
                else:
                    return self.send(404, {"error": "Unknown endpoint"})
            self.send(200, {"ok": True})
        except NoticeError as exc:
            self.send(400, {"error": str(exc)})
        except (TypeError, ValueError, KeyError, AttributeError, OverflowError):
            self.send(400, {"error": "Check the input, room numbers and dates."})
        except sqlite3.Error:
            self.send(500, {"error": "Unable to save the change. Please try again."})
