# Contour performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 224e220](https://github.com/mcbradd/Bradd_VFX/commit/224e220f19040ccb1f331bf8d63c3a766079c86f) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,123 → 2,225 | 57.50 → 56.50 | 56.55 | 56 | 1,980 |
| Tablet | 2,575 → 1,630 | 59.83 → 56.67 | 56.55 | 56 | 854 |
| Laptop | 1,647 → 1,709 | 60.00 → 56.50 | 56.45 | 56 | 402 |
| Desktop | 1,061 → 1,010 | 60.00 → 56.67 | 56.45 | 55 | 278 |
| Workstation | 1,262 → 1,435 | 60.00 → 56.33 | 56.40 | 56 | 108 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

The goal is a usable, fully rendered first frame within 500 ms of cold navigation and sustained playback at 24 fps or better, preferably 60 fps. Keep the original resolution, camera, animation, lighting and interaction.

## Baseline

The single Lighthouse reports in `../before-lh/contour-*.json` give these timings in milliseconds. The reports measure page paint and blocking. They do not establish scene readiness or playback cadence.

| Profile | FCP | LCP | Blocking |
| --- | ---: | ---: | ---: |
| Workstation | 174 | 209 | 262 |
| Desktop | 159 | 335 | 426 |
| Laptop | 244 | 524 | 1512 |
| Tablet | 634 | 1050 | 1736 |
| Mobile | 1030 | 1855 | 2491 |

Mobile transferred 3,663,927 bytes including 2,441,019 for the packed hand and 459,964 for its albedo. Even at 500 ms with zero latency and no computation the full payload requires 58.6 Mbit/s. The opening stone uses neither hand asset. The current player awaits all assets, subdivision workers and warm draws before enabling controls.

## Planned changes

- Reduce transient allocation during the two subdivision passes in `contour/palm.js`. Accumulate face centres and adjacent contributions in the original order with indexed loops. Preserve double precision until the existing Float32 conversion. Pack worker output directly into a typed array. Keep the original worker fallback, transfer and abort paths. [Transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)
- Reuse the stone Clay shadow while the camera moves. Its ring, basalt, light and shadow camera are fixed in this pass. Invalidate on shot, pass or light changes and preserve per-frame updates for animated poses and the moving Final light. Verify shadow draw counts and depth maps. [Three r188 shadow renderer](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgl/WebGLShadowMap.js)

## Further experiments

Prioritize a complete Stone scene, then build Palm and Paper in parallel with playback. This needs player support for pending cuts, seek and replay, plus deterministic ID registration. Measure stone-only fetch, image readback, basalt build, signet tessellation, shader links and first GPU fence independently. For the next iteration compare immutable prebuilt pore and mesh buffers against runtime generation, including transfer time. Keep the procedural fallback and exact relief pixels. Do not discard the hand transport until the live atlas transfer and seams match on every browser.

Profile palm position uploads and normals separately. Compare an indexed, allocation-free normal kernel against the vendored r188 implementation before attempting GPU deformation. Maintain Float32 accumulation order, dynamic contact shadows and the original mesh inspection pass. Keep Three and WebGL until measured evidence warrants a stack change. [Three r188 geometry](https://github.com/mrdoob/three.js/blob/r188/src/core/BufferGeometry.js)

## Acceptance and rollback

Compare five cold runs per profile against the same browser, GPU, viewport, DPR and network. Record navigation to first displayed real frame with responsive controls, plus full preparation time. Measure frame intervals for three warmed loops including cut transitions. Report median, p95, stalls, draw counts and GPU time. Target 41.67 ms or less per frame and preferably 16.67 ms. Check first, middle and last frames of each 80-frame cut, loop seam, reverse seeks, orbit extremes, split, intensity and all passes. Compare against repeat baseline noise. Inspect the moving beam, engraved gold, emerald facets, nail occlusion, finger contact and paper seating at full scale. Exercise worker failure, cancellation and recreation. Revert the changed scene and palm module with their version keys if poses differ, shadows go stale or matched timings regress.

## Implementation and evidence

The palm module now uses ordered subdivision sums and direct Float32 packing. The stone Clay pass reuses its shadow across camera motion. The test confirmed shadow invalidation on light, pass and shot changes and continued refresh for animated poses.

Run `node tools/performance/contour-forest.mjs a2ef5b7` in the release checkout. Two Node 24 runs matched the baseline geometry and sampled pose hashes at 15 frames spanning all cuts, including fractional frames and reverse seeks. The test uses real mesh data, the vendored Three core, stub images and no GPU. Contour uses the worker fallback. CPU timings varied between runs. See the [portfolio test results](README.md) for browser coverage. The further experiments remain proposals.
