"""WebKit Windows native media wrap regression. Run with Python and playwright."""
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.getenv("SITE", "http://127.0.0.1:8265/Bradd_VFX/studies/")
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"


def check(browser, name):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                            has_touch=True, user_agent=UA)
    page.set_default_timeout(15000)
    page.on("console", lambda message: print(message.text))
    page.add_init_script("""window.mediaPlayers = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function(){
      if (!mediaPlayers.includes(this)) {
        mediaPlayers.push(this);
        for (const event of ['playing','pause','ended','error','seeked','seeking','waiting'])
          this.addEventListener(event,()=>console.warn(event+' '+this.currentTime+' paused='+this.paused+' ended='+this.ended+' loop='+this.loop));
      }
      return play.call(this);
    };""")
    page.goto(BASE+"?shot="+name)
    page.wait_for_selector("#studio.ready.cinema")
    page.wait_for_function("!document.querySelector('#sound').hasAttribute('aria-busy')")
    if page.inner_text("#sound") == "Play sound":
        page.locator("#sound").tap()
    page.wait_for_function("Number(document.querySelector('#seek').value)>1")
    page.locator("#roll").tap()
    page.locator("#seek").press("End")
    assert page.input_value("#seek") == "360"
    page.locator("#roll").tap()
    page.wait_for_timeout(1500)
    outcome = page.evaluate("""() => ({
        frame:+document.querySelector('#seek').value, label:document.querySelector('#roll').ariaLabel,
        media:mediaPlayers.map(p=>[p.currentTime,p.paused,p.ended])
    })""")
    print(name, outcome)
    page.close()
    return 0 < outcome["frame"] < 90 and outcome["label"] == "Pause shot" and not outcome["media"][-1][1]


with sync_playwright() as pw:
    browser = pw.webkit.launch()
    outcomes = [check(browser, name) for name in (sys.argv[1:] or ["ashfall", "redline"])]
    browser.close()
    sys.exit(0 if all(outcomes) else 1)
