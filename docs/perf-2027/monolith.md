# Monolith performance specification

## Live baseline

The live 330b3d5 Lighthouse runs in `before-lh/monolith-*.json` report first contentful paint in milliseconds. This can include a preview. The reports contain no sustained frame rate.

Mobile | Tablet | Laptop | Desktop | Workstation
---|---|---|---|---
1054 | 592 | 287 | 181 | 81

## Proposed changes

The mobile transfer was 357,827 bytes including 162,791 for the preview and 7,949 for monolith.js. Test prioritizing the scene, geometry and space modules ahead of secondary thumbnails. Profile field readiness and linking of the vista, relic and rain programs independently. Keep the half-resolution reflected camera and the shared field. The heavy vista fragment includes up to 76 fine and 24 coarse terrain steps per aperture ray. Investigate a separate bounded aperture draw only if a profile warrants the additional depth and compositing complexity.

Rain currently computes six vertices for each of 1,681 cells. Use four vertices per instanced strip with the same two oriented triangles and instance order. This reduces submitted rain vertices from 10,086 to 6,724 without changing rainHit or the lake clock. In haven, tree shading replaces the entire previous color before mist and shafts. Restrict the four normal samples, grove noise, river and curtain shading to non-tree hits. Retain the grass, leaves and shade inputs for both paths. These are operation counts and hypotheses about performance. Measure both cameras because divergence and compiler optimizations can affect the gain.

Compare all passes including split, low and high orbit, portrait, landscape and storm flashes. Inspect mirrored portal, keystones, needles, waterfall, lake glints, impact rings, rain streaks and pulse response at matched times. Confirm no rain in mesh and wire views.

## Verification and rollback

Run the local numeric checks and repeat the live profile matrix with a fresh browser per trial. Use the same backend, network, CPU throttle, camera, seed, time, DPR and viewport. Compare matched captures for pixel changes and inspect every discrepancy. Require a real scene frame within 500 ms of navigation and at least 24 submitted frames in every second of the six-second playback window. Aim for 60 fps. Record median and p95 gaps, stalls, resolution, renderer, errors and context losses. Verify actual display cadence independently of draw submissions. Revert the individual scene changes on visual or timing regression, refresh the module version and repeat the checks.

[WebGL storage and shader compilation](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) · [GPU branching and profiling](https://developer.nvidia.com/gpugems/gpugems2/part-iv-general-purpose-computation-gpus-primer/chapter-35-gpu-program-optimization)

## Local implementation

Implemented the rain strip and separate tree shading branch. The test checks every cell against the original triangle UVs, including the diagonal and winding. The first strip order changed the diagonal. Starting at the right edge restored the original triangles with a cyclic permutation of the first triangle.

The loader and further profiling experiments remain proposals. `node --check studies/monolith.js` and `node --test tools/performance/flux-monolith.test.mjs` passed. Browser shader compilation, pixel comparisons, timings and deployment remain pending.
