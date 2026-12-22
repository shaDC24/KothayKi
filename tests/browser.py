"""Run the end-to-end checks against a disposable local server."""

import io
import os
import shutil
import sqlite3
import tempfile
import threading

import zxingcpp
from PIL import Image
from playwright.sync_api import expect, sync_playwright

import server


class TestHandler(server.Handler):
    def log_message(self, *args):
        pass


def run():
    executable = (
        os.environ.get("CHROME_PATH")
        or shutil.which("google-chrome")
        or shutil.which("chromium")
    )
    with tempfile.TemporaryDirectory() as root, sync_playwright() as p:
        web = server.ThreadingHTTPServer(("127.0.0.1", 0), TestHandler)
        web.db = root + "/test.sqlite3"
        with sqlite3.connect(web.db) as db:
            server.init(db)
        web.base = f"http://127.0.0.1:{web.server_port}/"
        threading.Thread(target=web.serve_forever, daemon=True).start()
        browser = p.chromium.launch(
            executable_path=executable,
            headless=True,
            chromium_sandbox=True,
            args=["--disable-background-networking"],
        )
        errors = []

        def tab(url, w=1280):
            page = browser.new_page(viewport={"width": w, "height": 1040})
            page.set_default_timeout(3000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "console",
                lambda msg: (
                    print("browser error:", msg.text[:160])
                    if msg.type == "error"
                    else None
                ),
            )
            page.goto(url)
            return page

        guide = tab(web.base + "#104")
        print("initial", guide.locator("#title").text_content(), errors)
        guide.wait_for_selector("#adminLink")
        assert guide.locator("#origin").input_value() == "104"
        guide.screenshot(path=root + "/kk-screen.png", full_page=True)
        for text, ans in [
            ("How do I collect my certificate?", "Collect a certificate"),
            ("lost id card", "Replace a lost ID card"),
            ("fees", "semester"),
            ("trancript", "transcript"),
            ("I need to return books", "Return library books"),
            ("104", "Registrar"),
            ("certificate", "Collect a certificate"),
        ]:
            guide.fill("#query", text)
            guide.press("#query", "Enter")
            title = guide.inner_text("#title")
            print(text, title, guide.inner_text("#message"))
            assert ans in title
        guide.click("#next")
        guide.select_option("#origin", "103")
        assert "outstanding dues" in guide.inner_text("[aria-current=step]")
        guide.click("#next")
        assert "library" in guide.inner_text("[aria-current=step]")
        guide.click("#reset")
        guide.check("#custom input")
        assert guide.locator(".step").count() == 3
        guide.click("#next")
        assert "outstanding dues" in guide.inner_text("[aria-current=step]")
        guide.locator(".step").last.click()
        assert guide.is_visible("#back")
        guide.click("#back")
        guide.click("#next")
        guide.click("#next")
        assert guide.inner_text("#count") == "Complete"
        guide.click("#reset")
        admin = tab(web.base + "admin.html", 390)
        admin.wait_for_selector("#history:not(:empty)")
        admin.click("#example")
        expect(admin.locator("#a")).to_have_value("104")
        assert admin.locator("#a").bounding_box()["width"] > 200
        admin.screenshot(path=root + "/kk-admin.png", full_page=True)
        assert admin.evaluate("document.documentElement.scrollWidth<=innerWidth")
        admin.check("#confirmed")
        admin.click("#publish")
        admin.wait_for_selector("#history article")
        guide.evaluate("refresh()")
        assert guide.is_visible("#notice")
        print(guide.inner_text("#notice"))
        buet = tab(web.base + "buet.html")
        assert buet.inner_text("#room") == "Room 309"
        assert buet.locator("#items input").count() == 2
        buet.locator("#items input").first.check()
        buet.select_option("#program", "pg")
        assert (
            buet.inner_text("#room") == "Room 306"
            and buet.locator("#items input:checked").count() == 0
        )
        for term, expected in [
            ("UG transcript", "309"),
            ("pg provisional certificate", "306"),
            ("UG original certificate", "310"),
            ("grade sheet", "308"),
            ("postgraduate transcript", "306"),
            ("grade recheck", "Office of the Controller of Examinations"),
        ]:
            buet.fill("#query", term)
            buet.press("#query", "Enter")
            assert expected in buet.inner_text("#room"), term
        assert not buet.is_visible("#packing") and not buet.is_visible("#biis")
        buet.fill("#query", "ID card")
        buet.press("#query", "Enter")
        assert not buet.is_visible("#results")
        buet.click("button[value=certificate]")
        buet.select_option("#stage", "before")
        assert "14" in buet.inner_text(
            "#instructions"
        ) and "Original national" in buet.inner_text("#items")
        buet.select_option("#stage", "after")
        assert "3,500" in buet.inner_text("#instructions")
        buet.click("button[value=transcript]")
        assert buet.locator("#references a").count() == 3
        print("BUET services passed")
        assert (
            "105" in guide.locator(".step").last.inner_text()
            and guide.locator("#origin").input_value() == "104"
        )
        admin.fill("#docs", "Photo and ID")
        admin.click("#edit .primary")
        expect(admin.locator("#status")).to_contain_text("saved")
        guide.reload()
        guide.wait_for_selector("#notice")
        assert "Photo and ID" in guide.inner_text("#docs")
        admin.on("dialog", lambda d: d.accept())
        admin.click("#history button")
        admin.wait_for_selector("#history article", state="detached")
        guide.evaluate("refresh()")
        assert not guide.is_visible("#notice")
        # Exercise text extraction on a real PDF with a searchable text layer.
        pdf = browser.new_page()
        pdf.set_content(
            "<p>Registrar moved from 104 to 105, 2027-01-02 through 2027-01-12.</p>"
        )
        admin.set_input_files(
            "#file",
            {"name": "notice.pdf", "mimeType": "application/pdf", "buffer": pdf.pdf()},
        )
        expect(admin.locator("#start")).to_have_value("2027-01-02")
        assert admin.input_value("#end") == "2027-01-12"
        qr = tab(web.base + "qr.html", 375)
        qr.wait_for_selector("#codes img")
        for idx, room in enumerate(["gate", "101", "102", "103", "104", "105"]):
            shot = qr.locator("img").nth(idx).screenshot()
            code = zxingcpp.read_barcode(Image.open(io.BytesIO(shot)))
            assert code and code.text == web.base + "#" + room
        print("6/6 QR codes decoded")
        for page in [guide, admin, qr, buet]:
            for w in [360, 390, 768, 1024]:
                page.set_viewport_size({"width": w, "height": 900})
                assert page.evaluate(
                    "document.documentElement.scrollWidth<=innerWidth"
                ), (
                    page.url,
                    w,
                )
        offline = tab((server.ROOT / "frontend" / "index.html").as_uri(), 375)
        offline.click("#move")
        assert "105" in offline.inner_text("#notice")
        offline.screenshot(path=root + "/kk-narrow.png", full_page=True)
        live = tab(web.base)
        live.wait_for_selector("#qrLink")
        assert live.request.get(web.base + "campus.sqlite3").status == 404
        assert live.request.post(web.base + "api/approve").status == 403
        for path in [
            "server.py",
            "backend/storage.py",
            "docs/pdf/Kothay-Ki-Idea-Proposal.pdf",
            ".git/config",
        ]:
            assert live.request.get(web.base + path).status == 404
        assert not errors, errors
        print("browser flow passed")
        browser.close()
        web.shutdown()


if __name__ == "__main__":
    run()
