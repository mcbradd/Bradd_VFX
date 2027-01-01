# Forest Delivery performance specification

Target a usable real scene within 500 ms of cold navigation and sustained playback of at least 24 fps, preferably 60 fps. Preserve every cut, pass, control, camera, surface and weather effect at the original resolution.

## Baseline

The single Lighthouse reports in `../before-lh/forest-delivery-*.json` give these page timings in milliseconds. Neither paint nor blocking time measures the first interactive frame or sustained fps.

| Profile | FCP | LCP | Blocking |
| --- | ---: | ---: | ---: |
| Workstation | 171 | 384 | 1009 |
| Desktop | 172 | 309 | 1072 |
| Laptop | 383 | 2082 | 2972 |
| Tablet | 745 | 5901 | 5306 |
| Mobile | 1190 | 3103 | 7814 |

Mobile transferred 10,045,440 bytes. The three packed meshes account for 5,538,486 bytes. The three courier textures account for 1,554,582 bytes. The full transfer alone would need 160.7 Mbit/s in 500 ms with zero latency. The film currently awaits every cut and warms all visible maps and draws before playback.

## Planned changes

- Compute normals once after all rest edits. The hand separation in cut 180 currently computes normals before foot planting and the final normal calculation. Skip normals on the seven hidden rig sources already excluded from albedo loading. Preserve their original geometry, indices, skin, morph and marker positions. The capture loader checks that these sources stay hidden. Three r188 evaluates skinned position independently of normal data and rejects invisible nodes during rendering. [SkinnedMesh](https://github.com/mrdoob/three.js/blob/r188/src/objects/SkinnedMesh.js) [WebGLRenderer](https://github.com/mrdoob/three.js/blob/r188/src/renderers/WebGLRenderer.js)
- Precompute the snail neck UV interpolation coordinates and angular coefficients. Reuse scratch storage for the six interpolated values per vertex. Preserve the ring smoothing order, original lerp and normal calculation. Cache lip fitting row sums once for each pose and reuse static span and sine values. Verify exact Float32 output and normals on seeks and fractional frames. [Three r188 normals](https://github.com/mrdoob/three.js/blob/r188/src/core/BufferGeometry.js)

## Further experiments

Measure first-cut transfer and decoding, surface trimming, rest editing, forest dressing, texture upload, shadow rendering and shader links independently. Prioritize cut 20 and defer 90 and 180 only with explicit player support for early seeks and late failures. Keep shared grain and material identities deterministic. Compare offline baked rest edits and exact normal buffers with the runtime path. Include added transfer bytes and preserve packed data fallback. Test worker decoding with transferable buffers before considering other codecs. [Worker transfer](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)

Profile foliage overdraw, animated shadow maps, weather instance uploads and courier skinning. Test conservative spatial grouping of static foliage for culling only if GPU timing identifies an opportunity. Keep original instance order, shadow coverage and inspection visibility. Retain Three WebGL until a measured bottleneck justifies a change.

## Acceptance and rollback

Compare five cold navigations and three warmed full loops per profile under identical network, viewport, DPR, browser and GPU. Record navigation to first displayed real frame with responsive controls, total preparation, median and p95 intervals, stalls, draw counts and GPU time. Target 41.67 ms or less per frame and preferably 16.67 ms. Match first, middle and last frames of each 80-frame cut, loop seam, reverse seeks and fractional poses. Compare to repeat baseline noise. Inspect lip edges, feet, palm release, berry contacts, snail silhouette, shadows, rain and pollen. Test orbit, floor clearance, intensity, split, all passes, abort and repeated teardown. Revert capture and scene changes with their version keys if markers, surfaces, exports or matched timing regress.

## Implementation and evidence

The capture loader now skips normal generation on seven hidden sources and computes courier normals after the final rest edits. The lip and snail reuse precomputed samples. The test confirmed all seven sources stayed hidden and their position data matched.

Run `node tools/performance/contour-forest.mjs a2ef5b7` in the release checkout. Two Node 24 runs matched the baseline geometry and sampled pose hashes at 15 frames spanning all cuts, including fractional frames and reverse seeks. The test uses real mesh data, the vendored Three core, stub images and no GPU. Contour uses the worker fallback. CPU timings varied between runs. Browser visuals, real worker performance, cold readiness and sustained fps remain unverified. The further experiments remain proposals.
