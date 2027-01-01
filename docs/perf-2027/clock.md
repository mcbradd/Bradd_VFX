# Deadbeat performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build b6de036](https://github.com/mcbradd/Bradd_VFX/commit/b6de0364b587682c2ad10e95ef2674b851a3f301) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 4 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,502 → 1,424 | 37.00 → 55.83 | 55.95 | 55 | 1,961 |
| Tablet | 2,552 → 1,301 | 44.83 → 56.00 | 55.95 | 55 | 2,047 |
| Laptop | 2,799 → 1,151 | 53.83 → 56.00 | 56.00 | 55 | 1,047 |
| Desktop | 1,902 → 1,018 | 52.67 → 50.00 | 54.05 | 35 | 487 |
| Workstation | 2,092 → 1,047 | 42.67 → 42.83 | 51.95 | 22 | 271 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline

The five pre-change Lighthouse reports in `../before-lh/clock-*.json` give these rounded values. Paint and blocking times are in milliseconds. Transfer includes the page and media. These audits do not establish real scene readiness or sustained frame rate.

| Profile | FCP | LCP | TBT | Transfer bytes |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 926 | 2676 | 2628 | 4375208 |
| Tablet | 514 | 684 | 2248 | 4375218 |
| Laptop | 255 | 1431 | 916 | 4375302 |
| Desktop | 168 | 197 | 511 | 4375662 |
| Workstation | 68 | 188 | 438 | 4375195 |

## Startup

The mobile trace includes 1.63 MB of burnt warehouse HDR, 616 KB of concrete diffuse, 443 KB across Three modules and 223 KB of video. The studio waits for environment and all three floor maps before calling the factory. Test overlapping independent decode and construction in the shared loader. Preserve the warehouse reflections, original floor channels and lighting. Measure whether lossless HDR packing and early discovery help before changing the asset path.

The factory extrudes five gears including two identical 24-tooth, four-spoke profiles. Reuse that geometry within one factory call. Keep the rotors independent. This removes one triangulation and extrusion with its duplicate GPU buffers. Profile the four remaining distinct profiles before considering offline baking. Compare transfer and parse costs against runtime construction.

## Frame work

Build two static dial-mark batches with Three r188 instancing. Keep the 12 gold and 48 silver marks at their original transforms with the same box dimensions, materials and shadow flags. This reduces 60 visible mark objects to two submissions per eligible pass. Test whether the saved submissions outweigh the extra shader variant and broader culling bounds. Keep the existing renderer and avoid a new dependency. [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) · [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Verify tooth tips, bevels, spoke holes, counterbores, contact shadows and highlight motion in close views. Check the 18-second cycle, five ticks per second, reversal, elapsed time across laps and exploded bridge offsets. Compare every dial transform and gear buffer against the baseline in a CPU test.

## Local evidence

Implemented dial instancing and a per-factory gear cache. The CPU comparison against 330b3d5 matched all mesh transforms across five playback samples after rounding local matrices to Float32, including the 60 dial marks. All five gear attribute arrays matched exactly across four unique profiles. Offline baking and packing remain proposals.

Run `node tools/performance/clock.test.mjs` in a checkout with the baseline commit available. The module passed `node --check`. See the [portfolio test results](README.md) for browser coverage.

## Acceptance and rollback

Use the same device, GPU backend, viewport, DPR, camera, seed and time on the baseline and candidate. Run at least five cold navigations per profile with empty caches. Measure navigation to the first presented frame with the complete scene, final maps, lighting and working controls. Record median and p95 and separate network, decode, construction, compilation and GPU timings. Require under 500 ms for the real scene. Track warm loads separately.

After warmup, run 30 seconds per mode with orbit, zoom and stationary views. Record frame intervals, stalls, CPU and GPU timings, draw counts and transfer sizes. Require sustained 24 fps or better with a 41.67 ms p95 budget and target 60 fps at 16.67 ms on capable displays. Compare fixed-time frames at phone and desktop sizes in final, clay, wire and effects views. Inspect differences against repeat captures of the baseline. Exercise playback, pause, seek, loop, intensity, mode switches, resize and reset. Reject visible differences, shader errors or control regressions. Restore the previous scene module and refresh its import version if either visual parity or timing regresses.
