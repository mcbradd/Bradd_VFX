"""Check the production terrain shaders on both places in Chrome."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
LOCAL = "https://terrain.test/Bradd_VFX/"
PLACES = ("anza_borrego_01", "st_helens_01")

# Sample actual material output during a single frame so that vehicles and
# camera movement cannot introduce a difference between stream phases.
CHECK = """() => new Promise((resolve, reject) => {
  const viewer = window.tilepipe
  const renderer = viewer.renderer
  const render = renderer.render
  const timer = setTimeout(() => {
    renderer.render = render
    reject(new Error('No terrain pass'))
  }, 5000)
  renderer.render = function (scene, camera) {
    render.call(this, scene, camera)
    const target = this.getRenderTarget()
    if (!target) return
    clearTimeout(timer)
    this.render = render
    let material
    scene.traverse(mesh => {
      if (mesh.material?.uniforms?.u_streamClock && !material) material = mesh.material
    })
    if (!material?.fragmentShader.includes('float glint') ||
        !material.fragmentShader.includes('float grainFootprint')) {
      return reject(new Error('Missing stream or terrain shader'))
    }
    const uniforms = material.uniforms
    const clock = uniforms.u_streamClock.value
    const previous = clock.clone()
    const animated = uniforms.u_animateStreams.value
    const gl = renderer.getContext()
    function sample(sign) {
      clock.set(sign, 0)
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene, camera)
      const length = target.width * target.height * 4
      const pixels = target.texture.type === 1016 ? new Uint16Array(length) : new Uint8Array(length)
      renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels)
      if (gl.getError()) throw new Error('Terrain readback failed')
      return pixels
    }
    try {
      uniforms.u_animateStreams.value = 1
      const first = sample(1)
      const opposite = sample(-1)
      const repeated = sample(1)
      let changed = 0, drift = 0
      for (let i = 0; i < first.length; i++) {
        if (first[i] !== opposite[i]) changed++
        if (first[i] !== repeated[i]) drift++
      }
      resolve({changed, drift})
    } catch (error) {
      reject(error)
    } finally {
      clock.copy(previous)
      uniforms.u_animateStreams.value = animated
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene, camera)
    }
  }
})"""


def local_file(route):
    path = urlsplit(route.request.url).path.removeprefix("/Bradd_VFX/")
    if path.endswith("/"):
        path += "index.html"
    source = ROOT / path
    if not route.request.url.startswith(LOCAL) or not source.is_relative_to(ROOT) or not source.is_file():
        return route.abort()
    route.fulfill(path=source, content_type="text/javascript" if path.endswith(".mjs") else None)


def check(browser, base, place):
    page = browser.new_page(viewport={"width": 1280, "height": 820}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda event: errors.append(event.text) if event.type == "error" else None)
    if base == LOCAL:
        page.route("**/*", local_file)
    try:
        page.goto(base + "terrain/?aoi=" + place + "&profile=integrated_laptop")
        # The workbench blocks eval, including Playwright's string predicate.
        for _ in range(120):
            if page.evaluate("() => window.tilepipe?.coverage === 'settled' && tilepipe.workbench?.getState().selectableItems.some(item => item.origin === 'public')"):
                break
            page.wait_for_timeout(250)
        else:
            raise RuntimeError(f"{place}: map did not settle")
        assert page.evaluate("() => tilepipe.tile.tile_id") == place
        page.wait_for_timeout(1200)
        assert page.evaluate("""() => {
          tilepipe.setToggles({radar:false, grid:false, contours:false, layers:true})
          return tilepipe.layersReady
        }""")
        page.wait_for_timeout(350)
        page.evaluate("""() => {
          tilepipe.camera.position.set(.39,.52,.53)
          tilepipe.camera.lookAt(tilepipe.controls.target)
          tilepipe.controls.update()
        }""")
        page.wait_for_timeout(400)
        result = page.evaluate(CHECK)
        assert result["changed"] > 0 and result["drift"] == 0, result
        page.evaluate("() => tilepipe.setToggles({layers:false, slope:true})")
        page.wait_for_timeout(300)
        assert not errors, errors
        print(place, result, flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", nargs="?", default=LOCAL)
    base = parser.parse_args().base.rstrip("/") + "/"
    with sync_playwright() as api:
        browser = api.chromium.launch(channel="chrome")
        for place in PLACES:
            check(browser, base, place)
        browser.close()
