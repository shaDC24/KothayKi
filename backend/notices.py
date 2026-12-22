"""Extract candidate room swaps from plain text and searchable PDFs."""

import re
import subprocess
import unicodedata
from datetime import date

from .storage import NoticeError

OFFICES = {
    "101": ("student service", "student affairs"),
    "102": ("library",),
    "103": ("accounts",),
    "104": ("registrar",),
    "105": ("exam",),
}


def preview(raw):
    if raw.startswith(b"%PDF-"):
        try:
            raw = subprocess.run(
                ["pdftotext", "-f", "1", "-l", "3", "-", "-"],
                input=raw,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                timeout=6,
                check=True,
            ).stdout
        except (OSError, subprocess.SubprocessError):
            raise NoticeError(
                "Could not read the PDF. Paste the notice text instead."
            ) from None
    text = raw.decode("utf-8-sig").strip()
    if not text or "\x00" in text or len(text) > 8000:
        raise NoticeError(
            "Enter 1 to 8,000 characters. Scanned images are not supported."
        )
    q = "".join(
        str(unicodedata.decimal(c)) if c.isdecimal() else c for c in text.lower()
    )
    dates = []
    pattern = (
        r"(?<!\d)(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})(?!\d)"
    )
    for part in re.findall(pattern, q):
        y, m, d = re.split(r"[-/.]", part)
        if len(d) == 4:
            y, d = d, y
        dates.append(date(int(y), int(m), int(d)).isoformat())
    # Ambiguous notices are resolved by an administrator, never automatically published.
    rooms = list(
        dict.fromkeys(re.findall(r"(?<!\d)10[1-5](?!\d)", re.sub(pattern, "", q)))
    )
    if len(rooms) == 1:
        offices = [n for n, names in OFFICES.items() if any(x in q for x in names)]
        if len(offices) == 1 and offices[0] != rooms[0]:
            rooms.insert(0, offices[0])
    return {
        "source": text,
        "rooms": rooms if len(rooms) == 2 else [],
        "dates": dates if len(dates) == 2 else [],
    }
