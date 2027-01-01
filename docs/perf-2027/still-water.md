# Still Water

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build c13b25b](https://github.com/mcbradd/Bradd_VFX/commit/c13b25bcf4a17f35c8bd10bccd69c8ad7d7b6ba9) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 2,933 → 1,185 | 47.50 → 56.33 | 56.35 | 55 | 2,412 |
| Tablet | 2,645 → 971 | 52.00 → 56.00 | 56.25 | 56 | 1,028 |
| Laptop | 1,340 → 1,076 | 55.33 → 56.50 | 56.35 | 56 | 524 |
| Desktop | 872 → 707 | 55.17 → 56.17 | 56.20 | 56 | 394 |
| Workstation | 1,169 → 692 | 55.33 → 56.33 | 56.35 | 56 | 133 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline and target

The `before-lh/still-water-*.json` reports give FCP/LCP/TBT in milliseconds in desktop, laptop, tablet, mobile and workstation order. The values are 163/334/966, 267/607/2063, 512/1192/2889, 1013/3113/3243, 153/153/720. These describe page load. They cannot establish first usable scene time, frame cadence or the cost of individual functions. [Lighthouse blocking time](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time)

Target a real first frame within 500 ms of cold navigation and sustained playback at 24 fps or better, ideally 60. Retain the vendored Three r188 renderer. Measure the first visible frame separately from all-cut warmup. The existing player warms every cut before release, so deferring construction only helps first presentation if the player exposes the opening cut earlier.

## Changes to test

The 233,174-byte measurements file drives the land, cast and all three crest meshes. Each cut has independent motion. Build only the first crest set at startup and retain later sets on demand. Keep the original group order before land, fog and cast for transparent sorting. Reuse the eight ring angles and calculate the three translation terms once per changed crest. Leave the existing per-cut cast buffer and normal accumulation intact. For clay, mesh and IDs return the same water colors before procedural noise and reflection sampling. Preserve the full 960 × 544 mirror for final and effects, including the ink overrides, lake orbit limit, intensity and border.

If profiles still show landscape construction dominating, test an offline packed version of the exact indexed batches with shared sort centers. Compare compressed transfer, decode and first upload against the procedural path before adopting it. Check every crest, heron, flight and flock silhouette, shore lines, reflection, fog and paper edges, including low orbit and reverse seeks.

## Acceptance and rollback

Compare against 330b3d5 with identical inputs. Verify geometry, indices, normals, transforms and visible parts at cut starts, fractional samples, cut ends and reverse seeks. Use fixed camera, light, DPR and viewport for image comparisons of all passes and split view at zero, partial and full intensity. Check pause, replay, resize, touch, orbit, sound and teardown. Compare the first frame and loop seam on the same backend. Run five cold starts and three complete loops per profile. Report median and p95 startup and frame intervals, stalls at 80 and 160, draw counts and GPU timings where supported. Distinguish software from hardware results. Revert the scene and its changed child imports together if imagery, behavior or sustained playback regresses.

[Three r188 buffer uploads](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgl/WebGLAttributes.js)

## Local verification

Implemented on-demand cut construction and the crest calculations. The diagnostic lake shader shortcut changed one channel by one code value in a single pixel at the late final pose. Restoring the original lake shader gave exact results on all seven comparison images. The shader shortcut was dropped. Offline baking remains a proposal. Run `node tools/performance/ink-quay.test.mjs` from the repository root. All 50 scene states per film matched 330b3d5 across ten sampled times and five passes, including direct jumps and reverse seeks. The test compares camera and mesh matrices, visible mesh order, attribute and index bytes, draw ranges and selected material properties. It does not run shaders or verify pixels, playback cadence or startup latency. See the [portfolio test results](README.md) for browser coverage.

## Landscape construction

The terrain, vegetation and ink strokes share ten indexed batches. The old path built arrays of JavaScript numbers, copied them into typed attributes and used the general Three.js normal builder. The new path writes positions, pigments, material IDs, rim values and triangles directly into typed buffers. It computes normals using the same triangle order and float rounding as the cast. Each stroke remains intact, including cap vertices. The common sort center still keeps the mountains and ink in their original order.

One module worker starts while the browser loads Three.js. It receives branches, sedges and the roof from the same measurements used for animation. The worker transfers buffers and exits. Construction falls back to the same local functions if the worker is blocked, errors, supplies an invalid message or takes more than 1,500 ms after dispatch. Abort cancels outstanding work. Opening again builds a fresh scene. The WebGL context, camera clock, controls, audio, wave passes, lake shader and border stay on the main thread.

Six fresh Node process pairs compared the old and new builders. Median construction fell from 260 to 95 ms. All 28,022,112 bytes of attributes and indices on 653,400 vertices matched, with the same attribute types, order, bounding boxes and sort spheres. The worker transfers ownership of those buffers without a second copy.

In three alternating local cold Chrome runs per variant, Mobile first draw medians were 1,909 ms before the change, 1,554 ms with direct buffers and 1,160 ms with the early worker. Desktop measured 696, 721 and 702 ms. The worker had little effect there. The local HTTP server compressed the files, and these short tests used the host connection. In one additional pair with 150 ms latency and 1,638.4 kbit/s download, Mobile took 4,271 → 3,598 ms. This was a browser network override on localhost. These tests measured two seconds of playback per launch.

### Remaining startup cost

The live Mobile playback received its first response byte after 211 ms. The browser recorded 227,475 transferred bytes for the two renderer modules. At 1,638.4 kbit/s a 500 ms cold navigation can deliver at most 102,400 bytes with zero latency. These modules alone need about 1.11 s at that rate. The host-network playback table uses the same CPU slowdown without this bandwidth limit. A faster constructor alone cannot satisfy the cold Mobile goal on that link.

In the host-network Mobile sample, the measurements arrived by 442 ms, the last Three.js module by 534 ms and the first visible draw at 1,185 ms. The next experiment should isolate a small WebGL 2 renderer for the actual orthographic ink, lake and border passes. Keep the current stroke builder and transfer format. Draw into the same resolution with identical clipping, depth order, normals, noise phase, color conversion and border. Account for controls and orbit before timing. Compare every exposure and oblique view before replacing the current path. Treat 102,400 bytes as a theoretical upper bound for the entire opening, including HTML and data.

### Cold starts and sustained playback

The table at the top compares the original baseline and [c13b25b](https://github.com/mcbradd/Bradd_VFX/commit/c13b25bcf4a17f35c8bd10bccd69c8ad7d7b6ba9). This table compares the [previous published result](https://github.com/mcbradd/Bradd_VFX/blob/51ddcce/docs/perf-2027/still-water.md) with the new run. Each side has one host-network playback and one separate Lighthouse navigation per profile. For estimates of variation, see the repeat launches below.

| Profile | First draw, ms | Second draw, ms | Main-thread long tasks before first draw, ms | Lighthouse blocking, ms | Slowest second, draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1,906 → 1,185 | 1,909 → 1,194 | 1,221 → 521 | 2,577 → 785 | 55 → 55 |
| Tablet | 1,071 → 971 | 1,087 → 988 | 725 → 532 | 1,907 → 500 | 55 → 56 |
| Laptop | 1,108 → 1,076 | 1,117 → 1,095 | 451 → 316 | 911 → 348 | 37 → 56 |
| Desktop | 796 → 707 | 813 → 719 | 513 → 426 | 409 → 136 | 55 → 56 |
| Workstation | 840 → 692 | 852 → 709 | 258 → 316 | 445 → 180 | 55 → 56 |

The [five cold starts per profile](film-repeats.csv) used fresh Chrome processes, the same live build and the host network. The 20-second matrix run is the first. Additional windows lasted 46 seconds, then one second each for three more starts. The nearest-rank p95 of five starts is the maximum. Frame intervals and lowest one-second counts below use only the 46-second run, covering three uninterrupted 15-second loops. The last column gives the longest interval near each cut or wrap, within 650 ms of its expected time relative to the first visible draw.

| Profile | First draw median / p95, ms | Interval median / p95, ms | Mean fps | Slowest second, draws | Longest near 5 / 10 / 15 s, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 999 / 1,185 | 17.6 / 18.0 | 56.83 | 56 | 18 / 18 / 19 |
| Tablet | 877 / 971 | 17.5 / 18.1 | 56.85 | 56 | 19 / 19 / 19 |
| Laptop | 782 / 1,076 | 17.9 / 18.6 | 55.93 | 55 | 19 / 19 / 21 |
| Desktop | 669 / 707 | 17.7 / 18.5 | 56.20 | 56 | 19 / 19 / 20 |
| Workstation | 687 / 695 | 17.6 / 18.3 | 56.26 | 56 | 19 / 19 / 19 |

A separate Desktop pass measured 890 animation callbacks with GPU timer queries. Median GPU time from the first instrumented draw to the end of its callback was 2.47 ms. The p95 was 3.78 ms, with 28.1 draw calls per callback on average and 0 discarded queries. This excludes CPU setup and the time to display the result.

### Image checks and rollback

The [scene test](../../tools/performance/ink-quay.test.mjs) matched 50 sampled states against 330b3d5. All seven fixed local captures matched 51ddcce exactly, and the live captures matched the local release. The [full comparison](../../tools/performance/film-pixels.mjs) also matched all 240 directed exposures, 162 inspection frames and the return to frame zero. It compared raw RGBA pixels on the same GPU against 51ddcce. The [startup test](../../tools/performance/film-start.mjs) verified touch orbit, reverse seeks, pass changes, reduced motion, retry after losing the WebGL context, portrait and landscape resizing and one looping stereo source across the picture wrap. Chrome output was muted during the clock check. These checks use desktop Chrome on one RTX 4090. They cannot certify physical phones, tablets or integrated GPUs.

If the comparison changes, restore the Still Water scene, its changed children and the corresponding HTML entry from 51ddcce together. Keep the shared player revision and the other films in sync. Regenerate the film boot, check the gallery pack and rerun the image and recovery tests before publishing.
