# Ashfall performance plan

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 2d3fc65](https://github.com/mcbradd/Bradd_VFX/commit/2d3fc65bba0ae343e4ac595e01bef32c94ae7193) · [Method and limitations](README.md#test-setup)

### Directed camera

0 of 5 profiles showed the scene in under 500 ms. 0 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 4,786 → 4,328 | 23.00 → 22.33 | 23.50 | 14 | 13,958 |
| Tablet | 4,510 → 5,117 | 23.00 → 22.50 | 23.50 | 15 | 5,169 |
| Laptop | 4,138 → 4,491 | 23.00 → 22.33 | 23.50 | 14 | 2,913 |
| Desktop | 3,770 → 4,392 | 23.00 → 22.00 | 23.40 | 12 | 1,833 |
| Workstation | 3,910 → 3,746 | 23.17 → 22.33 | 23.50 | 13 | 403 |

### Free camera

0 of 5 profiles showed the scene in under 500 ms. 2 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 4,897 → 4,817 | 54.17 → 24.00 | 23.95 | 23 | 23,736 |
| Tablet | 4,470 → 5,709 | 54.17 → 24.00 | 24.00 | 24 | 14,654 |
| Laptop | 4,198 → 5,478 | 54.00 → 24.00 | 24.00 | 24 | 294 |
| Desktop | 3,804 → 4,549 | 53.17 → 24.00 | 24.05 | 23 | 203 |
| Workstation | 3,606 → 4,572 | 53.00 → 24.00 | 24.00 | 23 | 80 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Implementation evidence

The gallery now skips identical integer free-camera exposures after checking pass, camera angles, tap age, intensity, steering, amount, split and buffer size. A selection or resize invalidates reuse. This can reduce repeated submissions without reducing the 24 Hz source cadence. Compare unique exposures, since the prior free view could submit the same pose several times.

The terrain changes in studies/ashfall.js and studies/ashfall/{mesh-jobs,mesh-worker,valley,ground}.js queue ground construction alongside the existing habitat and hatch jobs. The worker transfers the geology texture, indexed geometry, instances and seating data. The original generator runs locally if the worker fails or times out. The main thread still owns WebGL uploads and checks the context before committing terrain. No additional worker or asset request is required beyond the existing ground module.

The radial mesh now writes directly into its final buffers and evaluates each bearing once per sector. The lava generator restricts each patch to a conservative rotated rectangle. The original radius cutoff is 1.22 and the two lateral waves together can shift the coordinate by at most .225. The padded bounds of 1.45 laterally and 1.23 longitudinally retain every potentially contributing cell. The shader and draw order are unchanged.

Run `node tools/performance/ashfall-ground.mjs 330b3d5` from the Pages checkout. Six alternating Node 24.16.0 pairs using a mock GL upload sink gave median local generation and upload-call time of 280.45 → 241.50 ms. Four of six pairs improved. The 17 typed arrays matched byte for byte across all 7,096,056 bytes, including worker transfer and local fallback. Combined SHA-256 was `21041af5919fb239038b9ce7542b28c6f2327bae424016f6994ae291b4ae3ef5`. The context-loss test rejected stale uploads. The timing excludes real GPU uploads and worker scheduling. Run the browser matrix with an additional worker-disabled trial and a delayed hatch request to check contention and recovery.

The shader checkpoint and culling ideas below remain proposals. The CPU test does not establish startup or playback acceptance. Record cold presentation, inspection latency, sustained exposure rate and matched frames against the shared matrix before adopting the changes.

## Baseline and acceptance

The five cold Lighthouse reports in the refreshed baseline measure the opening page. The film and interactive renderer need separate tests. Values below are rounded milliseconds and decimal MB. LCP can be the poster. Neither LCP nor the ready class proves a scene exposure reached the screen.

| Profile | FCP | LCP | Blocking | MB |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 1261 | 10801 | 6160 | 17.81 |
| Tablet | 672 | 5609 | 4178 | 17.81 |
| Laptop | 306 | 595 | 2912 | 16.09 |
| Desktop | 212 | 892 | 1236 | 16.09 |
| Workstation | 103 | 123 | 1157 | 16.09 |

Measure navigation to first presented film frame and first complete interactive frame independently. For inspection measure input to first requested pass or camera result. Require cold results below 500 ms and sustained 24 distinct exposures per second through the whole take. Target 60 Hz for continuous free-camera response and transport. The authored film runs at 24 Hz over 361 frames. Count repeated frames separately. Report misses per profile. There is no current evidence of meeting these targets.

## Cold opening

**Phone and tablet.** The [concurrent release](https://github.com/mcbradd/Bradd_VFX/commit/da54e84dc0fa504598a18ebf81b529eff9562deb) starts WebGL on handhelds and shows a disposable silent preview while the scene builds. The earlier native film measurement no longer describes the product. The table above uses that revision. The release matrix refreshes handhelds again after 7915594 stabilized the display surface during rotation. Count the WebGL canvas only once studio.ready has replaced the loading preview. Preserve the incoming clock, camera, controls, audio and the independent worker for suit and valley data. Verify preview failure and reduced motion still deliver the interactive frame.

**Directed and free cameras.** Both use the live stage. The transport can update between integer frames. Reuse an exposure only while all its visual inputs match, including tap age, shot mode, pass, energy, yaw, pitch, amount, steering, split and canvas size. Invalidate on camera or scene change, resize, context restore and paused edits. Reuse the same spall and caldera modules under their different import revisions. Validate that the preload manifest and runtime each request one copy. Keep the independent download and native audio controls.

**Interactive critical path.** studies/ashfall.js joins tracking, meshes, valley, vent, performer, hatch, meteor and air while the final composite links in parallel. Trace module evaluation, worker jobs, GPU linking, uploads and each join separately. operator.maps alone transfers 8.04 MB. ash.wind and weather.wind add 2.87 MB. Even those three inputs require about 175 Mbps to arrive within 500 ms at zero latency. Measure cold WebGL separately and retain this lower bound for the current representation.

Test a generated Ashfall entry bundle with stable asset and worker URLs, retaining the module sources. Compare request depth, parse blocking and peak heap. Profile ground.js procedural mesh construction and move proven expensive pure geometry jobs to the existing mesh worker with transferable buffers. Preserve seeded generation order, exact typed arrays, VAO layout and upload order. Start these jobs before synchronous shader setup. Check cancellation and lost-context cleanup. Reject extra worker contention or a slower first frame. Reuse the existing packed suit, hash verification and GLB fallback.

## Frame cost

**First candidate** measures the fines draw in studies/ashfall/air.js. Fine mode submits 1,400,000 valley grains and 594,432 tracers per exposure. Coarse mode submits 36,000 and 21,600 respectively. studies/ashfall/drift.js replays valley motion from zero and tracers from birth. At frame 360 the fine loop ceilings are 20 and 224 steps respectively. Early exits reduce actual work. Measure rather than assuming this dominates.

Test a rolling checkpoint in the existing POINTS draw. Add optional transform feedback varyings before linking in runtime.js. Capture two interleaved vec4 values per ID for position, velocity, accumulated spin and completed step count. Reserve distinct sentinel values for unborn and permanently terminated grains. Initialize every early return. Preserve random state, original vertex IDs, emission lookup, collision order and shared gust depth. Keep the normal raster pass active. Use two alternating buffers and dedicated VAOs, with no CPU readback. This costs about 128 MB of additional fine buffers and 3.7 MB coarse. Trial tracers alone first at about 38 MB fine. [WebGL 2 specification](https://registry.khronos.org/webgl/specs/latest/2.0/) · [Transform feedback varyings](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/transformFeedbackVaryings)

Save only the last completed integration step before a fractional tail. Recompute that tail at the next exposure using the original birth, tick and step arithmetic. Never advance from a partial step or include the final display spin in the cache. A collision during a partial step must not permanently kill the grain. Preserve original seeds and recompute camera projection, reflectance and pass shading every draw. Invalidate on rewind, loop, wind change, changed inputs or sources, resize if storage changes, tier switch and context restoration. Keep the original shader for cold entry, unsupported devices and failed allocations. Test lazy allocation after startup and account for the first activation stall. Restore all feedback bindings and VAO state before chips and resolve. Reject any float-rounding drift, stalls or memory pressure.

**Second candidate** measures ground.js instanced draws. Generate conservative per-batch bounds from exact geometry and instance transforms, including shader displacement. Reject entire batches only when every vertex is outside the same clip plane with a numerical margin. Keep ordering and disable rejection for uncertain bounds. Compare CPU overhead against saved GPU work. Measure caldera, ground, smoke, suit and shadow, hatch, fog, powder, fines, chips, mip generation and resolve separately in sampled runs. Preserve full output resolution and all existing sampling. [Disjoint GPU timers](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query)

## Prior evidence and release gates

[Gallery trials](../perf-gallery.md) rejected suit preloads after 226 → 232 ms locally on older artwork. [Iteration 45](../perf-iteration45.md) found zero JPEG Huffman savings and negligible startup improvement from speculative bitmap decode with triple the median peak completed bitmaps. [Iteration 31](../perf-iteration31.md) documents wire parity and GLB recovery. [Closeout](../perf-closeout.md) reports 1,723 matched sampled views. Retain existing plume shortcuts, hatch shader queue and pose shadow cache. Repeat measurements on current artwork.

Use alternating baseline and candidate runs with at least ten cold launches per profile, identical network and CPU settings, fresh storage and recorded GPU backend. Separate driver-cold and warmed trials. Record median and p95 startup, presented frame intervals, dropped exposures, long tasks, bytes and peak resources. Measure uninterrupted whole loops and continuous orbit separately. Exclude readback from timed runs and discard disjoint samples. Use real phone and tablet hardware alongside emulation. Compare native metadata and decoded frames, audio onset, glove release, impact and loop sync. Test muted persistence, blocked autoplay, pause, seek, replay, hidden tabs, slow media, missing assets, context loss and rapid scene switching.

Extend tools/performance/ashfall-plumes.mjs with ordered and shuffled checkpoint sequences. Compare full RGBA and intermediate fines, ash fronts, chips and depth at matched DPR, camera, clock and backend. Cover all 361 frames, all passes, odd sizes, portrait, coarse and fine, extreme winds, split edges, free launches and backward seeks. Include frames 111–127, 181, 203, 232 and 360 → 0. Preserve suit contact, silhouette, visor, ash density, tracer motion and occlusion. Run the operator pack check, check-wire.mjs, check-take.mjs and check-ashfall-audio.py. Verify the separate suit.html inspector and fallback assets.

Keep each trial independently reversible. Restore original route, shader and asset versions on any mismatch or slower cold or sustained result. Refresh affected import versions, run python tools/pack-gallery.py and its --check mode. Publish accepted changes through Pages main and repeat live measurements on the exact deployed revision. Verify direct entry, gallery navigation and inspection on every profile.

## Rolling ash and touch

The release integrates [fbebf7f](https://github.com/mcbradd/Bradd_VFX/commit/fbebf7fda6cf24919989dc7755426215c8a3dc59). The gallery tracks the clock for the new touch gesture independently of the film frame, so a gust can evolve while the film is held. The revised test requires the erosion volume once. The unchanged reference and optimized renderer matched all 89 plume and composite samples, including abrupt changes in pose, and the seven gallery checks. The handheld test observed 361 exposures, checked rotation, early seek, reduced motion, failure of the preview and verified that the paused bank moved and settled back to its original image. These checks retain the rolling fronts and original art direction. They do not certify phone GPU performance.

## Contact and lighting integration

The [terrain contacts](../ashfall-contact.md) and the later lighting pass changed the art after the reference tests. The worker and renderer now request the same version of the terrain generator. The gallery check guards that shared URL. Keep the first exposed frame and late-start gaps in the cold playback results. A warm-loop cadence comparison can diagnose the startup gap, but it cannot replace the cold measurements.

## First frame stall

On the b2a426a reference served locally, a Desktop launch had a 614 ms gap between animation callbacks at 3.49 seconds. A muted run had a 593 ms gap, and the Mobile profile had a 616 ms gap as the clock advanced. Muting alone did not clear the interruption.

In separate diagnostic runs, forcing a synchronous readback around changes of program stalled for about 435 ms near the hatch casing, 83 ms near the habitat and 105 ms near the fittings. These waits can include queued work. They cannot assign the cost to a single shader. The parallel program completion test had already passed. Timing the full loop without any readbacks remains necessary.

Three weathering variants computed the same lattice in loops over planes, rows or corners. In individual cold Desktop trials the wait around the casing stayed between 429 and 443 ms. The final fence arrived at 5.13, 5.08 and 5.66 seconds, against 4.40 seconds for the control. None shipped. Next, separate backend pipeline creation from geometry and texture transfers using a GPU trace. Reject a change that shifts the interruption into scene startup. Compare all 361 exposures, contact, audio sync and the free camera before publication.
