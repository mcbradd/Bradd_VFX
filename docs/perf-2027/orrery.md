# Orrery performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b) · [Method and limitations](README.md#test-setup)

### Directed camera

0 of 5 profiles showed the scene in under 500 ms. 4 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 2,041 → 1,337 | 54.33 → 55.33 | 55.95 | 55 | 1,747 |
| Tablet | 1,904 → 1,073 | 55.00 → 54.17 | 41.05 | 7 | 815 |
| Laptop | 1,789 → 1,155 | 55.33 → 55.00 | 54.95 | 54 | 637 |
| Desktop | 1,421 → 1,542 | 55.17 → 55.00 | 55.00 | 54 | 329 |
| Workstation | 1,405 → 1,450 | 55.33 → 55.17 | 53.80 | 48 | 164 |

### Free camera

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 2,294 → 1,436 | 55.50 → 55.33 | 55.35 | 55 | 1,861 |
| Tablet | 1,918 → 1,555 | 55.00 → 55.83 | 55.85 | 55 | 952 |
| Laptop | 1,620 → 1,366 | 54.83 → 56.00 | 56.05 | 55 | 596 |
| Desktop | 1,381 → 1,076 | 55.00 → 56.00 | 55.75 | 55 | 181 |
| Workstation | 1,402 → 1,331 | 55.33 → 55.83 | 55.75 | 55 | 238 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

Target cold navigation to a usable real frame under 500 ms, then sustain at least 24 fps and aim for 60. Apply the [shared protocol](shared.md) to directed playback and free camera independently.

## Baseline

The five reports in ../before-lh/orrery-*.json measure page paint and blocking. They cannot locate the first usable WebGL frame or establish sustained cadence.

| Profile | FCP ms | LCP ms | Blocking ms |
| --- | ---: | ---: | ---: |
| Mobile | 1059 | 2347 | 1661 |
| Tablet | 571 | 1100 | 829 |
| Laptop | 291 | 291 | 739 |
| Desktop | 194 | 194 | 393 |
| Workstation | 87 | 87 | 217 |

Mobile transferred 353,459 bytes including 150,561 for the pass plate and 17,188 across the four Orrery modules. Prior production checks reported a 0.95968 minimum SSIM across 360 frames at 960×540 and 18.6 ms p95 callback spacing on two directed loops. Those numbers describe an earlier run, with no claim about cold startup, free camera or physical presentation.

## Proposed changes

1. In orrery-instrument.js, write turned profiles directly into typed buffers with bounded geometric growth. Preserve the double precision arithmetic order until the final vertex write. Avoid repeated array maps, spreads and conversion copies. The first draw builds 201,858 vertices and 558,240 indices synchronously. Six Node 24.16.0 calls on this checkout took 158.0, 140.8, 146.0, 142.6, 130.8 and 135.4 ms. Keep one mesh per context and lazy wire expansion. Require byte-identical buffers.
2. In orrery-observatory.js, resolve the floor, ceiling or wall before calling the matching surface shader. The current floor path evaluates wall masonry twice including the reflected wall. Avoid the unused initial wall and reuse the existing plane distances. Keep the stairs, cabinet, depth and mist unchanged. This may save four field lookups per displaced wall pixel per shutter sample. GPU savings depend on compiler and branch coherence.
3. At entry, overlap module requests and program compilation with geometry preparation if tracing still shows serial waits. Preserve the batch completion checks and context recovery. Measure before introducing worker or binary mesh delivery given the 8.7 MB uncompressed payload. Keep WebGL2 and existing GLSL. [Parallel compilation](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/) and [WebGL performance guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).
4. Profile room, instrument, corona and resolve separately. The two or four shutter samples multiply full-screen work and Split renders two complete exposures. If room dominates, test skipping overwritten material colors for Effects and Mesh while keeping depth and Effects mist. If vertices dominate, evaluate per-sample joint matrices with exact projection and support pivots. Retain complete bloom neighborhoods. Time GPU work asynchronously and discard disjoint samples. [WebGL2 timer queries](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/).

## Acceptance and rollback

Run five fresh navigations and two 15-second loops per profile, logging first real frame, median and p95 frame intervals, stalls, actual resolution and backend. Compare directed frames 0, 133, 180 and 359 through the seam, then sweep free yaw and both pitch limits at compact and portrait sizes. Include tap, travel extremes, reset, resize, seek, pause, context restoration and repeated Mesh entry. Compare Final, Clay, Effects, Mesh and Split at both endpoints and fractional edges. Exercise both sample counts and storage formats.

Require identical mesh bytes and matched pixels on the same backend. Inspect engraving, teeth, bevels, moving joints, transit, sparks, marble reflections, floor contact, depth, grain and glow. Preserve all shutter offsets, timing and controls. Repeat the 360-frame film comparison with every frame above 0.95 SSIM. Revert individual changes on mismatch, startup or cadence regression, or resource growth. Restore corresponding module versions and repack the gallery through the shared release path.

## Implementation and local checks

Implemented steps 1 and 2. Six calls to the same isolated builder took 27.4, 18.8, 12.0, 10.7, 9.8 and 9.5 ms. Median fell from 141.7 to 11.4 ms in this small Node sample. This excludes browser compilation, upload and presentation. Run `node tools/performance/orrery-mesh.mjs` to check both baseline SHA-256 hashes, every expanded wire corner, cache reuse and simulated context loss. The test and syntax checks passed. Steps 3 and 4 remain proposals. See the [portfolio test results](README.md) for browser coverage.
