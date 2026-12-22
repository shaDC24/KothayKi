# Kothay Ki

**An indoor service guide by Team PothRekha for the EATL Idea Contest.**

A student needs a certificate. Which counter should they visit first, what should they bring, and where should they go if the Registrar has moved? Kothay Ki connects those answers in a browser. Visitors can scan a room QR code or choose their starting point manually.

The prototype has two independent guides.

| Guide | Data | What you can try |
| --- | --- | --- |
| [Demo campus](http://127.0.0.1:8765/) | Fictional single-floor layout, five offices and five services | Search, follow a route, track steps and see approved room changes |
| [BUET service guide](http://127.0.0.1:8765/buet.html) | Manually recorded public information dated 22 December 2026 | Compare undergraduate and postgraduate procedures, check documents and follow source links |

The interface, sample content, search terms and voice settings are in English. Search uses keywords and approximate text matching. Notice suggestions use rules. No AI model or API key is required.

## Run locally

Use Python 3.10 or newer with time zone data for `Asia/Dhaka`. From the repository root on Linux or macOS, run the following commands.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 server.py
```

Open the [campus guide](http://127.0.0.1:8765/). The server creates an ignored `campus.sqlite3` database in the project root. Use `--db demo.sqlite3` for a separate demo database or `--port 9000` to change the port.

PDF import and the browser tests require Poppler's `pdftotext`. On Debian or Ubuntu, install it with `sudo apt install poppler-utils`. Pasted notices and plain text uploads work without Poppler.

For a quick preview without the server, open [frontend/index.html](frontend/index.html) directly. Room changes in this mode are simulated. Start the server for persistent updates, administration and QR generation.

## Try the demo

1. Start at [Room 104](http://127.0.0.1:8765/#104). Search for `How do I collect my certificate?` and review the required documents.
2. Follow the highlighted route. Mark a step complete or skip library clearance if you already have it. The guide compares the two possible orders for pending library and accounts clearance.
3. Open [Campus administration](http://127.0.0.1:8765/admin.html) in another tab. Select **Load example**, verify the offices and dates, check the confirmation box and select **Approve and publish**.
4. Return to the guide. Refresh or wait up to 15 seconds. The Registrar moves to Room 105 while the Room 104 QR code still identifies the physical room. Revoke the notice to restore the default assignments.
5. Try `lost ID card`, `transcript`, `fees` or `return books`. The administrator can edit and restore each service's document list.

### Notices

Paste a notice or upload a UTF-8 text file or searchable PDF. The upload limit is 2 MB. The parser reads up to three PDF pages and accepts up to 8,000 characters of extracted text. Scans require OCR before import.

The parser suggests rooms and dates for a two-office swap. An administrator reviews the details before publication. Conflicting swaps are rejected. Both dates are inclusive in Dhaka time. SQLite stores the notice text, including revoked entries, so use sample data for demonstrations.

### QR codes and voice

[Printable QR codes](http://127.0.0.1:8765/qr.html) cover the entrance and five rooms. By default, their links work only on the host computer. To test on a phone, stop the server, connect both devices to a trusted Wi-Fi network and substitute your computer's private IPv4 address below.

```sh
python3 server.py --lan 192.168.1.20
```

Reload the QR page before scanning. LAN mode binds to all interfaces. Keep the admin page on `127.0.0.1`. This local demo has no user accounts or production access controls.

Voice search and read-aloud depend on browser support. Microphone access requires a secure context, so it may be unavailable over a plain HTTP LAN connection. Some browsers send speech to an online service.

## BUET guide

Try `transcript` and switch between UG and PG. Select **Original certificate** to compare procedures before and after convocation. The guide also covers provisional certificates, grade sheets and grade rechecks.

This independent reference has no live BUET connection, verified walking routes or application submission. Campus demo notices do not affect it. Confirm details with the BUET Controller of Examinations before visiting.

- [Applications and forms](https://coe.buet.ac.bd/certificates.html)
- [Collection rooms, hours and documents](https://coe.buet.ac.bd/receiving-certificates.html)
- [Grade recheck requirements](https://coe.buet.ac.bd/grade-recheck.html)
- [Office contacts](https://coe.buet.ac.bd/contact.html)

## Project layout

```text
kothay-ki/
├── backend/
│   ├── http_api.py         HTTP routes, static files and QR generation
│   ├── notices.py          Text and PDF extraction, room and date suggestions
│   └── storage.py          SQLite records, validation and effective dates
├── frontend/
│   ├── assets/             SVG illustrations and icon
│   ├── css/                Shared styles
│   ├── js/                 Campus data, guides, administration, QR and voice
│   └── *.html              Campus, admin, BUET and QR pages
├── tests/                  Backend unit tests and browser checks
├── docs/                   Competition documents and team branding
├── requirements.txt        Runtime dependency
├── requirements-dev.txt    Runtime and test dependencies
└── server.py               Command-line entry point
```

## Tests

Run the backend checks from the project root.

```sh
python3 -m unittest discover -s tests -v
```

The browser suite uses a temporary database and a local server on a free port. Install the development dependencies and ensure `pdftotext` is available.

```sh
python3 -m pip install -r requirements-dev.txt
python3 -m tests.browser
```

The suite looks for Google Chrome or Chromium. Set `CHROME_PATH` to the browser executable or run `python3 -m playwright install chromium` if neither is available. Checks cover search, task progress, room swaps, PDF import, QR decoding, the BUET guide, responsive layouts and access to private files.

## Roadmap

- Let institutions manage buildings, offices, hours, services and floor plans independently.
- Validate multi-floor routes and step-free alternatives with real visitors.
- Add separate language resources for Bangla search and speech.
- Evaluate AI-assisted document extraction and OCR with human review.
- Add authenticated administration, live institutional updates and subscription billing.

## Competition materials

[Proposal PDF](docs/pdf/Kothay-Ki-Idea-Proposal.pdf) · [Editable proposal](docs/docx/Kothay-Ki-Idea-Proposal.docx) · [Submission template](docs/docx/idea-contest-submission-format.docx) · [Team branding](docs/branding/)
