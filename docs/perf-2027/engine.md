# Spool up

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 2d3fc65](https://github.com/mcbradd/Bradd_VFX/commit/2d3fc65bba0ae343e4ac595e01bef32c94ae7193) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,545 → 1,553 | 34.50 → 55.50 | 53.30 | 49 | 1,915 |
| Tablet | 2,989 → 2,057 | 48.17 → 54.83 | 55.30 | 54 | 1,012 |
| Laptop | 2,198 → 1,467 | 54.67 → 55.67 | 53.75 | 36 | 509 |
| Desktop | 1,831 → 1,235 | 50.83 → 55.50 | 55.70 | 55 | 258 |
| Workstation | 1,950 → 1,129 | 43.67 → 55.83 | 55.85 | 55 | 158 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline

One Lighthouse report per profile in the audit directory before-lh/engine-*.json at 330b3d5. Values are milliseconds. Paint may include the preview and script time covers the audit window. [Lighthouse throttling](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md)

Profile | FCP | LCP | Blocking | Script evaluation and startup
---|---:|---:|---:|---:
desktop | 165 | 274 | 390 | 1145
laptop | 244 | 502 | 1076 | 2446
mobile | 921 | 2481 | 2257 | 4688
tablet | 511 | 978 | 1838 | 3576
workstation | 62 | 322 | 598 | 1463

## Plan

### Construction and rendering

Share the two swept blade geometries across four stages. Collapse adjacent titanium groups on the two mirrored stages, retaining the full tip and edge index order. Use three local instance batches for the 48 lip, 16 nose and 16 rear bolts. Preserve six-sided cylinders, material, parent motion, shadow flags and positive instance transforms. Keep the negative scale on the vane object. This should remove 77 bolt submissions and four vane submissions per complete color pass. Check actual visible counts and shadow passes separately. [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html)

Next, profile casing flange fasteners, repeated lathes and shadow updates in each mode. Consider grouping only identical opaque hardware under the same moving parent. Compare build time against extra instance buffer uploads and culling. Keep the existing r188 renderer and physical reflections. Measure shader initialization and shared workshop HDR delivery separately before changing either.

### Acceptance

Compare the expanded geometry, material assignments, world transforms, shadow flags and visible membership at fixed times across Idle, Throttle, Explode and Inspect. Check the polished guard, mirrored normals, opposing rotations, shaft extension, split seams and nose stripe. Inspect portrait framing, orbit, zoom, pause, seek, loop closure, all rendering passes and mode transitions. Revert the scene patch if hardware disappears, highlights drift, clipping changes or timing regresses.

Measure at least five cold navigations per profile from navigation start to first complete interactive frame with final lighting. Target under 500 ms. Measure sustained visible cadence across two 18-second loops, including median and p95 intervals, stalls, CPU and GPU time. Require at least 24 fps and aim for 60. Match browser, viewport, DPR, GPU and network, then repeat on actual hardware. Preserve resolution, materials, controls and reduced motion.

## Local evidence

Implemented shared blade geometry, single-material mirrored stages and three bolt batches. The test expanded instances and compared geometry bytes, material ranges, visible objects and shadow flags. Maximum world matrix element difference was below 0.000000059 after Float32 instance storage. Geometry objects fell from 299 to 220. Visible draw groups across 20 samples fell from 5,120 to 3,500 before frustum culling and extra passes.

Run `node tools/performance/workshop-scenes.test.mjs engine` from the repository root with 330b3d5 available. The test covers four modes at five time and gain pairs. See the [portfolio test results](README.md) for browser coverage. Further profiling ideas above remain proposals.
