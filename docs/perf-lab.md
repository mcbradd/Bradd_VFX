# Pressure and Surveyor performance

[Pressure](pressure.md) · [Surveyor](surveyor.md) · [Lab release checks](effects-lab.md)

## Live baseline

A single cold desktop Lighthouse run on the public site used Chrome and Lighthouse 13.9.1. Record the original JSON per route. Run comparable fresh profiles at least three times per build and report medians and ranges. LCP describes the poster or preview. Time to the first visible interactive frame includes module discovery, asset download, decode, scene construction, shader compilation, drawing and the preview handoff. Use the same navigation start for both. [Lighthouse LCP](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-largest-contentful-paint)

| Route | LCP | Main thread | Blocking | Transfer | 90% transfer target |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pressure | 577 ms | 790 ms | 152 ms | 18,016,184 B | 1,801,618 B |
| Surveyor | 425 ms | 1,732 ms | 457 ms | 4,761,800 B | 476,180 B |

The corresponding LCP budgets are 57.7 and 42.5 ms. Main-thread budgets are 79 and 173 ms. Both measured document responses alone exceeded their LCP budgets. Track first visible 3D, CPU, GPU, memory and transfer independently. Retain network requests through a full loop and report interactive resource use at equal frame count, duration and resolution. Measure separately from paused idle. Use actual response bytes, since local cache hits can report zero and cross-origin timing may omit bytes. [Resource timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/transferSize)

Pressure's 10,589,631 B preview contributed 58.8% of its transfer. The HDR and flow field added 2,470,703 B. Six concrete and iron maps consumed about 3 MB. Surveyor's 1,535,005 B preview contributed 32.2%. Its HDR, diffuse and normal maps together added 2,256,919 B. Removing all preview traffic would still leave 7,426,553 B and 3,226,795 B. The first cycle targets load latency and wasted work. The byte targets require additional work on the underlying scene assets.

The Pressure textures started around 912 ms and the last arrived around 1,251 ms. Surveyor's ground textures and HDR started around 2,192 ms and finished around 4,123 ms. Both scenes wait for common.js, then the renderer, then the selected module graph before initiating asset loads. Surveyor builds six leg assemblies synchronously before opening the ground and HDR requests. Common.js loads glTF and skeleton support even on these two procedural scenes. The three core and module scripts alone weighed about 443 KB in each run.

## First cycle implementation specification

