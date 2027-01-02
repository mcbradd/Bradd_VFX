"""Exercise the production guide and route comparison in an isolated Chrome context."""

import argparse
import csv
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with (root / "docs/four/matrix.csv").open(encoding="utf-8-sig", newline="") as stream:
    header, *rows = csv.reader(stream)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("base", nargs="?", default="https://mcbradd.github.io/Bradd_VFX/")
base = parser.parse_args().base.rstrip("/") + "/studies/lab/"

with sync_playwright() as api:
    browser = api.chromium.launch(channel="chrome")
    for width, height in [(320, 640), (1280, 820)]:
        page = browser.new_page(
            viewport=dict(width=width, height=height), reduced_motion="reduce"
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.add_init_script("localStorage.setItem('Bradd_VFX.muted','true')")
        page.goto(base + "guide.html")
        page.fill("input[type=search]", "no matching lesson 7281")
        page.evaluate("location.hash='post-33'")
        lesson = page.locator("#post-33[open]")
        lesson.wait_for()
        assert (
            lesson.bounding_box()["y"]
            >= page.locator(".filters").bounding_box()["height"] - 1
        )
        sample = page.locator("#impact-attack")
        assert sample.evaluate("a=>a.paused&&a.muted")
        sample.evaluate("a=>a.play()")
        page.wait_for_function(
            "document.querySelector('audio#impact-attack').currentTime>0"
        )
        lesson.locator("summary").click()
        page.wait_for_function("document.querySelector('audio#impact-attack').paused")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.locator('a[href="tools.html"]').click()
        page.wait_for_selector("#rows details")
        assert page.locator("#page option").count() == len(rows)
        assert page.locator("details").count() == len(header) - 3
        page.select_option("#page", "studies/?shot=undertow")
        page.fill("#query", "K01")
        page.locator("summary").first.click()
        assert "original shader" in page.locator(".note").first.inner_text()
        page.reload()
        assert page.input_value("#query") == "K01"
        assert page.input_value("#page") == "studies/?shot=undertow"
        page.click("#clear")
        page.select_option("#decision", "Implemented")
        assert page.locator("details").count() > 0
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors, errors
        page.close()
        print(width, "guide, mute, anchor, search and decision filters passed")
    browser.close()
