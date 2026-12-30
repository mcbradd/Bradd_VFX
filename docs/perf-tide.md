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
