"""Expose equal-depth surfaces by changing only the hatch depth comparison."""
from pathlib import Path
import sys

import numpy as np
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent / 'ash'))
from seek import capture, page_for


def depth_test(op):
    def patch(route):
        response = route.fetch()
        src = response.text()
        start, end = '   habitat(s)', '   drawMesh()'
        assert src.count(start) == src.count(end) == 1
        src = src.replace(start, f'   const prevZ=gl.getParameter(gl.DEPTH_FUNC);gl.depthFunc(gl.{op});habitat(s)')
        src = src.replace(end, end + ';gl.depthFunc(prevZ)')
        route.fulfill(response=response, body=src)
    return patch


def check(site, output):
    output.mkdir(exist_ok=True, parents=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        pages = [page_for(browser, site, errors, hatch_control=depth_test(op))[0]
                 for op in ('LESS', 'LEQUAL')]
        # Include both moving and seated geometry, the fracture and two orbits.
        samples = [(0,0), (15,0), (26,0), (30,.32), (35,0), (46,0), (70,0),
                   (150,0), (180,.5), (240,0), (340,0), (360,0)]
        counts = []
        for frame, yaw in samples:
            a, b = [capture(page, output / f'{frame}-{i}.png', frame, yaw=yaw)
                    for i, page in enumerate(pages)]
            diff = np.abs(a.astype(np.int16) - b).max(axis=2)
            counts.append(int(np.count_nonzero(diff > 4)))
            print(frame, yaw, counts[-1])
        browser.close()
    assert not errors, errors
    # Subpixel seams and fasteners can still tie at silhouette edges.
    # The old shared faces affected thousands of pixels per seated view.
    assert max(counts) < 300, counts


if __name__ == '__main__':
    check(sys.argv[1], Path(sys.argv[2]))
