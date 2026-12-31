# Ashfall fountain

The [fountain renderer](../studies/ashfall/vent.js) builds both eruptions from the world-space mouth of the crater in [flight-world.js](../studies/ashfall/flight-world.js). Scrub to frames 111 and 331. The first pulse throws the rock. The second rises behind the astronaut after the bow. A manual launch uses the first pulse with a new time origin.

## Construction

The two sets of timing keys drive separate envelopes for column height, fan width, heat and decay. The renderer forms the jets from overlapping ellipsoids oriented along the flow. It samples noise in their local coordinates and calculates the path from the viewer through each volume. Dense ejecta mix with incandescent spray at the outlet. The same world positions and simulated ages apply throughout an orbit.

The first pulse throws 32 large blocks and the second throws 24. Each also samples 520 fine scoria strands and 880 spray trajectories. The second pulse feeds 78 short-lived gas parcels through the throat as the first cloud clears. A veil of ash absorbs direct sunlight in the eastern gap so the horizon stays dimmer than that ignition. Each particle has a repeatable launch time, velocity, depth, size and cooling history. Cull before launch and after return. A seek therefore recreates the spray without integrating through the previous frames. The [stone and wake](ashfall-flight.md) have separate motion and timing checks.

The [crater](../studies/ashfall/caldera.js) has a recessed bowl and a broken near lip. Look for runoff through the three gaps, the settling rim after the first launch and the cooler fork on the western face. [The summit plume](../studies/ashfall/plumes.js) rises from the same outlet. Its upper lobes spread in the crosswind as the stem cools, leaving room for the short second jet. Summit density is zero through frame 123, so the renderer skips that volume until frame 124. The lateral plumes remain active throughout.

## Light and motion in the ash

The summit and lateral vents use different integration boxes. The summit box extends 0.39 m below the outlet and 3.41 m above it. This keeps the hot ash in the bowl and gives the narrower plume more samples per metre at the same cost per ray. The marcher uses 42 steps on desktop and 24 with a coarse pointer, and stops when transmittance drops below 0.026.

A pair of side rolls rises as the first fountain collapses. The upper cloud drifts away while a narrower stem feeds it. Thin edges of the lateral lobes catch the sun, with darker pockets below and a warm contribution from the valley floor. The jets use elongated noise along the flow and smaller, more widely scattered particles. These changes use the existing world coordinates, timing keys and seeded 3D field.

## Verification

Render all 361 frames with [capture.py](../tools/ashfall/capture.py) and include `--views` for orbit, manual launch, isolated passes and repeated frames. Check hot-core timing using [landmarks.py](../tools/ashfall/landmarks.py). The [current comparison](ashfall-take.md#regional-comparison) reports the eruption region and hot pixels separately. The first region contains part of the sky and crater. The hot-pixel statistic includes the rest of the lava field. Both require inspection alongside the images.


### Isolated shader comparison

We compared the original and revised vent and plume shaders in the same local Chrome scene at 1280 × 704. We reserved 25 frames from tuning, namely 24, 48, 74, 91, 105, 114, 119, 127, 131, 139, 149, 158, 172, 176, 185, 193, 204, 218, 254, 287, 315, 333, 340, 353 and 358. The eruption window applies to 11 of these frames. The lateral crop spans x = 700–1009, from the top of the image to 55 pixels below the top of the tracked crater box. All windows include surrounding scenery.

| Region | RGB error before | RGB error after | SSIM loss before | SSIM loss after |
| --- | ---: | ---: | ---: | ---: |
| Lateral plume crop | 6.90% | 5.93% | 20.92% | 18.79% |
| Crater | 8.87% | 8.70% | 46.09% | 46.28% |
| Eruption | 8.39% | 8.31% | 34.75% | 34.91% |

The [comparison functions](../tools/ashfall/compare.py) measure full-scale RGB mean absolute error and 100 × (1 − SSIM) on encoded luma. Lower is better for both. The revised lateral plume showed a clearer lit edge and a darker recess. Crater and eruption color improved slightly while structural similarity declined slightly. The upper curls remain softer than the reference.

In separate checks at frames 110–111 and 330–331, both desktop and touch settings crossed the 64-pixel hot-core threshold on 111 and 331. A coarse-pointer playback profile on an RTX 4090 measured 3.1 ms at the 95th percentile over 361 synchronous draws. This measures desktop GPU time including readback and cannot establish performance on phone hardware.
