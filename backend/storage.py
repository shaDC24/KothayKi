"""Store approved room swaps and service checklists. Dates include both endpoints."""

import re
from datetime import date, datetime
from zoneinfo import ZoneInfo

ROOMS = ("101", "102", "103", "104", "105")
SERVICES = ("certificate", "id", "transcript", "fee", "book")


class NoticeError(ValueError):
    """A validation message that is safe to show in the admin panel."""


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
    if (
        a not in ROOMS
        or b not in ROOMS
        or a == b
        or not isinstance(source, str)
        or not 1 <= len(source.strip()) <= 8000
    ):
        raise ValueError
    start, end = map(validate_date, [data["start"], data["end"]])
    if start > end or end < today():
        raise NoticeError(
            "Check the dates. The end date must be today or later and cannot precede the start date."
        )
    db.execute("BEGIN IMMEDIATE")
    if db.execute(
        """SELECT id FROM notice WHERE revoked=0 AND start<=? AND end>=?
                    AND (a IN (?,?) OR b IN (?,?))""",
        (end, start, a, b, a, b),
    ).fetchone():
        raise NoticeError(
            "A room already has a notice on those dates. Cancel it or choose different dates."
        )
    db.execute(
        "INSERT INTO notice(a,b,start,end,source) VALUES(?,?,?,?,?)",
        (a, b, start, end, source.strip()),
    )


def state(db, admin=False):
    now = today()
    data = {
        "today": now,
        "docs": dict(db.execute("SELECT service,docs FROM documents")),
    }
    fields = "id,a,b,start,end" + (",source" if admin else "")
    where = "end>=?" if admin else "? BETWEEN start AND end"
    rows = db.execute(
        f"SELECT {fields} FROM notice WHERE revoked=0 AND {where} ORDER BY start,id",
        (now,),
    )
    data["notices"] = [dict(zip(fields.split(","), row)) for row in rows]
    return data


def set_documents(db, key, docs):
    if key not in SERVICES or len(docs) > 240:
        raise ValueError
    if docs:
        db.execute("INSERT OR REPLACE INTO documents VALUES(?,?)", (key, docs))
    else:
        db.execute("DELETE FROM documents WHERE service=?", (key,))
