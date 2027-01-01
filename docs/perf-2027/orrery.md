# Orrery performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 9d61301](https://github.com/mcbradd/Bradd_VFX/commit/9d61301a892f50bc344ffcfba61a44eb05d9b5ec) · [Method and limitations](README.md#test-setup)

### Directed camera

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 2,041 → 1,910 | 54.33 → 55.33 | 55.25 | 55 | 2,349 |
| Tablet | 1,904 → 1,546 | 55.00 → 55.33 | 55.30 | 55 | 776 |
| Laptop | 1,789 → 1,240 | 55.33 → 55.67 | 55.90 | 55 | 539 |
| Desktop | 1,421 → 1,167 | 55.17 → 56.00 | 55.65 | 55 | 356 |
| Workstation | 1,405 → 1,264 | 55.33 → 55.17 | 55.40 | 55 | 229 |

### Free camera

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 2,294 → 1,566 | 55.50 → 55.67 | 55.75 | 55 | 2,602 |
| Tablet | 1,918 → 1,575 | 55.00 → 55.67 | 55.60 | 53 | 1,437 |
| Laptop | 1,620 → 1,999 | 54.83 → 56.00 | 56.30 | 56 | 761 |
| Desktop | 1,381 → 1,117 | 55.00 → 56.67 | 56.75 | 56 | 192 |
| Workstation | 1,402 → 1,218 | 55.33 → 56.83 | 56.50 | 55 | 81 |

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

## Stained glass revision

The previous mesh measurements apply to the earlier artwork. The concurrent [9d61301 rebuild](https://github.com/mcbradd/Bradd_VFX/commit/9d61301a892f50bc344ffcfba61a44eb05d9b5ec) changed the instrument, window lighting and solar transit. It also implements the compile overlap in step 3. It starts the batch, prepares geometry and stained glass and allocates the depth map before awaiting the links. The room and light-space visibility are reused across subframes of one exposure. The moving mechanism, plasma and particles are still sampled at their own shutter positions. The shadow map is 768 pixels per side on mobile and 1,536 elsewhere. Small, unreduced desktop views use a 2 × 2 spatial resolve to preserve fine inlay.

The revised geometry has 202,682 vertices and 209,912 triangles. Recheck buffer hashes, all wire corners, unit normals, part IDs, finish IDs and context recreation with `node tools/performance/orrery-mesh.mjs`. Use `python tools/check-orrery.py $site` on the deployed build for the homepage preview, both input layouts, transit, comparison passes, seeking and playback. Both cameras appear in the table above. The measurements include the art changes and cannot isolate the effect of the compile overlap.

For the next experiment, capture the wall time in the float-format extension query separately from glass creation, mesh generation, upload and program readiness. The three post shaders depend on the chosen encoding. Issue the format-independent room, shadow and instrument links first. Test both texture formats against this revision at fixed shutter positions, including split edges, the transit and the 590,000-pixel sampling threshold. Reject any change that loses the colored shadow, shifts the transit or softens the engraved rings. Keep the paired timing test separate from readbacks.

## Solar transit revision

The performance tables above describe the earlier stained glass build. The new cage uses 14 sections with six sides per curved leaf. The full instrument now has 205,210 vertices and 214,776 triangles. The mesh check covers the updated buffers, normal lengths, vertex and index counts, expanded wireframe and context recovery.

On devices with floating-point color attachments, the hall and mechanism retain linear light through aperture sampling, shutter integration and highlight diffusion. The final transfer compresses bright colors and adds grain. The eight-bit fallback retains the earlier per-layer display curve. Reflections use an analytic room and moving annuli. They approximate the major bands and omit fine reflected ornament.

The interactive renderer uses two or four shutter samples. The film uses 16 on the floating-point path. To compare browser runs, use `python tools/performance/orrery-review.py` with a checkout path or a site URL. Each camera gets a new Chrome process. The harness records the ready class separately from a five-second sample of draw submission intervals after two seconds of warmup. It also saves directed frames for visual inspection. These timings measure CPU submissions and exclude display latency.
