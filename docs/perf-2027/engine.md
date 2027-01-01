# Spool up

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

Run `node tools/performance/workshop-scenes.test.mjs engine` from the repository root with 330b3d5 available. The test covers four modes at five time and gain pairs. Browser pixels, loading and sustained frame rate remain unverified. Further profiling ideas above remain proposals.
