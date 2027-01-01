# Scene performance

This investigation covers 23 scenes and 27 playback routes. Redline, Ashfall, Undertow and Orrery each have a directed and a free view. The acceptance targets are under 500 ms from a cold navigation to the first usable scene and a sustained 24 fps or higher, with 60 fps preferred. There is no universal pass on the baseline. The detailed plans record the research and local tests at the time of each experiment. Use the release measurements for end-to-end results. Further experiments and hardware qualification plans describe future work.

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
