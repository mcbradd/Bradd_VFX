# Long Grass performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 2d3fc65](https://github.com/mcbradd/Bradd_VFX/commit/2d3fc65bba0ae343e4ac595e01bef32c94ae7193) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 5,436 → 3,530 | 48.83 → 55.50 | 55.60 | 55 | 5,482 |
| Tablet | 3,619 → 3,197 | 51.50 → 55.17 | 55.10 | 51 | 1,970 |
| Laptop | 2,847 → 2,633 | 54.17 → 55.33 | 54.40 | 38 | 984 |
| Desktop | 2,407 → 2,179 | 52.50 → 54.83 | 54.80 | 54 | 465 |
| Workstation | 2,475 → 2,695 | 43.83 → 54.50 | 54.30 | 43 | 195 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline at 330b3d5

The five ../before-lh/meadow-*.json reports each show about 6.09 MB transferred. Times below are milliseconds rounded from Lighthouse audits. LCP can include the preview. These runs establish neither first interactive WebGL presentation nor sustained frame rate.

| Profile | FCP | LCP | Blocking | Main thread |
| --- | ---: | ---: | ---: | ---: |
| Workstation | 100 | 252 | 745 | 1978 |
| Desktop | 174 | 306 | 1037 | 2174 |
| Laptop | 256 | 628 | 2042 | 4288 |
| Tablet | 525 | 1511 | 3483 | 6101 |
| Mobile | 931 | 2938 | 3333 | 6984 |

Mobile network timing places autumn_field.hdr at 677–1037 ms and rock_09.gltf at 1302–1434 ms. The three rock JPGs and binary then run through 1724 ms. The HDR and rock payloads total about 3.14 MB. The preview video adds 2.18 MB. Mobile attributes 4082 ms of scripting to lab.js, which does not isolate meadow construction. At 500 ms even the scene payload alone demands more than 50 Mbit/s before latency, decoding or rendering.

## Ranked changes

1. Start both independent loaders together. Allow the shared HDR preload to overlap module evaluation. Preserve scene insertion order, seeded calls, and the full asset barrier. A failed asset must still reject startup. Check the waterfall for contention with the preview and duplicate requests. [Promise.all](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)
2. Remove 524,288 temporary RGBA arrays, evaluate timber-only trigonometry only for timber, and preserve clamped bytes and all 24,000 ordered strokes. Write the 56,000 yaw-only instance transforms into their existing buffer with the r188 quaternion composition order. Skip distant terrain math inside radius six where smoothstep is zero. [Canvas pixel writes](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/putImageData) [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html)
3. Keep the current Three.js r188 WebGL stack and shared wind injection. Skip gust and flutter calculations in calm and radial weather using uniform branches. Reuse the normalized view vector for edge and transmission. The 560,000 grass triangles per solid pass plus shadows and 231,200 terrain triangles suggest vertex and overdraw pressure. Profile before pursuing further changes. Drivers may already eliminate redundant operations.
4. Future experiments only. If network dominates, test lossless offline asset packing with decoded-byte checks and measure transfer plus decode. If construction dominates, test deterministic offline buffers against the network cost. If GPU-bound, isolate wind, shadow, and fragment time with GPU queries. Evaluate conservative clump frustum rejection with independent camera and light bounds covering maximum wind displacement. Reject changes that alter draw ordering, shadow silhouettes, or wire overlap. Avoid a renderer migration.

## Acceptance and rollback

Run the numeric fixture against the original and candidate. Require identical seeded matrices, RGB buffers, soil normals, grain bytes, and ordered stroke commands. Preserve 8,000 seven-blade clumps, 17 rocks, fence, ridges, sky, fog, materials, mipmaps, anisotropy, shadows, and 18-second phase. Compare local captures at equal DPR, viewport, camera, and clock at start, midpoint, and loop seam. Exercise each weather mode and strength extreme, all diagnostic and split views, orbit, zoom, reset, pause, resize, touch, and context recovery. Inspect blade tips, ribs, backlighting and contact shadows. Check console, failed requests and preview handoff.

Across all five profiles measure at least five fresh cold navigations from navigation start through presentation of the fully lit interactive frame. Report median and p95 against the under 500 ms target. Separate warm repeats. Record actual backend and at least 30 seconds of active playback per view after warmup. Report sustained FPS, rolling one-second minima, and median and p95 intervals against 41.67 ms at 24 FPS and preferably 16.67 ms at 60 FPS. Confirm on hardware separately from emulation. Revert the affected meadow change on visual drift, control failure, or repeatable regression. Refresh the parent-managed entry version and repeat the checks.

## Implementation and local proof

Implemented changes 1–3 in studies/lab/meadow.js. The shared preload belongs to the entry page. Run `node --check studies/lab/meadow.js` and `node tools/performance/meadow.test.mjs` from the release root with 330b3d5 available. Both passed on Node 24.16.0. The fixture compares actual Three.js geometry attributes, world transforms, blade matrix and color bytes, texture inputs, ordered stroke coordinates and colors, and final random state. It also checks concurrent loader initiation and shared wind uniforms for solid, clay, wire and depth passes. The fixture substitutes loaders, a rock proxy and canvas calls. See the [portfolio test results](README.md) for browser coverage.
