# Salt Circuit performance plan

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build b6de036](https://github.com/mcbradd/Bradd_VFX/commit/b6de0364b587682c2ad10e95ef2674b851a3f301) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 4 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 11,686 → 9,165 | 59.50 → 56.50 | 49.95 | 21 | 2,247 |
| Tablet | 8,060 → 6,843 | 59.83 → 56.67 | 52.00 | 30 | 994 |
| Laptop | 6,062 → 5,300 | 60.00 → 56.83 | 55.00 | 46 | 541 |
| Desktop | 4,138 → 3,088 | 59.83 → 56.50 | 56.60 | 56 | 1,281 |
| Workstation | 3,781 → 3,292 | 60.00 → 56.67 | 56.65 | 56 | 172 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline and targets

Keep the imperative Three.js r188 WebGL 2 film at 1280 × 720 with the 24 fps edit and continuous display poses from 3b1b13b. Measure navigation to the first usable rendered 3D scene under 500 ms on an empty cache. Separately measure all six cuts ready, p95 presentation interval at most 41.67 ms, preferably 16.67 ms, plus long stalls and dropped poses through a complete play and replay. Match browser, GPU, viewport, throttling and caches. Record multiple runs. Check seeks across the cuts. An early loader paint cannot establish film readiness.

Initial live Lighthouse reports (before-lh/salt-circuit-*.json, one per preset) have 124 requests and about 22.24 MB transferred each.

| Preset | Performance | FCP ms | LCP ms | TBT ms | Interactive ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 44 | 1114 | 17128 | 22047 | 85299 |
| Tablet | 70 | 517 | 1277 | 18302 | 30843 |
| Laptop | 50 | 410 | 2878 | 12995 | 23401 |
| Desktop | 63 | 250 | 1218 | 6486 | 7485 |
| Workstation | 63 | 198 | 486 | 7150 | 8218 |

These estimates do not measure scene readiness or playback. The two GLBs account for roughly 14.90 MB and all 52 requests with /salt/ in the URL account for about 165 kB. Loading 22.24 MB in 500 ms needs roughly 356 Mbps before latency, decode, geometry or shader work. The current film waits for every shot and the player draws each cut and waits for the GPU. A faster first scene on constrained connections requires changing that dependency.

## Proposed sequence before edits

1. Move identical rover construction out of the critical path twice. Both rally shots call vehicle with the same camera base. On this machine, a Node 24.16.0 probe constructing both rigs sequentially took 422 and 342 ms, excluding rendering, with 127 meshes, 863,088 expanded vertices and 20,714,112 position and normal bytes each. This isolates duplicated work without attributing Lighthouse blocking time to a single function. Build geometry once per film. Reuse the same left and right tire shapes across axles. Retain each source index, material boundary, face order and hard edge. Offset indices when combining links. Keep each shot's transform hierarchy, suspension buffers, material uniforms and render state independent. Expect lower build cost, upload bytes and vertex work in the beauty, shadow and depth passes. [Three.js indexed geometry](https://threejs.org/docs/pages/BufferGeometry.html) and [typed attributes](https://threejs.org/docs/pages/BufferAttribute.html) support this without a new decoder.
2. Reduce linked programs. The finish routine supplies 42 distinct custom keys across both cuts. Move the exact integer pigment row into a material uniform and key only distinct GLSL branches. Test generated source against the old source after substituting the uniform. Preserve Three's own feature keys, color transforms and physical shading. [Three.js material cache keys](https://threejs.org/docs/pages/Material.html#customProgramCacheKey) and [WebGL compilation guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#compile_shaders_and_link_programs_in_parallel) explain the mechanism. Program count and wall time require browser measurement.
3. Further startup experiment requiring shared player work. Prioritize flats geometry, suit, reflection and the actual opening camera. Stream the later shots and compile with the existing parallel extension behind the opening. Gate seek and autoplay on shot readiness with cancellation, a fallback to full preparation and no clock advancement past an unready cut. Measure whether decode and compile finish by the pilot cut at 66/24 s. Reject on visible stalls or broken immediate seek. Compare lossless prepacking of the two GLBs only after measuring decode time and validating exact geometry and texels.
4. If GPU timing still exceeds the frame budget, time reflection, dust integration, depth, shadow and final draws separately. Test conservative empty-space rejection in the volume with the same integration sample locations and interpolation footprint. Preserve the WASM and JS paths. Reject changed plume pixels. Keep the current renderer, all particles, eye and facial detail, inspection passes, lens, resolution and antialiasing.

## Verification and rollback

Compare ordered triangle streams and transformed parts at rest, steering, heave, fractional and reverse-seek poses. Check material isolation, dynamic uploads, shader source and unique byte counts. In browser use tools/check-salt-rig.py and tools/performance/compare-scenes.mjs on the baseline and candidate. Inspect frame 35, 100, 125, 137, 253, 338, 339 and 446, including opposite orbit, mesh, clay, effects, IDs, split, zero and full intensity. Check locked shoreline, pilot expression, moving wheel contact, tread-driven wake, matched ground speed, pursuit framing, replay, mute, pause and sound sync. Repeat on the deployed URL. Revert the Salt module changes together and refresh versioned imports and HTML preloads if parity, cleanup, motion or readiness regresses. Keep the previous assets and unrelated player improvements.

## Implementation and local evidence

The candidate implements steps 1 and 2. It packs indexed geometry by finish, clones the immutable vehicle assembly into two independently animated shots, skips repeat suspension work for an unchanged edit time and updates the root transform before the renderer traverses the children. The assembly cache lives only through film creation. Teardown disposes shared buffers once. The 21 pigment rows are now material uniforms. The two camera-specific paint and bead branches, contact shadows, cavity shading and glass remain distinct where their shader source differs. No camera curves, animation constants, volume code, samples, audio assets or clock logic changed. Steps 3 and 4 remain proposals.

Run `node tools/performance/salt-circuit.test.mjs` from a Git checkout containing 3b1b13b using Node 24. This imports the original source tree directly from Git, exercises the new shared path, compares all ordered position and normal values at rest and on return, and checks moving links and world transforms at seven interleaved poses. It checks ownership of geometry and materials and compares all 42 generated shader pairs after substituting each numeric atlas row. Both local runs passed. Syntax checks and `git diff --check` also passed on the Salt changes.

| Metric across the two rover cuts | 3b1b13b | Candidate |
| --- | ---: | ---: |
| Meshes per cut | 127 | 127 |
| Triangles per cut | 287,696 | 287,696 |
| Unique geometry bytes including indices | 41,428,224 | 6,749,280 |
| Dynamic attribute bytes | 635,904 | 331,776 |
| Distinct finish cache keys | 42 | 12 |
| Combined rig construction in two Node runs, ms | 1194 and 673 | 282 and 160 |

Construction timings are illustrative. The baseline ran first in each process, CPU contention varied, and geometry byte counts exclude renderer bookkeeping, textures and generated wireframes. Shader keys do not measure actual GPU program counts. These CPU checks provide no live load, playback, audio or visual acceptance result. Refer to the release measurements for those gates.
