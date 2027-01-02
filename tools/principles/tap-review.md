# Gallery tap response

The four procedural shots passed the matched-frame review in desktop Chrome on the RTX 4090 using ANGLE Direct3D 11 and WebGL 2. The baseline came from the published gallery before deployment. The candidate used the current local stage and scene modules. A repeat capture of the public baseline matched every comparison pixel. The public gallery routes also accepted a tap, drag and Home with motion paused. No page, shader or WebGL errors appeared.

## Matched exposures

The runner imports the stage URL from the gallery HTML and renders each shot in an isolated canvas. The default Final pass uses a single centered tap at 2 seconds, intensity and amount 0.65, steering 0.5 and zero pointer offset. The second view uses yaw 0.24 and pitch 0.30 radians. Each early sample is repeated after the later view and a recovery sample. The same tap object stays attached throughout, including the return seek. Flux therefore keeps its original strand selection.

Response and residual are the mean absolute RGB differences on a 0–255 scale against an untapped render at the same time. Residual is measured 2.6 seconds after the tap. The last column gives the percentage of pixels whose largest channel difference exceeds eight levels between the original and revised late frames. All five return seeks matched the early exposure pixel for pixel.

| Shot | Canvas | Early and late ages in seconds | Early response | Residual | Late pixels changed |
| --- | --- | --- | ---: | ---: | ---: |
| Monolith | 768 × 432 | 0.59 and 1.20 | 8.58 | 0.05 | 9.17% |
| Bloom | 768 × 432 | 0.18 and 0.60 | 4.52 | 0.09 | 12.54% |
| Flux | 768 × 432 | 0.20 and 0.80 | 8.21 | 0.00 | 9.67% |
| Flux | 1088 × 612 | 0.20 and 0.80 | 7.89 | 0.00 | 10.71% |
| Eclipse | 768 × 432 | 0.60 and 1.25 | 1.74 | 0.00 | 5.65% |

## Visual review

- Monolith shows the traveler leaning into the gust with the scarf lifting. At the second exposure the warm disturbance stretches outward across the reflected portal. The boots meet the waterline in both views.
- Bloom initially changed fewer than 0.2% of pixels at the early exposure. The revised sheen now travels along the petal faces. At 0.6 seconds it catches the light on the top and right petals while the smaller dew glints stay on the ribs.
- Flux shows a brighter crest moving along the glass with fine curved bands visible through the orbit. The two tested sizes exercise the 192 and 320 segment paths.
- Eclipse shows a warm disc edge and a narrower bright arc against the shadow. At the oblique angle the halo remains centered on the disc. The late response is smaller than the early response and the brightening has dissipated by 2.6 seconds.

## Repeat the check

From the Pages checkout, run the following with Playwright, Chrome, Pillow and NumPy. The first command captures a reference from the published gallery. Use a fresh label to preserve earlier captures. The local candidate and live verification commands save separate sets of PNGs and measurements in the sibling audit directory. The comparison sheets show original, current and amplified difference in columns, with early, late and oblique views in rows.

    python tools/principles/review-tap.py --base https://mcbradd.github.io/Bradd_VFX/ --label baseline
    python tools/principles/review-tap.py --compare ../Bradd_VFX_Audits/principles/tap/baseline
    python tools/principles/review-tap.py --base https://mcbradd.github.io/Bradd_VFX/ --compare ../Bradd_VFX_Audits/principles/tap/candidate

This check measures exposure repeatability and an observable response at a fixed stage size. It samples one tap location and one alternate view per shot. Use the companion scene probes for individual physical bounds.
