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

## Eighth iteration · Surveyor terrain and Pressure startup

### Surveyor

On c807df3 the terrain builder waits for two textures before constructing the ground. The first draw then creates twenty strips. Each accepted stone re-evaluates three heights that the mesh builder just sampled. Use the original [terrain source](https://github.com/mcbradd/Bradd_VFX/blob/c807df3/studies/lab/surveyor-ground.js) as the reference.

**Specification.** Issue the two texture requests and observe failures immediately. Yield one microtask so the rig can start its work in the original order. Build the initial strips at travel zero during loading. Map completion and environment lighting remain prerequisites for any draw. Keep the real first update so a seek, gait change, new seed or edited terrain can invalidate the initial guess. Reuse a 129 × 33 double precision array for each strip. Retain the original triangle choice, interpolation order, stone placement, normals, terrain tint and shadow flags. The 34,056-byte array preserves the original [Number precision](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-number-type). Reading back the mesh positions would round the heights to Float32 before interpolation. See [Three BufferAttribute](https://github.com/mrdoob/three.js/blob/r188/src/core/BufferAttribute.js).

**Adversarial review.** The central grid uses exact eighth-unit steps. The grid includes both edges. Outside that range sampling falls back to the original function. Each synchronous strip fills every entry before use. The independent foot solver keeps its own cache. Rebuilding after a density decrease may leave data in slots beyond the active instance count. Compare count, bounds and all active positions and colors, then refill the batch and compare again. An early generation pass can compete with preview decoding or waste work after a seek. Measure preview presentation independently and keep texture rejection on the original preview fallback path.

**Measured CPU work.** Default opening field evaluations fell from 173,636 to 141,860. In 14 alternating Node pairs with synthetic textures, excluding the first two, median generation fell from 149.40 to 130.27 ms with the strip array. An additional cache for terrain features saved only 5.9% overall and was dropped. Combined construction and update with the array and early preparation fell from 158.63 to 149.74 ms in a separate run. These CPU timings exclude real downloads and graphics.

**Chrome measurements.** Cold 1920 × 1080 launches used 65 ms of simulated latency and 5 MB/s download throughput on an RTX 4090. Each column is a median. Seven cold launches per version used rotating order. Warm rows use three reloads. The three delayed cases held the diffuse map, normal map and HDR separately for 2.8 seconds each.

| Measurement | Original | Reuse only | Reuse and prepare |
| --- | ---: | ---: | ---: |
| Cold interactive draw, ms | 3235 | 3153 | 3070 |
| Preview playing event, ms | 499 | 1133 | 516 |
| Largest paint, ms | 832 | 852 | 844 |
| Warm interactive draw, ms | 1427 | 1439 | 1422 |
| Delayed interactive draw, ms | 5738 | 5732 | 5575 |
| Cold long-task time above 50 ms, ms | 1985 | 1858 | 1970 |
| JS heap sample after startup, MB | 42 | 42 | 46 |

Six of seven cold launches improved with both changes. The individual delayed handoffs improved by 168, 113 and 71 ms respectively. Cold resource transfer stayed near 4.28 MB. The heap snapshot includes transient allocations and excludes GPU memory. One playing event arrived after the interactive draw. A long main-thread task can delay that event.

**Playback and controls.** Six more alternating cold pairs showed a 3,169.5 to 3,024 ms median handoff. The first [video frame callback](https://wicg.github.io/video-rvfc/) reported a median presentation timestamp of 803 versus 813.5 ms. The first observed positive media timestamp moved from 946.5 to 1,173 ms. These callbacks can skip frames. One late callback already reported 22 presented frames. The test cannot establish equivalent preview fluidity. In another six pairs, setting the same video source in the page parser left request start near 330 ms and increased the first reported presentation median from 494.5 to 579 ms. Drop this extra preload. Revisit contention between decoding and scene construction.

Both versions passed the Surveyor mechanics tests, preview recovery and all 18 lab cases with the software renderer. Native GPU exact reset checks stopped at Clock on the reference and Engine on the candidate. The software run uses the existing identical screenshot assertions. The standard isolated Pressure test measured 7.1 ms maximum error at 1360 px and 14.8 ms at 375 px. The 375 px layouts are emulations.

**GPU limits.** Two independent 19.5-second playback pairs at a common 1,325 × 641 adaptive drawing buffer measured 5.58 → 5.84 ms and 5.13 → 5.40 ms median GPU time. The candidate was slower in both. A second experiment rotated one candidate and two unchanged controls across three iframe positions. Each run submitted exactly 140,987 draws for 360 directed 1920 × 1080 frames per view, with zero unresolved or disjoint queries. The first position cost roughly 6 ms even for controls, compared with about 4 ms in the final position. At matched positions the candidate medians were 6.27, 4.18 and 3.96 ms, within 0.21 ms of the corresponding controls. The terrain work removes CPU evaluations. It does not demonstrate a GPU saving. Continue tracking the standalone timing difference.

**Fidelity.** Run `node tools/performance/surveyor-terrain.mjs <reference-checkout>` to compare against c807df3. Ten paired geometry states, including reverse travel and ±100 km, matched exactly. Zero density, refill, new seed, pending and rejected maps also passed. Use `node tools/performance/surveyor-pixels.mjs <reference-checkout> <candidate-checkout>` with Express and Playwright to compare two references and one candidate in the same browser. This test writes surveyor-pixels.json in the working directory. Inspect both the repeat and candidate distributions.

Strict hashes differed at 270 of 361 readbacks, including a nonidentical first and last readback in both versions. Across 360 playback times and the seam at 1080p, the simultaneous test measured 908 changed pixels against the candidate and 881 between two references. All differed by at most one channel level. An additional 35 inspection, gait, camera, route, hydraulic and terrain views differed at 61 pixels total by at most one level. Holding the normal map while changing terrain produced six such pixels in candidate screenshots and six in the repeat. The diffuse map cases were exact. Both failed map requests left the preview available. The observed variation is consistent with multisample rounding. A second replay with the repository test found 897 changed pixels versus 958 between references, again with a maximum difference of one level. These results do not establish byte identity.

### Pressure

Paired local traces of 8820212 and c807df3 show a longer wait after room construction. Polling [parallel shader completion](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/) in the current room put the last room programs before 3.6 seconds, the steam shader at 5.14 seconds and the rupture shader by 8.76 seconds. Polls give upper bounds because the main thread can block. The timing does not explain every second of the earlier 17.20-second live median.

**Rejected experiments.** Test one ordered loop for nine unshadowed point lights on standard finishes, retaining all lights and the original BRDF. Keep literal sampler indices if shadows are present. The [Three shader preprocessor](https://threejs.org/docs/pages/ShaderMaterial.html) normally expands these calls. Both constant and uniform bounds reduced the repeated source in 28 programs. Neither produced a convincing startup gain. Each failed 145 of 362 strict playback comparisons. Retain the original shaders. Waiting only for steam would leave an immediate seek to 14 seconds or the rupture button waiting on the second program. Keep both complete before handoff.

The earlier 98.7 ms emulated phone clock outlier remains unresolved. A slider write and the next clock read can straddle a long draw. Instrument the frame callback, write, seek and decoder timestamps together before attributing it to a missed update. Preserve the 1/24 s limit and the same timestamp for the image and controls.

In a separate stress test during concurrent software rendering, the phone layout showed a 325.586 ms discrepancy. A frame sampled 14.432707 s and set the slider to 14.43 s. That animation callback took 322.8 ms. The next observer sampled 14.755586 s. All 48 writes agreed with their own frame samples within 4.956 ms. The original check also failed under contention at 434.378 ms. This establishes a long callback in the instrumented run, without identifying the cause of the earlier live outlier. Keep the failure visible and run timing tests serially.

## Ninth iteration · geometry and volume compilation

### Surveyor

Keep each original indexed leg primitive indexed during merging. Give unindexed extrusions sequential indices. Preserve transformed attributes and triangle order. Compare expanded position, normal and UV data, bounds, wireframe edges and instance reuse before accepting any frame test. A smaller file or a lower vertex count alone cannot establish fidelity.

Run node tools/performance/surveyor-buffers.mjs with reference and candidate checkout paths. Eleven shared geometries serving 72 drawables fell from 3,456,288 to 1,936,992 bytes. The other 61 geometries stayed unchanged. Across seven alternating cold pairs, recorded startup bufferData submissions fell from 13,262,840 to 11,743,544 bytes. The median live marker was 2,978 → 2,986 ms, with 65 ms latency and 5 MB/s throughput. No startup win was measured. One 19.5 s run per version at equal buffer area gave 5.24 → 4.89 ms median GPU time and 6.97 → 7.35 ms p95. The tail moved in the wrong direction. This change targets storage.

At 1920 × 1080, 360 directed frames and the wrap showed 877 pixel differences against 896 on a second reference rendering. Each difference was at most one channel level. Another 35 inspection views showed 33 pixels changing by at most one level. These are nonzero differences. Agreement of the geometry and the repeat control, together with inspection of the body, feet, terrain and joints, supports no visible loss at the sampled positions.

### Pressure

Keep the existing shader schedule. A uniform 76-step release loop gave a median 8.62 s live marker against 8.72 s for the reference. Sharing the steam and rupture program removed one link but took 21.46 s. A separate uniform jet loop took 8.72 and 8.98 s against matched controls of 8.78 and 8.34 s. Reject all three for production. Link counts cannot predict driver compilation cost. Keep both effects ready before handing off control. Do not delay a missing effect until the user triggers the rupture.

The [parallel compilation extension](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/) provides a completion query. Applications cannot rely on a particular link order or number of driver threads.

### Paused preview clock

The held-preview regression timed out waiting for the slider to equal a paused video. A 64-pause reproduction found two cases where the old slider lagged the stopped clock by 0.01 s. Capture eligibility before toggling state and sample the stopped video after invoking pause. This preserves the pending seek guard, live muted scene clock and resume path. The [HTML pause algorithm](https://html.spec.whatwg.org/multipage/media.html#internal-pause-steps) can update the official playback position. Both 64-pause comparisons on the fix had zero mismatches. Run node tools/performance/pressure-pause.mjs followed by the site root. The earlier playback stress case is a separate issue.

## Tenth iteration · Surveyor foot placement

### Hypothesis and review

The step planner repeatedly searches the same patches between landings. Save only the selected patch in its planned route frame, with weak keys for the retained gait step and mount. The planned midpoint, reach coordinates, mount, terrain identity, seven terrain settings and grip must agree. Anonymous terrain callbacks without a revision bypass the cache. Recompute the live projection, slip, swing, loads, chassis, actuators, hoses and particles. Do not extend the gait planner lifetime. Retaining additional historical paths can change numerical results when returning to an earlier pose.

The review identified two limits. A caller retaining a gait step can also retain the corresponding terrain reference. Measure post-collection memory during repeated mode changes. Scurry frequently evicts historical steps, so Walk results do not generalize to every gait. The CPU-only prototype reduced selected patch searches by 91% in Walk. Scurry height queries fell just 7%. Compare all modes and include historical dust contacts.

### Reproduction

Use node tools/performance/surveyor-footholds.mjs with the 743f962 checkout, candidate checkout and one of --verify, --count and --bench. The benchmark keeps rendering and image loading outside the solver timing. The browser counterpart tools/performance/surveyor-update.mjs takes two served roots and a new JSONL path. It runs the production update function for each gait, isolating simulation from draw calls. Neither timer measures the time to present a frame.

### Fidelity observations

All 1,563 solver comparisons and 223 historical contact comparisons matched, including actuator transforms and hose geometry. The 360 directed 1080p frames and wrap differed from their reference at 827 pixels, with 760 on the reference repeat. A further 35 views differed in 42 pixels altogether. No channel changed by more than one level. The strict image check flags this difference. Side-by-side inspection showed no visible change to the legs, rig, chassis or terrain at the sampled poses.

### Browser simulation

Over four paired 360-update batches per mode in the real browser scene after a warmup, all recorded live outputs matched. The harness calls update synchronously without drawing. Medians in milliseconds per 360 updates follow.

| Gait | Prior | Cache | Reduction |
|---|---:|---:|---:|
| Walk | 296.4 | 186.9 | 36.9% |
| Scurry | 1,971.2 | 1,754.3 | 11.0% |
| Crouch | 228.2 | 156.3 | 31.5% |
| Wide stance | 260.4 | 164.1 | 37.0% |

After forced collection the additional median JS heap ranged from 105 to 109 kB. The retained backing storage difference was 1,046 bytes. This small working set buys less computation. The startup heap sample was noisier and larger, 14.87 → 17.82 MB before collection. Median time to live across seven cold pairs at 65 ms latency and 5 MB/s was 2.945 → 2.966 s. No startup improvement was measured.

## Twelfth iteration · measurement and review

Use 71f26a8 as the reference. Replaying f123f12 today in a fresh local Chrome profile showed about 580 ms in Pressure's first context call versus 563 ms in the reference. The corresponding live markers were 5.34 and 8.32 seconds. Those single samples include profiling overhead and synchronous waits. They show why measurements taken hours apart cannot attribute all task-time changes to edits.

### Pressure

The proposed change starts one asset batch before creating the renderer. Keep one turbulence field, single seeded setup, intact soundtrack and both volume effects. A second variant starts the existing worker once the player has initialized and releases it on setup failure. Review identified contention with the video, a 900 ms worker timeout and possible delay of the first shader. Compare the first presented preview frame, first real 3D frame and task duration independently. Retain the original path unless live handoff consistently improves.

Six balanced 1080p cold launches per arm used 65 ms simulated latency and 5 MB/s on local Chrome. Values are medians in milliseconds. The shader source hash multisets matched across all eighteen launches.

| Strategy | Preview | Context call | First link | Live 3D | Renderer tasks |
|---|---:|---:|---:|---:|---:|
| Published sequence | 1,086.5 | 96 | 1,015 | 8,453 | 2,283.5 |
| Prepare assets before context | 1,064.5 | 23.5 | 1,009 | 8,606 | 2,215.5 |
| Prepare with worker | 1,049 | 4 | 1,111 | 8,493 | 2,148 |

Reject both. Shortening the main context call did not shorten the whole handoff. Worker costs also fall outside this renderer metric. In four more isolated alternating pairs, submitting the rupture shader before steam moved median live time from 8,495.5 to 8,464.5 ms and delayed first preview from 1,056 to 1,074 ms. This small difference did not justify changing submission order. Both programs remain required before live playback.

### Lab drawing buffers

The local Three implementation calls setSize with the previous dimensions whenever setPixelRatio changes the ratio. The caller then sets the new size. Pass both dimensions and the identical ratio to [setDrawingBufferSize](https://threejs.org/docs/pages/WebGLRenderer.html#method-setDrawingBufferSize) together. Preserve CSS sizing, display budgets, adaptive controller, projection and the final viewport reset. Review rejected eliding the viewport reset entirely because inspection and Split also manipulate scissor state. Capture tests support both implementations and check that the substitution matches.

For Tide Pools, Pressure and Surveyor, the original and candidate matched physical buffer dimensions, CSS dimensions, projection, viewport and scissor rectangles on five Split layouts at both device pixel ratios. At DPR 2 the 12-resize sequence issued 12 viewport resets instead of 24 in every scene. Median synchronous times across four measured sequences fell from 27.2 to 15.65 ms, 32.15 to 16.1 ms and 25.85 to 16 ms respectively. At DPR 1 they rose from 11.8 to 15.7 ms, 21.6 to 22.6 ms and 17.85 to 18.35 ms. Water and Surveyor already had one viewport reset per size at DPR 1. This small trial measures synchronous resize calls alone. An initial run overlapped a shader trial and was discarded.

## Fourteenth iteration · Surveyor first draw

### Research, implementation specification and review

During the first visible draw, Three can wait for a program before it submits the next one. Queue the rig, floor and sky through [WebGLRenderer.compile](https://threejs.org/docs/pages/WebGLRenderer.html#method-compile) once the camera, scene lights, environment and linear lens target are ready. Use the actual lens target and the original scene as the lighting source. Submit only on an unscissored beauty draw with float color buffers and parallel shader compilation. Preserve the normal draw, shadows, multisampling, environment processing, lens, video, camera, rig and diagnostic paths. Never change resolution or sample count to satisfy timing.

Independent review identified two hazards in the [previous trial](perf-measurements.md). A timeout around compileAsync did not stop its internal polling. A lost context could advance the handoff before a successful draw. Remove the polling and the temporary target. Hold the preview on loss through lens setup, shader submission and the fade. Exercise a real exception inside material compilation. A failed compile leaves internal renderer state uncertain, so keep the existing preview fallback. Test the actual linked programs and shadow work. Three's program cache keys can differ even when source strings are identical. The results below do not isolate the cost of redundant links.

### Measurements

Ten alternating pairs served identical files on one origin with a runtime switch at the previous trial's shader submission point. Median live marker time was 2,961 versus 2,032 ms. The earlier preview timing regression did not reproduce. A callback may first observe an already advancing video. Check [presentedFrames](https://web.dev/articles/requestvideoframecallback-rvfc) before interpreting presentationTime as frame one. In the earlier test four candidate callbacks saw frames 4, 4, 10 and 9. The new release leaves the video request and playback logic intact.

Six more alternating pairs compared the real lens implementation with the prior release in fresh Chrome processes at 1920 × 1080, 65 ms latency and 5 MB/s. Each requested one video range starting at byte zero. All six interactive markers improved by 833–992 ms. Only two pairs recorded video frame one on both sides. Those observations were 258 and 1 ms earlier. There is insufficient evidence for a general first-video-frame improvement.

| Median local measurement | Before | Candidate |
|---|---:|---:|
| Interactive class, ms | 2,970 | 2,033 |
| Renderer task time, ms | 2,171 | 1,298 |
| Long task time over 50 ms, ms | 1,809 | 947 |
| Sampled JS heap, MB | 14.18 | 15.20 |
| Buffer data, bytes | 11,743,544 | 11,743,544 |
| Program links | 26 | 23 |

The heap sample increased and varied in direction. These are startup measurements. Neither a change in link count nor an earlier live class demonstrates lower steady GPU cost or 90% savings.

### Fidelity and recovery checks

Run the following from the release checkout with the preceding checkout as the first path.

    node tools/performance/surveyor-startup.mjs ../reference . startup.json
    node tools/performance/surveyor-pixels.mjs ../reference . pixels.json

The program checks found the same unique source fingerprints, all first-use link statuses successful and 453 shadow draws in each desktop run. Removing parallel compilation restored the original 26 links. The suite tested missing float buffers, no four-sample support, mobile emulation, Rig entry and injected context loss in three startup phases. The injected material exception intentionally remained in preview.

At 1920 × 1080, compare 361 time samples including loop closure and 72 additional samples across all six passes. Vary gait, aperture, split position, orbit, pitch, zoom, overhead and piston inspection. The candidate changed 753 pixels versus 774 for an unchanged reference repeat. The largest absolute difference was one channel level in both. This samples the camera envelope and does not prove equivalence at every continuous position.

Four 19.5-second local GPU trials ran in reference, candidate, candidate, reference order. Median intervals were 5.26, 3.47, 4.85 and 3.45 ms, with p95 values of 7.49, 4.98, 7.15 and 4.83 ms. All used 849,325 pixels and averaged about 391 draws per sample. Neither build won both orderings. These results do not support a steady-state GPU improvement.

Four additional alternating pairs recorded Chrome compositor frames at up to 576 by 324 and observed the central image region. The first detailed image (green channel standard deviation over 25) moved from 800 to 809 ms at the median. The next changing image (mean absolute green difference over 4) moved from 891 to 861 ms. Each request returned HTTP 206 for the same range. Recording can skip frames and affect timings. The measurements do not establish a consistent preview delay. The interactive marker improved in every pair.

The full lab software suite passed all 18 desktop and mobile emulation cases. The independent Surveyor test passed 64,800 contact samples. A final recovery adjustment reuses an already scheduled playback frame after a driver reset. The recovery suite checked for duplicate animation callbacks after that adjustment.

## Pressure rupture timing and fidelity

Adopt the first grouped fragment version described in [the compiler trials](perf-measurements.md#pressure--moving-time-calculations-out-of-the-ray-loop). Keep the inactive guard, then evaluate 84 age-only smoothsteps as 21 groups of four. Preserve every original bound, sample position, ramp use, camera, shadow, light, post-process, film and audio asset. The alternative placements and vertex calculations failed precision checks. Revert the shader and its import versions together if a new backend shows a repeatable difference.

Seven pairs of fresh local Chrome launches alternated the order of the reference and the new shader. These were unthrottled localhost tests with GPU queries, separate from Lighthouse. Interactive median fell from 8.105 to 6.921 seconds, a 14.6% reduction with improvements in all seven pairs. The first native playing event changed from 1.998 to 1.968 seconds. Startup renderer tasks changed from 2,405 to 2,395 ms. The decision uses the repeatable interactive result. The earlier exploratory 20% compiler screen was a way to prioritize experiments. The overall 90% goal remains open.

Each launch then sought through frames 334–360 for 280 samples at 1477 × 839. All 3,920 queries returned without disjoints. Median per-run GPU time went from 10.877 to 10.428 ms. Five of seven pairs improved, two candidate runs were unusually fast and the median p95 moved only from 13.284 to 13.117 ms. These measurements cannot establish a sustained GPU saving across the film. Neither shader reduces the target size.

### Adversarial checks

The original callback could fire without drawing a requested frame. The updated pressure-frames.mjs checks the time, draw, final render target and 1920 × 1080 drawing buffer before readback. Each arm renders 361 film frames, returns to zero, then performs twelve repetitions of frames 360, 0 and 0. This yields 13 transitions and 12 additional zero redraws.

* Strict isolated runs failed. Normal mode matched all 362 initial comparisons and all zero redraws. Three repeated end-frame hashes differed. Both builds produced the same two end-frame hashes in different orders. In capture mode 124 of 398 hashes differed. Both versions showed one-level differences when redrawing zero. These failures remain visible in the raw results.
* The independent review requested simultaneous comparisons against an unchanged repeat before release. Run `node tools/performance/pressure-paired.mjs <reference-directory> <candidate-directory> normal` and repeat with `capture`. Both normal comparisons were exact on all 398 draws. Across 825,292,800 pixel positions per comparison, capture had 21,013 differences between references and 20,963 against the candidate. Every difference was a single 8-bit level. Most occurred before rupture even begins. At frames 334–360 the counts were 10 and 15 respectively. The comparison measures native variation. A one-level difference alone does not establish equivalence.
* Isolate the actual modified volume before compositing. Two references and the candidate matched every stored half-float color and sampled depth digest across 431 threshold and view probes in each mode, at 773 × 435 and 1676 × 943 respectively. Additional integrated tests used a 1080p canvas with all 27 active film frames and 12 orbit, high and zoom views per mode. Each matched both controls exactly. This evidence supports unchanged rendering on the tested Chrome D3D11 path. Other drivers and unsampled camera paths remain unproven.
* The local media and scene checks passed, including 64 pause transitions, field checks and 64,800 Surveyor contact samples. The software lab sweep passed all 18 desktop and mobile cases.