1. Discover the selected scene module, common renderer and Pressure player concurrently. Start the selected static module graph at page entry. Preserve the water driver's startup, all existing module URLs and the selected route's error fallback. Load glTF support only when a model is requested. Keep the shared loader for concurrent requests. Profile each stage and compare the actual network waterfall. [Module preloading](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload)
2. Start Surveyor's ground and environment promises before constructing the rig. Keep deterministic construction order and existing random streams. Use the same rendering graph and all original maps. Account for the separate in-progress terrain revision by pinning the same Surveyor dependencies in both reference and candidate runs. Retain the independent original live baseline for reporting. [Three.js renderer](https://threejs.org/docs/pages/WebGLRenderer.html)
3. Preload the selected poster for Pressure and Surveyor. Test early discovery of the HDR and ground maps with the exact URL, credentials and destination used by their consumers. Keep hints only if they improve interactive latency and avoid duplicate transfer. Cap speculative loads to selected assets. Keep the muted preview and audio clock functional at first use.
4. Replace paused polling with a single pending animation frame. Request one frame on dirty state, including slider changes, pass, variant, reset, orbit, zoom, terrain settings, asynchronous detail changes, resize and context restoration. Resume and visibility changes must rebase the clock. Preserve the live handoff, reduced motion, hidden-tab clock, frame-time controller and shader warmup. Existing benchmark scripts intercept the named frame callback. Check that the paused renderer still responds to every invalidation and that animation uses a single loop. [Page visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
5. Release the hidden Surveyor preview after handoff and ensure failed 3D initialization keeps playback available. Preserve Pressure's single media element, AAC clock, seek positions, loop, mute persistence and autoplay fallback. Test delayed handoff with the existing tools/check-pressure.py. Check buffered and decoded bytes before and after release. [HTML media preload](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/preload)
6. Compare Pressure's existing static shadow reuse and Surveyor's per-frame shadow cost in an isolated GPU profile. Preserve all moving casters, wall cutaways, gauge covers and changes across the rupture. Avoid a new shadow cache until the light projection, caster transforms, visibility, material state and texture invalidation are accounted for. Pressure already uses asynchronous shader warmup and separate release and steam volume passes. [Asynchronous compilation](https://threejs.org/docs/pages/WebGLRenderer.html) · [WebGL timing](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query)

## First cycle results

The local comparison held both sites at the same f123f12 scene revision. Three fresh Chrome profiles per build used the RTX 4090 at 1920 × 1080. The first live class indicates handoff initiation. Task time is the cumulative browser task duration at that point. Transfer includes the next four seconds of playback. These medians describe loopback tests with variable GPU contention.

| Scene | First live before → after | Startup tasks before → after | Bytes before → after |
| --- | ---: | ---: | ---: |
| Pressure | 6,087 → 4,904 ms | 1,955 → 1,612 ms | 17,991,002 → 17,960,961 |
| Surveyor | 2,299 → 2,242 ms | 2,221 → 2,157 ms | 4,726,466 → 4,696,500 |

The paused animation loop went from 30 callbacks in 500 ms to zero in both studies. Changes to the camera, playback, terrain and asynchronous detail still request a frame. In the 1080p test, all 32 Surveyor samples and 38 of 39 Pressure samples matched exactly. Pressure Split differed at 3,598 pixels in the right half by one channel level at most. An independent reference repeat showed the same count, location and maximum difference. Both mobile and desktop suites passed all 18 viewport and study combinations. The Surveyor solver passed 64,800 sampled poses. The subsequent stable5 terrain revision needs its own matched comparison.

Forced WebGL context loss and restoration revealed a preexisting recovery issue. Pressure's paused screenshot changed on both reference and candidate after restoration. Surveyor's reference changed and the candidate matched in this test. A restored context may invalidate cached shadow or render targets. Verify the shadow texture, material resources and native drawing buffer independently before attributing the difference to a particular cache. Test a clean redraw after restoration with the same clock, camera and settings.

## Second cycle specification and review

Pressure's master holds 361 AVC frames and the original stereo AAC mix. Split the tracks without encoding them again. Use a single media element with independent MediaSource buffers. Request all 245,645 audio bytes and short sequential video fragments. Keep the original master for unsupported codecs, missing buffers, connection constraints, failed segments and seeks outside the buffered preview. When the live scene takes over, remove the image buffer and end the stream while retaining the audio decoder and timing. For reduced motion, starting playback after handoff needs only the AAC track. [ISO BMFF for Media Source Extensions](https://www.w3.org/TR/mse-byte-stream-format-isobmff/) · [SourceBuffer updates](https://developer.mozilla.org/en-US/docs/Web/API/SourceBuffer/appendBuffer) · [Removing a buffer](https://developer.mozilla.org/en-US/docs/Web/API/MediaSource/removeSourceBuffer)

Review identified three timing risks. The video starts with two reordered frames and the audio with one 1,024-sample priming packet. Apply offsets of −2/24 and −1,024/32,000 seconds. A stream left open at the last packet stalled near 15 seconds. End the stream once the audio is ready and any pending video append has finished. With the third segment delayed by 1.7 seconds, Chrome advanced the audio to 1.60 seconds while video coverage ended at 1.04 seconds. The player now pauses near the last available frame, resumes when coverage returns and respects an intervening user pause. Abort unneeded video requests at handoff and preserve the original media element for the rest of the shot.

Run `python -B tools/pack-pressure-preview.py` to regenerate the video fragments and one audio file. The Pressure 10n master produces 31 video fragments. Use the count the packer reports for each new master. It verifies all compressed packet hashes, every decoded frame and the decoded stereo PCM after removing the priming packet. Update the versioned folder and count in boiler-media.js if the master changes. Run the master and player checks below. Retain the original file for the native fallback. Do not publish a new asset revision until every fragment can be served from the deployment mount.

## Second cycle results

The isolated prototype passed 14 Chrome cases covering uninterrupted handoff, pause, mobile pause and resume, native seek, mute and unmute, reduced motion, unavailable MediaSource, a rejected second buffer, failed first or third video fragment, failed audio, a stalled segment, user pause during a stall and a complete 32-fragment loop. The normal handoff used one media element throughout. The mobile and desktop Pressure regressions measured under 7 ms worst slider error during a deliberate stall and loop. A browser audio capture matched the first 1.8 seconds of the native left channel exactly after aligning playback start. The full stereo PCM and all 361 video frames matched in the offline decode.

The initial three-run local trial before the starvation guard reduced median transfer from 17,961,990 to 10,588,456 bytes and median time to the live class from 5,657 to 4,517 ms. Time spent in startup tasks fell from 1,750 to 1,463 ms. Fragment consumption varies with setup time. A delayed full loop fetches the complete movie. The guarded build measured 11,571,039 bytes, 6,300 ms to the live class and 2,357 ms in startup tasks across three fresh profiles. These runs overlapped other graphics work. They show a transfer reduction and no reproducible startup improvement. Repeat under isolated conditions before attributing timing differences to the guard. The measured results remain above the 90% targets.

## Subsequent experiments

The 64³ turbulence field contains 1,048,576 raw bytes. Gzip produced 991,945 bytes. First differences along the slice axis reduced that to 796,370 bytes. A lossless planar RGB WebP carrying the same differences weighed 734,702 bytes. Chrome reconstructed the full original byte hash, with 174 ms for the first decode and reconstruction. The saved transfer must outweigh decode and memory cost under the same cold-start conditions. Keep the raw field until paired tests demonstrate that benefit.

Profile exact lossless compression of the 64³ RGBA turbulence field, HDR scanlines and surface textures. Require identical decoded bytes, color-space interpretation, filtering and mip chains. Evaluate streamed transfer, decode time and upload together. On Surveyor measure the costs of seeded texture synthesis, terrain generation and the 12-tap lens pass separately. Investigate reuse of fixed procedural scratch tiles and indexed geometry without changing precision, silhouette, normals, wireframe, casts or contact points. Reject any geometry reduction lacking an error bound across all zooms, optics, occlusion and reflected views. [WebGL guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

## Verification

Use the frozen site on port 8411 and candidate on port 8412 with identical GPU, Chrome, DPR, working set and camera state. Match raw canvas RGB bytes at a forced 1920 × 1080 gate in a test harness, then exercise the adaptive native renderer separately. Record native dimensions, time, pass, controls and renderer. Compare same-build repeats before treating small differences as regressions. Inspect localized, temporal and edge changes. Sampled poses cover the directed sequence, rupture, steam, aperture, all five passes and four variants, eight azimuths, both pitch and zoom limits, route and piston views, extreme terrain, reversed seeks and pauses. These samples cover selected poses. Continuous camera coverage requires an analytic argument for any discarded detail.

Run tools/check-lab.py, tools/check-surveyor.py, tools/check-pressure.py and tools/check-pressure-media.py. Check mobile layout, touch and keyboard controls, context loss recovery, hidden tabs, preview failure and sound. Compare p50 and p95 frame time, GPU time where supported, peak memory, transfer and startup on the same physical GPU. Reject a dropped frame, altered control, mismatched pixel or changed sound clock pending investigation. Keep the original response ledger and rerun the same cases after each measured change.

## Fifth iteration · lossless lighting and turbulence delivery

Pressure and Surveyor use 1024 × 512 Radiance environment maps. Pressure also uploads a 64³ turbulence field. These assets are visible in lighting, reflections and smoke. The optimization preserves every sample, wrap mode, filter, environment rotation, intensity and color space. It changes the bytes sent over the network. It does not shrink the GPU textures, reduce shader samples or remove any geometry.

### Implementation and counterexamples

1. Retain the masters. Decode the Radiance scanlines offline. Store R minus G, G, B minus G and exponent as separate planes of horizontal differences, resetting every row. All arithmetic wraps modulo 256. Store the turbulence field as differences from 256 bytes earlier, including at slice boundaries. Gzip each stream separately.
2. Read into a bounded buffer and require the exact output length. Reconstruct interleaved RGBE with the original header or the raw turbulence bytes. Verify SHA-256 over that representation. A valid gzip checksum is insufficient to detect a stream generated from the wrong scene version.
3. Use the vendored HDRLoader.createDataTexture. Its native parser and texture configuration preserve conversion to half floats, clamping, linear filtering, orientation, and mipmap policy. A flat RGBE file beginning with an apparent scanline marker can be misread as RLE. Reject that case at pack time. Keep one common.js module instance so scene state is shared. A cached common module without the optional decoder must still allow the original flow request.
4. On a missing capability, invalid data, network failure or stalled request, retain the original asset path. A failed attempt can cost extra bytes or up to twelve seconds of waiting. Packed transport also adds transient CPU memory for reconstruction. Neither expense is a saving.
5. To regenerate, run `python tools/pack-lighting.py` with NumPy installed, review the printed hashes against common.js, then run `python tools/pack-lighting.py --check`. The check compares inflated payloads so a different zlib version can produce different valid gzip streams.

### Evidence

| Asset | Master gzip bytes | Packed bytes | Reduction |
| --- | ---: | ---: | ---: |
| Foundry lighting | 1,476,672 | 1,135,264 | 23.1% |
| Coastal lighting | 1,100,387 | 840,529 | 23.6% |
| Boiler flow | 991,945 | 794,235 | 19.9% |

The reference column measures offline gzip on the original files. Browser transfer includes response headers and can differ. These are individual asset reductions. They do not establish a scene-wide reduction.

Run `node tools/performance/lighting.mjs <site-root>` with Playwright and Chrome. The fixture compares all 2,097,152 half-float components per environment and all 1,048,576 flow bytes against the real source loaders. It checks texture settings and the actual atmosphere uniform in eight conditions. Normal, missing, damaged, wrong content with valid gzip, truncated, overlong, missing decompression support and missing hashing support all passed locally. The fallback cases requested each original once.

The 1080p comparison matched all 39 Pressure frames exactly. Across 32 Surveyor frames the strict RGB comparison flagged 64 pixels with a maximum channel difference of one level. Repeating the unmodified reference flagged 57 pixels at the same maximum difference. This is consistent with renderer variance, and does not establish exact pixel identity. The desktop lab run passed eight studies before Arc failed its replay hash. The reference also failed an Arc reset hash. The candidate passed an isolated Arc rerun, and both builds passed Arc with the software renderer at desktop and mobile sizes. All nine mobile cases passed in a separate hardware run.

## Seventh iteration · Pressure shader startup

In the sixth live trace the dial took 10.75 seconds to transfer. The room, volume and lens waited on the same eleven surface maps. Only the room needs those finishes. Start the real gas and lens shaders as soon as the renderer has its capture settings. Continue fetching textures and the soundtrack in parallel. This scheduling change preserves the sampled volume, caustics, lens settings, lighting, camera and geometry. No resource reduction is credited for shifting compilation earlier.

### Specification and adversarial review

- Initialize the seeded cinders exactly once. Building a second gas scene would advance the random stream and change later debris. Preserve the original shared uniforms, validate the actual 64³ turbulence field, and install it before any draw.
- Warm the post-processing materials once. Use a temporary linear render target for the volume and intermediate passes and the display target for the final resolve. The vendored Three renderer submits links synchronously and polls readiness asynchronously. Restore the preceding target immediately. Recheck this assumption on an engine upgrade.
- Wait for the original HDR environment before installing the camera background or preparing the room. A dummy environment could produce a different program key, and a late environment could overwrite the camera background. Observe compilation errors during loading and join both groups before drawing. Preserve video fallback when an asset fails.
- Reject the extra module and image hints. In three pairs the five maps began earlier but two preview starts were later. A separate player-only hint experiment was inconsistent. The released HTML only updates module versions.

### Matched cold launches against c60e496

Chrome on an RTX 4090 used a fresh process for each trial, a 1920 × 1080 viewport, simulated 65 ms latency, 5 MB/s download and 1 MB/s upload. Reference and candidate order alternated within batches. The delayed trials held the dial response for another 2.8 seconds. Times below are medians in milliseconds from navigation. Live means the marker following a 3D draw. The preview metric is the first playing event.

| Condition | Pairs | Preview | First link | Live 3D | Live time saved |
|---|---:|---:|---:|---:|---:|
| Ordinary | 5 | 946 → 960 | 2475 → 954 | 7610 → 5813 | 23.6% |
| Delayed dial | 3 | 1091 → 1260 | 5373 → 1170 | 12652 → 7793 | 38.4% |

All eight pairs reached live 3D earlier. The same 45 linked shader source pairs were present across all 16 launches. Six were submitted before the room was ready. The preview delay is a tradeoff, especially in the delayed-dial sample. These small local trials do not predict a fixed improvement over the public network.

### Verification

Run `node tools/performance/pressure-warmup.mjs <site-root>` with Chrome and Playwright. Holding the dial, turbulence or HDR response allowed six links and moving preview playback but no live canvas. Releasing each response allowed handoff. Removing both turbulence transports retained moving preview playback.

Run `node tools/performance/pressure-frames.mjs normal <reference-root> <candidate-root>` in a writable evidence directory. Use trailing slashes. This checks all 361 directed times plus the loop seam. At fixed 1920 × 1080 all playback readbacks matched exactly. All 39 additional seeks, variants, pass changes, orbit, zoom and intensity comparisons also matched. The playback and audio clock suite passed at desktop and emulated phone sizes. No physical phone or listening test was performed in this iteration.

The capture switch uses MSAA. The strict capture test flagged 148 nonidentical hashes in the 362 comparisons. A separate simultaneous three-view test counted 516 pixels with a one-level channel difference between candidate and reference across the full sequence, and 518 between two unmodified references. No larger difference was observed. Retain the strict test failure for capture mode. These tests do not prove fidelity across every possible camera path.
