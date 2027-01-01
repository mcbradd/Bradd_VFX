"""Check binary grain hits, concentration and travel through the camera frame."""
import argparse
import json
from pathlib import Path

import numpy as np
from seek import capture, page_for, sync_playwright


def probe(route):
    response = route.fetch()
    script = response.text()
    marker = 'bed=bed*(1.-hits.a)+hits.rgb;'
    if script.count(marker) != 1:
        raise ValueError("Check the Ashfall shutter resolve")
    route.fulfill(response=response, body=script.replace(marker, 'return vec3(hits.a);'))


def particles(route):
    # Read each depth-tested color target *before* any texture filtering.
    response = route.fetch()
    script = response.text()
    readback = """
   const inspect = name => {
     if(!window.rawHits)return
     const pixels=new Uint8Array(rw*rh*4)
     gl.readPixels(0,0,rw,rh,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
     let full=0,partial=0
     for(let i=3;i<pixels.length;i+=4){
       if(pixels[i]===255)full++
       else if(pixels[i]!==0)partial++
     }
     window.rawHits[name]={samples:rw*rh,full,partial,blend:gl.isEnabled(gl.BLEND),
       depth:gl.isEnabled(gl.DEPTH_TEST)&&gl.getParameter(gl.DEPTH_WRITEMASK)}
   }
   inspect("stream")
"""
    attach = 'gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,fines,0)'
    drift = 'gl.drawArrays(gl.POINTS,0,valleyCount+tracers)'
    draw = 'gl.drawArrays(gl.POINTS,0,total)'
    # Turn off both wind textures for one control exposure. Retain the
    # uniform current, inlet pulse, eddies, settling and collision response.
    for token, replacement in (
        (attach, readback + '   ' + attach),
        (drift, drift + '\n   inspect("drift")'),
        (draw, draw + '\n   inspect("fallout")'),
        ('if(s.frame<release-span)', 'if(window.singleJet&&id!==3)continue\n     if(s.frame<release-span)'),
        ('streamParticles.jet,radius,', 'streamParticles.jet,radius*(window.spread||1),'),
        ('Math.round(count*', 'Math.round(count*(window.supply||1)*'),
        ('vec4 readWind(', 'uniform bool still;\nvec4 readWind('),
        ('vec3 cell=clamp(', 'if(still)return vec4(-.52,.04,-.22,0.);\n vec3 cell=clamp('),
        ('use(stream,streamParticles)', 'use(stream,streamParticles)\n'
         '   gl.uniform1i(gl.getUniformLocation(stream,"still"),window.noField?1:0)'),
    ):
        if script.count(token) != 1:
            raise ValueError(f'Check particle pass at {token}')
        script = script.replace(token, replacement)
    route.fulfill(response=response, body=script)


def concentration(page, folder):
    page.evaluate('window.rawHits = {}')
    capture(page, folder / 'raw-control.png', 125)
    raw = page.evaluate('window.rawHits')
    page.evaluate('window.rawHits = null')
    for name in ('stream', 'drift', 'fallout'):
        row = raw[name]
        if row['blend'] or not row['depth'] or row['partial'] or not 0 < row['full'] < row['samples']:
            raise ValueError(f'Expected opaque, depth-tested {name} particles, got {row}')
    # Same wind, time, material and exposure. Change only the inlet population
    # or its initial cross section. The latter keeps every particle ID intact.
    areas = {}
    for name, supply, spread in [('base', 1, 1), ('sparse', .25, 1), ('wide', 1, 2.5)]:
        page.evaluate('([supply,spread]) => { Object.assign(window, {singleJet:true,supply,spread}) }',
                      [supply, spread])
        hits = capture(page, folder / f'{name}.png', 125)[:, :, 0]
        if name == 'base':
            base = hits
        areas[name] = round(100 * float((hits >= .9 * 255).mean()), 3)
    print('Unfiltered samples', raw)
    print('Isolated stream, fraction of frame at least 90% covered (%)', areas)
    if max(areas['sparse'], areas['wide']) >= .6 * areas['base']:
        raise ValueError('Check response to inlet supply and dispersion')
    page.evaluate('() => { Object.assign(window, {noField:true,supply:1,spread:1}) }')
    control = capture(page, folder / 'uniform.png', 125)[:, :, 0]
    delta = np.abs(base.astype(np.int16) - control)
    changed = round(100 * float((delta > 25).mean()), 3)
    print('Frame area with coverage change above 10 points under uniform flow (%)', changed)
    if changed < 1:
        raise ValueError('Check advection by local and valley fields')
    return dict(raw=raw, dense_area=areas, field_response=changed)


def measure(browser, args):
    errors = []
    context = browser.new_context(has_touch=args.touch, reduced_motion="reduce")
    context.route("**/studies/ashfall.js*", probe)
    context.route("**/studies/ashfall/air.js*", particles)

    class Handle:
        def new_page(self, **_):
            return context.new_page()

    page, gpu = page_for(Handle(), args.site, errors)
    stats = {}
    print('Frame | coverage at 20, 60 and 90% | peak coverage | centroid X (px)')
    for f in args.frames:
        im = capture(page, args.folder / f'{f:03d}.png', f)
        coverage = im[:, :, 0] / 255
        row = {str(p): round(100 * (coverage >= p / 100).mean(), 3) for p in (20, 60, 90)}
        row['peak'] = round(float(coverage.max()) * 100, 2)
        column = coverage.sum(axis=0)
        row['center_x'] = (round(float(np.average(np.arange(len(column)), weights=column)), 1)
                           if column.sum() else None)
        stats[f] = row
        print(f, *row.values(), flush=True)
    tests = concentration(page, args.folder)
    context.close()
    if errors:
        raise RuntimeError(errors)
    return dict(renderer=gpu, coarse=args.touch, coverage=stats, **tests)


def check(rows):
    # Each high-load interval has an opaque core and a clear majority.
    for f in (81, 125, 287, 352):
        if rows[f]['90'] < 3 or rows[f]['20'] > 50:
            raise ValueError(f'Check stream concentration at frame {f}')
    for f in (37, 101, 181, 193):
        if rows[f]['20'] > 1:
            raise ValueError(f'Check visibility of the action at frame {f}')
    for start, end in ((75, 85), (111, 125), (209, 222)):
        x, y = rows[start]['center_x'], rows[end]['center_x']
        if x is None or y is None or x - y < 100:
            raise ValueError(f'Check downwind travel from {start} to {end}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--site', default='http://127.0.0.1:8273/Bradd_VFX/')
    parser.add_argument('--touch', action='store_true')
    option = parser.add_mutually_exclusive_group()
    option.add_argument('--check', action='store_true', help='Check the default film cues')
    option.add_argument('--frames', type=int, nargs='+', default=[
        0, 12, 18, 37, 58, 75, 81, 85, 101, 111, 119, 125, 132, 151, 164,
        181, 193, 209, 216, 222, 232, 249, 261, 282, 287, 293, 309, 331, 352, 360])
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome')
        report = measure(chrome, args)
        chrome.close()
    (args.folder / 'opacity.json').write_text(json.dumps(report, indent=2), encoding='utf8')
    if args.check:
        check(report['coverage'])
