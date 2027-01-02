# Ashfall camera reset

K08 and K15 apply to the [arm](../../studies/ashfall/arm.html) and [suit](../../studies/ashfall/suit.html) inspectors. Press Home while the canvas has focus to restore the full view and 100% zoom. Each viewer invokes its existing Reset camera action. The canvas instructions and the button’s accessible shortcut identify the key. The handler ignores modified Home presses and repeated keydown events. No new runtime dependency is needed.

## Local results

One Chromium run with installed Chrome and Playwright on the local workstation used a pixel ratio of one. The desktop path used ArrowLeft, zoom and Home. The portrait path used emulated touch to drag the model and tap Reset camera. Each test used key light 25° and a paused pose. The arm used the full assembly in Final mode at the 120° bend. The suit used Clay.

| Inspector | Viewport | Frame | Orbit difference | Reset difference |
| --- | --- | ---: | ---: | ---: |
| Arm | 1280 × 800 | 106 | 4.6250 | 0.0000 |
| Arm | 375 × 812 | 106 | 9.5924 | 0.0000 |
| Suit | 1280 × 800 | 103 | 3.7597 | 0.0000 |
| Suit | 375 × 812 | 103 | 9.3224 | 0.0000 |

The values are mean absolute RGB channel differences from the initial image on a scale of 0–255. The comparison excludes five pixels at each edge because keyboard focus draws an outline inside the canvas. The desktop check independently verifies that focus stays on the canvas. All four runs preserved the selected frame, pause state, surface, lighting and part selection. With focus on the timeline, Home moved to frame zero in all four runs. The browser reported no page errors or failed HTTP responses.

## Repeat the check

Run [the browser check](../../tools/check-inspector-home.py) from the Pages checkout with Python, Playwright, Chrome, NumPy and Pillow. Pass the root of the served site, including its deployment prefix. Use `--output` to retain the original, orbited and restored PNGs for review.

    python tools/check-inspector-home.py https://mcbradd.github.io/Bradd_VFX/

The table records local evidence. The portrait runs used touch emulation in desktop Chrome.

Live Chrome repeated both checks on release d8bc8cf. At 1280 × 800 with the keyboard and 375 × 812 with touch emulation, all four reset comparisons measured zero mean pixel difference. The arm stayed on frame 106 and the suit on frame 103.
