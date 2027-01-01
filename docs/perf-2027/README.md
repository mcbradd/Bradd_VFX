# Scene performance

**3 of 135 cases met both targets.** Borrowing Time qualified on Tablet, Desktop and Workstation. Only Tablet showed two frames in under 500 ms. No scene met both targets across all five profiles.

[Explore all measurements](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Download the CSV](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/measurements.csv) · [Check the thresholds](../../tools/performance/check-targets.py)

## Audit closeout

[Read the performance findings and guidance for future agents](agent-notes.md). This report preserves the 135 paired results on their recorded builds. It predates the latest Ashfall and Orrery changes.

After the matrix, [0b27c95](https://github.com/mcbradd/Bradd_VFX/commit/0b27c957d8d2f3acbb7e1f7befbd948179dc25c2) specialized the hatch shaders and sampled the moving camera between authored poses. With the new ash drifts, [15 local pairs](ashfall.md#integrated-artwork) gave a median first draw of 5,458 → 4,452 ms. The improvement was 18.4%. Every cold launch in that comparison took longer than 500 ms. [The previous artwork](ashfall.md#previous-artwork) has a separate 50-pair record. The two groups are reported separately.

## January 1, 2027 release

The 23 plans cover 27 routes. Redline, Ashfall, Undertow and Orrery have directed and free views. Chrome 159.0.8154.113 ran on one Windows RTX 4090. The initial release at [b6de036](https://github.com/mcbradd/Bradd_VFX/commit/b6de0364b587682c2ad10e95ef2674b851a3f301) covered all 135 cases. After changes to nine labs, Borrowing Time and Salt Circuit, [Undertow lighting](https://github.com/mcbradd/Bradd_VFX/commit/ba0e3dd40fee2ea9fa8fbd75b863564d05530690) and [Ashfall lava](https://github.com/mcbradd/Bradd_VFX/commit/2d3fc65bba0ae343e4ac595e01bef32c94ae7193) were also published.

The table combines samples taken while other changes were being published. Each route ran on five profiles. We checked the Pages build around each batch and repeated the route if its code could have changed. The effect galleries, controls and navigation changed during measurement. Some results predate those changes. Other applications and browser jobs shared the host, so changing machine load is another source of variation.

The measurements cover 15 cases on [9d61301](https://github.com/mcbradd/Bradd_VFX/commit/9d61301a892f50bc344ffcfba61a44eb05d9b5ec), 20 cases on [224e220](https://github.com/mcbradd/Bradd_VFX/commit/224e220f19040ccb1f331bf8d63c3a766079c86f), 45 cases on [2d3fc65](https://github.com/mcbradd/Bradd_VFX/commit/2d3fc65bba0ae343e4ac595e01bef32c94ae7193), 5 cases on [e778b40](https://github.com/mcbradd/Bradd_VFX/commit/e778b4025d939fc031c5f37e305a326eb1bac8be), 25 cases on [6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b), 10 cases on [1d1e10c](https://github.com/mcbradd/Bradd_VFX/commit/1d1e10cc2c6b9e2d462d25c85b9615036ca15db6), 5 cases on [7bd132c](https://github.com/mcbradd/Bradd_VFX/commit/7bd132cc810eea821f97796d01dde42566d3a0f3), 10 cases on [c13b25b](https://github.com/mcbradd/Bradd_VFX/commit/c13b25bcf4a17f35c8bd10bccd69c8ad7d7b6ba9). The newest samples replace Still Water and Last Orders. The other 125 pairs retain their recorded versions.

Each entry pairs a Lighthouse 13.9.1 navigation with a separate cold playback run on the same published revision. The CSV lists both timestamps and the requested entry modules. A simulated Lighthouse paint can be a poster. The table uses visible canvas draws on the host network. It cannot certify physical device performance or display scanout.

| Profile | Median first draw, baseline → release | Under 500 ms | Mean ≥24 fps | Every second ≥24 | Both targets |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,295 → 2,202 ms | 0/27 | 24/27 | 22/27 | 0/27 |
| Tablet | 2,645 → 1,893 ms | 1/27 | 26/27 | 25/27 | 1/27 |
| Laptop | 2,251 → 1,929 ms | 0/27 | 25/27 | 25/27 | 0/27 |
| Desktop | 1,831 → 1,561 ms | 1/27 | 27/27 | 25/27 | 1/27 |
| Workstation | 1,874 → 1,418 ms | 1/27 | 27/27 | 26/27 | 1/27 |
| **All** | **2,407 → 1,711 ms** | **3/135** | **129/135** | **123/135** | **3/135** |

Median time to the first scene draw fell 28.9%. First draw improved in 96 cases. On equal six-second windows, the number averaging at least 24 fps went from 117 to 129. The count reaching 24 in every one of those seconds went from 111 to 125. The highest 20-second average was 56.80 fps. None averaged 60. Some scenes use 24 Hz source timing. Refresh, background load, adaptive resolution and changes to the shots can affect comparisons.

The median Lighthouse score went from 74 to 78. Median total blocking time went from 954 to 673 ms and decreased in 99 cases. Largest contentful paint went from a median 628 to 625 ms. Of the 58 cases below 500 ms for this paint, 0 used the Mobile or Tablet profile.

The earlier [b6de036 report](https://github.com/mcbradd/Bradd_VFX/blob/b2a426a7087fa7b692ab183404fa4130558c0810/docs/perf-2027/README.md) had a faster median start of 1,406 ms and a higher median Lighthouse score of 83. It met the one-second floor in 118 cases and both targets in two. This update compares each new run with the original baseline and retains misses from the new sample. Timing variation and concurrent changes limit attribution.

### What changed after the first full run

- [Salt Circuit](salt-circuit.md#second-pass-implementation-checks) on Mobile went from 9,165 to 5,054 ms to first draw. Work in tasks longer than 50 ms before the gate went from 7,744 to 3,178 ms. The lowest second went from 21 to 33 submissions. The five-profile median start fell from 5,300 to 2,778 ms. The roughly 54× improvement in the terrain lookup microbenchmark applies to that function alone.
- The [lab handoff](shared.md#lab-preview-compositing) now fades the preview over the running canvas. 45 of 45 lab cases reached the floor in every second, up from 41. The nine Workstation cases had minima of 43–56 submissions. The preview and the first black frame of a film receive no credit.
- [Borrowing Time](pilot.md#early-image-decode) now decodes the opening image while the page loads. First draws took 260–675 ms and second submissions took 498–1,058 ms. All five profiles reached the 20-second floor. Playback includes labeled estimates between 16 originals per second. Blinks and the loop seam can look softer. Pause, scores and inspection retain original exposures.

In the [separate network-throttled playback tests](pilot.md#slower-connections), Mobile's second submission arrived at 23.79 seconds on 6f2408b, 8.14 seconds on c8f0422 and 8.08 seconds on 1d1e10c. It averaged 21.25 fps in the latest test. Five whole seconds passed with no new frame.

### Latest live retest

The ten Lighthouse and playback pairs on [c13b25b](https://github.com/mcbradd/Bradd_VFX/commit/c13b25bcf4a17f35c8bd10bccd69c8ad7d7b6ba9) replace the [previous film measurements](https://github.com/mcbradd/Bradd_VFX/blob/51ddcce/docs/perf-2027/measurements.csv). Times are medians across five profiles. The floor counts profiles with at least 24 draws in every measured second.

| Film | First draw, ms | Second draw, ms | Lighthouse blocking, ms | Profiles meeting the floor |
| --- | ---: | ---: | ---: | ---: |
| [Still Water](still-water.md#landscape-construction) | 1,071 → 971 | 1,087 → 988 | 911 → 348 | 5 → 5 |
| [Last Orders](last-orders.md#boat-and-water-construction) | 1,938 → 1,296 | 1,958 → 1,299 | 445 → 437 | 4 → 5 |

None of the ten opened in under 500 ms. Mean rates ranged from 56.20 to 56.65 fps. Across [all 50 cold starts](film-repeats.csv), the median was 778 ms for Still Water and 1,267 ms for Last Orders. The fastest cold start was 620 ms. In the 46-second repeat on each profile, the slowest seconds contained 55 and 43 draws respectively. Both films still prepare all three cuts before playing. Preparing just the first cut left a 940 ms pause at the first Last Orders transition in a local Mobile trial.

### Ashfall opening cue

The directed Ashfall trials on [e778b40](https://github.com/mcbradd/Bradd_VFX/commit/e778b4025d939fc031c5f37e305a326eb1bac8be) used a new [audio request order](ashfall.md#preparing-the-opening-cue). The shot still starts at the original cue. These are five separate pairs of live Lighthouse and playback tests. The comparison uses the [previous measurements](https://github.com/mcbradd/Bradd_VFX/blob/b8a032a/docs/perf-2027/README.md).

| Measure across five profiles | Previous → release |
| --- | ---: |
| Median first draw, ms | 7,124 → 15,645 |
| Median second submission, ms | 7,145 → 15,794 |
| Median Lighthouse blocking, ms | 1,301 → 1,984 |
| Profiles sustaining at least 24 fps | 1 → 0 |

All five cold starts took longer in this batch. CPU utilization on the shared host reached 100% around the end of playback testing. In [12 alternating local pairs](ashfall.md#alternating-request-tests) the median gap to the second submission fell from 297 to 116 ms. First draw improved in six pairs and took longer in six. The change addresses the opening pause. It does not establish a cold-start improvement.

### Borrowing Time and Ashfall artwork

These 15 pairs on 1d1e10c updated [the previous report](https://github.com/mcbradd/Bradd_VFX/blob/00f16f9/docs/perf-2027/README.md). Times are medians of five profiles. The last column counts profiles with at least 24 submissions in every second of the 20-second sample.

| Scene and camera | First draw, ms | Second submission, ms | Lighthouse blocking, ms | Profiles meeting the 24 fps floor |
| --- | ---: | ---: | ---: | ---: |
| [Borrowing Time](pilot.md#early-image-decode) | 574 → 444 | 816 → 726 | 53 → 0 | 5 → 5 |
| [Ashfall directed](ashfall.md#gusts-and-contact) | 5,370 → 7,124 | 5,509 → 7,145 | 1,222 → 1,301 | 4 → 1 |
| Ashfall free | 7,178 → 19,863 | 7,183 → 19,898 | 2,150 → 2,092 | 1 → 3 |

In 40 alternating local launches, Borrowing Time opened in under 500 ms and sustained 24 fps for two seconds in 14 of 20 trials with the new loader, up from 8. The shorter experiment used a controlled link. Live timings also include changes in network and host load. Both Ashfall camera batches included the [gust and contact changes](https://github.com/mcbradd/Bradd_VFX/commit/7c0d3f0). The earlier frame comparisons used the previous art. CPU load reached 100% on the shared host during the free-camera batch. Those unusually slow results remain in the table. The effect of the art revision alone is unknown.

### Previous release comparison

On 310e6df and 9d61301 these 25 paired Lighthouse and playback samples replaced the corresponding results in [the previous release](https://github.com/mcbradd/Bradd_VFX/blob/2095efa/docs/perf-2027/README.md). Medians cover five profiles. Each pair used separate fresh browsers. The first-draw column uses host networking.

| Scene and camera | First draw, ms | Lighthouse blocking, ms | Profiles meeting the 24 fps floor |
| --- | ---: | ---: | ---: |
| [Ashfall directed](ashfall.md#first-frame-stall) | 4,392 → 5,370 | 1,400 → 1,222 | 0 → 4 |
| Ashfall free | 4,817 → 7,178 | 1,415 → 2,150 | 2 → 1 |
| [Flux](flux.md#color-format-query) | 748 → 1,004 | 309 → 141 | 5 → 5 |
| [Orrery directed](orrery.md#stained-glass-revision) | 1,337 → 1,264 | 410 → 285 | 4 → 5 |
| Orrery free | 1,366 → 1,566 | 213 → 638 | 5 → 5 |

The concurrent [Orrery redesign](https://github.com/mcbradd/Bradd_VFX/commit/9d61301a892f50bc344ffcfba61a44eb05d9b5ec) changes the art and lighting. Its comparisons include that change. The directed Ashfall probes finished on 310e6df at 20:10:42 UTC. They all used stage.js version 27010161. The new gallery went live at 20:11:08 UTC. The other four routes in that release used version 27010181.

Every sampled Ashfall plume checkpoint and composite matched the previous renderer, including an uninterrupted take and the return to frame zero. The test also covered touch layouts and a context without parallel shader compilation. All seven sampled Flux views matched. The Ashfall and Flux changes leave the shader math, format selection, exposure timing and scene resolution intact. The [40-launch Flux experiment](flux.md#matched-query-order) isolates the change in query order. Single launches on a shared host cannot isolate small differences.

### Where the remaining time goes

- [Ashfall](ashfall.md#preparing-the-opening-cue) now prepares the opening sound after the visual assets arrive. Its gap between the first two submissions fell from 516 to 124 ms on Laptop, 187 to 109 ms on Desktop and 467 to 150 ms on Workstation. All five directed runs in this earlier matrix had a second below 24 fps. In free play, Tablet, Laptop and Workstation sustained the floor. All ten launches still took over 500 ms.
- [Undertow](undertow.md) averaged 23.10 and 23.75 fps in directed Mobile and Laptop playback. The free Mobile run averaged 31.25 but had a 21-frame first second. Log worker readiness, driver work and pose deadlines together on each camera.
- [Redline](redline.md) on Mobile submitted two frames in the first measured second and averaged 37 fps. The free Tablet run opened at 21. Compare the same cuts on repeated launches before changing sampling or shading.

The 39 slower starts occurred in Ashfall (10), Undertow (9), Redline (8), Forest Delivery (5), Bloom (2), Contour (2), Surveyor (1), Orrery (1), Long Grass (1). The largest increase was Ashfall free Tablet, from 4,470 to 24,823 ms. A single run cannot establish causation. [Ash contacts](../ashfall-contact.md), [a diver animation change](https://github.com/mcbradd/Bradd_VFX/commit/32cfff28dd19412c00d609e286419a7505d62c6f) and [the portfolio lighting pass](https://github.com/mcbradd/Bradd_VFX/commit/6d95173532d7869d657a7b3f2f72169b42355c5a) landed between the baseline and the measured release. All are included. These are end-to-end differences across releases. No orders-of-magnitude improvement was measured.

### Repeat launches

We repeated four visible dips on [6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b). The first value is the matrix sample at the time, the second is the repeat. The new Last Orders row appears in the latest retest above. They used the same host network method. These repeats do not replace the original measurements. The repeat includes later navigation or control code where applicable. Neither sample establishes a reliable minimum for a device class.

| Scene and camera | Profile | First draw, ms | Mean fps | Lowest 1 s, fps |
| --- | --- | ---: | ---: | ---: |
| Orrery directed | Tablet | 1,073 → 918 | 41.05 → 56.75 | 7 → 56 |
| Redline directed | Mobile | 7,022 → 3,212 | 37.00 → 56.50 | 2 → 53 |
| Last Orders | Mobile | 3,764 → 2,139 | 34.80 → 56.30 | 18 → 55 |
| Redline free | Tablet | 5,646 → 3,935 | 52.80 → 56.35 | 21 → 51 |

Borrowing Time met both thresholds on Tablet, Desktop and Workstation in the earlier 2d3fc65 host run. Only Workstation qualified on c8f0422. The latest sample had 3 passes. These samples do not establish consistent sub-500 ms motion.

The [alternating lab comparison](shared.md#alternating-lab-launches) used 48 fresh Chrome launches. Flash Point on Mobile was faster in four of six pairs. Deadbeat on Tablet was slower in all six, by a median 85 ms per pair. Spool Up on Workstation was slower in five of six, by a median 24 ms per pair. The playback improvements do not resolve these startup regressions.

### Validation and limits

- All 11 published files checked against [0b27c95](https://github.com/mcbradd/Bradd_VFX/commit/0b27c957d8d2f3acbb7e1f7befbd948179dc25c2) matched. The 26 local checks and 13 live checks passed after correcting the test assumptions described in [the handoff](agent-notes.md#errors-to-avoid-on-the-next-run). The live Laptop check that previously timed out completed on this release. 854 mobile draws over 361 source frames. Laptop recorded 361 distinct exposures in 15.039 seconds (24.005 source fps). The [full evidence](ashfall.md#quality-and-failure-checks) distinguishes locked exposure comparisons from the camera motion added between them.

- On [c13b25b](https://github.com/mcbradd/Bradd_VFX/commit/c13b25bcf4a17f35c8bd10bccd69c8ad7d7b6ba9), 15 published site files matched their Git bytes. All five film pages opened. The [startup tests](../../tools/performance/film-start.mjs) checked worker failures, cancellation, touch orbit, reverse seeks and recovery after forced WebGL context loss. Seven local poses per changed film matched the previous release pixel for pixel. All 14 matched again on Pages. The [full exposure comparison](../../tools/performance/film-pixels.mjs) also matched 806 out of 806 pairs across both films.

- On [e778b40](https://github.com/mcbradd/Bradd_VFX/commit/e778b4025d939fc031c5f37e305a326eb1bac8be), six changed site files matched the published bytes. The new player passed 13 transport cases, context recovery, seven fixed views, mobile handoff and the Redline homepage and direct launch. **Both live Laptop player checks timed out at 15 seconds.** A separate [diagnostic run](ashfall.md#full-loop-and-sound-checks) reached the player and observed all 361 exposures at 23.988 unique fps.
- Both changed site files on [1d1e10c](https://github.com/mcbradd/Bradd_VFX/commit/1d1e10cc2c6b9e2d462d25c85b9615036ca15db6) matched the published bytes. Seven fixed Borrowing Time views matched the local build. Live checks covered 720 original and fallback comparisons, 480 worker comparisons, blocked and stalled loading, native decoding, touch, reduced motion, Ashfall context restoration, the Redline preview and the direct shot.
- All 18 changed site files on [310e6df](https://github.com/mcbradd/Bradd_VFX/commit/310e6df1e30b8de47e15c2377261c933038565ea) matched their published bytes. The camera workflow, all eight gallery input paths, the Redline handoff, Ashfall context recovery and the blocked-worker fallback passed. Each of seven matched views in Ashfall and Flux was identical between the local and public build. All 40 site files updated in the concurrent Orrery release also matched production. Its geometry, preview, desktop and emulated touch checks passed. The [revised attribution](ashfall.md#first-frame-stall) corrects which draw incurred the largest serialized wait.

- The gallery and film packs and camera controls passed. On b6de036 the live file comparison matched 266 changed site and spec files to the measured commit. Live checks covered the Redline homepage preview, direct shot and context recovery, reduced motion, all eight gallery studies, five film players, 64 Pressure pauses, Tide Pools startup and fallback, and Ashfall handoff, touch, contact and preview failure.
- On b6de036, the Undertow renderer matched its synchronous reference at 60 sampled views with pose workers enabled and again with workers blocked. The switch test also withheld all replies. The Borrowing Time worker matched 480 frame and crop comparisons. The original plate and both opening fallbacks passed 720 source comparisons in total.
- During implementation, Redline matched its then-current reference in 615 startup and 615 settled frames. A Still Water shader change was reverted after a one-level difference. Strict pixel checks found small variations in [Pressure](smoke.md#paired-comparisons) and [Tide Pools](water.md#seek-and-orbit-comparisons), including variation in unchanged controls. The paired checks and later seek reruns are recorded in their plans. The pre-lighting checks apply to the art used in those trials.
- The b6de036 [local-to-live comparison](../../tools/performance/compare-scenes.mjs) covered seven sampled views per scene. Of 161 pairs, 156 matched exactly. The other five pairs differed by at most one RGB level out of 255, at 43 pixel locations in total. These were Surveyor (2), Breakdown (22) and Salt Circuit (19). Repeating unchanged local renders also changed four Surveyor pixels and three Breakdown pixels. Comparing two live runs reproduced the Salt Circuit difference and one Surveyor pixel. The strict equality check failed. These comparisons test the delivered renderer against the same build locally. The concurrent lighting and animation changes prevent treating them as proof of exact visual equivalence to the earlier artwork.
- On d858fd7 all 33 changed files since b2a426a matched production. Live checks covered the homepage, Redline handoff and direct shot, all five film players, Salt Circuit wheel and wake motion, the nine lab handoffs, four 4K preview pixel checks, 720 original and fallback image tests, 480 worker comparisons and worker failure. The probe measures submissions and cannot observe a physical screen.
- On 6f2408b all 493 changed site and documentation files since b2a426a matched production. The Redline homepage and direct shot passed. All 60 Undertow reference views matched with the workers running and with the workers disabled.
- The 6f2408b repeat of the 161 local-to-live image pairs found 158 exact matches. Surveyor had differences at four pixel locations in two frames and Breakdown at five in one frame. Each changed by one RGB level at most. The unchanged Surveyor repeat reproduced the three differences in its opening frame. Strict equality failed. These are delivery checks for a single build, with no guarantee of identical output on a different GPU.
- On c8f0422 both changed site files matched the published bytes. All seven fixed Borrowing Time views matched locally and live. Opening order, worker and fallback, frame and score, the missing middle atlas, touch controls, all nine lab handoffs, four 4K preview checks, all five film players, the Salt Circuit rig, Redline and 49 navigation entry points passed.
- The separate breakdown gallery check matched 391 published files for 193 effects in 18 galleries. Pressure timed out waiting for the video on its first desktop launch. The remaining 17 galleries passed. Both fresh desktop and touch trials then passed all 15 Pressure clips. These are interaction checks. The 135 performance cases cover the scene players, excluding the optional individual effect clips.
- Scene plans distinguish implemented work, experimental results and proposals. Hardware qualification, repeated alternating cold runs, and unshipped proposals remain open. No physical handheld measurements were available.

## What changed

The [shared plan](shared.md) covers the renderer, request order, measurement and rollback. Compact r188 modules preserve all 448 core and 443 module exports, the common core instance and shader chunks. With the same local gzip settings the pair shrank from 432,862 to 224,769 bytes. At the mobile profile's 1,638.4 kbit/s even the smaller pair alone takes roughly 1.10 seconds without latency. That constraint applies to cold full-quality Three.js scenes on this link.

| Scene and research | Implemented changes |
| --- | --- |
| [Redline](redline.md) | Start mesh decoding with a viable context, consolidate beacon evaluation and trim transparent tyre trail rows. |
| [Tide Pools](water.md) | Start the sunlight program while assets arrive and share interpolation offsets and repeated simulation states. |
| [Pressure](smoke.md) | Build the room while maps decode and omit dormant impact work. |
| [Ashfall](ashfall.md) | Prepare terrain and turbulence in the mesh worker. Overlap driver work, specialize glass and metal and sample the camera between poses when capacity permits. |
| [Surveyor](walker.md) | Accumulate indexed terrain normals directly and reuse the common edge of adjoining strips. |
| [Undertow](undertow.md) | Overlap seven inputs, streamline rig, vegetation and wake calculations, and prepare upcoming directed poses and parallelize slow free-camera poses. |
| [Flux](flux.md) | Link before querying float support, allocate glow buffers on demand and avoid zero-contribution shadow taps. |
| [Monolith](monolith.md) | Preserve the rain diagonal with a strip and isolate tree shading. |
| [Eclipse](eclipse.md) | Reuse ray and gas calculations and eliminate zero star contributions. |
| [Bloom](bloom.md) | Skip unused comparison shading and retain a valid shadow pose. |
| [Orrery](orrery.md) | Reuse instrument geometry and shade the selected observatory surface. |
| [Borrowing Time](pilot.md) | Decode the first exposure during parsing, stream atlases to a worker and label motion-estimated half-frames between 16 original exposures per second. |
| [Flash Point](fire.md) | Reuse static sun shadows, tighten conservative bounds and avoid hidden spark updates. |
| [Spool Up](engine.md) | Share blade geometry, merge mirrored stages and batch bolts. |
| [Mantle](silk.md) | Reuse rigid cap offsets, factor per-column cloth terms and accumulate normals into typed arrays. |
| [Long Grass](meadow.md) | Overlap loaders, write blade matrices directly and skip unused wind terms. |
| [Deadbeat](clock.md) | Instance dial marks and reuse identical gears. |
| [Breakdown](arc.md) | Index the capsule meshes and upload only the active range. |
| [Still Water](still-water.md) | Carve directly into typed batches while the renderer loads. Transfer the buffers from one worker and keep the lake shader unchanged. |
| [Last Orders](last-orders.md) | Share the hull texture and fixed geometry across cuts. Retain the reflection, shadows and warmup for all three stages. |
| [Contour](contour.md) | Pack the palm subdivision directly and retain the stone clay shadow during camera moves. |
| [Forest Delivery](forest-delivery.md) | Skip normals for hidden sources and precompute lip and snail samples. |
| [Salt Circuit](salt-circuit.md) | Share rig geometry and textures, bin shore samples, pack dust into RG8 on the SIMD path and reuse tread launches. |

## Test setup

Use a fresh Chrome process per case. Run the suites sequentially. Keep the browser cache cold and report any changes in the deployed source. The Windows host uses an RTX 4090. GPU driver caches and background work can affect timings. [Chrome device emulation](https://developer.chrome.com/docs/devtools/device-mode/) approximates selected browser characteristics and cannot qualify the range of physical devices.

| Profile | CSS pixels | DPR | CPU slowdown | Simulated RTT | Simulated kbit/s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 390 × 844 | 3 | 4× | 150 ms | 1,638.4 |
| Tablet | 820 × 1180 | 2 | 3× | 80 ms | 5,120 |
| Laptop | 1366 × 768 | 1 | 2× | 40 ms | 10,240 |
| Desktop | 1920 × 1080 | 1 | 1× | 25 ms | 25,600 |
| Workstation | 3840 × 2160 | 1 | 1× | 10 ms | 102,400 |

[Lighthouse](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md) simulates navigation with these network and CPU profiles. A poster, text or other early element can set LCP. Separately, Playwright measures the host network with the corresponding CPU and browser settings. It observes canvas draws at animation callbacks after each player's loading gate. It excludes loading previews and the film's opening black frame. A lab fade can continue after the first visible draw. The CSV reports the fully opaque time as well.

The cadence probe counts refresh intervals with a draw to the active canvas. These are estimated submissions. A GPU, compositor or display can miss frames after submission. Even an average of 24 can hide short drops. Check every one-second count and the long frame intervals. Authored 24 Hz sequences and continuous orbit have different ceilings. Borrowing Time blends estimates only during playback. A half marker replaces the score for those frames. Its 32 fps display label is a target, and the 16 originals per second remain the source for inspection.

## Reproduction

Use Node 24 with Playwright 1.66.1, Chrome, Lighthouse 13.9.1, chrome-launcher, pngjs 7 and Express 5 available to the tools. The renderer pack check also requires esbuild 0.25.12. Use Python 3 and Playwright for Python for the site checks. Store raw results outside the published checkout. Set REVISION to the deployed Git SHA. Each runner accepts a fresh output directory and optional route or profile names from [matrix.mjs](../../tools/performance/matrix.mjs). Resume only against the same revision. A completed audit can still miss the target.

```powershell
python tools/pack-gallery.py --check
python tools/pack-film-boot.py --check
python tools/check-camera-controls.py
node tools/performance/pack-renderer.mjs
node tools/performance/ink-quay.test.mjs
$env:REVISION = git rev-parse HEAD
node tools/performance/lighthouse.mjs ../release-lh
$env:SAMPLE_MS = '20000'
node tools/performance/playback.mjs ../release-playback
python tools/performance/report.py --before ../baseline --before-lh ../before-lh --after ../release-playback --after-lh ../release-lh --output docs/perf-2027
python tools/performance/check-targets.py
```

The target check exits with 0 for a passing matrix, 1 for any target miss and 2 for invalid evidence. It checks the CSV for all 135 combinations, matching build IDs, matching entry modules, 20 seconds of cadence and valid results. Each release overlay must supply both the playback and Lighthouse result at the same revision. Append directories in the same order after --after and --after-lh.

For the film comparison, serve 51ddcce locally and use the live root or a served copy of c13b25b. Pass both roots with trailing slashes and an output directory to [film-pixels.mjs](../../tools/performance/film-pixels.mjs). [film-start.mjs](../../tools/performance/film-start.mjs) takes just the candidate root. To reproduce the extra timing windows, run playback.mjs again with the filters still-water and last-orders, a fresh directory for each run and SAMPLE_MS values of 46000, 1000, 1000 and 1000. Pass the output CSV path, then those five directories in order to [film-repeats.py](../../tools/performance/film-repeats.py). Pass an output directory, root and both filters to [gpu-time.mjs](../../tools/performance/gpu-time.mjs) with SAMPLE_MS set to 15800.

The baseline playback window is six seconds. For a rolling baseline, append refreshed directories to the matching --before or --before-lh option. The last matching route file wins. The release window covers 20 seconds, longer than the 18.625-second Salt Circuit edit. Use the first six seconds on both sides for a duration-matched comparison. Sampling begins 250 ms after the first visible scene. Optional SHAPE=1 adds network shaping to playback for separate experiments. The report generator requires the standard host-network runs. The baseline began at [330b3d5](https://github.com/mcbradd/Bradd_VFX/commit/330b3d596eb8725f8240d8d982e55682abad31ac). Upstream Salt Circuit, Undertow and Ashfall changes were integrated through [fbebf7f](https://github.com/mcbradd/Bradd_VFX/commit/fbebf7fda6cf24919989dc7755426215c8a3dc59). The playback baseline starts at da54e84. Both sets of tests replace Undertow with 96f9432 and Ashfall with fbebf7f, in both camera modes. Use the recorded UTC timestamps to distinguish these samples. Match source versions and repeat alternating trials before inferring a speedup from a small difference.
