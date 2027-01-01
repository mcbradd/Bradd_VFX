# Last Orders

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 9ac9bee](https://github.com/mcbradd/Bradd_VFX/commit/9ac9bee28dad440b097bfb4b69621c36af3c5c18) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 4 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,658 → 3,764 | 27.17 → 35.00 | 34.80 | 18 | 2,052 |
| Tablet | 2,606 → 3,917 | 21.00 → 49.17 | 49.55 | 31 | 917 |
| Laptop | 3,248 → 1,938 | 43.17 → 55.33 | 55.25 | 53 | 498 |
| Desktop | 1,221 → 1,176 | 56.50 → 55.33 | 55.40 | 55 | 294 |
| Workstation | 1,198 → 1,275 | 60.00 → 54.50 | 55.50 | 52 | 123 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline and target

The `before-lh/last-orders-*.json` reports give FCP/LCP/TBT in milliseconds in desktop, laptop, tablet, mobile and workstation order. The values are 182/307/493, 409/649/1198, 828/1308/2051, 951/2783/2854, 106/141/549. These describe page load. They cannot establish first usable scene time, frame cadence or the cost of individual functions. [Lighthouse blocking time](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time)

Target a real first frame within 500 ms of cold navigation and sustained playback at 24 fps or better, ideally 60. Retain the vendored Three r188 renderer. Measure the first visible frame separately from all-cut warmup. The existing player warms every cut before release, so deferring construction only helps first presentation if the player exposes the opening cut earlier.

## Changes to test

Four JSON requests run in parallel. Foam accounts for 245,255 of 258,277 raw bytes. The constructor currently builds three boats, palettes, cats and weather rigs before displaying the first cut. Build stages in ascending order up to the requested cut, preserving the shared seeded random sequence and cache. Batch directly into pre-sized float and index arrays to avoid large temporary number arrays. Reuse the eight foam cross-section trigonometric values and interpolate each of 43 centerline samples once instead of recomputing neighbors. Keep the original interpolation, cap, draw ranges and strength threshold.

Keep the 456 × 304 mirror and 768-square VSM shadows. The mirror hides water and foam, and VSM includes receivers, so sharing a shadow pass could change the picture. Preserve the four-sample 912 × 608 finish and 1824 × 1216 rain blend. Check wet timber, reflections, lamp bloom, cat lids, fish, steam, rain occlusion and foam birth and disappearance. If geometry creation remains dominant, test offline baking of static batches with exact attributes and material keys. Measure transfer and decode before adopting it. [Three r188 shadow eligibility](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgl/WebGLShadowMap.js)

## Acceptance and rollback

Compare against 330b3d5 with identical inputs. Verify geometry, indices, normals, transforms and visible parts at cut starts, fractional samples, cut ends and reverse seeks. Use fixed camera, light, DPR and viewport for image comparisons of all passes and split view at zero, partial and full intensity. Check pause, replay, resize, touch, orbit, sound and teardown. Compare the first frame and loop seam on the same backend. Run five cold starts and three complete loops per profile. Report median and p95 startup and frame intervals, stalls at 80 and 160, draw counts and GPU timings where supported. Distinguish software from hardware results. Revert the scene and its changed child imports together if imagery, behavior or sustained playback regresses.

[Three r188 buffer uploads](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgl/WebGLAttributes.js)

## Local verification

Implemented on-demand cut construction and the numeric changes above. Offline baking remains a proposal. Run `node tools/performance/ink-quay.test.mjs` from the repository root. All 50 scene states per film matched 330b3d5 across ten sampled times and five passes, including direct jumps and reverse seeks. The test compares camera and mesh matrices, visible mesh order, attribute and index bytes, draw ranges and selected material properties. It does not run shaders or verify pixels, playback cadence or startup latency. See the [portfolio test results](README.md) for browser coverage.


## Shared transforms

The tablet baseline averaged 21 fps. Update every visible top-level subtree once after the current pose, including lights and shadow targets. The root transform is fixed. Hold inactive cuts until selected. Use the same world transforms in the mirror, beauty and rain passes. Keep separate shadow draws because the water and shadow floor receive light in different passes. The 50-state CPU test still passes. Require the fixed-pose image checks as well.
