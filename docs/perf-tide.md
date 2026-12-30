# Tide Pools performance

[Live study](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=water) · [Surface and foam trials](tide-trials.md) · [Impact and wetting](tide-entry.md)

## Baseline

The desktop Lighthouse navigation at revision f123f125 used a fresh Chrome profile. The single run recorded 607.6 ms LCP, 5 ms blocking, 566.3 ms main-thread work and 21,161,433 transferred bytes. The corresponding 90% reduction thresholds are 60.8 ms, 0.5 ms, 56.6 ms and 2,116,143 bytes. LCP measures the preview. The interactive clock starts later, after the full scene loads, warms and presents a frame. Record that time and the entire request ledger separately. [LCP](https://web.dev/articles/lcp) · [Lighthouse performance](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring)

| Asset | Transfer in audit | Consequence |
| --- | ---: | --- |
| Desktop preview | 8,749,533 B | 41.3% of bytes. The 18-second H.264 video already has its index before the media payload. |
| Reef and drift | 4,275,039 B | The height, foam, impulse, UV and current caches alone exceed the total target. |
| Foam | 1,675,513 B | Three independent channels feed water, rock and sheet shaders. |
| Grain | 1,381,176 B | Triplanar slope and mineral variation on close inspection. |
| Lighting | 989,208 B | Half-float mip chain for the environment. |
| Other | 4,090,964 B | Stone, sand, models, shoreline, scripts, fonts and navigation. |

The preview has 450 frames at 800 × 548. Keep its full duration, pre-handoff scrubbing and mobile version. A shorter first segment would need seamless access to the original frames through the whole timeline. Report actual transfer through the first interactive frame and through a full loop, including any deferred requests. A single run provides an initial reference. Repeat cold runs and compare medians on the same machine.

## First implementation cycle

1. Encode the 1024 × 1024 RGB foam map as lossless WebP with Pillow method 6. A trial produced 737,298 B and an exact match on all 3,145,728 decoded RGB bytes. Keep the PNG as the bake source and as a load-error fallback. Compare Chrome-decoded pixels and render hashes before accepting the new file. Expected savings are about 937 KB on a cold visit. Preserve anisotropy, filtering, tiling, color space and mipmaps. [WebP lossless bitstream](https://developers.google.com/speed/webp/docs/webp_lossless_bitstream_specification)
2. Cache the preceding wetness tick for each active mode and gain as today. For a forward advance of fewer than 124 ticks, record only the newly exposed ticks. Rebuild the full window after a reverse seek, a long jump or a gain or mode change. Preserve the same ring slots, hit order and phase values. Keep the existing partial texture array uploads. This reduces tick bookkeeping from 124 checks to one on ordinary playback. Measure the actual cost before attributing a scene-level saving. [DataArrayTexture](https://threejs.org/docs/pages/DataArrayTexture.html)
3. Cache static sun shadows during orbit. The directional light and its orthographic frustum are fixed in world space. The bed, shingle and outcrops are static. Keep the first draw, changes of visible impact stones and their transforms, and the current moving-to-stationary transition as invalidations. Verify that the camera never changes the light's projection or caster layers. Restore updates on context restoration. Preserve a full fresh shadow when entering Impact, changing gain, skipping or seeking. Compare the shadow texture and final frame in an orbit with multiple active stones. [Renderer shadow map](https://threejs.org/docs/pages/WebGLRenderer.html) · [Directional light shadow](https://threejs.org/docs/pages/DirectionalLightShadow.html)
4. In the rain slope pass, omit the falling prefix from the circle draw. Its contribution is zero because age is negative and the smoothstep starts at zero. Preserve the streak prefix, positive-age packet order and additive blending. Use a second instanced attribute backed by a separate contiguous view of active contacts, with an independent update range and upload count. Zero-age contacts may remain. Compare the rain target and all pass outputs at the seam. Measure whether avoiding the extra quads outweighs the extra upload. [Instanced attributes](https://threejs.org/docs/pages/InstancedBufferAttribute.html)
5. Defer constructing the rain event schedule until first use. The seed is local. Build the same sorted time bins synchronously before the first Rain contact query or draw, including history reconstruction. Leave the shader and material setup in the warm stage. Check first-switch latency and retain the existing eager construction if the switch regresses. [WebGL performance guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

## Further experiments

The CPU wetness ring holds 124 samples at 12 Hz. The spray texture is 192 × 192 × 32 in RG8, or 2,359,296 bytes per full upload. At 12 Hz that is 28.3 MB/s. Measure actual changed slabs first. A partial upload must clear every formerly wet voxel, including those touched before a seek. Preserve the original normalized coordinates and trilinear filtering. Compare the cost of many small uploads with one full upload, including driver unpack state. [WebGL2 3D subimages](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/texSubImage3D)

The camera renders refraction and reflection before compositing. The final draw also shades submerged static geometry that the water can obscure. Investigate a conservative depth prepass for the final view. Use exactly the existing displaced geometry and the same camera. Preserve transparent ordering, all diagnostic passes, shallow intersections, multisample edges and the refraction receiver. The reflected glints and drying film change with time even if the camera is locked. Avoid reuse across changing times. Measure cost with asynchronous GPU queries and reject disjoint results. [GPU timer query](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query)

Inspect lossless predictive coding of reef and drift and compare gzip, interleaved residuals and temporal deltas. Require exact byte reconstruction across the whole timeline and a shorter measured cold start including decode. Evaluate packing independently from render changes. The small shingle can cast shadows and appears refracted under close inspection. Culling requires conservative bounds across both camera frusta and the light, including near-plane crossings. [Instanced mesh bounds](https://threejs.org/docs/pages/InstancedMesh.html)

## Verification

Use the frozen baseline on port 8411 and current candidate on port 8412. Run the same Chrome build, GPU, DPR, camera, scene state and clock. Compare raw canvas pixels at a fixed 1920 × 1080 drawing buffer. Use paused playback to isolate the adaptive controller and separately exercise actual playback at native resolution. Verify all four modes and five render passes, both zoom limits, full azimuth samples, pitch bounds, the horizon transition, both sides of the 18-second seam, impact contacts and their drying tails, and repeated reverse seeks. Check split alignment and intensity endpoints. Inspect pixel differences spatially and temporally. A sample grid is evidence for sampled states only. Require an analytic bound before discarding any subpixel detail.

Record cold transfer, first presented interactive frame, CPU time, GPU time where supported, resource counts and p50/p95 frame intervals. Compare at equal drawing-buffer sizes and equal frame counts. Preserve visual identity for lossless changes. Reject results with differing pixels until the cause is isolated. Run the existing seek, volume, stone, wrap and playback tests, including touch layouts. Record each measured improvement separately and continue from the largest remaining cost.

## Cycle one results

The foam change saves 936,863 bytes on disk (56.0% of the foam file). The original PNG remains the source for reproducible conversion with Pillow. Chrome WebGL2 readback matched every RGBA byte at all eleven mip levels after vertical flipping and mip generation. The texture allocation stays the same.

The wetness ring now records only newly exposed forward ticks. A reverse seek still scans the bounded ring and reuses valid records. An exact shadow invalidation follows visible stone transforms, including the final approach to the bed. The first draw, render-target resizing and restored contexts invalidate the cached shadow. The rain pass builds its schedule when used and uploads falling and contacting instances separately. The slope pass excludes the zero-contribution falling prefix.

A paired 240-frame controlled camera sweep on Chrome with ANGLE D3D11 and an RTX 4090 used 1920 × 1080 buffers. Each mode ran for 60 frames. The CPU timer brackets the synchronous update and submissions. GPU queries cover the entire rendered frame. This single local comparison includes warmup and excludes readback. A second set of repeated runs is needed for stable estimates.

| Metric | Baseline | Candidate |
| --- | ---: | ---: |
| CPU median | 4.10 ms | 4.10 ms |
| CPU p95 | 7.30 ms | 6.40 ms |
| GPU median | 1.88 ms | 1.46 ms |
| GPU p95 | 3.53 ms | 2.36 ms |

The 214-frame fidelity sweep matched 196 frames exactly against the first baseline and 202 against either of two runs. The same baseline repeated with 20 differing frames. The maximum difference was one 8-bit channel value in both comparisons. The largest affected region contained 67 changed pixels in the candidate comparison and 25 in the baseline repeat. Small differences remain under investigation. The independent seek test passed 19 timestamps on both desktop and touch layouts. No claim of continuous camera coverage or of a 90% reduction follows from these measurements.

## Second cycle proposal

A lossless codec trial separated the channels of the 216-frame height and foam cache, then differenced adjacent times and columns modulo 256. The 125 impulse frames compressed best in their original order. The two advected UV channels compressed best with vertical deltas. The four-channel drift field compressed best using only temporal deltas. Gzip level 5 trials on the separate sections totaled about 2.85 MB against 4.27 MB of existing payloads. Compare a single interleaved temporal transform as a simpler alternative. [Gzip format](https://www.rfc-editor.org/rfc/rfc1952) · [DecompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream)

Require a deterministic inverse and byte equality for all 16,203,776 reconstructed bytes. Compare the initial duration of network, decompression and scene build separately. Decode into an existing buffer using integer additions and byte wrap. Restrict scratch space to a single frame or row. Test transfer of the owned buffer from a worker if the decode becomes a long task. Forbid duplicate full-size buffers, main-thread stalls, stale files and changed state on reverse seeks. Report the actual heap and process memory peaks. Keep the old representation if the new path increases peak memory or slows the handoff. [Worker transfers](https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage)

## Cycle two results

The 54-state shadow verification compared the cached result with a fresh draw from the same light. A test shader sampled the 1536 × 1536 PCF shadow texture at every texel center, recovering depth with 24 binary comparisons. All 54 maps matched the forced draw, including 34 distinct depth fields. Eighteen frames reused the cached map. The test covered camera motion, falling stones with a stationary viewer, reverse seeks, intensity changes and split passes.

The selected interleaved codec preserves the original layout. The 216 height and foam frames use byte differences from the preceding frame. The 125 impulse records remain verbatim. Each of 432 UV maps starts with an absolute 128-byte row. Following rows encode differences from the preceding row. The drift field also uses frame differences. Gzip wraps each file. Decode additions wrap modulo 256. A fixed-size allocation receives each inflated chunk directly. The first two bytes identify gzip even if split across chunks. An already unpacked response follows the same bounded copy path. [Readable streams](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream/getReader) · [Stream branching](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream/tee)

| File | Original payload | Delta payload | Restored |
| --- | ---: | ---: | ---: |
| Reef | 2,970,731 B | 2,309,779 B | 12,664,832 B |
| Drift | 1,301,201 B | 708,387 B | 3,538,944 B |
| Total | 4,271,932 B | 3,018,166 B | 16,203,776 B |

Both reconstructed buffers matched the original byte for byte in Chrome. The in-place inverse took 9.3 ms median over 13 warm runs. The separate channel layout saved a further 170 KB in a trial and would require rearranging the data. The interleaved layout preserves all existing field addresses and avoids a second full-sized scratch allocation. The original caches remain available to the bake tools.

In five paired cold local navigations the initial prototype reduced median readiness from 1,951 to 1,918 ms, with renderer task time rising from 661 to 709 ms. Direct streaming in a second six-pair run changed readiness from 2,059 to 1,962 ms and task time from 721 to 704 ms. Sampled process private memory varied from 950 to 990 MB in this run. The direct decoder retains only the output arrays and the temporary stream chunks. Process memory includes unrelated browser and graphics allocations. Whole-scene memory remains above target.

The revised fidelity harness sets camera inputs before the free-camera check and waits for the loaded panorama. Fixed delays can compare two different skies. At 1080p, 35 of 38 frames matched exactly against the release, compared with 34 of 38 in a repeated release run. The 90% target remains open.

### Rebuilding the packed caches

After running the existing bake, execute this Python snippet from studies/lab. Array slices are unsigned bytes. NumPy handles overlap by reading the original values before writing the differences.

    import gzip
    from pathlib import Path
    import numpy as np

    for name, stride in [('reef', 32768), ('drift', 16384)]:
        source = gzip.decompress(Path(name + '.gz').read_bytes())
        data = np.frombuffer(source, dtype=np.uint8).copy()
        data[stride:216*stride] -= data[:215*stride]
        if name == 'reef':
            uv = data[216*stride+125*16384:].reshape(432, 64, 128)
            uv[:, 1:] -= uv[:, :-1]
        Path(name + '-delta.gz').write_bytes(gzip.compress(data.tobytes(), mtime=0))

### Final decoder comparison

Eight fresh browser launches per version on local HTTP, alternating order with the release at 7901ee3. Both versions used the same renderer on the same RTX 4090. The final implementation handles a split gzip header and uses a reader for the output stream. CDP reports renderer task time through the live canvas marker. Private memory is the peak of samples at 20 ms intervals for the renderer and GPU processes. Heap at readiness is a separate snapshot and varies with garbage collection.

| Median | Release | Candidate |
| --- | ---: | ---: |
| Reef and drift transfer including headers | 4,272,532 B | 3,018,766 B |
| First interactive frame | 2,142 ms | 2,092 ms |
| Renderer tasks | 754 ms | 730 ms |
| Sampled private memory peak | 990.8 MB | 988.6 MB |
| JavaScript heap at readiness | 14.7 MB | 22.0 MB |

The transfer change is 29.35% for these two files. The local startup difference is small relative to run-to-run variation. Browser comparisons confirmed exact reconstruction of the two simulation caches and the 3,144,960-byte lighting cache. The strict seek test showed intermittent hash changes in both versions. A second full pass on the candidate matched 19 timestamps both ways on desktop and touch layouts. Treat repeated GPU hashes as observations and check the underlying raster values before attributing a visual change.

## Cycle three

A rain history rebuild visits the preceding 124 ticks. The original code evaluated the moving water surface and traced a ray even for drops crossing empty space. The new test uses the exact inclusive XZ rectangle of the existing ray traversal. Both endpoints use the original fall calculation. The wetness grid is 48 × 48 across the same eight meters, with each triangle recorded in all cells touched by its bounds. A rectangle with no occupied cells cannot contribute any hit. Every remaining ray follows the original path, including the height and triangle tests. This argument applies at all camera positions and gains because the footprint is independent of height and view.

A controlled run compared hit coordinates, times, radii, amounts, order and complete wetness texture bytes at 30 states. The cases included three gains, irregular seeks, the loop seam and later cycles through 75.4 seconds. All records, the 192 × 192 × 32 spray texture and the 128 × 128 × 31 history texture matched. Across the sequence, the number of contact evaluations fell from 1,296,876 to 330,654.

A separate paired benchmark alternated the optimization on and off in one Chrome session, 20 samples per condition. Each sample rebuilt the history at 8.5 seconds and alternated gain between 0.7 and 1.1. Median surface evaluations fell from 60,407 to 15,434, a 74.4% reduction. Median contact time fell from 13.55 to 8.70 ms. Full update time fell from 54.4 to 51.1 ms. The median full-update improvement is 6.1%. This experiment measures rain history rebuilds, which occur on entering Rain and after changes of gain. Ordinary playback reuses most history records.

## Ninth iteration · spray uploads and history restoration

**Decision.** Keep full spray uploads. Ship only the independent restoration fix. The partial transfer results below describe a rejected experiment.

### Scope

Each 12 Hz update formerly submitted a 192 × 192 × 32 RG8 texture. Retain its storage, precision, filters, simulation, timing, camera and wetting shader. Track the occupied 16 × 16 × 8 regions while writing the same bytes. Upload the union of the current footprint and the last acknowledged GPU footprint so dry areas are cleared. Combine adjacent regions into boxes. A CPU-side Data3DTexture descriptor points to the existing volume and never binds as a sampler. The [Three renderer copy API](https://threejs.org/docs/#WebGLRenderer.copyTextureToTexture) submits the subregions. This depends on the pinned renderer handling an unbound source. Recheck the submitted calls after any engine change.

### Rejection cases

A simulated tick does not imply the renderer consumed it. Clay and Mesh may skip the shader. Preserve pending updates over those passes. Reset to a complete upload after a mode or gain change, on restoration, for dense maps, or if partial copying fails. During context restoration, clear queued layer ranges on the 31-layer history array just before sampling until Three acknowledges a complete upload. Recreating only three pending layers left 1,835,008 incorrect history bytes in the reference. The revised path restored every byte. This is a separate correctness fix.

### Measurements

Run node tools/performance/tide-uploads.mjs with reference root, candidate root and an output JSON path. Across 864 sequential ticks the recorded GL payload fell from 2,038,431,744 to 260,239,360 bytes (87.2%). The four variants retained 6.09%, 9.23%, 26.97% and 8.76% of their full uploads in UI order. Commands increased from 864 to 16,415. Neither GPU storage nor the download shrinks. Hashes matched through the full sweep, 72 seeks, gain changes, diagnostic passes and drying. Each build also passed 124 complete spray volume readbacks.

At 1920 × 1080, 450 samples and the wrap differed from the reference at 52 pixels by at most one channel level, compared with 48 pixels on a repeated reference. All 84 horizon-loaded inspection views matched exactly. With the horizon absent, one Split view changed 16 pixels by one level. Treat these as sampled comparisons.

At equal 1,010,975-pixel area and 20 submissions per frame, one 19.5 s playback per build gave 3.80 → 3.38 ms median and 5.33 → 5.12 ms p95 scene GPU time. Driver timing varies. This sample alone cannot establish a general speed advantage.

The isolated Split repeat produced both an exact match and a 16-pixel, one-level difference on the candidate. The unchanged reference reproduced the same size and amplitude of difference six times in 36 draws.

### Cost of the extra calls

The isolated median upload timer rose from 0.77 to 2.23 ms, while CPU flush fell from 0.30 to 0.20 ms. A draw-only GPU query can miss work before the first draw. To include that cost, begin the query at the first draw or texture volume submission, whichever comes first. Separate the 12 Hz update frames. Time ten seconds per run, with two runs per build in candidate, reference, reference, candidate order. Each sample below contains 240 upload frames per build.

Rain upload-frame median was 3.48 → 3.05 ms, p95 6.48 → 6.77 ms. For all frames the median was 2.66 → 2.63 ms and p95 5.34 → 5.32 ms. The upload-frame tail remains a cost to watch. The main gain is reduced data traffic.

Swell upload-frame median rose 3.96 → 4.87 ms, p95 5.76 → 6.75 ms. All-frame median rose 3.65 → 3.96 ms and p95 5.27 → 5.90 ms. Retain full uploads. A subsequent design should first reduce copy count and check whether the renderer transfers strided source data efficiently. The isolated measurement and playback evidence take precedence over estimated savings in bytes.

### Release verification

The full-upload version reproduced the expected 2,038,431,744 bytes, fixed the missing history and passed the complete hash and layer checks. Across another 451 readbacks it differed by at most one level in 94 pixels, versus 60 on a reference repeat. A native phone seek hash failed at 12.63 s. An instrumented retry on both builds matched all 19 seeks on both layouts. Software rendering exposed an orbit-dependent mismatch on the phone at 17.99 s. That orbit fetched the temporary horizon. After waiting for the 20-second retention window as in check-lab.py, all 19 phone seeks matched on the software renderer. Use the same retention control in check-tide-seek.py and keep the exact hash assertion.

### Repeatability at 12.63 seconds

The live 743f962 hash check flagged Impact at 12.63 s on desktop even after matching the horizon state. In a series of 24 redraws of that same paused frame, one differed in 11 pixels by one channel level. The phone recorded another 12-pixel, one-level difference in Breakers at 2.40 s. The original failed comparison retained only hashes, so its pixel count is unknown. This is independent evidence that the native driver varies on identical paused inputs. Preserve the strict native check and add --software for the same deterministic backend used by check-lab.py. Keep all hash, uniqueness and reset assertions.

## Twelfth iteration · paused inspection

### Specification and counterexamples

Orbit, resize, pass and wipe changes can request a draw without advancing the water clock. Reuse one completed flow field and the fixed sunlight receiver only when time, gain, mode and full elapsed seconds match exactly. Never round to a tick. The same local time on different laps can have different waves and rocks. Clear the key on context loss and restoration, retain the history upload reset, and always flush pending history before beauty. A diagnostic-only seek must not mark the light map ready. Keep view-dependent refraction, reflection, shadows, rain, screen composition and horizon selection live.

Review checked whether a camera move or asynchronous horizon swap could affect the caustic shader. Its field, fixed camera and shoreline sampler are independent of the viewing camera. The first prototype also skipped dynamic geometry updates. It produced the same 55 changed pixels at 12.63 seconds in Effects and Final in two 1080p sweeps and a focused replay. Redrawing the light map alone did not remove this difference. Reject that prototype, including its faster timings. The revised cache rebuilds the rollers, falling objects and spray on every draw. Repeated foam deposits take the maximum of the same byte and contribution, so replaying them leaves the stored maxima unchanged.

### Measurement

Run the following from an environment with Express, Playwright and Chrome, passing the two Pages checkout paths. The first command samples 1920 × 1080 drawing buffers, both gain limits and all four modes. It times the frame callback separately from pixel reads. The second includes two forced context losses, a partial history update, diagnostic modes, the wrap, later laps and a loaded horizon.

```sh
node tools/performance/tide-orbit.mjs reference candidate quick
node tools/performance/tide-restore.mjs reference candidate
```

In the first revised trial, each of 320 paused orbit redraws skipped flow, history and caustic work. Each of 320 advancing draws executed all three. Median synchronous callback time fell from 3.2 to 2.0 ms when paused. It rose from 3.8 to 4.0 ms when advancing. The respective 95th percentiles changed from 5.8 to 4.6 ms and 7.8 to 7.4 ms. These include browser command submission and exclude GPU completion. Each cache hit avoids marking 163,840 bytes of flow textures for upload. The driver can combine or defer uploads.

Two native sweeps compared 232 views each against two unchanged renders. Candidate differences totaled 210 and 80 pixels, versus 112 and 96 between unchanged renders. All were at most one channel step. No candidate pixel with the same location and old/new values recurred in the recorded examples across sweeps. Each view records up to 24 examples. All 216 sampled light maps matched byte for byte. The 20-step recovery sequence passed. These are sampled comparisons and cannot certify the full continuous camera domain.

### Active field arithmetic

Move the six drainage coefficients and wrapped frame offsets out of the 16,384-cell loop. Keep floating-point calculations at double precision and preserve evaluation order. The additional arrays have 144 bytes of backing storage. Offsets remain within the original field. Use node tools/performance/tide-fields.mjs reference candidate to compare five actual fields, including fractional times, gain extremes, impulses and later laps.

All 796,262,400 bytes matched over 2,700 states. The isolated Node trial won ten alternating pairs, with median field time moving from 1.752 to 1.568 ms. In Chrome, 12 paired runs of 128 updates each including sea state took 1.719 versus 1.482 ms per update at the median. The revised code was faster in all 12 pairs.

With both changes, the 320 paused callbacks had medians of 3.0 and 1.9 ms. The 320 advancing callbacks had medians of 3.6 and 3.7 ms, with 95th percentiles of 7.6 and 7.0 ms. This establishes a benefit for inspection and the individual field calculation. Whole playback speed remains unproven. The earlier cache-only repeat measured 4.1 and 4.8 ms advancing, which prompted this additional experiment. In the combined 232-view sweep, 126 pixels differed by a single channel step against 128 between unchanged references. All sampled light maps matched and all 20 restoration steps passed again.

## JPEG coefficient recoding

Local trial only. The 12 full-resolution 4:4:4 JPEG maps total 3,055,568 bytes. Optimizing Huffman coding alone saved 101,643 bytes. Reorganizing the quantized coefficients into progressive scans saved 231,852 bytes, or 7.59% of these assets and about 2% of scene transfer. Both preserved all 21,823,488 decoded RGB bytes in Pillow. The actual Chrome 159 D3D11 loader uploaded identical sampler settings and all 38,797,296 RGBA bytes across 123 levels in each case. GPU allocation is unchanged.

Test fresh launches in alternating order before adoption. Check decode work and live readiness as progressive scans may cost more CPU. Preserve full resolution, channel meanings, color conversion, sampler settings and restoration. Compare against a repeated reference over the complete film and camera extremes. Reject repeatable image differences or a consistent startup penalty.

## Tide Pools delivery checks

The previous JPEG experiment suggested switching only the coding of the twelve RGB maps. Reorganize their existing quantized coefficients with `jpegtran -copy all -optimize -progressive`. Preserve original URLs because the decoded textures and their meanings are unchanged. An existing browser cache entry is still usable. Only new transfers benefit. Revert the twelve files together to roll back. The offline baker enables progressive and optimized scans for future exports. The original and updated baker functions produced matching decoded RGB, sampling and quantization on twelve test inputs. The shipped images come from coefficient recoding, without a lossy rebake.

### Review and verification

The independent review required network proof that the correct maps actually loaded. Eight reversed-order pairs in fresh Chrome processes used a local server, 65 ms simulated delay and 5 MB/s download. Each launch made 67 resource entries at measurement, with all twelve distinct map names. Encoded JPEG bytes fell from 3,055,568 to 2,823,716 in every pair. Resource entry transfer totals fell from 12,662,704 to 12,430,852 bytes at the median. This excludes the document and unfinished requests. The result is a 231,852-byte transport reduction. The same textures occupy the same GPU memory.

Live 3D median was 4,232 vs 4,206 ms. Six pairs improved. The native playing event median was 512 vs 513 ms. Renderer task medians were 1,067 vs 1,003 ms but only four pairs improved. The network saving is consistent. Neither CPU nor startup merits a strong speedup claim. The task counter cannot isolate worker decode cost.

Use the scripts in `tools/performance` with local reference and candidate checkout paths.

* `tide-mips.mjs` captures the textures actually bound by Three.js. All 123 levels and 38,797,296 RGBA bytes matched, including all sampler settings, color spaces and orientation.
* At 1920 × 1080 the 450 directed frames plus the first wrap had 67 differing pixels between two unmodified references, and 17 between the reference and candidate. No difference exceeded one channel level.
* `tide-restore.mjs` passed the 20 state checks, including actual WebGL loss, recovery in mesh and beauty, the time wrap, partial updates and horizon loading. `tide-start.mjs` passed reduced motion, a small viewport, desktop and disabled workers. The reset control now identifies the initial ready state in the restoration and orbit fixtures. A second addition of the live CSS class during recovery made the old selector ambiguous.
* `tide-orbit.mjs` assumes both builds cache paused simulation. Use `--uncached-reference` only when comparing to a checkout predating paused reuse.

### Camera and recovery evidence

The full orbit test exercised 120 paired simulation blocks. Its 732 camera comparisons included all four modes, three intensities, time boundaries, lens changes and split inspection. All 708 measured light maps matched. The candidate differed at 251 pixel positions by at most one level. The unmodified repeat differed at 17,056 positions with a peak of 99. Nineteen poses in mode 3 accounted for the larger deviations. The repeat iframe did not participate in the preceding timing blocks, so its history was different. The cause of the large variation is unconfirmed.

In a fresh browser with `long --pixels-only`, both controls and the candidate started with equal histories. Again all 708 light maps matched. The reference repeat differed at 285 pixels and the candidate at 244, all by a single level. A further 180 draws revisited the six poses with recurring same-location discrepancies and their predecessors. The repeat showed 919 pixel differences and the candidate 873. Each flagged location varied on unchanged controls too. No new systematic deviation was identified. The 18 software lab desktop and mobile cases passed. These checks apply to the sampled camera range and tested drivers.

## Scheduling the simulation fields

An offline prototype reconstructs all 16,203,776 original bytes while keeping every height field and impulse available. A 1,034,076-byte core and two 18-tick blocks bring the modeled first 2.4 seconds of field data to 1,358,672 bytes, down from 3,018,166. The entire loop still costs 2,996,760 bytes. Deferral accounts for almost the entire apparent improvement.

Do not deploy this layout on those numbers. A seek outside the fetched window can stall. Test random access, near-boundary timing, stalled networks, history resets and device recovery before reconsidering. A preview with incomplete controls cannot count as interactive. Keep the full loop in the transfer comparison.

## Lossless delivery of the complete Tide loop

### Research and implementation specification

The previous interleaved streams cost 3,018,166 bytes. Channel separation alone saved roughly 170 KB in an earlier trial. The bake in tools/bake-reef.py supplies a stronger predictor for the staggered advection maps. Keep the two concurrent requests, all 216 frames and immediate random access. A partial download could make a late scrub or the loop boundary wait for data. Leave simulation, shaders, lighting, camera and resolution untouched.

1. Separate height and velocity. Use a fixed bit per cell for foam, air and silt. Skip a cell only when its temporal residuals are all zero. Store the impulses literally.
2. Validate the 24 zero UV resets at bake time. Store the other 408 maps, including the absolute initial nonzero map. Predict each component from the previous map minus floor((38 × signed velocity + 67) / 135). Store the residual modulo 256. The predictor can be inaccurate without losing information.
3. Stream into final arrays. Expand the UV maps backwards before reconstruction to avoid overwriting unread bytes. Rebuild both components using the same integer lookup and wrap. Preserve the 12,664,832 reef bytes and 3,538,944 drift bytes.
4. Confirm both reconstructed SHA-256 digests before exposing any view. If either stream fails, abort outstanding work and load the original pair into separate arrays. Without Web Crypto request the original pair directly. Retain existing URLs for older tabs.

[DEFLATE](https://www.rfc-editor.org/rfc/rfc1951) explains the limited match window that motivates grouping correlated samples. The [Compression Standard](https://compression.spec.whatwg.org/#gzip) specifies gzip validation. A valid gzip member can still contain stale data. Independent review identified this risk and a false pass when a broken decoder silently used the old files. Tests now check exact request lists as well as results. Corrupt downloads can cost both payloads, and digest verification adds transient work.

### Reproduction and fidelity gates

Run python tools/pack-tide-fields.py --check and node tools/performance/tide-field-roundtrip.mjs. Run tide-fields.mjs, tide-restore.mjs and tide-orbit.mjs in tools/performance with reference checkout 60584f3 and candidate paths. Append long --pixels-only for the orbit run. For future comparisons between two packed releases add --packed-reference.

Both compressed files reproduce exactly. All 15 loader scenarios returned the same 16,203,776 bytes including fragmented responses, already inflated inputs, same-size corruption and missing crypto. The production decoders matched across 2,700 simulation states and 796,262,400 sampled bytes. The initial simulation timing sample was 3.7% slower, with three wins in ten. Simulation code is unchanged.

A 451-frame playback comparison found 79 changed pixels against 96 on a repeat of the unchanged build. The separate 732-pose sweep across four modes included 708 light comparisons. It found 354 changes against 342 in the control. Twenty recovery states had 150 screen differences against 158 in the control and exact light comparisons where available. In each test the peak difference was one code value, also seen between controls. These sampled results support unchanged appearance. Only the data comparison proves byte identity.

### Transfer and timing

The new files cost 1,838,231 and 618,970 bytes, saving 560,965 bytes (18.6%) before decoder overhead. This is a transfer saving. Both full arrays stay resident. The first eight alternating Chrome pairs at 1920 × 1080, 5 MB/s and 65 ms latency saved about 560 KB overall. Median readiness improved from 4,187 to 4,078 ms, winning all eight. Browser task time increased from 1,049 to 1,122 ms. An unrestricted run spanned a source line-ending change, so the repeat below is the release comparison.

| Final source | Original ready ms | Packed ready ms | Faster pairs | Original tasks ms | Packed tasks ms | Transfer saved B |
|---|---:|---:|---:|---:|---:|---:|
| 5 MB/s with 65 ms latency | 4,164 | 4,040 | 8/8 | 1,055 | 1,078 | 559,399 |
| Unrestricted localhost | 2,324 | 2,309 | 5/8 | 868 | 913 | 559,399 |

Each cell reports a median except the pair count. The task sample extends to the probe read after the handoff. The two profiles use fresh Chrome processes with alternating order. All 18 lab interaction checks passed. Reduced motion, narrow, desktop and worker-disabled launches each fetched exactly the two new streams.

## Tide Pools shader startup

### Research and proposed change

A fresh Tide renderer used four serial compileAsync calls. The first prepared the caustic receiver, the second the main view, then two calls prepared the world under separate clipping states. Texture uploads ran between the second and third. On the local RTX 4090 the receiver alone took about 160 ms to finish. The [Three renderer documentation](https://threejs.org/docs/pages/WebGLRenderer.html#method-compileAsync) describes asynchronous preparation. [KHR_parallel_shader_compile](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile) supports polling completion. It makes no throughput guarantee.

Independent review found a race in simply awaiting four compileAsync calls together. In the bundled Three r188 implementation, compile submits immediately, then compileAsync repeatedly checks the current program on each material. Later calls can replace that pointer before earlier variants finish. The caustic stage has private materials. First compare overlapping just that stage with the screen against the current release. Then compare submitting all four groups in the original order while tracking every native program separately.

### Implementation and failure behavior

* Use the four-group path only for an empty r188 renderer program list, a default target, no active clipping planes and the parallel extension. Keep serial compilation available. Bind each original target with the same camera, clipping and light source. Restore the renderer state in a finally block before any asynchronous polling.
* Snapshot each handle from renderer.info.programs once. Test completion before link status. Drop completed handles from the temporary list. Keep the original four separate texture upload tasks. Preserve both initial draws, preview time alignment, mutation marker, frame scale, inputs, fade and rendering code.
* A lost context invalidates handles. Keep the preview until restoration and prepare the replacement context again. A genuine compile exception or failed link retains the preview. Never retry a damaged renderer without a restoration. Require a fresh draw after loss at handoff and during the fade.
* Reject a changed shader, missed variant, early upload, missing preview on eligible devices, reproducible screen change or impaired seeking. Check inspection controls and camera movement during playback and inspect both CPU and GPU timing. An improvement limited to the class marker cannot establish faster visible output by itself.

### Results against c8a77e8

Each comparison used eight alternating pairs of fresh 1920 × 1080 Chrome launches. Network-limited runs used 65 ms latency. Times are medians in milliseconds. Motion is the first playing event. Task duration includes work through the subsequent browser sample.

| Trial | Ready before | Ready after | Faster pairs | Motion before | Motion after | Tasks before | Tasks after |
|---|---:|---:|---:|---:|---:|---:|---:|
| Two groups, 5 MB/s | 4,060 | 3,906 | 8/8 | 525 | 526 | 1,010 | 1,097 |
| Two groups, localhost | 2,310 | 2,208 | 8/8 | 469 | 478 | 888 | 943 |
| Four groups, 5 MB/s | 4,074 | 3,415 | 8/8 | 521 | 508 | 1,088 | 1,125 |
| Four groups, localhost | 2,337 | 1,694 | 8/8 | 472 | 474 | 909 | 951 |

The four-group network trial fetched one fewer preview segment in all eight pairs. Its 468,961-byte median transfer reduction depends on timing. Both arms requested the same 2,457,201 field bytes. This change adds loader code and does not make the scene assets smaller.

Four separate instrumented pairs used identical program hashes and target and clipping sequences. The first 23 cached handles finished before the uploads. Seven further programs linked on first use in both builds. The interval from the first submission through uploads to the initial draw fell from 1,170 to 544 ms. Draw submission through the marker moved from 168 to 174 ms. Median first video callback moved from 507 to 534 ms. Browser task duration increased from 1,087 to 1,191 ms and the heap sample from 28.4 to 31.6 MB. These figures include instrumentation overhead. They do not establish peak driver memory or a CPU saving.

The fixed 1080p playback test compared 450 samples plus wrap. It found 54 changed pixels in total, against 74 for a repeat of the reference. Median GPU intervals for the two controls were 1.80 and 1.85 ms, and 1.82 ms for the candidate. The 732-pose sweep across four modes found 256 changed pixels, against 277 on repeat. All 708 available light maps matched exactly. Twenty restoration states had ten screen differences, against six for the control. In all three comparisons every difference was at most one level per channel. No simulation field, lighting algorithm, lens, camera, shader source or pixel density changed.

Run node tools/performance/tide-startup-recovery.mjs . from the Pages checkout. Supply the previous and new checkout paths to tide-orbit.mjs with long --pixels-only --packed-reference and to tide-restore.mjs with --packed-reference. Revisit the renderer internals before changing Three versions.

### Compatibility and interaction checks

On reduced-motion launches the four-group path reached the marker sooner in three of three pairs, from a median 3,882 to 3,241 ms. With the old field files forced, both pairs improved, from 4,187 to 3,592 ms. Without the parallel extension the serial fallback moved from 3,221 to 3,238 ms with one win in two pairs. The original sequence remains important for compatibility.

All 16 startup cases passed. Five injected failures, one in each compilation group and one failed link, kept the preview. Resets during polling, world submission, texture upload, the first draw and the fade all reached a new default-framebuffer draw after restoration. Both deliberately delayed shader cases waited for readiness. Normal, serial, legacy and damaged-field cases reached live 3D. A separate test delayed the reef response and sought to 12.63 seconds on 1920 × 1080 and 390 × 844 screens. Both retained the requested time through handoff and rendered a different frame when moved to 0.52 seconds.

The program log still shows unused variants. Test whether the clipped reflection can omit work for submerged objects that never appear in that pass. Setting visible to false is insufficient because the bundled compiler traverses hidden children. Use an isolated submission root and verify the exact set of rendered programs before considering that change.

## Tide Pools reflection programs

### Evidence and adversarial review

In the four-group release, 11 of 23 precompiled programs were never used before the live marker in eight diagnostic launches. This alone cannot justify removing a program. Camera movement, later events, shadows and inspection passes can need earlier variants. Clipping is a separate key even when two shaders have identical source. Compare actual renderBufferDirect and useProgram observations against compilation records in each target, with source hashes and multiplicity.

The reflection draw unconditionally hides the bed, gravel and submerged particles. The two other views still need them. In the bundled r188 renderer, compile traverses hidden objects during material preparation. Changing visibility alone cannot remove those three variants. Keep all three objects and the same transforms, render order, material instances, illumination and clipping. During clipped preparation only, submit each other direct world child in order with the original camera and scene for lighting. This increases the number of compiler traversals from four to ten. It does not add a render pass. Fall back to the whole world if the objects are no longer direct children or the world contains a light. Retain the complete original serial sequence without parallel shader support.

### Program, image and timing checks

The initial handoff used 27 links instead of 30, a 10% reduction. In the wider sweep, links fell from 39 to 36. This included an 18-second loop sampled 450 times plus wrap, four scene variants, five passes and orbit changes. The diagnostic recorded the same 104 program-use observations and matching used shader sets. The removed programs had reference IDs 18, 20 and 22. The last shared a source hash with retained ID 17. The distinct program identities and clipping states matter. The old field-file path gave the same three omissions. With the extension disabled both builds linked 30. These counts measure program objects and cannot establish driver memory savings.

| Fresh Chrome, eight alternating pairs | Before | After |
|---|---:|---:|
| 5 MB/s and 65 ms, marker ms | 3,414 | 3,424 |
| 5 MB/s and 65 ms, startup tasks ms | 1,144 | 1,092 |
| Unrestricted local, marker ms | 1,710 | 1,690 |
| Unrestricted local, startup tasks ms | 949 | 944 |

The marker improved in five of eight limited pairs and seven of eight unrestricted pairs. Treat the limited result as effectively flat. Both profiles transferred 183 extra compressed bytes for the loader. Browser heap samples varied in both directions. The primary reason to retain this change is the measured elimination of unused program links.

The 732-pose comparison found 302 changed pixels against 387 in the unchanged repeat. All 708 available light maps matched. Twenty restoration states gave five changed pixels against three on repeat. Two 451-sample comparisons produced 63 and 74 changed pixels against 57 and 61 on repeat. Every difference was at most one channel level. Fixed 1080p median GPU intervals were 1.79 and 1.80 ms in the controls and 1.81 ms in the candidate. The respective 95th percentiles were 2.66, 2.67 and 2.65 ms. There is no demonstrated playback GPU improvement.

All 17 cases in tools/performance/tide-startup-recovery.mjs passed, including an injected error in the final clipped submission. The normal, reduced-motion, narrow and worker-disabled startup checks loaded the original field content. A seek while loading persisted at desktop and phone widths.
