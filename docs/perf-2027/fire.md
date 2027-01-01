# Flash Point performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 2d3fc65](https://github.com/mcbradd/Bradd_VFX/commit/2d3fc65bba0ae343e4ac595e01bef32c94ae7193) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,960 → 3,557 | 30.33 → 54.50 | 55.15 | 54 | 5,781 |
| Tablet | 3,328 → 2,191 | 46.50 → 55.67 | 55.35 | 54 | 2,085 |
| Laptop | 2,930 → 2,565 | 54.33 → 55.33 | 55.55 | 54 | 1,044 |
| Desktop | 2,235 → 1,497 | 50.83 → 56.00 | 55.95 | 55 | 484 |
| Workstation | 2,154 → 1,418 | 43.83 → 55.83 | 55.85 | 55 | 147 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline

Lighthouse 13.9.1 reports in `../before-lh/fire-*.json` cover the live study route. Times are milliseconds, rounded. Each profile has one report.

| Profile | FCP | LCP | Blocking time | Transfer bytes |
| --- | ---: | ---: | ---: | ---: |
| Desktop | 171 | 323 | 523 | 6007126 |
| Laptop | 286 | 350 | 1221 | 6007248 |
| Mobile | 936 | 2683 | 3800 | 6006936 |
| Tablet | 498 | 1285 | 2495 | 6007295 |
| Workstation | 95 | 354 | 563 | 6006971 |

Paint metrics can include the interface and preview. The reports lack a verified first interactive frame and sustained FPS. Desktop network records show 1,631,086 bytes for the HDR and 1,863,497 bytes for the floor maps. At 6 MB, even 96 Mbps leaves virtually no time for connection, decode or draw within 500 ms.

## Startup

Target under 500 ms from cold navigation to a presented, controllable full scene. Start the HDR, barrel descriptor, binary and all nine texture requests early on the fire route. Match URL, destination and CORS to avoid duplicate transfers. Check the waterfall for competing requests and compare cold medians before retaining each hint. [Preload guidance](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload)

Use the existing surface preparation API to construct the bay during downloads. Await every asset before returning, preserve seeded draw order and propagate failure. Measure construction, shader compilation, shadow generation and texture upload separately. If transfer dominates, evaluate byte-identical packed HDR and lossless JPEG entropy optimization against decoded texels. Measure decompression overhead and retain original fallbacks. Test parallel shader compilation only when traces show compilation stalls. [WebGL extension](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile)

## Frame budget

The box shader marches up to 84 samples with nine trilinear reads per fire field evaluation. The sun currently renders a 1536² map even though all casters are static. These are code observations. Profile GPU time before ranking their costs.

- Reject provably empty samples before texture reads. With gain at most 1.7, rise at most 1.212 and normalized noise in [0,1], ordinary flame tip reaches zero by normalized height 1.87. Jet and coal reach zero by 1.265 and 1.28. Use padded bounds. Preserve all original sample coordinates, jitter, depth and blending. [GLSL smoothstep](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf)
- Reject large radii after wind displacement. The ordinary edge is at most 1.115 + .029y, jet at most .56 and coal at most .11 + .086h + .15 + .34. Use radius 1.2 after height rejection. Keep the original field for gains outside the UI range.
- Cache the sun map only for consecutive full beauty draws. Invalidate on inspection, split, changed target, renderer, filter, layers, context loss or explicit refresh. Preserve point shadow updates for burner changes. [Three.js LightShadow](https://threejs.org/docs/pages/LightShadow.html)
- Skip spark matrix writes when the jet hides sparks. If draw submission dominates, evaluate instancing repeated bay geometry and coals by material with frame comparisons. Preserve transforms, normals and shadow participation.

## Acceptance and rollback

Run five cold navigations per profile with fresh caches and identical network, backend, viewport and DPR. Record median and worst presentation time and bytes. Collect three 30-second runs per variant after warmup. Require sustained 24 FPS or higher and aim for 60 FPS. Report median and p95 frame intervals against 41.67 and 16.67 ms, stalls and GPU identity. Separate software results from real hardware.

Compare same-backend fixed-clock captures pixel for pixel at 0, 2.4, 9 and 18 seconds, gains .3, 1 and 1.7, all four variants and multiple orbit angles. Check flame silhouette, blue cone, sparks, ember glow, shadow detail, floor reflections, split, clay, wire and effects. Exercise seek, pause, reduced motion, resize, context restoration, keyboard, pointer and touch. Require identical seed, controls, timing, exposure, resolution and asset failure handling. Revert each failing change independently and restore matching module URLs. Repeat the checks on the live route.

## Local implementation and evidence

The plume module now overlaps bay construction with asset loading, rejects empty fire samples, reuses the static sun shadow and skips hidden jet sparks. Preloads, packed assets, shader compilation scheduling and instancing remain separate proposals here.

Node 24 passed `node tools/performance/fire.test.mjs` and the module syntax check. The test uses the real Three.js scene with simulated assets and renderer. It checks analytic bounds, seeded texture digest, shadow refresh decisions and spark updates. The numeric test covers 3,551 heights with three gains and three rise values. See the [portfolio test results](README.md) for browser coverage.
