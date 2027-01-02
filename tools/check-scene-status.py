"""Exercise preview handoff, blocked autoplay and explicit sound choices."""
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/") + "/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.add_init_script("""
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function(){
        if(this instanceof HTMLAudioElement){
          window.mix = this
          if(!navigator.userActivation.hasBeenActive)
            return Promise.reject(new DOMException('Blocked', 'NotAllowedError'))
        }
        return play.call(this)
      }
    """)
    # Hold the mesh until the moving preview and loading bar are both visible.
    pending = []
    page.route("**/rosso.r10*", lambda route: pending.append(route))
    page.goto(base, wait_until="domcontentloaded")
    page.wait_for_function("document.querySelector('.screen video').currentTime > 0")
    page.wait_for_selector(".sceneLamp[data-state=loading]")
    assert page.inner_text(".sceneLamp") == "Loading 3D Scene"
    assert page.locator(".sceneLamp").evaluate(
        "el => getComputedStyle(el,'::before').backgroundColor === 'rgb(255, 218, 66)'")
    page.unroute_all()
    for route in pending:
        route.continue_()
    page.wait_for_selector(".sceneLamp[data-state=live]")
    assert page.evaluate("localStorage.getItem('Bradd_VFX.muted')") is None
    page.tap(".muteBadge")
    page.wait_for_function("mix.loop && !mix.paused && mix.currentTime > 0")
    page.tap(".homeMute")
    assert page.evaluate("mix.paused && localStorage.getItem('Bradd_VFX.muted') === 'true'")
    page.tap("a.open")
    page.wait_for_selector("#studio.ready")
    assert page.inner_text(".sceneLamp") == "Realtime 3D"
    for path, frame in [(None, "#stage"), ("studies/lab/?study=smoke", "#screen"),
                        ("studies/contour/", "#stage"), ("atelier/contour/", "video")]:
        if path:
            page.goto(base + path, wait_until="domcontentloaded")
        if frame != "video":
            page.wait_for_selector(".sceneLamp[data-state=live]")
        else:
            assert not page.locator(".sceneLamp").count()
            assert page.locator(frame).first.evaluate("v => v.loop && v.muted")
        badge = page.locator(".muteBadge")
        badge.wait_for()
        bounds = page.locator(frame).first.bounding_box()
        box = badge.bounding_box()
        assert 0 <= box["x"] - bounds["x"] <= 14
        assert 0 <= bounds["y"] + bounds["height"] - box["y"] - box["height"] <= 56
        print(path or "Redline", "mute placement passed", flush=True)
    badge.tap()
    page.wait_for_function("localStorage.getItem('Bradd_VFX.muted') === 'false'")
    page.goto(base + "studies/ashfall/treatment.html")
    assert page.locator("video").evaluate("v => v.loop && !v.muted")
    browser.close()
