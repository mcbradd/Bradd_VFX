# Ashfall fountain

The [fountain renderer](../studies/ashfall/vent.js) builds both eruptions from the world-space mouth of the crater in [flight-world.js](../studies/ashfall/flight-world.js). Scrub to frames 111 and 331. The first pulse throws the rock. The second rises behind the astronaut after the bow. A manual launch uses the first pulse with a new time origin.

## Reading the spill

The [Iceland footage](https://youtu.be/ReOIJFFT9kw?t=172) shows a low, pulsing fountain at 2:52–3:14. At [6:05](https://youtu.be/ReOIJFFT9kw?t=365), two pours divide around a standing rock. By 6:42 a sheet spans the ledge and throws spray where it hits the shelf. From [7:13](https://youtu.be/ReOIJFFT9kw?t=433) the top darkens first while the outer tongues keep flowing.

Ashfall compresses those changes into the existing shot. Inspect the split at 130, the overtopping wave at 144, the darkening lip at 181–190 and the surge around the lower bend at 244. The closing pulse crosses the same ledge. The shot uses the footage as a visual reference only.

## Construction

The [crater mesh](../studies/ashfall/caldera.js) and its material evaluate the same radial spillway. The rising head lifts the surface and covers the dividing rib. Two tongues spread around the next ridge. The temperature falls with time since local arrival. An integrated flow clock slows the crust through the lull, then carries it forward again when the second pulse arrives.

The fountain emits groups of liquid parcels along a fissure. Each group shares a pressure pulse and breaks into coarse volumes and finer ballistic drops. Smaller splashes originate at the foot of the fall. Seeded launch times and velocities let a seek recreate the spray at any exposure. The two pulses still throw 32 and 24 blocks. The [stone and wake](ashfall-flight.md) follow a separate trajectory.

[The summit plume](../studies/ashfall/plumes.js) rises from the same outlet. The underside catches the reflected light of the flood. The stem thins near the lip so the cascade remains visible. The summit volume first draws at 124. Lateral vents remain active throughout.

## Light and motion in the ash

The summit and lateral vents use different integration boxes. The summit box extends 0.39 m below the outlet and 3.41 m above it. This keeps the hot ash in the bowl and gives the narrower plume more samples per metre at the same cost per ray. The marcher uses 42 steps on desktop and 24 with a coarse pointer, and stops when transmittance drops below 0.026.

A pair of side rolls rises as the first fountain collapses. The upper cloud drifts away while a narrower stem feeds it. Thin edges of the lateral lobes catch the sun, with darker pockets below and a warm contribution from the valley floor. The jets use elongated noise along the flow and smaller, more widely scattered particles. These changes use the existing world coordinates, timing keys and seeded 3D field.

## Verification

Run `python tools/ashfall/check_flow.py <site-root> <output-folder>` to sample both flashes, the exposed rib, the broad fall, cooling and the downstream surge. The check uses the film camera on desktop and emulated coarse-pointer Chrome. These are image-space checks. Inspect the eruption in motion and in orbit as well.

Render all 361 frames with [capture.py](../tools/ashfall/capture.py) and include `--views` for orbit, manual launch, isolated passes and repeated frames. Check hot-core timing using [landmarks.py](../tools/ashfall/landmarks.py). The [earlier comparison](ashfall-take.md#regional-comparison) reports the eruption region and hot pixels separately. The first region contains part of the sky and crater. The hot-pixel statistic includes the rest of the lava field. Both require inspection alongside the images.


### Historical isolated shader comparison

We compared the original and revised vent and plume shaders in the same local Chrome scene at 1280 × 704. We reserved 25 frames from tuning, namely 24, 48, 74, 91, 105, 114, 119, 127, 131, 139, 149, 158, 172, 176, 185, 193, 204, 218, 254, 287, 315, 333, 340, 353 and 358. The eruption window applies to 11 of these frames. The lateral crop spans x = 700–1009, from the top of the image to 55 pixels below the top of the tracked crater box. All windows include surrounding scenery.

| Region | RGB error before | RGB error after | SSIM loss before | SSIM loss after |
| --- | ---: | ---: | ---: | ---: |
| Lateral plume crop | 6.90% | 5.93% | 20.92% | 18.79% |
| Crater | 8.87% | 8.70% | 46.09% | 46.28% |
| Eruption | 8.39% | 8.31% | 34.75% | 34.91% |

The [comparison functions](../tools/ashfall/compare.py) measure full-scale RGB mean absolute error and 100 × (1 − SSIM) on encoded luma. Lower is better for both. The revised lateral plume showed a clearer lit edge and a darker recess. Crater and eruption color improved slightly while structural similarity declined slightly. The upper curls remain softer than the reference.

In separate checks at frames 110–111 and 330–331, both desktop and touch settings crossed the 64-pixel hot-core threshold on 111 and 331. A coarse-pointer playback profile on an RTX 4090 measured 3.1 ms at the 95th percentile over 361 synchronous draws. This measures desktop GPU time including readback and cannot establish performance on phone hardware.
