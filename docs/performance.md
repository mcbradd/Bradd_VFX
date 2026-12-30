# Performance research and release criteria

The public entry points come from the homepage links. Ashfall uses the hash route. Keep those links in the audit, including that hash. See [gallery](perf-gallery.md), [lab](perf-lab.md) and [Tide Pools](perf-tide.md) for the implementation plans and evidence for each effect.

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
