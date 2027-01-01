# Flux performance specification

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

The loader and further profiling experiments remain proposals. `node --check studies/flux.js` and `node --test tools/performance/flux-monolith.test.mjs` passed. Browser shader compilation, pixel comparisons, timings and deployment remain pending.
