"""Probe the shipped WebGL integral in world space, including hidden solids.

Only replace the sampling ray and output. The release density, collision
branches, meshes, pose and textures are used verbatim. The second run
removes the dynamic suit from both the ground trace and the wind section.
"""
import argparse
import base64
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from seek import SETUP

ROOT = Path(__file__).resolve().parents[3]


def patch(route, edits):
    response = route.fetch()
    text = response.text()
    for a, b in edits:
        assert text.count(a) == 1, a
        text = text.replace(a, b)
    route.fulfill(response=response, body=text)


def measure(browser, args, control):
    errors = []
    page = browser.new_page(has_touch=args.touch)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/favicon.ico", lambda r: r.fulfill(status=204))
    page.route("**/ashfall/front.js*", lambda r: patch(r, [
        ("if(start>=stop||tr<.015)break;", "if(i>0)return;"),
        ("vec3 p=eye+dir*path;", """
         vec2 xz=gl_FragCoord.xy/fogSize*vec2(10.,7.)-vec2(6.,5.);
         vec3 p=vec3(xz.x,flow<.25?-1.4:floorY(xz)+(flow>.75?.04:-.095),xz.y);
         pixel=vec4(0.);
         interval=vec4(.5+floorY(xz)*.25,0.,0.,1.);
        """),
        ("float lost=tr*(1.-exp(-dt*rho));", """
         pixel=vec4(rho/(1.+rho),sheltered,h.bank*.5,1.);
         interval.yzw=vec3(.5+.5*h.slip,h.delay*.2,h.lift);
         return;
         float lost=tr*(1.-exp(-dt*rho));
        """),
    ]))
    if control:
        page.route("**/ashfall/contact.js*", lambda r: patch(r, [
            ("result=vec4(.5+nearSide/6.,.5+farSide/6.,.5+closest,.5+.5*lateral);",
             "result=vec4(.5,.5,1.,.5);"),
            ("if(dot(q,q)<4.){", "if(false){"),
        ]))
    page.route("**/ashfall/air.js*", lambda r: patch(r, [
        ("gl.uniform2f(volume.fogSize,sw,sh)\n   gl.drawArrays(gl.TRIANGLES,0,3)", """
          gl.uniform2f(volume.fogSize,sw,sh)
          gl.drawArrays(gl.TRIANGLES,0,3)
          window.probe=[sw,sh,...[0,1].map(i=>{
            gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
            const data=new Uint8Array(sw*sh*4)
            gl.readPixels(0,0,sw,sh,gl.RGBA,gl.UNSIGNED_BYTE,data)
            return data
          })]
          gl.readBuffer(gl.COLOR_ATTACHMENT0)
        """),
    ]))
    page.goto(args.site.rstrip("/") + "/studies/site.css")
    page.evaluate(SETUP, "probe")
    frames = {}
    for f, layer, w in [(300, .5, .5), (300, .1, .5), (69, .5, .5), (300, .5, 0), (300, .5, 1), (300, .9, .5)]:
        width, height, blob = page.evaluate("""params=>{
          expose({...params,read:false})
          const [w,h,...data]=probe
          return [w,h,btoa(data.map(a=>{
            let s=''
            for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384))
            return s
          }).join(''))]
        }""", dict(frame=f, amount=layer, wind=w))
        data = np.frombuffer(base64.b64decode(blob), dtype=np.uint8).reshape((2, height, width, 4))
        Image.fromarray(data[0, :, :, :3]).save(args.folder / f"{f}-{layer}-{w}-{control}.png")
        frames[f, layer, w] = data.astype(float) / 255.
    page.close()
    assert not errors, errors
    return frames


def check(live, control):
    poses = json.loads(subprocess.check_output(["node", "tools/ashfall/ash/boundaries.mjs"], cwd=ROOT))
    _, height, width, _ = live[300, .5, .5].shape
    z, x = np.mgrid[:height, :width]
    x = (x+.5)*10/width-6
    z = (z+.5)*7/height-5
    u = .31*(x+1.28)+.951*(z+.94)+1.116
    v = .951*(x+1.28)-.31*(z+.94)+1.107
    cabin = (abs(u)<1.76) & (abs(v)<1.15)
    report = {}
    for key, data in live.items():
        frame, layer, wind = key
        label = str(key)
        if layer > .75:
            assert not data[0].any(), "Ash under relief"
            continue
        rho, wake, bank, occupied = data[0].transpose(2, 0, 1)
        assert not occupied[cabin].any(), "Ash in shelter"
        assert occupied.mean() > .7
        assert np.ptp(data[1, :, :, 0]) > .09, "Missing surface relief"
        n = np.array([.69+.93*(wind-.5), .78-.59*(wind-.5)])
        n /= np.linalg.norm(n)
        dx, dz = n
        test = ["chest"] if layer < .25 else ["Lboot", "Rboot"]
        for name in test:
            px, _, pz, _ = poses["frames"][frame][poses["names"].index(name)]
            inside = (x-px)**2+(z-pz)**2 < .053**2
            assert inside.sum() and not occupied[inside].any(), (key, name)
            assert control[key][0, :, :, 3][inside].all()
        px, _, pz, _ = poses["frames"][frame][poses["names"].index(test[0])]
        along = (x-px)*dx+(z-pz)*dz
        cross = -(x-px)*dz+(z-pz)*dx
        down = (along<-.19) & (along>-.65) & (abs(cross)<.109) & (occupied>0)
        up = (along>.11) & (along<.43) & (abs(cross)<.165) & (occupied>0)
        impact = (bank-control[key][0,:,:,2])[up].mean()
        shadow = (wake-control[key][0,:,:,1])[down].mean()
        delta = (rho-control[key][0,:,:,0])[down].mean()
        report[label] = dict(bank=round(float(impact), 3), shelter=round(float(shadow), 3),
                             density_change=round(float(delta), 3))
        assert impact > .018 and shadow > .03, (key, report)
        if frame == 300 and wind == .5 and layer == .5:
            assert delta < -.01, (key, report)
        if layer < .25:
            fore = (u>1.84) & (u<2.04) & (abs(v)<.7)
            aft = (u< -1.84) & (u> -2.04) & (abs(v)<.7)
            assert bank[fore].mean()>.12 and wake[aft].mean()>.66
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--site", default="http://127.0.0.1:8273/Bradd_VFX/")
    parser.add_argument("--touch", action="store_true")
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        live, control = [measure(browser, args, c) for c in (False, True)]
        browser.close()
    result = json.dumps(check(live, control), indent=2)
    print(result)
    (args.folder / "contacts.json").write_text(result, encoding="utf8")
