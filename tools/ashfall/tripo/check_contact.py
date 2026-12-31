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
    marker = 'if(frame<54.){'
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
        for frame in (0, 4, 8, 12, 16, 26, 33, 36, 39, 42, 48, 54, 36):
            image = capture(normal, output / f'{frame}.png', frame)
            flat = capture(control, output / f'{frame}-control.png', frame)
            delta = flat.astype(np.int16) - image
            # Isolate the upper palm and the lower rail in the film view.
            upper = np.count_nonzero(delta[85:303, 205:525, 0] > 8)
            rail = np.count_nonzero(delta[325:525, 145:365, 0] > 8)
            print(frame, upper, rail, delta.max())
            if frame <= 33:
                assert upper > 100, 'Pane lost the pressing glove'
            if frame <= 36:
                assert rail > 100, 'Rail lost the bracing glove'
            if frame == 36:
                if held is not None:
                    assert np.array_equal(image, held), 'Contact changed after seeking back'
                held = image
            if frame == 54:
                assert np.array_equal(flat, image), 'Residual shading after release'
        browser.close()
    assert not errors, errors


if __name__ == '__main__':
    check(sys.argv[1], Path(sys.argv[2]))
