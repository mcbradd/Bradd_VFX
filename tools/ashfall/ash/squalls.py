"""Isolate the authored streams after the depth-aware upsample, before flakes."""
import argparse
import json
from pathlib import Path

import numpy as np
from seek import capture, page_for, sync_playwright


def probe(route):
    response = route.fetch()
    script = response.text()
    marker = 'return bed*(1.-gust.a)+gust.rgb;'
    if script.count(marker) != 1 or script.count('air.flakes(s)') != 1:
        raise ValueError("Check the Ashfall stream and particle passes")
    script = script.replace('air.flakes(s)', '').replace(marker, 'return vec3(gust.a);')
    route.fulfill(response=response, body=script)


def measure(browser, args):
    errors = []
    context = browser.new_context(has_touch=args.touch, reduced_motion="reduce")
    context.route("**/studies/ashfall.js*", probe)

    class Handle:
        def new_page(self, **_):
            return context.new_page()

    page, gpu = page_for(Handle(), args.site, errors)
    stats = {}
    print('Frame | coverage at 20, 60 and 90% | peak opacity | centroid X (px)')
    for f in args.frames:
        im = capture(page, args.folder / f'{f:03d}.png', f)
        alpha = im[:, :, 0] / 255
        row = {str(p): round(100 * (alpha >= p / 100).mean(), 3) for p in (20, 60, 90)}
        row['peak'] = round(float(alpha.max()) * 100, 2)
        column = alpha.sum(axis=0)
        row['center_x'] = (round(float(np.average(np.arange(len(column)), weights=column)), 1)
                           if column.sum() else None)
        stats[f] = row
        print(f, *row.values(), flush=True)
    context.close()
    if errors:
        raise RuntimeError(errors)
    return dict(renderer=gpu, coarse=args.touch, coverage=stats)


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
