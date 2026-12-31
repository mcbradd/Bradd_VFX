"""Measure both lava landings from a reproducible downward orbit in Ashfall.

Run from the Pages root with the existing Chrome and Playwright setup.
python -B tools/ashfall/check_landings.py --site https://mcbradd.github.io/Bradd_VFX/
The film stays on the broken window. Use --pitch 0 to inspect the film camera.
Pass --camera path/to/stage-space.js to try an alternate camera locally.

The two comparisons remove only the selected deposit's triangles. The same
frames, surface lights, particles, smoke and glass run in all three draws.
Count final RGB differences within the projected mesh bounds, including
any resampling at silhouettes. The count measures image contribution, not
an exact silhouette. Review the colour frames to judge legibility.
"""
import argparse
import base64
from io import BytesIO
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path.cwd() / "tools/ashfall/ash"))
from seek import page_for, sync_playwright


# Record the actual mesh positions and the camera state in the same draw.
# Melt stride 7 packs heat in slot 3 and deposit ID plus height in slot 6.
# The cutoff and sign mirror the fractured-surface branch in melt.js.
PROBE = """
     const project=point=>{
       const [x,y,z]=point.map((v,i)=>v+s.anchor[i]-s.focus[i])
       const a=Math.cos(s.yaw),b=Math.sin(s.yaw)
       const c=Math.cos(s.pitch),d=Math.sin(s.pitch)
       const depth=-b*x+a*z
       const w=d*y+c*depth+s.distance
       if(w<=0)throw Error('Deposit behind camera')
       return [640+1152*(a*x+b*z)/w,352+1152*(c*y-d*depth)/w]
     }
     const group=[[],[]],keep=[]
     for(let i=0;i<indices.length;i+=3){
       const first=indices[i]*stride
       const id=vertices[first+3]<0||vertices[first+6]<=14?-1:
         (vertices[first+6]<19?0:1)
       if(id>=0)group[id].push(...indices.subarray(i,i+3))
       if(id<0||id!==window.omitDeposit)keep.push(...indices.subarray(i,i+3))
     }
     window.depositInfo=group.map((triangles,id)=>{
       const points=Array.from(new Set(triangles),index=>{
         const j=index*stride
         return Array.from(vertices.subarray(j,j+3))
       })
       if(!points.length)throw Error('Missing deposit '+id)
       const center=[0,1,2].map(k=>points.reduce((sum,p)=>sum+p[k],0)/points.length)
       const xy=points.map(project)
       const x=xy.map(p=>p[0]),y=xy.map(p=>p[1])
       return {center:project(center),bounds:[Math.min(...x),Math.min(...y),
         Math.max(...x),Math.max(...y)],triangles:triangles.length/3,impact:deposits[id].impact}
     })
     if(window.omitDeposit>=0)indices=Uint16Array.from(keep)
"""


def instrument(route):
    response = route.fetch()
    text = response.text()
    marker = "const {vertices,indices}=mesh(s.frame)"
    condition = "if(last!==s.frame){"
    if text.count(marker) != 1 or text.count(condition) != 1:
        raise RuntimeError("Check melt.js for mesh upload changes")
    text = text.replace(condition, "if(last!==s.frame||window.omitDeposit!==window.lastOmission){")
    text = text.replace(marker, "window.lastOmission=window.omitDeposit\n     "
                        + marker.replace("const", "let") + PROBE)
    route.fulfill(response=response, body=text)


def draw(page, frame, omit):
    result = page.evaluate("""([frame,omit])=>{
        window.omitDeposit=omit
        return [expose({frame,pitch:window.testPitch}),window.depositInfo]
    }""", [frame, omit])
    with Image.open(BytesIO(base64.b64decode(result[0]))) as image:
        return np.asarray(image.convert("RGB")), result[1]


def measure(page, frame):
    base, info = draw(page, frame, -1)
    result = {"frame": frame}
    for index, name in enumerate(("large", "small")):
        control, probe = draw(page, frame, index)
        if probe != info:
            raise RuntimeError(f"Frame {frame} camera or geometry changed across controls")
        body = info[index].copy()
        x0, y0, x1, y1 = body["bounds"]
        # Include two pixels for the final resolve and camera-space sampling.
        left, top = np.clip(np.floor([x0, y0]).astype(int)-2, 0, [1280, 704])
        right, bottom = np.clip(np.ceil([x1, y1]).astype(int)+2, 0, [1280, 704])
        delta = np.abs(base[top:bottom, left:right].astype(np.int16)
                       - control[top:bottom, left:right]).max(axis=2)
        if not np.any(delta):
            print(f"Frame {frame} {name} deposit has no visible contribution", file=sys.stderr)
        body["pixels"] = int(np.count_nonzero(delta))
        body["above_one"] = int(np.count_nonzero(delta > 1))
        body["center"] = [round(v, 2) for v in body["center"]]
        body["bounds"] = [round(v, 2) for v in body["bounds"]]
        body["clipped"] = bool(x0 < 0 or y0 < 0 or x1 > 1280 or y1 > 704)
        result[name] = body
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", required=True)
    parser.add_argument("--pitch", type=float, default=.48)
    parser.add_argument("--camera", type=Path)
    parser.add_argument("--frames", type=int, nargs="+", default=range(205, 233))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.camera and not args.camera.is_file():
        parser.error("Supply an existing stage-space.js file")
    if any(f < 204 or f > 360 for f in args.frames):
        parser.error("Use frames 204 through 360 after the spray clears")
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        context = browser.new_context(viewport={"width": 1440, "height": 920}, reduced_motion="reduce")
        context.route("**/ashfall/melt.js*", instrument)
        if args.camera:
            context.route("**/ashfall/stage-space.js*", lambda route: route.fulfill(
                path=str(args.camera.resolve()), content_type="application/javascript"))
        class Pages:
            def new_page(self, **kwargs):
                return context.new_page()

        page, renderer = page_for(Pages(), args.site, errors)
        page.evaluate("p=>window.testPitch=p",args.pitch)
        rows = [measure(page, f) for f in args.frames]
        browser.close()
    if errors:
        raise RuntimeError(errors)
    print(renderer)
    print("frame   large x,y   pixels  >1      small x,y   pixels  >1")
    for row in rows:
        line = f"{row['frame']:4d}"
        for name in ("large", "small"):
            body = row[name]
            x, y = body["center"]
            line += f" {x:6.1f},{y:5.1f} {body['pixels']:5d} {body['above_one']:5d}"
            if body["clipped"]:
                line += " clipped"
        print(line)
    if args.output:
        args.output.write_text(json.dumps({"renderer": renderer, "pitch": args.pitch, "frames": rows}, indent=2),
                               encoding="utf-8")
    if any(row[name]["clipped"] or row[name]["above_one"] == 0
           for row in rows for name in ("large", "small")):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
