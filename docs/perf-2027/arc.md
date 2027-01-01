# Breakdown performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build b6de036](https://github.com/mcbradd/Bradd_VFX/commit/b6de0364b587682c2ad10e95ef2674b851a3f301) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 4 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,018 → 1,287 | 53.50 → 55.83 | 56.05 | 55 | 1,809 |
| Tablet | 2,468 → 1,354 | 53.50 → 55.83 | 55.90 | 55 | 950 |
| Laptop | 2,251 → 1,178 | 54.17 → 56.17 | 55.80 | 55 | 446 |
| Desktop | 1,636 → 1,163 | 50.67 → 51.17 | 54.45 | 38 | 237 |
| Workstation | 1,874 → 1,035 | 43.67 → 43.17 | 52.00 | 22 | 139 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline

The five pre-change Lighthouse reports in `../before-lh/arc-*.json` give these rounded values. Paint and blocking times are in milliseconds. Transfer includes the page and media. These audits do not establish real scene readiness or sustained frame rate.

| Profile | FCP | LCP | TBT | Transfer bytes |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 940 | 2332 | 2143 | 3704333 |
| Tablet | 509 | 976 | 1374 | 3704120 |
| Laptop | 256 | 494 | 670 | 3704343 |
| Desktop | 182 | 244 | 309 | 3704321 |
| Workstation | 85 | 148 | 348 | 3704156 |

## Startup

The mobile trace includes 1.07 MB of packed foundry lighting, 616 KB of concrete diffuse, 597 KB of normals, 443 KB across Three modules and 152 KB of video. Test starting the studio requests alongside module discovery and overlapping independent work with decode. Keep the verified full-resolution environment, floor and all lights. Profile shader compilation and texture upload before changing the existing Three r188 renderer.

The two towers repeat 13 ceramic shapes and seven brass rings on each side. Test sharing geometry by dimensions during construction. Consider per-material batches if draw counts dominate. Preserve the taper, ring spacing, shadowing and contact spheres. Measure the extra shader variants before adopting instancing.

## Frame work

The existing single additive draw writes six interleaved vertices per segment and marks the entire 72,960-byte buffer dirty. The default path has at most 144 segments and the dense path reaches 304. Use four corners per segment and a fixed index buffer preserving triangle order. Mark only the active prefix for dynamic updates. This caps subsequent vertex uploads at 23,040 bytes for default paths and 48,640 bytes for dense paths. The first upload includes the full allocation and 3,648 bytes of indices. Confirm savings with a GPU trace. [Three.js BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html) · [Three.js InterleavedBuffer](https://threejs.org/docs/pages/InterleavedBuffer.html)

Retain the capsule shader, derivatives, additive blend and depth behavior. Preserve seeded branching, fractional tips, pulse, contact glow and all three moving light intensities. Check both colors, slow and dense variants, zero and maximum intensity, the 90-step wrap, and orbit along the electrode axis. Compare the expanded indexed triangles against original vertex data at fixed phases. If fill cost dominates, profile overlapping glows before experimenting with shader changes. [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

## Local evidence

Implemented indexed capsules and dynamic prefix updates. The CPU comparison against 330b3d5 matched the expanded vertex data exactly over 108 updates across four variants, nine clock samples and three intensities. The test verified active ranges, the 304-segment peak and identical sampled tint, light positions, intensities, contact opacity and scale. Tower batching and shader experiments remain proposals.

Run `node tools/performance/arc.test.mjs` in a checkout with the baseline commit available. The module passed `node --check`. See the [portfolio test results](README.md) for browser coverage.

## Acceptance and rollback

Use the same device, GPU backend, viewport, DPR, camera, seed and time on the baseline and candidate. Run at least five cold navigations per profile with empty caches. Measure navigation to the first presented frame with the complete scene, final maps, lighting and working controls. Record median and p95 and separate network, decode, construction, compilation and GPU timings. Require under 500 ms for the real scene. Track warm loads separately.

After warmup, run 30 seconds per mode with orbit, zoom and stationary views. Record frame intervals, stalls, CPU and GPU timings, draw counts and transfer sizes. Require sustained 24 fps or better with a 41.67 ms p95 budget and target 60 fps at 16.67 ms on capable displays. Compare fixed-time frames at phone and desktop sizes in final, clay, wire and effects views. Inspect differences against repeat captures of the baseline. Exercise playback, pause, seek, loop, intensity, mode switches, resize and reset. Reject visible differences, shader errors or control regressions. Restore the previous scene module and refresh its import version if either visual parity or timing regresses.
