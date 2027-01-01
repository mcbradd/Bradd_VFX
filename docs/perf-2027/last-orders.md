# Last Orders

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build c13b25b](https://github.com/mcbradd/Bradd_VFX/commit/c13b25bcf4a17f35c8bd10bccd69c8ad7d7b6ba9) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,658 → 1,788 | 27.17 → 56.33 | 56.50 | 55 | 2,129 |
| Tablet | 2,606 → 1,296 | 21.00 → 56.67 | 56.65 | 56 | 974 |
| Laptop | 3,248 → 1,495 | 43.17 → 56.67 | 56.40 | 55 | 573 |
| Desktop | 1,221 → 829 | 56.50 → 56.50 | 56.50 | 56 | 298 |
| Workstation | 1,198 → 906 | 60.00 → 56.50 | 56.55 | 56 | 120 |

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

## Boat and water construction

The water originally recalculated the same 192 × 192 signed distance texture for each cut. That took 14,155,776 comparisons against hull segments. Compute the segment coefficients once and the interior width once per texture row, keeping the original double precision until quantization. Reuse one film-owned texture across the three water materials. Each stage retains its own tile outline, water tint, clock, reflection and camera.

Cache identical boxes, rounded extrusions, spheres, cylinders and tubes within the film. Materials and transforms remain separate. The static batcher releases only geometry it owns. Shared sources remain alive through construction of all cuts and are released at teardown. This retains about 0.39 MB more geometry until disposal in the local allocation test. All tracked geometries were disposed.

Six alternating pairs of fresh Node processes measured median time through construction and update of all three cuts at 291 → 204 ms. Sphere allocations fell from 250 to 8, extrusions from 196 to 45, cylinders from 96 to 21, tubes from 38 to 16 and boxes from 48 to 5. The CPU test now also hashes the hull texture. These construction times exclude the renderer.

Three alternating pairs of local cold Chrome launches with two seconds of playback per variant put the Mobile first draw median at 2,304 → 2,191 ms and Desktop at 966 → 939 ms. One further Mobile pair with 150 ms latency and 1,638.4 kbit/s download measured 5,772 → 4,340 ms on a compressed local server. Host load varied.

A separate Mobile experiment warmed just the opening before playback. The largest gaps near five and ten seconds jumped from 37 and 36 ms to 940 and 625 ms. The slowest second fell from 42 to 16 draws. The shipped edit still prepares all cuts. Keep the existing geometry detail, shadow map, half-float reflection, lights, rain, steam, foam, surface grain and inspection passes.

### Remaining startup cost

The live Mobile playback received its first response byte after 214 ms. The browser recorded 227,475 transferred bytes for the two renderer modules. At 1,638.4 kbit/s a 500 ms cold navigation can deliver at most 102,400 bytes with zero latency. These modules alone need about 1.11 s at that rate. The host-network playback table uses the same CPU slowdown without this bandwidth limit. A faster constructor alone cannot satisfy the cold Mobile goal on that link.

In the host-network Mobile sample the renderer modules arrived by 319 ms, foam by 514 ms and the first draw at 1,788 ms. Split the next test into input and GPU work. Encode the first wake as lossless deltas and validate every sample on decode. Measure the compressed transfer before changing the request graph. Separately, try one prelinked family of grain materials parameterized by wood axis and strength. Keep the VSM shadow, mirror and color transforms in the validation captures. Record program links, the first three draws and both later cuts. Reject a faster opening if it reintroduces a cut stall.

### Cold starts and sustained playback

The table at the top compares the original baseline and [c13b25b](https://github.com/mcbradd/Bradd_VFX/commit/c13b25bcf4a17f35c8bd10bccd69c8ad7d7b6ba9). This table compares the [previous published result](https://github.com/mcbradd/Bradd_VFX/blob/51ddcce/docs/perf-2027/last-orders.md) with the new run. Each side has one host-network playback and one separate Lighthouse navigation per profile. For estimates of variation, see the repeat launches below.

| Profile | First draw, ms | Second draw, ms | Main-thread long tasks before first draw, ms | Lighthouse blocking, ms | Slowest second, draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,764 → 1,788 | 3,776 → 1,790 | 2,955 → 1,140 | 1,631 → 1,324 | 18 → 55 |
| Tablet | 3,917 → 1,296 | 3,931 → 1,299 | 3,445 → 834 | 860 → 822 | 31 → 56 |
| Laptop | 1,938 → 1,495 | 1,958 → 1,503 | 1,463 → 462 | 445 → 437 | 53 → 55 |
| Desktop | 1,176 → 829 | 1,193 → 837 | 824 → 419 | 195 → 126 | 55 → 56 |
| Workstation | 1,275 → 906 | 1,284 → 920 | 697 → 225 | 190 → 145 | 52 → 56 |

The [five cold starts per profile](film-repeats.csv) used fresh Chrome processes, the same live build and the host network. The 20-second matrix run is the first. Additional windows lasted 46 seconds, then one second each for three more starts. The nearest-rank p95 of five starts is the maximum. Frame intervals and lowest one-second counts below use only the 46-second run, covering three uninterrupted 15-second loops. The last column gives the longest interval near each cut or wrap, within 650 ms of its expected time relative to the first visible draw.

| Profile | First draw median / p95, ms | Interval median / p95, ms | Mean fps | Slowest second, draws | Longest near 5 / 10 / 15 s, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1,770 / 1,824 | 18.0 / 18.4 | 55.24 | 43 | 19 / 37 / 19 |
| Tablet | 1,462 / 1,579 | 17.7 / 18.5 | 56.11 | 54 | 19 / 36 / 19 |
| Laptop | 1,267 / 1,495 | 17.6 / 18.5 | 56.22 | 56 | 19 / 19 / 19 |
| Desktop | 902 / 1,028 | 17.6 / 18.2 | 56.37 | 56 | 19 / 19 / 19 |
| Workstation | 880 / 919 | 17.6 / 18.2 | 56.37 | 56 | 19 / 19 / 19 |

The 46-second Mobile run reached its lowest count in second 40 near the third loop’s second camera cut. The original 20-second sample never reached that point. The drawing buffer remained at 912 × 608 and the longest measured gap was 37.2 ms.

A separate Desktop pass measured 889 animation callbacks with GPU timer queries. Median GPU time from the first instrumented draw to the end of its callback was 3.48 ms. The p95 was 5.04 ms, with 166.8 draw calls per callback on average and 0 discarded queries. This excludes CPU setup and the time to display the result.

### Image checks and rollback

The [scene test](../../tools/performance/ink-quay.test.mjs) matched 50 sampled states against 330b3d5. All seven fixed local captures matched 51ddcce exactly, and the live captures matched the local release. The [full comparison](../../tools/performance/film-pixels.mjs) also matched all 240 directed exposures, 162 inspection frames and the return to frame zero. It compared raw RGBA pixels on the same GPU against 51ddcce. The [startup test](../../tools/performance/film-start.mjs) verified touch orbit, reverse seeks, pass changes, reduced motion, retry after losing the WebGL context, portrait and landscape resizing and one looping stereo source across the picture wrap. Chrome output was muted during the clock check. These checks use desktop Chrome on one RTX 4090. They cannot certify physical phones, tablets or integrated GPUs.

If the comparison changes, restore the Last Orders scene, its changed children and the corresponding HTML entry from 51ddcce together. Keep the shared player revision and the other films in sync. Regenerate the film boot, check the gallery pack and rerun the image and recovery tests before publishing.
