"""Draw a metal mark with the local renderer and test random access in Chrome."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
prefix = "http://field-test.local/"
vendor = root / "studies/realtime/vendor"

def serve(route):
    name = route.request.url.removeprefix(prefix)
    if not name:
        route.fulfill(body="<!doctype html><canvas></canvas>",content_type="text/html")
    elif name in ("three.module.js","three.core.js"):
        route.fulfill(path=vendor / name,content_type="text/javascript")
    else:
        route.abort()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    page = browser.new_page()
    page.route("**/*",serve)
    page.goto(prefix)
    result = page.evaluate("""async () => {
        const THREE = await import('./three.module.js')
        const camera = new THREE.PerspectiveCamera(45, 16 / 9, .1, 100)
        camera.position.z = 6
        const scene = new THREE.Scene()
        const renderer = new THREE.WebGLRenderer({
            canvas: document.querySelector('canvas'),
            antialias: false,
            preserveDrawingBuffer: true
        })
        renderer.setSize(384,216)
        const mark = new THREE.Mesh(
            new THREE.BoxGeometry(2,1,.18),
            new THREE.MeshStandardMaterial({color:0xe89050, metalness:.75, roughness:.28})
        )
        const light = new THREE.DirectionalLight(0xffffff, 3)
        light.position.set(3,3,4)
        scene.add(mark, light, new THREE.HemisphereLight(0xffddaa,0x777799,1))
        const gl = renderer.getContext()
        const pixels = new Uint8Array(384 * 216 * 4)
        function draw(frame) {
            mark.rotation.y = frame * Math.PI / 48
            renderer.render(scene,camera)
            gl.readPixels(0,0,384,216,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
            let count = 0
            for (let i = 0; i < pixels.length; i+=4) {
                if (pixels[i] || pixels[i+1] || pixels[i+2]) count++
            }
            return {pixels: pixels.slice(), count}
        }
        const frames = new Map()
        const targets = [0,12,24,48,72,95]
        for (let i = 0; i < 96; ++i) {
            if (targets.includes(i)) frames.set(i,draw(i))
        }
        let unequal = 0
        for (const i of [95,24,48,12,0,72]) {
            const before = frames.get(i).pixels
            const after = draw(i).pixels
            for (let j = 0; j < before.length; j++) unequal += Number(before[j]!==after[j])
        }
        const counts = targets.map(frame => frames.get(frame).count)
        renderer.dispose()
        return {counts, unequal}
    }""")
    assert min(result['counts']) > 0 and result['unequal']==0
    print("02/30 - coverage at frames 0, 12, 24, 48, 72, 95",result['counts'],
          "changed channel values after seeking",result['unequal'])
    browser.close()
