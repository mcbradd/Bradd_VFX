# Performance research and release criteria

## January 2027 performance audit

The [agent handoff](perf-2027/agent-notes.md) indexes the 23 scene specifications, the errors encountered during testing and the release checks. The [five-profile matrix](perf-2027/README.md) covers 27 routes. Three of 135 cases reached a usable draw in under 500 ms and at least 24 draws in every sampled second. Physical devices remain unverified. The later [Ashfall shader and camera work](perf-2027/ashfall.md#hatch-shaders-and-camera-motion) has separate evidence.

The public entry points come from the homepage links. From 340347f onward, Ashfall opens the [directed film](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall). Run the [free camera](https://mcbradd.github.io/Bradd_VFX/studies/#ashfall) separately as `ashfallFree`. The performance scripts include both by default. See [gallery](perf-gallery.md), [lab](perf-lab.md) and [Tide Pools](perf-tide.md) for the implementation plans and evidence for each effect.

## Final Lighthouse results

[Six live pages and the final Redline change](perf-closeout.md) separates measured performance from the subsequent rain contact optimization.

## Iteration 45

[Ashfall hatch startup and six-route tests](perf-iteration45.md) covers GPU waits, map lifetimes, Redline startup cost, Pressure visibility, Tide Pools filtering and Surveyor terrain.

## Iteration 44

[Ashfall plume sampling and six-route research](perf-iteration44.md) covers transparent samples, GPU attribution, visibility, compiler traces, camera controls and asset budgets.

## Iteration 43

[Surveyor finish maps and rejected scene changes](perf-iteration43.md) compares working memory, startup, GPU timing and full-resolution image tests.

## Iteration 42

[Stable film layout and rejected compression trials](perf-iteration42.md) covers streaming HTML, exact texture restoration, Tide Pools CPU costs and Redline shader differences.

## Iteration 41

[Vector prediction, WAV restoration and Pressure comparison](perf-iteration41.md) covers both browser transport changes and the rejected shader trial.

## Iteration 40

[Exact arm geometry and startup experiments](perf-iteration40.md) records the packing invariant, counterexamples, 1080p comparisons and rejected motion and import trials.

## Iteration 39

[Redline exposure targets and Ashfall skin data](perf-iteration39.md) covers lifetime analysis, repeated frame comparisons, driver checks and the new helmet revision.

## Iteration 38

[Compiler tradeoffs](perf-iteration38.md) records the 494-sample Pressure rejection and repeat-order Redline timings.

## Iteration 37

[Ashfall geometry and texture trials](perf-iteration37.md) compares exact geometry reconstruction with progressive JPEG encoding and records the live animation results.

## Iteration 36

[Ashfall animation transport](perf-iteration36.md) covers the 153-joint take, fallback behavior and exact frame checks.

## Iteration 35

[Redline CPU geometry storage and live Pressure results](perf-iteration35.md) includes single-draw and segmented trials, wire reconstruction, rain, context recovery and memory checks.

## Iteration 34

[Pressure shadow reuse and GPU pass experiments](perf-iteration34.md) covers caster consistency, camera cutaways, restoration, timing and rejected shader changes.

## Iteration 33

[Six live retests, worker costs and startup scheduling](perf-iteration33.md) includes the direct WebP comparison, remaining budgets and the latest experiment decisions.

## Iteration 32

[Exact Tide Pools mineral reconstruction and Pressure Mesh shadows](perf-iteration32.md) records the CPU tradeoff, pixel tests and rejected reflection and foam experiments.

## Iteration 31

[Exact Ashfall suit delivery and indexed wire inspection](perf-iteration31.md) includes all six public measurements, loader experiments, recovery and buffer costs.

## Iteration 30

[Surveyor pose and shadow reuse](perf-iteration30.md) covers paused camera work, startup trials, corrected Pressure comparisons and the replacement Ashfall suit.

## Iteration 29

[World-space Ashfall](perf-iteration29.md) records the new reference renderer, shader scheduling, indexed geometry, transport and public measurements.

## Iteration 28

[Homepage, Redline and Pressure compilation](perf-iteration28.md) covers paired launches, camera and depth checks, rejected variants and temporary memory costs.

## Iteration 27

[Six public destinations and the extra free camera](perf-iteration27.md) covers the new Ashfall baseline, texture storage, Pressure shader tests and Surveyor material generation. The earlier Ashfall mesh and plume results apply only to the retired renderer.

## Iteration 26

See the [production Ashfall retest](perf-iteration26.md#ashfall-on-pages--753ea62) for the earlier live time, transfer and GPU measurements.

[Ashfall suit delivery and wireframe inspection](perf-iteration26.md#ashfall-suit-delivery-and-wireframe-inspection) covers the lossless mesh format, first inspection, camera comparison and launch tests. The same investigation records the [Surveyor buffer tradeoff](perf-iteration26.md#surveyor-preview) and [Pressure compiler and depth failures](perf-iteration26.md#pressure-volume-stages).

## Iterations 24 and 25

The [Pressure and Redline trials](perf-trials.md) explain why a faster compiler trace and fewer vertex submissions did not justify a renderer change. The [transfer budgets](perf-trials.md#what-the-current-transfer-budgets-require) quantify the minimum scope of delivery changes on each route.

## Latest results

See the [live Surveyor retest](perf-measurements.md#fourteenth-release--surveyor-on-pages), [Pressure precision tests](perf-measurements.md#pressure--moving-time-calculations-out-of-the-ray-loop) and [Ashfall geometry tradeoffs](perf-measurements.md#ashfall--index-storage-and-submission-cost).

The [Surveyor startup experiment](perf-lab.md#fourteenth-iteration--surveyor-first-draw) records six paired launches, driver recovery tests, 433 rendered comparisons and the measured heap tradeoff.

See the [live launch and GPU measurements](perf-measurements.md) for a54942a and the [follow-up Pressure compiler traces](perf-measurements.md#thirteenth-iteration--isolate-the-startup-bottleneck). The requested 90% reductions remain open.

## Initial live desktop Lighthouse run

Fresh Chrome profiles, Lighthouse desktop performance preset, production GitHub Pages, December 30 2026. Times are milliseconds. The report window may end before the scene has finished loading.

| Entry | Score | LCP | Blocking | Transfer bytes | Main thread |
|---|---:|---:|---:|---:|---:|
| Homepage |100|657|11|4,685,263|372|
| Redline |96|495|169|1,243,754|542|
| Tide pools |100|608|5|21,161,433|566|
| Pressure |97|577|152|18,016,184|790|
| Ashfall |100|373|63|2,454,131|331|
| Surveyor |80|425|457|4,761,800|1,732|

[Chrome's LCP definition](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-largest-contentful-paint) concerns visible content. A poster can win before the first orbitable frame. Track navigation to the live CSS transition separately, including TTFB. Confirm the transition follows a draw and verify input. Use fresh processes and 1920 × 1080 CSS pixels at DPR 1. Keep the preview motion timestamp, received encoded body bytes through readiness and four seconds later, renderer task duration, JS heap sample and frame costs separate. CDP task duration excludes GPU work. A heap sample excludes native texture memory. Use [DevTools traces](https://developer.chrome.com/docs/devtools/performance/reference) for attribution. Never sum unrelated units. A pass requires at most 10% of baseline elapsed time and resource use independently for every requested scene. Report medians and variation, instrument the full cycle before claiming a pass. Include late work and equal-resolution active frames. The homepage is an additional benchmark.

## Homepage implementation and review

1. Delay the 224 KB original reel poster until its hidden dialog opens. Keep the full video and controls. Request the exact digest-versioned car once at low priority with matching CORS mode. Verify consumption in the network log. [Preload guidance](https://web.dev/articles/preload-critical-assets)
2. The 2.92 MB standard preview accounted for 62% of the first report. The alternate HD copy occupies 6.29 MB. Bound speculative read-ahead while preserving both streams. The [ISO BMFF byte stream format](https://www.w3.org/TR/mse-byte-stream-format-isobmff/) allows a single decoder timeline with a movie header and consecutive fragments. Use [FFmpeg stream copy and movie fragments](https://ffmpeg.org/ffmpeg-formats.html) and [MSE playback](https://web.dev/articles/fast-playback-with-preload). Verify all decoded frame hashes. Keep native delivery for unsupported clients, constrained networks and errors. Abort on handoff and reopen native media at the correct clock on context loss.
3. Adversarial review rejected a 1.5 s looping stub. Reordered H.264 frames span that boundary, and restarting the clip would rewind the 15 s handoff clock. Use complete keyframe groups with the original presentation timestamps. Prefer separately addressable groups to a dependency on [HTTP 206 handling](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Range_requests). Test slow startup, fallback, autoplay, pause, looping, offscreen suspension and restore. Reject earlier motion stalls, duplicate fetches or frame differences. Keep scene budgets, lens, lighting, shading and camera limits unchanged. Do not use smaller adaptive buffers as evidence of improvement.

## Cycle one review and acceptance record

The desktop baseline used Lighthouse 13.9.1 in Chrome 159. Three separate 1080p Chrome processes per URL ran on an RTX 4090 using ANGLE D3D11. These are production medians. The time range shows the minimum and maximum ready times. Other GPU jobs overlapped some runs. Repeat on an idle machine before drawing close timing comparisons.

| Entry | Live ready ms | Range ms | Encoded body bytes at +4 s | Startup task ms | Task ms next 4 s |
|---|---:|---:|---:|---:|---:|
| Home |4897|3733–5616|4,672,660|268|368|
| Redline |3649|3639–4415|3,135,056|298|533|
| Tide pools |2400|2273–3228|19,967,792|544|973|
| Pressure |5294|4665–5590|18,001,859|984|642|
| Ashfall |1869|1642–2633|2,418,379|520|287|
| Surveyor |2214|2151–2508|4,751,185|1488|787|

The first candidate deliberately omits the proposed mesh preloads. Five paired local trials found earlier requests but slower median readiness. The gallery measurements in the table cover the first live frame. Redline loads a further 1.93 MB of sound after that milestone. Keep the original soundtrack intact.

* Redline uses 28 instead of 40 bytes per uploaded car vertex. The resulting 2,547,360-byte saving applies to 212,280 vertices. Positions, normals, 630,204 indices and 512 contact points were checked. The directed and inspection suite matched all 615 frames and four upgraded samples at 1080p. Ashfall matched all 495 samples. Its geometry is unchanged in cycle one.
* Pressure and Surveyor stop polling at rest. Both went from 30 callbacks per half second to zero. Of 71 fixed 1080p comparisons, 70 matched exactly. The Pressure split sample changed by one channel level on 3,598 pixels, also seen in a same-version repeat. Both builds showed a pre-existing Pressure context-restoration discrepancy. The media check verified the 361 frames, AAC and both cues. Eighteen mobile and desktop control combinations passed. Surveyor terrain changed independently in commit 7ea4f5f after baseline. Its smaller preview must be excluded when attributing savings to this work.
* The [water tests](perf-tide.md) distinguish repeat variability from deterministic map changes. The homepage and desktop water previews use the original coded frames. Water has only two keyframes in 18 seconds. Append the one-second fragments in sequence and return to native delivery for a seek. Mobile water keeps its native file. Paused seek to 14.70 s initially failed to fetch media. Setting preload and reloading on fallback fixed the problem. Eight tests covered pause, seek, two missing segments, a stall, mobile, reduced motion and a full loop.
* The homepage test exercises the preview, 3D handoff, orbit, pause, forced context loss and recovery, reel dialog and interactive Redline navigation with motion enabled and reduced. No subpixel geometry was discarded.

## Reproduction

Use Node 24, Chrome and a temporary copy of tools/performance with lighthouse@13.9.1 and playwright@1.66.1 installed locally. Set CHROME_PATH if Chrome is outside the system default. Run the following with no other GPU jobs. The two audit scripts default to production. Give them separate output directories for each build. Probe output appends to probe.jsonl. Supply a local server with byte ranges and a /Bradd_VFX/ mount for the player tests.

```sh
node lh.mjs reports
node probe.mjs frames https://mcbradd.github.io/Bradd_VFX/ 3
node check-home.mjs http://localhost:8414/Bradd_VFX/
node lab-preview.mjs
```

Rebuild media with python tools/pack-preview.py when the source masters change. Compare the listed folder names, counts, codec profile, frame offset and duration with the call sites in index.html and studies/lab/lab.js. Keep the earlier native files for fallback. Edit studies/lab/preview.js and refresh the homepage copy with python tools/pack-gallery.py followed by python tools/pack-gallery.py --check.
## Surveyor cycle two

The stable5 terrain builds twenty grids of 188 × 32 cells. Each has the same triangle indices. Use one immutable Uint16 index attribute for all twenty, preserving winding, barycentrics, normals and every material. This removes 19 × 36,096 × 2 = 1,371,648 bytes of duplicate index data per copy, including the corresponding WebGL uploads. The skyline uses another topology. [Three.js geometry index](https://threejs.org/docs/#api/en/core/BufferGeometry)

The terrain generator samples a 3 × 3 neighborhood twice per point. Cache the immutable sample data per cell in a bounded table, retaining double precision, hash inputs, iteration order, support and clipping. Cache the most recent sector landmark and return a copy to route callers. Reuse each strip's exact double precision center heights during rock placement. Review flagged negative coordinates, density thresholds, seed collisions, object aliasing and changes to arithmetic order. Check every position, normal, color, UV, triangle and instance transform across seeds, terrain extremes and reverse travel, plus existing pose tests. Reject a cache that slows construction or increases overall storage. Retain unchanged world-space controls and camera.

The first terrain trial compared 170,806,440 bytes including repeated visits, negative coordinates and changed terrain. It preserved the data but five paired fresh launches put the median live transition at 1,778 versus 1,640 ms. A second attempt starting the rig while the driver initialized also lost time, 2,265 versus 2,090 ms. Both experiments were dropped. The release shares the immutable index only. Seven alternating pairs measured 1,691 to 1,675 ms for readiness, 1,651 to 1,632 ms for task time and 898 to 892 MB sampled private process memory. The small timing difference is inconclusive. The 95% reduction in duplicate grid index allocation is exact. The 32-pose sweep on the new glide1 animation initially differed by one level at 11 pixels in Route view. All 32 matched on repeat. The current geometry comparison matched across 170,806,440 bytes. Gait, contacts and motion limits passed the 64,800-pose test. The first comparison across mismatched animation revisions was discarded.

## First live retest and second release review

The first live release, 7901ee3, passed both Pages and camera workflows. All 69 changed runtime files matched production byte for byte. The homepage preview, recovery, reduced motion and Redline navigation passed on the public site. The second Lighthouse pass measured the following.

| Entry | Score | LCP ms | Blocking ms | Transfer bytes | Main thread ms |
|---|---:|---:|---:|---:|---:|
| Home |100|348|0|2,466,837|238|
| Redline |100|524|81|1,243,628|388|
| Tide pools |98|506|124|13,465,633|1,266|
| Pressure |95|441|178|17,888,203|789|
| Ashfall |99|410|109|2,454,062|427|
| Surveyor |71|914|847|4,596,568|2,391|

Concurrent load affected the first retest. One Pressure launch missed the 20 s transition deadline. The other two took 4.55 and 9.10 s. Median readiness was 5.03 s for Home, 5.44 for Redline, 2.85 for Tide pools, 1.80 for Ashfall and 2.53 for Surveyor. None passed the 90% time budget. The audit window captured different amounts of rendering and used different network conditions. Keep these data points and repeat after integration. [Lighthouse score variability](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring)

For both Redline entries, independent local traces show a delay of about 4–5.5 s between WebGL program link and observed completion. The car fetch completed before linking finished. The renderer already [links programs in batches](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) and uses [nonblocking completion queries](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile) where supported. An early depth mask cannot simply discard backdrop samples behind the car because translucent mud writes depth, and screen derivatives cross outlines. With the road and street taking 28–41% of measured draw cost, even perfectly removing 30% of their samples would save about 8–12% before overhead. Keep full sampling. Review rejected a conditional plume shortcut on Ashfall after median GPU time rose from 4.16 to 4.69 ms. The [gallery](perf-gallery.md), [Pressure](perf-lab.md) and [Tide pools](perf-tide.md) notes cover measured alternatives and verification.

The proof standard applies to each optimization independently. No code removes a geometric feature based on camera coverage. No time or resource target is satisfied by switching to the still image, muting the soundtrack, reducing camera freedom, shortening playback or lowering the drawing buffer.

## Live audit of 7e2642d

The second release passed both GitHub workflows. All 123 changed runtime files in scope matched local bytes on GitHub Pages. Browser tests confirmed the homepage transition, orbit controls, forced WebGL recovery, reduced motion and Redline navigation. The corrected Surveyor comparison used the concurrent hoses2 revision on both sides. All 32 poses matched at least once over two runs. One inspection pose in each run showed up to 17 pixels varying by one level. Terrain motion, lighting, shading, animation and camera parameters are unchanged by the performance patch.

The following is the single desktop Lighthouse retest of each live URL. The table compares transfer with the initial run. Every scene misses its 10% transfer budget. The lab scores regressed, particularly in blocking time. Neither CPU nor wall-clock savings follow automatically from sending fewer bytes.

| Entry | Score | LCP ms | Blocking ms | Bytes | Reduction | Main thread ms |
|---|---:|---:|---:|---:|---:|---:|
| Home |100|594|47|2,467,295|47.3%|385|
| Redline |100|514|30|1,243,797|~0%|343|
| Tide pools |84|596|345|11,752,247|44.5%|1,840|
| Pressure |81|643|430|11,279,816|37.4%|1,470|
| Ashfall |100|363|79|2,037,915|17.0%|356|
| Surveyor |77|602|534|4,527,979|4.9%|1,778|

All 18 fresh live Chrome launches completed the ready transition. These medians measure the live CSS signal after drawing, without compositor confirmation. Tests ran sequentially on a shared workstation. Treat the one percent change for Tide pools as inconclusive. Peak native allocations are not included. The transfer column includes four seconds of active playback following the transition.

| Entry | Base ready ms | New ready ms | Target ms | Body bytes | Startup task ms | Task ms next 4 s | JS heap MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| Home |4,897|3,776|490|2,453,051|295|434|8.66|
| Redline |3,649|3,350|365|3,135,115|269|567|8.09|
| Tide pools |2,400|2,379|240|11,735,910|488|941|21.44|
| Pressure |5,294|4,605|529|10,595,851|952|562|12.81|
| Ashfall |1,869|1,680|187|2,002,218|439|246|4.06|
| Surveyor |2,214|2,130|221|4,517,390|1,225|739|14.04|

The live Redline car alone is around 805 KB, against a 124 KB total Lighthouse budget. Tide pools still needs about 3.02 MB of lossless simulation caches, against 2.12 MB total. Ashfall still needs a 1.66 MB suit, against 245 KB total. These are measured costs of the tested representations. They do not establish a mathematical lower bound for all representations. Pressure's video is only one part of its cost. Removing the entire original preview still leaves multiple times its budget. The Surveyor timing profile in Chrome concentrated in WebGL context creation and the first uses of Three.js programs. Keep the tests for texture upload, actual scene draws, presentation and controls separate when evaluating a renderer redesign.

A third Redline experiment tested dynamic bounds for the city, traffic and 4 × 6 wet-light loops. Each retained all samples and matched ten test poses. Stage startup measured 2.77 s for the original and 2.84, 2.87 and 3.12 s for the variants. The combined version took 4.75 s on a reverse-order retest. Retain static loops. [Three.js renderer compilation](https://threejs.org/docs/pages/WebGLRenderer.html) and [GPU timers](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) are useful for separating link delay and draw duration. Never treat a disjoint result as a valid timing.

## Recovery review after the audit

A rejected media request already triggered native fallback. A stalled request could leave playback frozen if scene initialization also failed. Add a 12-second per-fragment deadline and clear it on completion. Handoff cancellation must not restart hidden video. A second issue concerned reduced motion, where a scrub could occur before any media URL existed. Retain the selected timeline position across the first play, including selections outside Surveyor’s four-second preview. Ignore superseded play promises. Tests exercise rapid pause and resume, native time offsets, playback at 3.4 and 14.7 seconds, and all three stalled media routes with the test timer shortened. The post-audit patch leaves rendering and the encoded media unchanged.

Run node preview-recovery.mjs against a local mount with the same trailing slash as check-home.mjs. The full.mjs tool accepts an output directory and two root URLs. It measures submitted draws, vertex or index references and time between animation callbacks for 19.5 seconds after startup. It does not measure actual GPU time or prove identical frame contents. Check dimensions before comparing results. The probe now exits unsuccessfully on a readiness timeout and preserves the failed attempt in its JSON lines.

## Sustained rendering

A separate 19.5-second instrumented local playback test captured draw calls and renderer task time. These are single samples on a shared machine with native adaptive pacing. Baseline was f123f12. The candidate used the optimized assets at 7e2642d, with preview recovery work in progress on the lab routes. Surveyor includes independent animation changes through hoses2. Each row shows baseline and candidate. The buffer pixel count is the average on a drawn frame. A draw is a WebGL submission. Indexed references include repeated vertices. Task time measures renderer CPU work per frame, including probe overhead. It excludes GPU execution.

| Entry | Draws per frame | Mean buffer pixels | Task ms per frame | Frame interval p95 ms |
|---|---:|---:|---:|---:|
| Home | 62 → 62 | 1,070,700 → 1,070,700 | 0.55 → 0.73 | 16.8 → 16.8 |
| Redline | 62 → 62 | 1,595,552 → 1,595,552 | 1.15 → 1.40 | 16.8 → 16.8 |
| Tide pools | 20 → 20 | 1,010,975 → 1,010,975 | 3.89 → 3.82 | 16.8 → 16.8 |
| Pressure | 154 → 154 | 1,239,203 → 1,239,203 | 2.34 → 3.49 | 16.8 → 16.9 |
| Ashfall | 8 → 8 | 1,165,693 → 1,046,981 | 0.67 → 0.49 | 33.3 → 33.3 |
| Surveyor | 266 → 372 | 849,325 → 849,325 | 4.24 → 3.96 | 17.0 → 16.9 |

The active scene cost remains substantial. No uniform reduction in submission count or CPU work occurred. Ashfall ran at different adaptive resolutions. Its timing difference earns no fidelity-preserving speed credit. Separate fixed 1080p comparisons retained the geometry, materials, sample counts, settings and scene camera. No adaptive resolution thresholds were changed. First live readiness, full-loop playback, equal-frame render cost, GPU memory and transfer remain separate acceptance criteria. The 90% target remains open.
## Fourth iteration · overlap driver startup and Tide Pools assets

The previous release waited for driver warmup and main WebGL context creation before beginning the Tide Pools batch. The implementation now discovers the selected module, common code and engine from the document head. When the driver worker starts, the resolved water module starts one asset batch while the worker runs. The renderer consumes its result exactly once. Without worker support, build starts the batch directly. The batch retains the existing loader, request list, fallback order, camera, geometry, shader variants, render size and shadow passes. Failures are observed even if WebGL creation fails first. Work already in flight may finish on a preview-only device.

### Review and discarded variants

- Module and asset discovery can consume the bandwidth needed for preview motion. A first experiment moved median motion from 653 to 807 ms at 65 ms simulated latency. Lowering the priority of all three modules delayed median live readiness from 4.26 to 4.46 s. Both variants were rejected.
- The accepted experiment hints only the first video segment on desktop with normal motion, supported MSE codec and a suitable connection. The URL and credentials must match the runtime fetch. Check for duplicate requests and avoid this hint for mobile, reduced motion and data saver. A change of media settings during navigation can leave an unused hint.
- Pressure and Surveyor startup variants produced inconsistent results, including delayed preview motion. Their rendering and loading code retain the prior order. Starting Pressure geometry ahead of its environment and cinders risks replacing the intended background or perturbing the debris seed sequence. Parallel shader passes share mutable render targets and are unsafe without isolation.

### Controlled measurements

Three pairs of new Chrome processes on localhost used 1920 × 1080, 65 ms latency, 5 MB/s downstream and 1 MB/s upstream. The reference was f88cd8b. The candidate preserved that revision's Surveyor rig. Times in milliseconds are from navigation start. Live means the canvas acquired its live class after drawing. The measurements do not establish compositor latency.

| Trial | First lab asset | Preview playing | Live 3D |
|---|---:|---:|---:|
| 1 | 883 → 668 | 888 → 543 | 3906 → 3842 |
| 2, reversed order | 876 → 649 | 619 → 698 | 4277 → 4065 |
| 3 | 990 → 700 | 687 → 539 | 4187 → 4218 |

Median preview start improved 21% and median live readiness improved 2.9%. The ranges overlap. No duplicate resource entries occurred. Transfer through readiness depended on which preview segment was in flight. This change earns no resource reduction credit. The 90% requirement remains open.

All 25 paired 1920 × 1080 RGB readbacks matched exactly on an RTX 4090, including eight orbit positions, time changes, reverse seeks, pass changes and variants. These samples cover a subset of the camera domain. Separate failures of the shore texture and WebGL context retained moving preview playback. The camera control checks, stalled segment recovery and rapid resume checks passed. Resume checks verify the UI clock and playback, not exact video frame identity during the seek.

### Redline contact regression

The 28-byte vertex record stores its part ID at byte 25. A remaining float index crossed into the next record. Original and corrected production data produced identical sets of 512 and 2,048 contacts with both mesh transports. A synthetic wheel above a roof exposes the bug that the real car masked. Run `node tools/performance/roof-contacts.mjs` to verify the boundary at part 14.

## GPU timing after iteration four

Chrome on the local RTX 4090, with the original f123f12 and candidate bf4b605 at a 1920 × 1080 viewport. One fresh browser per route and revision recorded 19.5 seconds of playback after a 600 ms settling period. Some unrelated browser fixture and camera tests ran on the same machine. No disjoint queries were reported. WebGL 2 timer queries span the first draw through the end of its animation callback. These durations include GPU waits within that interval and exclude earlier uploads, compositing, startup and other callbacks. Disjoint and unresolved queries earn no credit. The application retains its adaptive rendering behavior. Compare the buffer areas before interpreting the time change. Different Pressure and Surveyor art and motion also affect the results.

| Route | Median GPU ms | p95 GPU ms | Mean buffer pixels | Draw calls per sample | Samples | Discarded or pending |
|---|---:|---:|---:|---:|---:|---:|
| Homepage | 4.79 → 4.53 | 7.65 → 7.83 | 1,070,700 → 1,070,700 | 62.03 → 65.50 | 1170 → 1170 | 0 → 0 |
| Redline | 4.33 → 2.89 | 8.68 → 6.28 | 1,595,552 → 1,595,552 | 61.97 → 64.25 | 1163 → 1159 | 0 → 0 |
| Tide Pools | 3.32 → 3.06 | 5.18 → 4.09 | 1,010,975 → 1,010,975 | 20.00 → 20.00 | 1170 → 1170 | 0 → 0 |
| Pressure | 4.50 → 4.48 | 6.23 → 6.41 | 1,239,203 → 1,239,203 | 152.87 → 157.72 | 1170 → 1159 | 0 → 0 |
| Ashfall | 4.45 → 4.49 | 5.68 → 6.27 | 2,073,600 → 2,073,600 | 7.68 → 7.68 | 1170 → 1170 | 0 → 0 |
| Surveyor | 4.73 → 4.77 | 7.04 → 7.49 | 849,325 → 849,325 | 265.64 → 390.70 | 1170 → 1167 | 0 → 0 |

Use `node tools/performance/gpu-time.mjs <output-folder> <site-root>` with Playwright, Chrome and EXT_disjoint_timer_query_webgl2. The timestamps measure a frame interval on the GPU beginning at the first instrumented submission. Buffer area is measured on the context, excluding intermediate targets. No scene demonstrated a 90% reduction. Redline showed the largest change in median GPU time, about 33%. One playback sample per build cannot establish a repeatable gain.

## Sixth iteration · preview stalls and Tide Pools render passes

The fifth homepage Lighthouse trace received 65,536 bytes of the second video segment before the 12-second deadline. The subsequent native fallback cost about 2.92 MB. A Redline module was also delayed. A single stalled segment can be retried, while an origin-wide delay may affect both attempts.

### Preview policy and tests

Keep the initial segment on its original path, including reuse of preloaded bytes. For a subsequent segment, reset a 1.5-second idle timer on each delivered chunk. If delivery stops during visible playback, abort that attempt and request the same segment once using a stable retry URL. Keep the absolute 12-second fallback deadline across both attempts. A handoff cancels either request. If the player times out while hidden or paused, defer native playback until visible resume. The media bytes, ordering and timestamps are unchanged. A retry may duplicate partial transfer and consumes stream processing time. It cannot guarantee a faster network.

Run `node tools/performance/segment-retry.mjs` from the repository root with Express, Playwright and Chrome. The local server sent 65,536 bytes and held the response open. The homepage and Tide Pools passed 1.45 seconds of playback around 2.1 seconds after the stall, each with one retry and no full movie request. A slowly progressing 266,216-byte segment arrived once without a retry. Two stalled attempts discarded 131,072 bytes and triggered one native fallback. Pause, hidden timeout, paused timeout, handoff and release during retry also passed. These are controlled failure cases. They do not quantify average production latency.

### GPU work

Clay and Mesh replace every Tide Pools surface material. Keep the wave, impact and visible raindrop state current. Skip slope-map rasterization, refraction, caustics and reflection while their outputs have no consumers. Mesh is unlit, so retain its pending shadow updates. A Clay shadow refresh triggers another refresh on the next beauty draw. Effects and Split still prepare all original targets.

In short local WebGL timer samples, Swell Clay and Mesh each went from 19 to 9 submissions. Rain went from 21 to 10. Final retained 20 and 22 respectively. The drawing buffer area remained 1,010,975 pixels. Median Swell Clay GPU time was 0.50 → 0.11 ms and Rain Clay was 1.40 → 0.26 ms. Short runs were noisy, especially for Final. These results apply to the two inspection passes only.

The horizon is loaded asynchronously during orbit. Uncontrolled sequences sometimes paired different levels of detail. A test harness first held the horizon loaded and then held it unloaded in both versions, leaving the render code intact. All 84 pairs per state matched exactly at 1920 × 1080. The samples include all four variants, five passes, zoom and pitch extremes, and returns to Final. This does not prove parity for every continuous camera position.

### Rejected Redline experiment

In three cold Chrome processes per condition, the existing split backdrop reached interactive readiness in 4.35, 3.95 and 3.84 seconds. Linking the combined backdrop immediately took 7.41, 7.53 and 7.19 seconds. Retain the split startup and later upgrade. The 90% overall goals remain unmet.

## Ninth iteration · where the budgets go

Before the ninth release, 48 desktop Lighthouse reports across ten site revisions yielded the following bounds. Each row uses the original largest contentful paint and live canvas median times divided by ten. First byte uses Lighthouse's metrics.timeToFirstByte in the same simulated navigation as its paint measurement. The live canvas marker comes from separate browser runs and should only be compared with other live runs.

| Page | Reports | Paint target ms | Best first byte ms | Median first byte ms | Live 3D target ms | Transfer target B | Best transfer B |
|---|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 8 | 65.7 | 165 | 206.5 | 489.7 | 468,526 | 2,466,837 |
| Redline | 7 | 49.5 | 172 | 189 | 364.9 | 124,375 | 1,243,628 |
| Tide Pools | 8 | 60.8 | 202 | 277.5 | 240.0 | 2,116,143 | 11,752,247 |
| Pressure | 10 | 57.7 | 177 | 243 | 529.4 | 1,801,618 | 10,070,491 |
| Ashfall | 7 | 37.3 | 207 | 252 | 186.9 | 245,413 | 2,037,557 |
| Surveyor | 8 | 42.5 | 177 | 213.5 | 221.4 | 476,180 | 4,299,032 |

Even the quickest document response exceeded each paint allowance before any HTML could paint. This is an observed constraint under the current cold Pages profile. It does not establish a fundamental limit on other delivery architectures. No reduction in shader work can recover time already spent awaiting HTML. Report changes to hosting, cache state, browser or throttle as separate experiments. A warm cache, a preloaded tab and a poster alone cannot qualify as a cold interactive scene.

The [gallery](perf-gallery.md), [lab](perf-lab.md) and [Tide Pools](perf-tide.md) notes document the component budgets and regressions. Results for one buffer or one request do not transfer to the entire page.

## Live checkpoint after 743f962

All 27 published files matched their local bytes. A desktop Lighthouse run per route measured initial transfer. All 18 separate cold launches reached the live marker with no reported page errors. The final four columns use medians over successful cold launches. CPU columns measure browser task duration through readiness and during the following four seconds. The heap sample excludes GPU memory. Desktop emulation cannot establish phone hardware cost.

| Route | Score | Transfer MB | Live seconds | Startup tasks ms | Playback tasks ms | JS heap MB |
|---|---:|---:|---:|---:|---:|---:|
| Homepage | 100 → 100 | 4.69 → 2.62 | 4.90 → 4.50 | 268 → 494 | 368 → 723 | 7.72 → 7.08 |
| Redline | 96 → 99 | 1.24 → 1.19 | 3.65 → 4.14 | 298 → 512 | 533 → 898 | 8.70 → 7.12 |
| Tide Pools | 100 → 94 | 21.16 → 12.21 | 2.40 → 2.65 | 544 → 861 | 973 → 1440 | 17.43 → 16.55 |
| Pressure | 97 → 72 | 18.02 → 11.57 | 5.29 → 8.35 | 984 → 1932 | 642 → 712 | 22.77 → 12.40 |
| Ashfall | 100 → 100 | 2.45 → 2.04 | 1.87 → 2.41 | 520 → 772 | 287 → 395 | 4.33 → 3.07 |
| Surveyor | 80 → 69 | 4.76 → 4.30 | 2.21 → 2.87 | 1488 → 2213 | 787 → 943 | 13.88 → 15.90 |

Every row compares the original deployment with 743f962. Independent changes to artwork, lighting and media also landed between these builds. Use matched local pairs for causal claims. Every route transferred fewer bytes, and only the homepage reached live 3D sooner. The original budgets remain unmet.

The live checks included 615 Redline images, the homepage handoff, all 18 lab cases, 64 Pressure pauses and full playback with a stall, wrap and rupture. The [Tide Pools log](perf-tide.md) records the native seek mismatch and the separate software test.

## Tenth iteration decisions

The [Redline study](perf-gallery.md) focuses on lossless geometry transport. The [Surveyor study](perf-lab.md) measures repeated CPU searches for the same planted feet. Measure both setup and continued use. A reduced subset of searches, fewer network bytes and a higher Lighthouse score cannot substitute for the whole-page targets.

## Live measurements and eleventh iteration

The [six-route comparison and experimental decisions](perf-results.md) cover transfer, time to live 3D, renderer tasks and heap size. Both experimental shaders were rejected.

## Twelfth iteration

The [lab results](perf-lab.md#twelfth-iteration--measurement-and-review) compare three Pressure startup schedules, two shader submission orders and lab resize behavior. The [Tide Pools results](perf-tide.md#twelfth-iteration--paused-inspection) document why the first, fastest cache failed the pixel review. The revised implementation retains dynamic geometry. The measured savings apply to particular operations. The full time and resource targets remain open.

## Iteration seventeen

See [Pressure startup and reference variability](perf-lab.md#pressure-rupture-timing-and-fidelity) and [Tide Pools delivery experiment](perf-tide.md#jpeg-coefficient-recoding). Only Pressure changes rendering code in this iteration.

## Iteration eighteen

The [Pressure live result](perf-measurements.md#pressure-on-pages--7b55463) includes the slower preview events as well as the interactive improvement. [Tide Pools](perf-tide.md#tide-pools-delivery-checks) covers texture delivery and the remaining simulation budget. The [Redline experiments](perf-gallery.md#redline-and-homepage--vertex-and-lighting-trials) explain why the gallery retains its existing rendering code.

## Iteration nineteen

The [Redline wireframe and memory tests](perf-gallery.md#redline--retained-mesh-memory-and-wireframe-inspection) include the discarded signed-normal trial, CPU backing stores, the fixed-label control, GPU buffer verification and recovery. The changes address retained memory for Redline and the homepage plus GPU work in wire inspection. They leave the film payload unchanged.

## Iteration twenty

See [Tide Pools field delivery](perf-tide.md#lossless-delivery-of-the-complete-tide-loop) for the reversible transforms, fallback tests and CPU tradeoff. The [homepage and Redline follow-up](perf-measurements.md#homepage-and-redline-on-pages--60584f3) separates normal playback and inspection costs.

## Iteration twenty-one

The [Tide Pools shader tests](perf-tide.md#tide-pools-shader-startup) compare submitting two and four groups, including driver loss, delayed completion and a repeated 1080p rendering control. The [six-route public baseline for this change](perf-measurements.md#six-route-retest-on-pages--7e5d9de) records the separate costs of painting the initial page and reaching live 3D.

## Iteration twenty-one follow-up

The [Tide Pools production measurements](perf-measurements.md#tide-pools-on-pages--456af28) include CPU, memory, transfer and GPU changes, plus the next reflection experiment. The [Redline garage shading trial](perf-gallery.md#redline-garage-shading-trial) records the single differing pixel seen during startup.

## Iteration twenty-three

The [reflection program audit](perf-tide.md#tide-pools-reflection-programs) identifies three shader links that disappear without changing draw programs. [Iteration twenty-two](perf-gallery.md#redline-garage-shading-trial) tested a separate Redline garage shader locally and did not ship.
