"""Compare glove contact on the installed pane with a no-occlusion control."""
from pathlib import Path
import sys

import numpy as np
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ash'))
from seek import capture, page_for


def remove_contact(route):
    response = route.fetch()
    shader = response.text()
    marker = 'if(frame<70.){'
    assert shader.count(marker) == 1, 'Inspect contact shader'
    route.fulfill(response=response, body=shader.replace(marker, 'if(false){'))


def check(site, output):
    output.mkdir(exist_ok=True, parents=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        normal, _ = page_for(browser, site, errors)
        control, _ = page_for(browser, site, errors, hatch_control=remove_contact,
                              fittings_control=remove_contact)
        held = None
        for frame in (0, 4, 8, 12, 16, 19, 25, 32, 36, 39, 42, 48, 54, 56, 58, 70, 36):
            image = capture(normal, output / f'{frame}.png', frame)
            flat = capture(control, output / f'{frame}-control.png', frame)
            delta = flat.astype(np.int16) - image
            # Isolate the pad returns in each camera region. The near
            # hand enters from below as the window is lifted.
            # The moving camera carries the contact across the screen.
            # Keep both masks disjoint at every measured exposure.
            split = 579 if frame < 19 else 478 if frame == 19 else 362 if frame < 50 else 425
            left = 535 if frame <= 25 else 450 if frame < 50 else 277
            upper = np.count_nonzero(delta[90:split, left:835, 0] > 8)
            rail = np.count_nonzero(delta[split:, 142:left+125, 0] > 8)
            print(frame, upper, rail, delta.max())
            if frame in (0,4,19,25,32,36,39,42,56,58):
                assert upper > 100, 'Pane lost the pressing glove'
            if frame in (16,19,32,36,39,54,56):
                assert rail > 100, 'Rail lost the bracing glove'
            if frame == 36:
                if held is not None:
                    assert np.array_equal(image, held), 'Contact changed after seeking back'
                held = image
            if frame == 70:
                assert np.array_equal(flat, image), 'Residual shading after release'
        browser.close()
    assert not errors, errors


if __name__ == '__main__':
    check(sys.argv[1], Path(sys.argv[2]))
