# Redline startup and sustained playback

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 224e220](https://github.com/mcbradd/Bradd_VFX/commit/224e220f19040ccb1f331bf8d63c3a766079c86f) · [Method and limitations](README.md#test-setup)

### Directed camera

0 of 5 profiles showed the scene in under 500 ms. 4 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 4,209 → 7,022 | 52.67 → 14.33 | 37.00 | 2 | 1,928 |
| Tablet | 4,797 → 4,350 | 52.00 → 54.00 | 55.00 | 47 | 874 |
| Laptop | 3,931 → 5,483 | 53.33 → 51.67 | 54.45 | 32 | 432 |
| Desktop | 3,950 → 5,362 | 52.83 → 51.33 | 54.20 | 33 | 241 |
| Workstation | 4,362 → 3,374 | 51.33 → 55.17 | 56.10 | 51 | 141 |

### Free camera

0 of 5 profiles showed the scene in under 500 ms. 4 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,295 → 4,006 | 59.83 → 55.33 | 54.20 | 44 | 2,381 |
| Tablet | 3,358 → 5,646 | 59.83 → 48.67 | 52.80 | 21 | 1,002 |
| Laptop | 3,150 → 5,711 | 59.50 → 52.83 | 49.55 | 34 | 288 |
| Desktop | 3,286 → 5,254 | 59.67 → 50.67 | 53.70 | 35 | 183 |
| Workstation | 3,159 → 5,227 | 60.00 → 50.67 | 53.65 | 36 | 78 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

Target a cold, presented, fully shaded and interactive frame within 500 ms of navigation, then sustain 24 fps or better throughout the loop. Aim for 60 fps where the display permits. Keep the current WebGL 2 renderer.

## Implementation status

The candidate in `studies/redline.js` combines the two beacon material evaluations into one source call and caps trailing rubber rows. The shared city code affects startup and settled paths. The lattice retains its original interior test, brace and glow order. The base retains its separate falloff. The wet surface inputs match the original branch constants. Native compiler behavior and rendered equality remain open for the shared matrix.

For the rubber strip, the shader computes row time from the fractional tick plus `(row - 1) / 24`. Row 149 starts at 148/24 seconds, above the 6.1 s fade endpoint by more than 66 ms. The strip retains that closing row and the triangles connecting it to row 148. Later triangles have zero alpha at every vertex, with depth writes disabled and standard source-alpha blending. The cap reduces the maximum submission from 209 to 150 rows per wheel, a saving of 472 vertex invocations per affected scene draw. The original count remains in use until the cap applies.

The module syntax check, `node tools/performance/redline-rubber.mjs`, `node studies/tests/redline-motion.mjs` and `node studies/tests/redline-exposure.mjs` passed. The new test exercises the actual draw count at tick boundaries and intermediate phases with float32 rounding. Its minimum sampled closing time was 6.166666 s. The numeric checks do not exercise the driver. The shared matrix owns browser, shader, GPU and live acceptance. Further shader restructuring, worker decoding and direct framebuffer rendering remain proposals.

## Baseline and limiting paths

The five public Lighthouse JSON files in `before-lh` give the following navigation-relative milliseconds. The mesh is `rosso.r10?v=df3221d2cda0`, approximately 668 kB transferred. These are individual Lighthouse observations. Use the separate live draw trace for actual readiness and the hardware playback runs for cadence.

| Profile | FCP | LCP | TBT | redline.js end | Mesh start | Mesh end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1212 | 2395 | 666 | 446 | 789 | 1149 |
| Tablet | 589 | 989 | 424 | 179 | 546 | 626 |
| Laptop | 308 | 508 | 530 | 188 | 557 | 609 |
| Desktop | 200 | 250 | 133 | 186 | 703 | 762 |
| Workstation | 87 | 116 | 109 | 178 | 532 | 604 |

Every observed mesh completion misses the target before verification, upload and first draw. The 343–517 ms gap after the entry script includes dependency and initialization work. Trace it before attributing it to a single cause. On mobile the observed mesh transfer alone takes 360 ms. Even starting at the document response end of 179 ms would put completion at 539 ms at that observed duration.

Historical Windows ANGLE traces put the longest native pixel compile at 3.115 s in a 4.001 s handoff with the car decoded by 910 ms. The later public median was 2.778 s. The standard roof lookup reduced heap snapshots with only three faster launches in six pairs. The local 4090 warm frame 288 sample of 8.45 ms says little about the slowest pose or mobile. See [compiler traces](../perf-measurements.md), [closeout](../perf-closeout.md) and [gallery trials](../perf-gallery.md).

## 1. Reduce native street compiler work without more draws

Start with `studies/redline.js` and `redline-light.js`. Capture the actual emitted `backdrop('street')` source and compiler spans alongside road, garage, car, effects and post. Check whether the street program still dominates on each backend. The startup street path calls `skySurface` repeatedly in city, signs, railings, train and traffic. Each site can inline wet material preparation, BRDF, irradiance and two explicit-LOD radiance reads. The hypothesis is that reducing duplicate expanded lighting code lowers native optimization cost and register pressure.

Trial one shared lighting evaluation for mutually exclusive material branches, starting with the beacon in `city`. Select the original albedo, reflectance, roughness and normal inside each branch, then evaluate `skySurface` once for the selected branch. Keep each branch's original additive terms and order. Extend only to other proven exclusive branches. Never coalesce sequential blends or speculate on inactive normals. Preserve explicit LOD, all implicit texture and derivative control flow, the original three city layers and all static loop bounds. Check native code size where tooling permits. A compiler may duplicate the call again. Reject if the longest span merely moves to another program.

Keep `splitBackdrop` tile coordinates, 31–215 m road transition, reflected garage and street, and the settled `backdrop()` replacement. Compare the startup path separately from the single-program fallback. If optional replacement overlaps required links, test submitting it only after a presented frame during idle time. Measure subsequent input and playback stalls through the swap. Retain the existing immediate path if delaying the upgrade increases total cost. Keep the serial-driver fence and context-loss guard in `space.js`. Completion polling permits nonblocking checks with no guaranteed parallel speedup. [Khronos extension specification](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/)

Avoid repeating the dynamic loop trials or extra street tiles. The latter matched 615 images but raised median startup rendering cost 13.3% at 1080p and 23% in portrait. A garage rewrite missed exact equality by one red code value. [Loop trials](../perf-iteration44.md) [Tile trial](../perf-iteration45.md) [Garage trial](../perf-gallery.md)

## 2. Start the real mesh pipeline earlier

In `studies/stage.js` start the existing `redline-car.js` import alongside the Redline entry inside the index 3 loader. Call its memoized `prepareCar()` when the car module resolves, independently of `warmDriver()` and the rest of the graph. Use the exact versioned specifier generated from the Redline import. Keep the normal await in `createRedline` and handle early rejection without swallowing the actual load failure. Trace gallery entry, direct links, navigation away and the homepage's separate entry. Restrict early work to a committed Redline visit. Preserve streaming timeout, bounded decode, digest, roof table and both fallback formats. Check that one request and one decode serve each successful launch.

The earlier preload experiment moved a local fetch from 315 to 17 ms but worsened median readiness from 303 to 365 ms and LCP from 92 to 108 ms. This trial starts the actual shared decoder during dependency loading. Measure competing poster and module transfers, CPU contention and the longest native link. Drop it if it only moves network timestamps. If decode blocks link submission, isolate the existing restore and verify code in a module worker and transfer the verified buffer once. Keep the main-thread fallback and verify ownership through restoration. Measure worker boot and peak backing storage before adopting it. [Previous pairs](../perf-gallery.md) [Transferable buffers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)

If the mobile network floor persists, report the remaining budget explicitly. A separate lossless transport experiment needs a measured size and decode budget from the actual response start, with time reserved for verification and presentation. The previous compression change saved roughly 134 kB with only 10 ms median gallery improvement. Neither early fetching nor compression alone addresses the historical compiler floor.

## 3. Remove repeated full-frame copies

In `studies/redline-post.js` each stratum currently draws to the default framebuffer then copies RGB into `sample`. At 1920 × 1080 each copy moves 6.22 MB of logical RGB payload. The discrete path can use three moving samples at this size and up to eleven at smaller sizes. Profile copy, accumulation, mask, mip generation and resolve separately. Test a direct color attachment only if copy or framebuffer switching consumes meaningful time.

Attach the existing single-sample `sum` or multi-sample `source` texture to a scene framebuffer with a matching depth attachment. Pass the destination explicitly through `redline.js` to `space.js`, `splitBackdrop` and the `redline-fx.js` occluder. Restore that target after mirror, road tile and depth-only draws. Keep the opaque depth texture separate for the shutter. Bind the accumulation or final destination before sampling the scene texture. Preserve the original default framebuffer for the final resolve and Split clay overlay. Check framebuffer completeness, actual alpha, depth bits, antialiasing, dithering and color encoding first. Fall back to the original copy for incompatible configurations. Compare raw samples before judging final frames. Account for the added depth allocation and tile resolves. [WebGL framebuffer and storage guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Keep the existing highlight texture reuse and reset sampler state across resize, seek and restoration. Measure the implemented rubber cap separately from any framebuffer trial. Avoid mirror clipping and broad depth rejection given the measured regression and translucent depth writes. [Shutter reuse](../perf-iteration39.md) [Rubber trial](../perf-trials.md) [Mirror trial](../perf-iteration32.md)

## Acceptance and rollback

- Screen each change independently against two identical controls. Alternate launch order and reverse pose order. Repeat at least ten cold pairs per profile for finalists, documenting HTTP, browser and native driver cache state separately. Report median, p95, range and wins for navigation to presented live draw, poster LCP, TBT, peak memory and first interaction. Record module, mesh, verification, link, upload, first draw and presentation boundaries. Trace through the first orbit, seek and optional swap. A poster or ready callback cannot satisfy the target.
- Measure three full loops per arm at actual device resolution, DPR, refresh and renderer. Record presented intervals, missed refreshes, stalls, worst one-second FPS and p95 by shot. Compare 41.67 ms and 16.67 ms budgets with display quantization reported. Separate startup from steady playback. Time GPU groups in separate runs without readback and discard disjoint samples. Label emulation and software rendering. [WebGL 2 timer extension](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/)
- Use `tools/performance/redline-frames.mjs` in startup and settled modes against the pinned baseline. Require identical RGBA across 360 directed frames, 240 orbit samples and 15 diagnostic cases per mode. Repeat portrait, narrow and panoramic views, odd tile boundaries, shutter transitions near frames 121, 171, 244, 277, 322 and 331, and both grid thresholds. Check frame 288 at yaw zero and pitch 1.7, including pixel (1710, 435). Inspect matched images for paint, wheel spokes, rain, contact trails, smoke, reflected signs, garage edges, highlights and motion blur. Keep sample count, temporal weights, full resolution, camera, exposure and all 512 roof contacts exact.
- Run `studies/tests/redline-*` and gallery input, pacing and restoration checks. Exercise all passes, Split drag, tap, orbit, touch, intensity, resize, pause, replay, reduced motion, audio sync and mute persistence. Force missing streams, invalid digests, lost context and unavailable extensions. Verify homepage preview handoff and direct gallery playback. Run `python tools/pack-gallery.py` and `python tools/pack-gallery.py --check` after updating all versioned imports and hints together.
- Reject any reproducible visual or interaction regression, duplicate asset, delayed first-use stall, or cost increase outside control variation. Require a repeatable improvement on the targeted metric across both launch orders. Revert the individual experiment and its packed dependencies together. Recheck the combined build on the published Pages URLs before claiming either target. Report missed profiles separately.
