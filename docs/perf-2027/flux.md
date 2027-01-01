# Flux performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1,407 → 817 | 55.17 → 56.67 | 56.40 | 55 | 1,711 |
| Tablet | 1,308 → 706 | 54.67 → 56.33 | 56.45 | 56 | 918 |
| Laptop | 1,257 → 655 | 54.83 → 56.50 | 56.45 | 56 | 293 |
| Desktop | 1,107 → 748 | 55.00 → 56.67 | 56.55 | 56 | 234 |
| Workstation | 1,188 → 832 | 54.83 → 56.50 | 56.30 | 56 | 270 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Live baseline

The live 330b3d5 Lighthouse runs in `before-lh/flux-*.json` report first contentful paint in milliseconds. This can include a preview. The reports contain no sustained frame rate.

Mobile | Tablet | Laptop | Desktop | Workstation
---|---|---|---|---
1131 | 583 | 288 | 205 | 77

## Proposed changes

The mobile transfer was 319,637 bytes including 127,454 for the preview and 6,752 for flux.js. The initial draw links three programs in a batch. Test priority for the shader modules against preview and thumbnail traffic in the shared loader. Measure link completion and the first full resolve separately. Allocate the five glow levels only on first use at each size. Isolated mesh and wire views map every sampler to fullSize and require only the core target. Keep the original allocation sizes and both HDR and byte formats.

The final resolve takes 24 depth samples for strand shadows and four for contact coverage. At zero coverage the shadow multiplier is zero. Test the four diagonals first and skip the radial loop when coverage is at or below the smoothstep lower bound of .57. Keep the original radii, weights and accumulation order. Use explicit level zero for the conditional taps with the existing linear filter. This saves up to 24 samples per uncovered pixel. The actual gain depends on how many adjacent fragments agree. The other candidate is reusing coincident core strip edges through indexed geometry. Defer that until profiling demonstrates a vertex bottleneck.

Compare all passes including both split endpoints across resize, portrait and landscape, HDR and byte fallback. Match tap origin, wake timing, orbit, hue, filaments, dust trails, the depth fringe and all five glow levels. Check that isolated views can switch back to full without stale textures.

## Verification and rollback

Run the local numeric checks and repeat the live profile matrix with a fresh browser per trial. Use the same backend, network, CPU throttle, camera, seed, time, DPR and viewport. Compare matched captures for pixel changes and inspect every discrepancy. Require a real scene frame within 500 ms of navigation and at least 24 submitted frames in every second of the six-second playback window. Aim for 60 fps. Record median and p95 gaps, stalls, resolution, renderer, errors and context losses. Verify actual display cadence independently of draw submissions. Revert the individual scene changes on visual or timing regression, refresh the module version and repeat the checks.

[WebGL storage and shader compilation](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) · [GPU branching and profiling](https://developer.nvidia.com/gpugems/gpugems2/part-iv-general-purpose-computation-gpus-primer/chapter-35-gpu-program-optimization)

## Local implementation

Implemented lazy glow allocation and the conditional shadow loop. A mocked WebGL call trace verifies both formats, isolated views, odd and small sizes, split endpoints and switching back to the full resolve. The contact test covers 4,001 coverage values and four radial weights.

The loader and further profiling experiments remain proposals. `node --check studies/flux.js` and `node --test tools/performance/flux-monolith.test.mjs` passed. See the [portfolio test results](README.md) for browser coverage.
