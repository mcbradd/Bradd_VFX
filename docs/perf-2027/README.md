# Scene performance

**Two of 135 cases met both targets.** Borrowing Time on Desktop and Workstation showed a usable scene before 500 ms and submitted at least 24 frames in each of the 20 measured seconds. Only Desktop also showed a second submission before 500 ms. No scene met both targets on all five profiles.

[Explore all measurements](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Download the CSV](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/measurements.csv) · [Measured build b6de036](https://github.com/mcbradd/Bradd_VFX/commit/b6de0364b587682c2ad10e95ef2674b851a3f301)

## January 1, 2027 release

The 23 scene plans below cover 27 routes. Redline, Ashfall, Undertow and Orrery each have directed and free views. The release tests used Chrome 159.0.8154.113 on Windows with one RTX 4090. Lighthouse 13.9.1 and the playback probe each ran all 135 cases, sequentially. The build stayed live throughout both runs. The gallery, lab, field and film scripts recorded by the two tests matched in every case.

| Profile | Median first draw, baseline → release | Under 500 ms | Mean ≥24 fps | Every second ≥24 | Both targets |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,295 → 1,940 ms | 1/27 | 25/27 | 23/27 | 0/27 |
| Tablet | 2,645 → 1,529 ms | 1/27 | 26/27 | 24/27 | 0/27 |
| Laptop | 2,251 → 1,406 ms | 0/27 | 26/27 | 24/27 | 0/27 |
| Desktop | 1,831 → 1,112 ms | 1/27 | 26/27 | 25/27 | 1/27 |
| Workstation | 1,874 → 1,194 ms | 1/27 | 26/27 | 22/27 | 1/27 |
| **All** | **2,407 → 1,406 ms** | **4/135** | **129/135** | **118/135** | **2/135** |

The median time to a usable scene dropped 41.6%. First draw was faster in 122 cases. On equal six-second windows the number averaging 24 fps or more rose from 117 to 129, and the number meeting the floor every second rose from 111 to 120. Two additional cases dipped below the floor later in the 20-second run. The best 20-second average was 56.85 fps. None averaged 60. Some shots have a 24 Hz source clock. The baseline includes ten six-second averages at or above 60. Refresh timing, other work on the machine, adaptive resolution and changes to the shots can affect comparisons.

Lighthouse's median performance score rose from 74 to 83. Median total blocking time fell from 954 to 452.5 ms and decreased in 132 cases. Largest contentful paint dropped from a median 628 to 559 ms, with 62 cases under 500 ms. That milestone can be a poster. No phone or tablet profile passed even that earlier milestone. The playback table counts visible scene draws on the host network. It cannot certify physical device performance or display scanout.

### Where the remaining time goes

- **Salt Circuit** was the slowest start. Mobile took 9.165 seconds, including 7.744 seconds spent in tasks over 50 ms before first draw. Next, separate geometry construction, material preparation and uploads by shot, and test off-thread generation against the opening edit. A smaller in-memory mesh does not imply an equivalent reduction in downloaded media.
- **Ashfall** submitted 12–15 frames in the first measured second of directed playback, then averaged about 24 across the remaining 19 seconds. Its full averages were 23.40–23.55. A separate warm phone-layout loop submitted every exposure once at 23.982 fps, with sound estimated 14.251 ms ahead at frame 181. That test uses the host CPU. Trace the first render, driver and audio handoff together before moving work between loading and playback. Free mode now omits redundant submissions of the same source pose. Its laptop and desktop runs each had a 23-frame second.
- **Undertow** reached 23.95 fps on directed Mobile. Both Mobile and Tablet had a 23-frame second. In the free view on Mobile the first six seconds went from 16.00 to 41.33 fps and the full run averaged 45.80. Profile the remaining shadow passes and worker startup on real handhelds before increasing memory use.
- **Borrowing Time** averaged 30.00–31.95 fps, including labeled half-frames estimated between 16 original exposures per second. Mobile, Tablet and Laptop dipped below 24 while the rest of the plates arrived. Pause and inspection use the original frames and scores. Estimated blinks and the loop seam can look softer. A fast first original does not guarantee immediate motion.
- **Mantle** rose from 11.67 to 56.00 fps on Mobile in the matched windows. Its full run averaged 56.05. Flash Point, Spool Up, Deadbeat and Breakdown still had at least one slow second on Workstation. Check the 4K buffer-size transitions against render-pass timings before changing the resolution policy.

The 13 slower starts occurred in Ashfall (eight across both cameras), Undertow (three) and Forest Delivery (two). The biggest increase was directed Ashfall on Tablet, from 4.51 to 5.73 seconds. Treat these as open regressions for paired investigation. A single run cannot establish causation. [Ash contacts](../ashfall-contact.md), [a diver animation change](https://github.com/mcbradd/Bradd_VFX/commit/32cfff28dd19412c00d609e286419a7505d62c6f) and [the portfolio lighting pass](https://github.com/mcbradd/Bradd_VFX/commit/6d95173532d7869d657a7b3f2f72169b42355c5a) landed between the baseline and the measured release. All are included. These are end-to-end differences across releases. No orders-of-magnitude improvement was measured.

### Validation and limits

- The gallery and film packs and camera controls passed. The live file comparison matched 266 changed site and spec files to the measured commit. Live checks covered the Redline homepage preview, direct shot and context recovery, reduced motion, all eight gallery studies, five film players, 64 Pressure pauses, Tide Pools startup and fallback, and Ashfall handoff, touch, contact and preview failure.
- The latest Undertow renderer matched its synchronous reference at 60 sampled views with pose workers enabled and again with workers blocked. The switch test also withheld all replies. The Borrowing Time worker matched 480 frame and crop comparisons. The original plate and both opening fallbacks passed 720 source comparisons in total.
- During implementation, Redline matched its then-current reference in 615 startup and 615 settled frames. A Still Water shader change was reverted after a one-level difference. Strict pixel checks found small variations in [Pressure](smoke.md#paired-comparisons) and [Tide Pools](water.md#seek-and-orbit-comparisons), including variation in unchanged controls. The paired checks and later seek reruns are recorded in their plans. The pre-lighting checks apply to the art used in those trials.
- The final [local-to-live comparison](../../tools/performance/compare-scenes.mjs) covered seven sampled views per scene. Of 161 pairs, 156 matched exactly. The other five pairs differed by at most one RGB level out of 255, at 43 pixel locations in total. These were Surveyor (2), Breakdown (22) and Salt Circuit (19). Repeating unchanged local renders also changed four Surveyor pixels and three Breakdown pixels. Comparing two live runs reproduced the Salt Circuit difference and one Surveyor pixel. The strict equality check failed. These comparisons test the delivered renderer against the same build locally. The concurrent lighting and animation changes prevent treating them as proof of exact visual equivalence to the earlier artwork.
- Scene plans distinguish implemented work, experimental results and proposals. Hardware qualification, repeated alternating cold runs, and unshipped proposals remain open. No physical handheld measurements were available.

## What changed

The [shared plan](shared.md) covers the renderer, request order, measurement and rollback. Compact r188 modules preserve all 448 core and 443 module exports, the common core instance and shader chunks. With the same local gzip settings the pair shrank from 432,862 to 224,769 bytes. At the mobile profile's 1,638.4 kbit/s even the smaller pair alone takes roughly 1.10 seconds without latency. That constraint applies to cold full-quality Three.js scenes on this link.

| Scene and research | Implemented changes |
| --- | --- |
| [Redline](redline.md) | Start mesh decoding with a viable context, consolidate beacon evaluation and trim transparent tyre trail rows. |
| [Tide Pools](water.md) | Start the sunlight program while assets arrive and share interpolation offsets and repeated simulation states. |
| [Pressure](smoke.md) | Build the room while maps decode and omit dormant impact work. |
| [Ashfall](ashfall.md) | Generate terrain in the mesh worker, bound lava generation and skip identical exposures in free play. |
| [Surveyor](walker.md) | Accumulate indexed terrain normals directly and reuse the common edge of adjoining strips. |
| [Undertow](undertow.md) | Overlap seven inputs, streamline rig, vegetation and wake calculations, and prepare upcoming directed poses and parallelize slow free-camera poses. |
| [Flux](flux.md) | Allocate glow buffers on demand and avoid zero-contribution shadow taps. |
| [Monolith](monolith.md) | Preserve the rain diagonal with a strip and isolate tree shading. |
| [Eclipse](eclipse.md) | Reuse ray and gas calculations and eliminate zero star contributions. |
| [Bloom](bloom.md) | Skip unused comparison shading and retain a valid shadow pose. |
| [Orrery](orrery.md) | Reuse instrument geometry and shade the selected observatory surface. |
| [Borrowing Time](pilot.md) | Decode a lossless opening slice and add labeled motion-estimated half-frames to the original 16 fps plates. |
| [Flash Point](fire.md) | Reuse static sun shadows, tighten conservative bounds and avoid hidden spark updates. |
| [Spool Up](engine.md) | Share blade geometry, merge mirrored stages and batch bolts. |
| [Mantle](silk.md) | Reuse rigid cap offsets, factor per-column cloth terms and accumulate normals into typed arrays. |
| [Long Grass](meadow.md) | Overlap loaders, write blade matrices directly and skip unused wind terms. |
| [Deadbeat](clock.md) | Instance dial marks and reuse identical gears. |
| [Breakdown](arc.md) | Index the capsule meshes and upload only the active range. |
| [Still Water](still-water.md) | Build each cut’s crests on first use and share wave calculations. Keep the original lake shader after a pixel mismatch. |
| [Last Orders](last-orders.md) | Build cuts in edit order, pack boat geometry, reuse foam samples and share posed transforms across passes. |
| [Contour](contour.md) | Pack the palm subdivision directly and retain the stone clay shadow during camera moves. |
| [Forest Delivery](forest-delivery.md) | Skip normals for hidden sources and precompute lip and snail samples. |
| [Salt Circuit](salt-circuit.md) | Share immutable vehicle geometry between shots, index by finish and use pigment uniforms across 21 paint rows. |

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
$env:REVISION = git rev-parse HEAD
node tools/performance/lighthouse.mjs ../release-lh
$env:SAMPLE_MS = '20000'
node tools/performance/playback.mjs ../release-playback
python tools/performance/report.py --before ../baseline --before-lh ../before-lh --after ../release-playback --after-lh ../release-lh --output docs/perf-2027
```

The baseline playback window is six seconds. For a rolling baseline, append refreshed directories to the matching --before or --before-lh option. The last matching route file wins. The release window covers 20 seconds, longer than the 18.625-second Salt Circuit edit. Use the first six seconds on both sides for a duration-matched comparison. Sampling begins 250 ms after the first visible scene. Optional SHAPE=1 adds network shaping to playback for separate experiments. The report generator requires the standard host-network runs. The baseline began at [330b3d5](https://github.com/mcbradd/Bradd_VFX/commit/330b3d596eb8725f8240d8d982e55682abad31ac). Upstream Salt Circuit, Undertow and Ashfall changes were integrated through [fbebf7f](https://github.com/mcbradd/Bradd_VFX/commit/fbebf7fda6cf24919989dc7755426215c8a3dc59). The playback baseline starts at da54e84. Both sets of tests replace Undertow with 96f9432 and Ashfall with fbebf7f, in both camera modes. Use the recorded UTC timestamps to distinguish these samples. Match source versions and repeat alternating trials before inferring a speedup from a small difference.
