# Iteration 34 · Pressure camera movement and GPU pass costs

## Diagnosis and specification

A 7.2 s local sample on the deployed 04661b6 runtime grouped GPU intervals by framebuffer and program at the normal adaptive resolution. Queries opened at a draw and closed on a framebuffer change or at the end of the callback. No disjoint or pending results remained on the six routes. These measurements omit some clears and resolves and add query overhead. Use them to choose experiments. Time the full frame separately at fixed 1920 × 1080 before accepting a change.

The Pressure light uses a 2048 × 2048 directional depth map. The camera used to invalidate that map on every orbit draw because walls can disappear as the camera crosses them. The light stays fixed. A camera change alone leaves the caster geometry and shadow projection intact. The existing rest period ends at 9.85 s when vessel sway starts. During this period moving needles and transparent covers cast no shadows.

Use a single cached Final map. Encode the four wall visibility flags plus rafters, post and instrument back after each camera cutaway. Compare this state, effect level, variant, and exact time after the rest period. Recompute for a new target, changed map dimensions, layer mask, filtering or renderer shadow manager. Respect explicit [shadow refresh requests](https://threejs.org/docs/pages/LightShadow.html) and discard cache state before the draw. Recommit only on a completed unscissored Final render. Clay, Effects, Mesh and both Split halves invalidate reuse. Preserve the existing Mesh and Effects exclusions. A [restored WebGL context](https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_lose_context/restoreContext) creates a new shadow manager.

Review challenged stale cutaways, moving shards, transients at the onset of sway, seeks across rupture, a cached map surviving a context reset and false passes from empty frames. The regression checks include contrast, actual camera matrices, caster callbacks, instance transforms, changes to position buffers, return from Mesh, the two Split passes and forced context loss.

## Results against 84e873b

At 1080p on an RTX 4090, alternate the order of two controls and one candidate at each of 120 orbit poses. A GPU query encloses frame submission. The metric below is the median of per-pose ratios against the average of the two controls. It applies to inspection, independently of load time and ordinary directed playback.

Orbit test | Samples | GPU time reduction
---|---:|---:
Moving clock before sway | 60 | 25.5%
Paused at 11 s | 30 | 16.2%
Paused at 14.2 s | 30 | 5.1%
Combined | 120 | 16.3%

The unpaired medians were 2.593 and 2.452 ms for controls and 2.211 ms for the candidate. Submission time moved from 1.4 to 1.3 ms. The normal test read 396 complete frames from each of three renderers at 1080p. All pixels matched, including recovery. Reuse avoided refreshing 210 extra frames. The original reference had identical caster signatures across every such transition. Caster callbacks fell from 32,246 to 11,078 in this test.

Capture uses multisampling. Candidate and repeat differed from the reference at 73 and 82 pixels respectively across 396 frames, peak one code. A separate three-control comparison differed at 131 and 135 pixels, also peak one. Capture checks intentionally return status 2 for any non-Mesh difference so that the raw differences receive independent review. Mesh comparisons must match exactly.

Run with Node, Playwright, Express and Chrome installed. Keep the reference checkout pinned and the output folder writable.

~~~sh
node tools/performance/pressure-shadow.mjs ../reference-84e873b . normal --restore=final
node tools/performance/pressure-shadow.mjs ../reference-84e873b . capture --restore=mesh
node tools/performance/pressure-shadow.mjs ../reference-84e873b ../reference-84e873b capture --restore=mesh
~~~

## Rejected experiments

* Pressure. Skipping dark point sources and rejecting out-of-range lights changed paired GPU cost by +0.1% and +0.8%. An [opaque sort](https://threejs.org/docs/pages/WebGLRenderer) aimed at [early depth rejection](https://developer.nvidia.com/gpugems/gpugems/part-v-performance-and-practicalities/chapter-28-graphics-pipeline-performance) cost 4.8% more and risked changing coplanar surfaces. None ship.
* Tide Pools. Full-resolution draws accounted for about 75% of the measured interval sum. Reusing the refraction image as the display would alter depth coverage, color conversion and MSAA. Sharing depth and tide samples in the existing shaders increased paired GPU time by 1.8% on 120 moving views and 1.3% on 48 paused views.
* Redline and homepage. Drawing the reflected car before the backdrop increased GPU time by 2.0%. Skipping complete road tiles above the horizon cost 3.3% more despite eliminating submissions. Both tests used 630 poses. Many skipped tiles held only the short remainder of the screen.
* Surveyor. The main camera accounted for about 79% of the opening interval sum. Skipping back-facing directional shadow filtering and the direct BRDF cost 2.0% more on full frames. Moving the sky after opaque draws saved 3.1% within the camera pass but increased total frame time by 0.1%. Both were rejected.

All six end-to-end targets remain open.
