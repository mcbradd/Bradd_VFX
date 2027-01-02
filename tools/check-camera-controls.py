"""Check the exact proposed Pages tree, independently of other worktrees."""
import subprocess
import sys
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

revision = sys.argv[1] if len(sys.argv) > 1 else None
root = Path.cwd()
base = "https://controls.test/Bradd_VFX/"


@lru_cache(None)
def read(path):
    if revision:
        return subprocess.check_output(["git", "show", f"{revision}:{path}"])
    return (root / path).read_bytes()


def serve(route):
    url = route.request.url
    name = urlsplit(url).path.removeprefix("/Bradd_VFX/")
    if not url.startswith(base) or ".." in name.split("/"):
        return route.abort()
    if name.endswith("/"):
        name += "index.html"
    types = {".js": "text/javascript", ".html": "text/html; charset=utf-8",
             ".css": "text/css", ".woff2": "font/woff2"}
    mime = types.get(Path(name).suffix)
    # Exercise the real preview fallback without loading GPU assets or movies.
    if not mime or name == "studies/lab/common.js":
        return route.abort()
    route.fulfill(body=read(name), content_type=mime)


def check(page, scene, width, state):
    label = page.locator("#reset span")
    context = scene, width, state
    assert label.inner_text() == "Reset camera" and label.is_visible(), context
    assert page.get_by_role("button", name="Reset camera", exact=True).count() == 1, context
    assert page.is_visible("#reset svg path"), context
    assert page.get_by_role("button", name="Fullscreen", exact=True).is_enabled(), context
    assert page.is_visible(".scene-bar #time"), context
    assert page.locator("#reset svg path").get_attribute("d").startswith("M3 6h3l2-3h8"), (*context, "camera silhouette changed")
    assert page.is_visible("#play .resume") and not page.is_visible("#play .pause"), context
    assert page.locator("#play .pause").get_attribute("d").count("M") == 2, context
    error = label.evaluate("""label => {
      const button = label.closest('button'), rect = button.getBoundingClientRect()
      const text = label.getBoundingClientRect(), style = getComputedStyle(label)
      if (style.clipPath !== 'none' || text.width < 40 || text.height < 10 ||
          label.scrollWidth > label.clientWidth + 1 || !label.checkVisibility({opacityProperty:true}))
        return 'camera label clipped or hidden'
      if (text.left < rect.left || text.right > rect.right ||
          text.top < rect.top || text.bottom > rect.bottom)
        return 'label outside button'
      for (const el of document.querySelectorAll('.controls button')) {
        const box = el.getBoundingClientRect()
        if (box.left < 0 || box.right > innerWidth || box.width < 36 || box.height < 36)
          return 'control outside viewport or too small'
        for (const other of document.querySelectorAll('.caption h2, .caption #status, .controls button, .controls input')) {
          if (el === other) continue
          const b = other.getBoundingClientRect()
          if (box.left < b.right && b.left < box.right && box.top < b.bottom && b.top < box.bottom)
            return 'overlap with ' + other.tagName + '#' + other.id
        }
      }
    }""")
    assert not error, (*context, error)


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(reduced_motion="reduce")
    page.set_default_timeout(8000)
    page.route("**/*", serve)
    for scene in ["fire", "smoke"]:
        page.goto(base + "studies/lab/?study=" + scene, wait_until="domcontentloaded")
        page.wait_for_function("document.querySelector('#status').innerText.toLowerCase().includes('unavailable')")
        assert page.is_disabled("#reset")
        if scene == "smoke":
            assert page.is_visible("#sound")
        for width in [320, 369, 370, 375, 480, 481, 590, 591, 844, 901, 976, 1360]:
            page.set_viewport_size({"width": width, "height": 390 if width == 844 else 800})
            page.evaluate("document.fonts.ready")
            check(page, scene, width, "preview")
            # Isolate enabled-state CSS. check-lab.py exercises the real renderer.
            page.evaluate("""() => {
              const el = document.querySelector('#status')
              el.dataset.preview = el.textContent
              el.textContent = '3D Â· Drag to orbit'
              document.querySelector('#reset').disabled = false
            }""")
            check(page, scene, width, "enabled")
            page.evaluate("""() => {
              const el = document.querySelector('#status')
              el.textContent = el.dataset.preview
              document.querySelector('#reset').disabled = true
            }""")
    # Reject the movie while WebGL is still pending. The scene must keep
    # its play intent, and a deliberate pause during loading must still win.
    page.emulate_media(reduced_motion="no-preference")
    page.add_init_script("""
        HTMLMediaElement.prototype.play = function() {
            window.previewDenied = true
            return Promise.reject(new DOMException('Blocked', 'NotAllowedError'))
        }
    """)
    pending = []
    page.route("**/lab/common.js*", lambda route: pending.append(route))
    for scene in ["fire", "smoke"]:
        page.goto(base + "studies/lab/?study=" + scene, wait_until="domcontentloaded")
        page.wait_for_function("window.previewDenied")
        assert page.get_attribute("#play", "aria-label") == "Pause", scene
        page.click("#play")
        assert page.get_attribute("#play", "aria-label") == "Play", scene
        assert pending
        for route in pending:
            route.abort()
        pending.clear()
    browser.close()
print("Camera label, SVG controls and responsive layouts passed.")
