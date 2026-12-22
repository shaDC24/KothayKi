"""Start the campus guide from the project root."""

import argparse
import ipaddress
import sqlite3
import sys
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / ".deps"))
from backend.http_api import Handler
from backend.storage import init


def serve():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument(
        "--lan", help="Trusted Wi-Fi only. Pass this computer's private IPv4 address."
    )
    parser.add_argument("--db", default=str(ROOT / "campus.sqlite3"))
    args = parser.parse_args()
    if args.lan:
        ip = ipaddress.IPv4Address(args.lan)
        if not any(
            ip in ipaddress.ip_network(n)
            for n in ("192.168.0.0/16", "10.0.0.0/8", "172.16.0.0/12")
        ):
            parser.error("Use a private IPv4 address")
    with closing(sqlite3.connect(args.db)) as db:
        init(db)
    with ThreadingHTTPServer(
        ("0.0.0.0" if args.lan else "127.0.0.1", args.port), Handler
    ) as server:
        server.db = args.db
        server.base = f"http://{args.lan or '127.0.0.1'}:{server.server_port}/"
        print(
            "Campus:",
            server.base,
            " Admin:",
            f"http://127.0.0.1:{server.server_port}/admin.html",
            flush=True,
        )
        server.serve_forever()


if __name__ == "__main__":
    serve()
