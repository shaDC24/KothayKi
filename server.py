"""Kothay Ki demo. Run with python3 server.py, optionally --lan on trusted Wi-Fi."""
import argparse
from contextlib import closing
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import ipaddress
import json
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import unicodedata
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / ".deps"))
import segno

ROOMS = ("101", "102", "103", "104", "105")
SERVICES = ("certificate", "id", "transcript", "fee", "book")
OFFICES = {
    "101": ("student service", "ছাত্রসেবা"),
    "102": ("library", "লাইব্রেরি", "গ্রন্থাগার"),
    "103": ("accounts", "হিসাব"),
    "104": ("registrar", "রেজিস্ট্রার", "রেজিস্টার"),
    "105": ("exam", "পরীক্ষা শাখা"),
}
DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
PUBLIC = {"buet.html", "buet.js", "voice.js", "campus-art.svg", "icon.svg", "index.html", "guide.js", "campus.js", "style.css", "qr.html", "qr.js"}
ADMIN = {"admin.html", "admin.js"}
TYPES = {".svg": "image/svg+xml", ".html": "text/html", ".js": "text/javascript", ".css": "text/css"}


def today():
    return datetime.now(ZoneInfo("Asia/Dhaka")).date().isoformat()


def init(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS notice(
           id INTEGER PRIMARY KEY, a TEXT, b TEXT, start TEXT, end TEXT,
           source TEXT, revoked INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS documents(
           service TEXT PRIMARY KEY, docs TEXT NOT NULL);
    """)


def validate_date(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError
    return date.fromisoformat(value).isoformat()


def approve(db, data):
    a, b = data["a"], data["b"]
    source = data.get("source")
    if (a not in ROOMS or b not in ROOMS or a == b or
            not isinstance(source, str) or not 1 <= len(source.strip()) <= 8000):
        raise ValueError
    start, end = map(validate_date, [data["start"], data["end"]])
    if start > end or end < today():
        raise ValueError("তারিখ ঠিক করুন। মেয়াদ আজ বা পরের তারিখ পর্যন্ত হতে হবে।")
    db.execute("BEGIN IMMEDIATE")
    if db.execute("""SELECT id FROM notice WHERE revoked=0 AND start<=? AND end>=?
                    AND (a IN (?,?) OR b IN (?,?))""", (end, start, a, b, a, b)).fetchone():
        raise ValueError("এই তারিখে একটি কক্ষের জন্য অন্য নোটিশ আছে। সেটি বাতিল করুন অথবা তারিখ বদলান।")
    db.execute("INSERT INTO notice(a,b,start,end,source) VALUES(?,?,?,?,?)",
               (a, b, start, end, source.strip()))


def state(db, admin=False):
    now = today()
    data = {"today": now, "docs": dict(db.execute("SELECT service,docs FROM documents"))}
    fields = "id,a,b,start,end" + (",source" if admin else "")
    where = "end>=?" if admin else "? BETWEEN start AND end"
    rows = db.execute(f"SELECT {fields} FROM notice WHERE revoked=0 AND {where} ORDER BY start,id", (now,))
    data["notices"] = [dict(zip(fields.split(","), row)) for row in rows]
    return data


def preview(raw):
    if raw.startswith(b"%PDF-"):
        try:
            raw = subprocess.run(["pdftotext", "-f", "1", "-l", "3", "-", "-"],
                                 input=raw, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                 timeout=6, check=True).stdout
        except (OSError, subprocess.SubprocessError):
            raise ValueError("PDF খোলা যায়নি। নোটিশের লেখা পেস্ট করুন।") from None
    text = raw.decode("utf-8-sig").strip()
    if not text or "\x00" in text or len(text) > 8000:
        raise ValueError("১–৮০০০ অক্ষরের লেখা প্রয়োজন। স্ক্যান করা ছবি থেকে লেখা পড়া যায় না।")
    q = unicodedata.normalize("NFC", text.lower().translate(DIGITS))
    dates = []
    pattern = r"(?<!\d)(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})(?!\d)"
    for part in re.findall(pattern, q):
        y, m, d = re.split(r"[-/.]", part)
        if len(d) == 4:
            y, d = d, y
        dates.append(date(int(y), int(m), int(d)).isoformat())
    # Ambiguous notices are resolved by an administrator, never automatically published.
    rooms = list(dict.fromkeys(re.findall(r"(?<!\d)10[1-5](?!\d)", re.sub(pattern, "", q))))
    if len(rooms) == 1:
        offices = [n for n, names in OFFICES.items()
                   if any(unicodedata.normalize("NFC", x) in q for x in names)]
        if len(offices) == 1 and offices[0] != rooms[0]:
            rooms.insert(0, offices[0])
    return {"source": text, "rooms": rooms if len(rooms) == 2 else [],
            "dates": dates if len(dates) == 2 else []}


class Handler(BaseHTTPRequestHandler):
    def send(self, status, data, mime="application/json"):
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(data)

    def local(self):
        return (self.client_address[0] == "127.0.0.1" and
                self.headers.get("Host") in {f"{h}:{self.server.server_port}" for h in ("127.0.0.1","localhost")})

    def do_GET(self):
        u = urlsplit(self.path)
        page = u.path[1:] or "index.html"
        if page in PUBLIC or (page in ADMIN and self.local()):
            path = ROOT / page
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
                segno.make_qr(self.server.base+"#"+room, error="m").save(output, kind="svg", scale=6, light="white")
                return self.send(200, output.getvalue(), "image/svg+xml")
        self.send(404, {"error":"পাওয়া যায়নি"})

    def do_POST(self):
        if not (self.local() and self.headers.get("Origin") == "http://" + self.headers["Host"]
                and self.headers.get("X-Campus") == "admin"):
            return self.send(403, {"error":"এই কম্পিউটারে localhost থেকে খুলুন।"})
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n <= 2_000_000:
                return self.send(413, {"error":"ফাইলটি সর্বোচ্চ ২ MB হতে পারে।"})
            raw = self.rfile.read(n)
            if self.path == "/api/preview":
                return self.send(200, preview(raw))
            data = json.loads(raw)
            with closing(sqlite3.connect(self.server.db)) as db, db:
                if self.path == "/api/approve":
                    approve(db,data)
                elif self.path == "/api/revoke":
                    db.execute("UPDATE notice SET revoked=1 WHERE id=?", (int(data["id"]),))
                elif self.path == "/api/docs":
                    key, docs = data["service"], data["docs"].strip()
                    if key not in SERVICES or len(docs) > 240:
                        raise ValueError
                    if docs:
                        db.execute("INSERT OR REPLACE INTO documents VALUES(?,?)", (key,docs))
                    else:
                        db.execute("DELETE FROM documents WHERE service=?", (key,))
                else:
                    return self.send(404, {"error":"অজানা অনুরোধ"})
            self.send(200, {"ok":True})
        except (TypeError, ValueError, KeyError, AttributeError, sqlite3.Error) as exc:
            self.send(400, {"error":str(exc) if str(exc) and not str(exc).isascii() else "তথ্য যাচাই করুন। দুটি আলাদা কক্ষ ও সঠিক তারিখ দিন।"})


def serve():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--lan", help="Trusted Wi-Fi only. Pass this computer's private IPv4 address.")
    parser.add_argument("--db", default=str(ROOT / "campus.sqlite3"))
    args = parser.parse_args()
    if args.lan:
        ip = ipaddress.IPv4Address(args.lan)
        if not any(ip in ipaddress.ip_network(n) for n in ("192.168.0.0/16","10.0.0.0/8","172.16.0.0/12")):
            parser.error("Use a private IPv4 address")
    with closing(sqlite3.connect(args.db)) as db:
        init(db)
    with ThreadingHTTPServer(("0.0.0.0" if args.lan else "127.0.0.1", args.port), Handler) as server:
        server.db = args.db
        server.base = f"http://{args.lan or '127.0.0.1'}:{server.server_port}/"
        print("Campus:",server.base," Admin:",f"http://127.0.0.1:{server.server_port}/admin.html",flush=True)
        server.serve_forever()


if __name__ == "__main__":
    serve()
