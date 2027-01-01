"""Check Ashfall's eruption cues, spillway and lava speed across both phase wraps."""
from pathlib import Path
import sys

import numpy as np
from ash.seek import capture, page_for, sync_playwright


def overflow(page, output):
    # Windows follow the 1280 x 704 film lens. They measure visible light,
    # including haze and spray, not temperature or simulated lava volume.
    def shot(frame):
        return capture(page, output / f'{frame:03}.png', frame)

    def molten(frame):
        r, g, b = shot(frame).transpose(2, 0, 1)
        return (r > 222) & (g > 126) & (b < 125)

    # Use the two-exposure crater thresholds from landmarks.events.
    for frame, y, x in [(111, slice(215, 310), slice(1080, 1205)),
                        (331, slice(305, 403), slice(1040, 1200))]:
        counts = [int((shot(f)[y, x, 1] > 210).sum()) for f in range(frame-1, frame+2)]
        print('Ignition', frame, counts)
        assert counts[0] < 64 <= min(counts[1:]), 'Check flash timing'

    split = molten(130)
    lip = split[344:365]
    left, island, right = [lip[:, x:x+20].mean() for x in (1060, 1080, 1120)]
    print('Split at rim', np.round([left, island, right], 3))
    assert min(left, right) > .35 and island < .15, 'Check split around the rib'
    peak = molten(144)[454:492, 982:].sum()
    cooled = molten(190)[340:490, 982:].sum()
    river = molten(244)[530:, 900:].sum()
    print('Broad fall, cooling, lower bend', peak, cooled, river)
    assert peak > 2000 and cooled < .45 * peak, 'Check flood and cooling'
    assert river > 2500, 'Check downstream surge'
    assert np.array_equal(split, molten(130)), 'Overflow changed after a backward seek'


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
        overflow(page, output)
        page.close()
        touch = output / 'touch'
        touch.mkdir(exist_ok=True)
        page, _ = page_for(browser, site, errors, touch=True)
        overflow(page, touch)
        browser.close()
    assert not errors, errors


if __name__ == '__main__':
    check(sys.argv[1], Path(sys.argv[2]))
