# Still Water

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 7bd132c](https://github.com/mcbradd/Bradd_VFX/commit/7bd132cc810eea821f97796d01dde42566d3a0f3) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 2,933 → 1,906 | 47.50 → 56.33 | 56.55 | 55 | 2,357 |
| Tablet | 2,645 → 1,071 | 52.00 → 56.67 | 56.65 | 55 | 652 |
| Laptop | 1,340 → 1,108 | 55.33 → 56.67 | 55.40 | 37 | 553 |
| Desktop | 872 → 796 | 55.17 → 56.33 | 56.40 | 55 | 347 |
| Workstation | 1,169 → 840 | 55.33 → 55.33 | 55.25 | 55 | 195 |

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
