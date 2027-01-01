# Ashfall performance plan

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 1d1e10c](https://github.com/mcbradd/Bradd_VFX/commit/1d1e10cc2c6b9e2d462d25c85b9615036ca15db6) · [Build e778b40](https://github.com/mcbradd/Bradd_VFX/commit/e778b4025d939fc031c5f37e305a326eb1bac8be) · [Method and limitations](README.md#test-setup)

### Directed camera

0 of 5 profiles showed the scene in under 500 ms. 0 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 4,786 → 17,357 | 23.00 → 23.67 | 23.60 | 18 | 12,615 |
| Tablet | 4,510 → 18,660 | 23.00 → 24.00 | 23.95 | 23 | 4,396 |
| Laptop | 4,138 → 12,008 | 23.00 → 23.83 | 23.95 | 23 | 898 |
| Desktop | 3,770 → 6,980 | 23.00 → 24.17 | 24.00 | 23 | 1,495 |
| Workstation | 3,910 → 15,645 | 23.17 → 23.83 | 24.00 | 23 | 451 |

### Free camera

0 of 5 profiles showed the scene in under 500 ms. 3 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 4,897 → 12,062 | 54.17 → 24.00 | 23.90 | 22 | 32,797 |
| Tablet | 4,470 → 24,823 | 54.17 → 24.00 | 24.00 | 24 | 14,216 |
| Laptop | 4,198 → 20,765 | 54.00 → 24.00 | 24.00 | 24 | 302 |
| Desktop | 3,804 → 19,863 | 53.17 → 24.17 | 24.05 | 23 | 204 |
| Workstation | 3,606 → 19,174 | 53.00 → 24.17 | 24.05 | 24 | 903 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Implementation evidence

Before the [camera update](#hatch-shaders-and-camera-motion), the gallery skipped identical integer free-camera exposures after checking pass, camera angles, tap age, intensity, steering, amount, split and buffer size. A selection or resize invalidates reuse. This can reduce repeated submissions without reducing the 24 Hz source cadence. Compare unique exposures, since the prior free view could submit the same pose several times.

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

**Correction to the trace.** The earlier serial probe took a synchronous readback after the first draw of each new program and assigned the wait to its predecessor. The earlier 435 ms attribution to the casing was wrong. A follow-up on the local 00e79f1 renderer synchronized before and after each draw with a readable target. The largest observed waits were 496 ms at the dual-output atmosphere pass, 108 ms at the casing and 89 ms at the fittings. Depth-only passes had no color readback. These are serialized diagnostic waits and include driver work. They do not measure shader execution in isolation. The three earlier weathering rewrites were discarded.

### Implementation

1. Submit the casing and atmosphere links early. Start the volume requests before checking contact framebuffers. Keep their original completeness checks at the link barrier.
2. As each of the three programs becomes available, submit one triangle with the real vertex layout to a one-texel framebuffer. Use two color outputs for the atmosphere. The viewport misses the target. The draw cannot contribute a frame, advance time or change the scene. Restore GL state and delete scratch resources immediately. Yield on a fence before the next synchronous query. An unresponsive fence has a 1.5 s deadline. Without parallel shader compilation skip preparation entirely.
3. Generate the meteor turbulence field in the existing mesh worker. Dispatch the column link immediately. In the original Mobile trace 1,454 ms elapsed between the meteor and column links, including CPU work. With the worker, the same gap in a new Mobile trace was 22 ms. That is an interval between two link calls. It excludes the worker's concurrent work. Reuse each lattice cell's eight corners and directly sample the last octave. Keep the original random stream, interpolation order and float32 rounding. Transfer the result, or run the identical generator locally if the worker is missing, fails or returns the wrong shape.

The complete 64³ RGBA8 texture matched the previous generator in all six alternating Node pairs. Both produced 1,048,576 bytes with SHA-256 `bfc998ef424015c23984ffcafec88c25e14c993b0d41729d977d83b8acbc1731`. One run gave medians of 525 and 148 ms for generation alone. A separate earlier run gave 288 and 100 ms. CPU load varied. These figures exclude worker dispatch, rendering and downloads.

### Alternating cold launches

Each entry is a median in four pairs of fresh Chrome processes, alternating launch order, on local compressed HTTP with the matrix CPU and viewport settings. The control used the [3341a46 scene](https://github.com/mcbradd/Bradd_VFX/commit/3341a4639a71890341cbaa4e8b5ca35a45ed34b1). Both versions used the same portfolio navigation. The 24th submission is included to reveal a delay moved ahead of playback. The longest interval includes the first draw through the end of the three-second probe. Blocking sums time beyond 50 ms per long task before the first visible draw. It differs from the Lighthouse metric. Opening count uses the first one-second window beginning 250 ms after that draw.

| Profile | First draw, ms | 24th submission, ms | Longest gap, ms | Blocking, ms | Opening count |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 10,848 → 9,166.5 | 13,123 → 10,152 | 1,280 → 91 | 3,624.5 → 1,541.5 | 0.5 → 24 |
| Desktop | 7,934 → 8,710 | 10,043 → 9,792 | 1,204 → 162 | 1,208 → 1,422 | 2 → 24 |

On Mobile the first and 24th draws both arrived earlier in three of four pairs. The longest interval shrank in all four. The candidate minima in frames per second were 24, 24, 23, 24.

On Desktop the first and 24th draws both arrived earlier in two of four pairs. The longest interval shrank in all four. The candidate minima in frames per second were 24, 24, 24, 24.

Desktop’s median first draw took 776 ms longer in these local pairs. The median time to 24 submissions fell 251 ms. Neither camera opened faster in the median live retest. The clearest improvement was the elimination of the long interruption in the opening second of the directed take. These short trials diagnose the opening on a shared host. Use the public table above for the full 20-second samples. Neither set certifies a phone GPU or physical display cadence.

### Verification

Compared with the previous renderer, 451 fine positions matched at 1920 × 1080, including all 361 directed exposures, the loop seam and the extra orbit, tap, pass and wind tests. The portrait coarse profile and the odd-sized run with parallel compilation disabled each matched at another 89 positions. The checks compare every composite and each applicable plume checkpoint. The stock renderer also matched its repeat. The test checks for unexpected visible startup draws, framebuffer layouts and GL errors. Reading back these images is separate from the timing runs.

The handheld probe saw all 361 exposures. Touch stirring and settling, early seek, rotation, preview failure, reduced motion, terrain and suit contacts, camera clearance, the suit inspector, audio comparison and transport passed. The lifecycle probe lost and restored the context during startup, selected Flux during preparation and returned to Ashfall, and blocked the mesh worker. All three paths produced a usable scene.

Run the following from the candidate checkout with a separate checkout of 3341a46 at `../before`. Supply a served Pages root for the recovery probe.

```powershell
node tools/performance/ashfall-turbulence.mjs
node tools/performance/ashfall-plumes.mjs ../before . --short --cycle --reverse
node tools/performance/ashfall-plumes.mjs ../before . --short --coarse --portrait
node tools/performance/ashfall-plumes.mjs ../before . --short --serial --odd
node tools/performance/ashfall-recovery.mjs $site
```

If recovery changes or any comparison diverges on a second GPU, disable the three first-use registrations independently of the meteor worker. The generator and worker are reversible together with their import versions. Repack the gallery and rerun the same comparisons after either change.

## Gusts and contact

The [art revision](https://github.com/mcbradd/Bradd_VFX/commit/7c0d3f0329971ed14dd8d29d84be1a03fa10f8e7) bends gusts around the suit and breaks them against the hatch. The results on 1d1e10c included this work. That release provides the free-camera data above and the earlier directed comparison below. The earlier 451-position comparison used the earlier artwork. No equivalence claim spans the art change. The context-loss, camera-switch and unavailable-worker checks exercise the same three first-use registrations. Recovery verified a second upload and reuse of the renderer after restoration.

| Camera | Median first draw, ms | Median second submission, ms | First second, frames | Profiles sustaining 24 fps |
| --- | ---: | ---: | ---: | ---: |
| Directed | 5,370 → 7,124 | 5,509 → 7,145 | 18–24 | 4 → 1 |
| Free | 7,178 → 19,863 | 7,183 → 19,898 | 24–25 | 1 → 3 |

Arrows compare the 00f16f9 matrix with the 1d1e10c retest. The first-second column spans the five new profiles. The directed Mobile browser received the last suit map byte at 1,143 ms and submitted the first visible scene at 7,124 ms. Of the intervening 5,981 ms, 2,265 ms overlapped main-thread tasks longer than 50 ms. This includes the first 50 ms of each task and excludes time outside that interval. The trace does not attribute the remainder to any single component. Measure mesh and texture joins, GL program completion and first use separately before choosing another shader or transfer change. Keep the new contact, air and collision passes in the visual reference.

CPU utilization on the shared host reached 100% during the free-camera batch, with other Python and browser processes active. The free Tablet trial fetched the suit maps by 978 ms and took 24,823 ms to show the scene. Only 2,784 ms of the startup interval overlapped long main-thread tasks. The measured time includes the entire delay. Repeat this launch with exclusive use of the CPU and GPU to separate host contention from renderer changes.

In the directed take, 516 ms passed from the first visible frame to the next submission on Laptop. The gap on Workstation was 467 ms. Their opening one-second samples had 18 and 19 submissions. Neither trace recorded a main-thread task over 50 ms during that interval. Review the browser and GPU timing around the first two frames before attributing the gap to JavaScript.

### First two submissions

On the directed Laptop launch on 1d1e10c the audio packet started at 5,834 ms and finished at 6,238 ms. The two visible submissions were at 5,871 and 6,387 ms. On Workstation the packet ran from 9,716 to 10,061 ms, with submissions at 9,737 and 10,204 ms. The player intentionally holds the opening while it waits up to 600 ms for the opening cue after automatic audio resume. On the two handheld profiles the same request started during setup.

Two additional local traces each on Laptop and Workstation recorded continuing animation callbacks with no new display draw. Laptop gaps were 164 and 167 ms. Workstation gaps were 125 and 169 ms. The local free Tablet first draw varied from 6,015 to 11,013 ms. Instrumentation, local transfer and machine load differ from production.

Test preparing the same verified packet during setup on direct Ashfall entry. Keep playback, decoding, autoplay permission and the clock in the existing player. Do not start sound before the shot. Skip muted, reduced-motion, data-saving, free-camera, breakdown and handheld entries. A scene change, cancelled opening or failed renderer must release the pending work. Test a delayed, damaged and missing packet, blocked autoplay, cue alignment, retry, context loss and navigation. Use a fresh Chrome process for each side and keep the first, second and 24th submissions, the entire first second and cold start in the comparison. Revert if this delays the first frame, changes visuals or breaks sound.

On 1d1e10c the 30 changed site files since 00f16f9 matched the public bytes. All seven fixed Ashfall poses and all seven Borrowing Time views matched the local output exactly. The handheld check reached 361 distinct Ashfall exposures and passed early seek, touch, preview failure, replay and reduced motion.

## Preparing the opening cue

A desktop opening can still be waiting for the first sound after the opening frame is ready. Let the pressure suit, wind fields, meshes and other visual resources arrive first. Once Ashfall submits the remaining shader links, it tells the active player to prepare the verified audio bytes. The renderer continues without waiting. Only the player can resume the audio context, decode the final buffer or start the shot. The first cue, mute preference, original soundtrack, retry path, 600 ms hold limit and shot clock stay intact. No shader, camera, mesh, color, resolution or exposure changes.

A stale selection cannot start this work. Closing the shot or losing the renderer cancels a pending packet. The player skips preparation for a free camera, a loading preview on a handheld, reduced motion, muted playback, data saving, the effect gallery and native Apple mobile audio. The cost on an eligible visit is an earlier request for a 1.12 MB file, even when the browser later blocks autoplay. If the visitor leaves before the first frame, some of those bytes can go unused.

### Alternating request tests

Each trial used a fresh Chrome process, the matrix viewport and CPU profile, and compressed local HTTP. The control was the [b8a032a player](https://github.com/mcbradd/Bradd_VFX/commit/b8a032a846908e3016088d517a0635290ff7375c). Tests alternated which version launched first. Time columns show medians. The last column counts launches with at least 24 submissions in both of the first two measured seconds. Those windows begin 250 ms after first draw. All 48 launches on the faster connection began audio at sample zero.

In the first 12 pairs the player requested audio as soon as scene setup started. The gap to the next submission fell from 298 to 118 ms across profiles. But the first draw came later in three of four Laptop pairs. To avoid competing with the visuals, the second experiment started the request after the scene assets arrived. Both batches used 85 ms latency and 102.4 Mbit/s downstream.

| Profile | First draw, ms | Gap to second submission, ms | Second submission, ms | 24th submission, ms | Sustaining 24 for two seconds |
| --- | ---: | ---: | ---: | ---: | ---: |
| Laptop | 5,784 → 5,492 | 297 → 110 | 6,079 → 5,600 | 6,998 → 6,527 | 0 → 4 |
| Desktop | 5,444 → 5,204 | 300 → 118 | 5,746 → 5,323 | 6,664 → 6,245 | 0 → 3 |
| Workstation | 5,536 → 5,756 | 290 → 115 | 5,824 → 5,875 | 6,744 → 6,799 | 0 → 1 |
| All 12 pairs | 5,591 → 5,449 | 297 → 116 | 5,884 → 5,564 | 6,803 → 6,488 | 0 → 8 |

The gap was shorter in 12 of 12 pairs. First draw improved in 6 and the paired median change was +12 ms. The median within-pair change to the 24th submission was -168 ms. These data support a shorter opening hold. The change in cold start was inconsistent. The Workstation median first draw was slower.

Two further Laptop pairs used 40 ms latency and 10.24 Mbit/s. Median first draw was 15,199 → 15,254 ms. The median gap to the next submission was 641 → 129 ms. The two control launches submitted 14 and 13 frames in the opening second. They joined the audio around 0.34 seconds into the shot. With the revised order those counts rose to 25 and 24. Both began audio from sample zero. The longer transfer still limits the start of the film. Do not extrapolate these samples to physical hardware.

The [opening transport probe](../../tools/performance/ashfall-opening.mjs) holds a substitute stage at the asset boundary and tests the real player and decoder. It covers 13 cases including blocked autoplay, muted or reduced-motion entry, a stalled response, corrupt and missing packets, an interrupted request, free view, navigation, closing the shot and renderer failure. Real-scene checks use the separate [player](../../tools/ashfall/player.py), [handheld](../../tools/ashfall/mobile.py) and [recovery](../../tools/performance/ashfall-recovery.mjs) tests. To roll back the scheduling change remove the asset callback and early request together, restore the previous version links and repack the gallery. Keep the independent gust and contact work.

### Published comparison

[Earlier measurements](https://github.com/mcbradd/Bradd_VFX/blob/b8a032a/docs/perf-2027/ashfall.md) on 1d1e10c and new samples on [e778b40](https://github.com/mcbradd/Bradd_VFX/commit/e778b4025d939fc031c5f37e305a326eb1bac8be) used the same network method, CPU multipliers and display sizes. The last column gives the new packet request and response times relative to navigation. First draw through second submission measures the opening pause. A second submission can still show the same exposure.

| Profile | First draw, ms | Gap to second submission, ms | First 1 s, frames | Lowest 1 s, frames | Packet start–end, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 7,124 → 17,357 | 21 → 37 | 23 → 24 | 23 → 18 | 607–768 |
| Tablet | 7,868 → 18,660 | 38 → 34 | 24 → 24 | 23 → 23 | 1,058–1,410 |
| Laptop | 5,871 → 12,008 | 516 → 124 | 18 → 23 | 18 → 23 | 2,621–2,772 |
| Desktop | 5,510 → 6,980 | 187 → 109 | 24 → 25 | 24 → 23 | 1,929–1,964 |
| Workstation | 9,737 → 15,645 | 467 → 150 | 19 → 23 | 19 → 23 | 2,166–2,216 |

All three desktop profiles received the whole packet before first draw. The longest gap of those three openings fell from 516 to 150 ms. The first-second counts improved on Laptop and Workstation. The lowest second on those two profiles rose to 23. Desktop later reached 23 in seconds 8, 10, 12 and 20. Mobile fell to 18 in second 7. No directed run sustained the floor. All five starts were slower than the previous five. CPU utilization reached 100% on the shared host near the transition to Lighthouse. These observations include all startup work and scheduling delays.

The handheld branch keeps its existing preview and sound handoff. Differences on Mobile and Tablet include ordinary run variation. The local controlled launches isolate the request ordering more closely. Real device performance and speaker output remain unverified.

### Full loop and sound checks

**Both standard live Laptop checks timed out.** The player test waited 15 seconds for the directed renderer to become ready. On the first timeout the screenshot still showed the loading plate and Retry 3D. A second launch with the original limit also failed. These failures remain open.

Between those attempts, a diagnostic run allowed 60 seconds for the initial ready selector. It saw readiness at 12,918 ms. The full wrap-to-wrap sample contained all 361 exposure numbers in 15.049 seconds, or 23.988 unique exposures per second. The local run measured 24.000. Both started the 481,333-sample looping buffer at zero and resumed at 181/24 seconds after seeking. This checks Web Audio scheduling and the gallery slider. Speaker output and physical scanout were outside the test. These separate trials do not replace the 20-second performance samples or change the 500 ms requirement.

The live handheld test observed all 361 exposures. It reached the loading preview at 15.33 seconds and the first WebGL points at 19.88 seconds. Touch, early seek, replay, reduced motion and recovery after a failed preview passed. All seven sampled desktop poses matched between the old and new local renderer and again between the local and published build. The context-loss, scene-switch, blocked-worker, homepage and direct Redline tests passed.

## Hatch shaders and camera motion

**Later build · January 1, 2027.** [0b27c95](https://github.com/mcbradd/Bradd_VFX/commit/0b27c957d8d2f3acbb7e1f7befbd948179dc25c2) came after the rolling Lighthouse table at the top. The two comparisons below measured cold local launches of the directed route. Neither replaces the public Lighthouse samples or the 20-second playback rows. The first comparison used the older artwork. The second kept the new ash effects.

### What changed

On a cold Desktop trace of [a180a17](https://github.com/mcbradd/Bradd_VFX/commit/a180a17), the atmosphere program was ready by 2,311 ms, the lit ground by 3,750 ms and the hatch by 4,967 ms. First visible draw took 5,141 ms. On Mobile, the hatch was ready by 5,910 ms and first draw took 6,112 ms. The parallel compilation extension records an upper bound on completion. The intervals overlap.

The [hatch shader](../../studies/ashfall/hatch.js) now compiles two versions with a constant choice between solid and glazing. The compiler can remove unused branches. Keep the original vertex shader and the order of all 18,166 triangles. Draw the solid casing, pane materials 1, 2, 5 and 6, then the remaining solids. Supply age, clast, hand contacts and the fracture texture to each program. Packed geometry uses 16-bit index offsets in bytes. The fallback uses vertex offsets. This costs one extra program and two extra draws. The later [drift artwork](https://github.com/mcbradd/Bradd_VFX/commit/2befe88) keeps its two powder grids in their original position after those draws. Both use the solid shader.

The two-version prototype reached its first Desktop draw at 3,167 ms. The pane and terrain were both ready by 3,004 ms. Splitting the hatch three ways took 3,613 ms on Desktop. Splitting the ground as well took 3,531 or 3,984 ms. These single traces guided selection. Only the trials below used repeated launches without shader polling.

The [camera path](../../studies/ashfall/stage-space.js) samples a cubic dolly, pivot and eased moves between existing 24 Hz exposures. The performer, boot contacts, impact age, soundtrack and simulation retain their original clock. The lens holds frame 360 until wrapping. Extra views cost GPU time. After 32 samples with a mean interval over 22 ms or at least eight intervals over 28 ms, the player reverts to the original cadence until the next selection. The pacer caps each sample at 100 ms. It tries this fallback before resizing. Handheld playback keeps its fixed buffer. Physical battery use and sustained thermal behavior are unmeasured.

### Integrated artwork

[Thirty launches](ashfall-drift-starts.csv) compared the [fac2f6c gallery](https://github.com/mcbradd/Bradd_VFX/commit/fac2f6c) to the build published as [0b27c95](https://github.com/mcbradd/Bradd_VFX/commit/0b27c957d8d2f3acbb7e1f7befbd948179dc25c2). The latter includes an independent [Orrery control update](https://github.com/mcbradd/Bradd_VFX/commit/8aef1d4) and matches the mesh worker’s ground and habitat cache keys to the main thread. They share the same Ashfall artwork. These numbers measure the combined change.

| Profile | First draw, ms | Slowest first draw, ms | Earlier starts | Draw 24, ms | Longest gap, ms | Blocking, ms | First second, draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 5,743 → 5,180 | 6,388 → 5,930 | 3/3 | 6,683 → 5,602 | 54 → 36 | 1,184 → 1,300 | 24 → 56 |
| Tablet | 5,767 → 5,254 | 6,048 → 5,802 | 2/3 | 6,726 → 5,683 | 54 → 53 | 813 → 1,177 | 24 → 57 |
| Laptop | 5,308 → 4,394 | 5,920 → 4,802 | 3/3 | 6,343 → 4,865 | 124 → 89 | 705 → 680 | 24 → 57 |
| Desktop | 4,635 → 4,226 | 5,458 → 4,779 | 3/3 | 5,683 → 4,692 | 124 → 88 | 933 → 1,008 | 24 → 57 |
| Workstation | 4,916 → 4,144 | 5,503 → 4,285 | 3/3 | 5,960 → 4,625 | 141 → 105 | 1,043 → 1,032 | 24 → 57 |

Across all 15 pairs the medians were **5,458 → 4,452 ms**, a reduction of 18.4%. The median within-pair saving was 687 ms. First draw improved in 14 pairs, draw 24 in 15 and blocking in only 5. All paired buffers matched. The fastest integrated start took 3,478 ms. The first measured second had 55–57 draws. This one-second sample cannot establish sustained playback. Three pairs per profile give little information about tail latency.

### Previous artwork

[One hundred launches](ashfall-starts.csv) compared a180a17 to the two-program and camera candidate before the drift changes. The overall median was **6,160 → 4,614 ms**, a reduction of 25.1%. First draw improved in 49 of 50 pairs and draw 24 improved in 50. Every pair used matching buffer sizes. For ten observations the nearest-rank p95 is the maximum.

| Profile | First draw, ms | p95 first draw, ms | Earlier starts | Draw 24, ms | Longest gap, ms | Blocking, ms | First second, draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 6,304 → 5,079 | 8,930 → 7,094 | 10/10 | 7,197 → 5,499 | 55 → 36 | 1,340 → 1,393 | 24 → 56 |
| Tablet | 6,380 → 4,691 | 8,277 → 7,296 | 9/10 | 7,299 → 5,103 | 54 → 35 | 1,025 → 1,038 | 24 → 57 |
| Laptop | 5,721 → 4,536 | 10,034 → 6,183 | 10/10 | 6,762 → 4,998 | 134 → 107 | 828 → 800 | 24 → 60 |
| Desktop | 5,466 → 4,411 | 9,930 → 5,019 | 10/10 | 6,499 → 4,876 | 133 → 107 | 1,086 → 1,130 | 24 → 60 |
| Workstation | 6,595 → 4,303 | 8,658 → 5,837 | 10/10 | 7,639 → 4,761 | 133 → 103 | 1,145 → 1,158 | 24 → 59 |

### How to reproduce

Use the [playback probe](../../tools/performance/playback.mjs) on two compressed HTTP roots with a fresh Chrome process per run. Set BASE to each root with a trailing slash, SAMPLE_MS to 1000 and REVISION to the appropriate commit. Pass the output directory and one route-profile key such as ashfall-mobile. Run Mobile through Workstation in order. Start with the control on even rounds for Mobile, Laptop and Workstation and invert the order for Tablet and Desktop. Reverse the order on odd rounds. Number rounds from zero. Run three rounds for the integrated build.

Each duration is a median unless marked otherwise. Draw 24 is timed from navigation. The opening count covers the first second starting 250 ms after the visible scene draw. The gap column gives the median of the longest interval between submissions from the first draw through that window. Blocking sums long-task time above 50 ms per task up to first draw. Lighthouse total blocking time has a different window. Keep the difference of medians separate from the median paired difference. Loading previews, shader probes and image readbacks stay outside these measurements.

### Quality and failure checks

In each generation, 949 full-resolution cases covered all 361 authored exposures, the seam, angle limits, impact timing and comparison passes. Another 89 cases used odd dimensions with parallel compilation disabled and 89 used a shuffled portrait sequence without the mesh worker. Every one of the 1,127 final frames per generation matched its own reference byte for byte. The repeat control also matched. On active passes the plume checkpoint matched, as did surface, mist, intervals, fines, chips and depth in the two smaller suites. The integrated suite used fac2f6c as the reference before the cache-key correction. Seven fixed views were then rechecked against the release and again on Pages.

[Camera checks](../../tools/performance/ashfall-camera.mjs) covered the spline and held contacts at 361 ticks, three angles and four phases. The running player was checked at six seek positions and under forced load. [Orbit sweeps](../../tools/ashfall/orbit-clearance.mjs) covered 3,317,229 integer camera positions. Three equivalent sweeps held the pose while advancing only the lens and pivot by 0.25, 0.50 or 0.75 ticks, clamped to 360. All 13,268,916 tests cleared the collision proxies. The narrowest clearance at the habitat was 33.9 mm. Small fixtures and near-plane corners are outside this center-point test.

- **Local** — 843 mobile draws over 361 source frames. Laptop recorded 361 distinct exposures in 15.034 seconds (24.013 source fps).
- **Pages** — 854 mobile draws over 361 source frames. Laptop recorded 361 distinct exposures in 15.039 seconds (24.005 source fps).

The mobile probe uses touch emulation. Its draw count includes distinct camera samples between poses. The laptop loop counts unique slider exposures from wrap to wrap. The tests also checked audio, contact, tap and seek, preview failure, reduced motion, worker denial, context loss, the gallery requests and the independent Redline and Orrery controls.

Use a separate checkout of fac2f6c for $previous and a served site root ending in a slash for $site. Run the readbacks separately from the timing harness.

~~~powershell
node tools/performance/ashfall-plumes.mjs $previous . --cycle --reverse
node tools/performance/ashfall-plumes.mjs $previous . --short --layers --serial --odd
node tools/performance/ashfall-plumes.mjs $previous . --short --layers --coarse --portrait --shuffle --unpacked
node tools/performance/ashfall-camera.mjs $site
node tools/performance/ashfall-recovery.mjs $site
~~~

If the extra submissions create thermal pressure, revert the camera sampling independently. If a new part ID fails the material or pixel checks, restore the single hatch draw and shader together, keeping the drift geometry. Refresh dependency versions and repack the gallery. Preserve both cohorts for comparison.
