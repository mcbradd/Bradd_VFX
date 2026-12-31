"""Exercise Ashfall's lava speed at fixed shot time across both phase wraps."""
from pathlib import Path
import sys

import numpy as np
from ash.seek import capture, page_for, sync_playwright


def check(site, output):
    output.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page, _ = page_for(browser, site, errors)
        # Frame 100 has both the downhill bend and a clear view of the apron.
        # Sweeping flow at a held frame keeps camera, ash and performer fixed.
        frame = 100
        for phase in (.5, 1.):
            stills = []
            for n, step in enumerate((-2, -1, 0, 1, 2, 0)):
                amount = (phase + step * .006) * 24 / (frame * .36)
                im = capture(page, output / f'{phase}-{n}.png', frame, amount=amount)
                stills.append(im)
            assert np.array_equal(stills[2], stills[-1]), 'Flow depends on seek order'
            crop = np.stack(stills[:5])[:, 400:, 785:, :].astype(np.float32)
            steps = np.abs(np.diff(crop, axis=0)).mean(axis=(1, 2, 3))
            print(phase, steps.round(4))
            assert steps.min() > .02, 'Flow stopped'
            assert steps.max() < 2 * np.median(steps), 'Check phase reset'
        browser.close()
    assert not errors, errors


if __name__ == '__main__':
    check(sys.argv[1], Path(sys.argv[2]))
