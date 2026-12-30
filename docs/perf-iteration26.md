# Iteration 26 · Delivery, compilation and inspection

The production reference is 609fa73. Browser comparisons use Chrome on Windows, ANGLE D3D11 and an RTX 4090. Local timings are diagnostic. Keep the cold live audit separate.

## Surveyor preview

The four-second 960 × 464 AVC preview is one group of 80 frames at 20 fps. Preserve its only keyframe, every compressed sample, composition order and time base. Use [FFmpeg stream copy and fragmentation](https://ffmpeg.org/ffmpeg-formats.html#Fragmentation) with movie-fragment-relative addressing per the [ISO BMFF media stream specification](https://www.w3.org/TR/mse-byte-stream-format-isobmff/). Adjust the source clock by −0.1 s for reordering. Keep the original MP4 for unsupported clients, scrubbing, low bandwidth or stream failure. Release the stream after the 180 ms fade.

Review identified an important limit on the buffer target. Page tasks can delay the next append even after network delivery. A shorter transfer could result from stalled playback. Measure actual handoff time on the video, waiting events, buffer coverage and traffic through the fade. Preserve native preview on unknown connections in the revised trial.

The first local overlay split the file into eight half-second groups. The decoder matched all 80 original packets and decoded frames. However, two instrumented fresh launches showed repeated waits at 0.37 and 0.90 seconds. The video reached just 0.902 s by handoff versus 1.479 s for native playback. Reject.

The second overlay used a 960,598-byte first group with 52 packets and a 390,541-byte continuation with 28. Allow streaming only at an estimated 8 Mbps or higher, at most 100 ms RTT and 4G classification with data saving off. Start a continuation at 0.82 s of remaining buffer. The original and reconstructed raw frame SHA-256 was 421d5114edb0ac5f781153ebd115dbd4823972df73a7e1de681b039bf29baa07. Pause, seek, initial and continuation failures, delayed retry, mobile, reduced motion and loop tests passed. The browser consumed only the opening group in all six timed attempts.

Six alternating cold pairs used 65 ms latency, 5 MB/s and a 1920 × 1080 viewport. Median transfer through the fade fell from 4,268,588 to 3,878,041 bytes. Handoff stayed near 2.12 s. Renderer task duration rose from 1,480 to 1,672 ms and long-task blocking from 1,091 to 1,254 ms. These metrics include time spent waiting in synchronous calls. A further six pairs with a warmup worker moved median readiness from 2,074 to 2,146 ms and renderer tasks from 1,324 to 1,580 ms against the native control. Worker costs are outside the renderer metric. Neither alternative qualifies. Keep the native video.

## Pressure volume stages

Test an independent shader for stack smoke or the pressure front to shorten the longest native shader compile. Preserve the steam shader, camera ray, floating-point layer values, previous layer and depth, merging order, branching and original sampling budget. Require all programs to be ready when controls become usable. Trace native compilation on initial seeks and check actual program, time, age and framebuffer binding. Require original half-float gas colour and depth readbacks before pursuing a public trial.

The first implementation used two float attachments. Stack reached the live marker in 4.888 s against 7.057 s. The first rupture seek triggered a further 269 ms D3D compile, extending that seek from 25 to 299 ms. Separating the pressure front added 2.429 s of late compilation. That trace also timed out because its probe expected a time uniform optimized out by the driver. A later attempt to prime the two attachments failed startup twice. None qualifies.

A second implementation stored the fifth scalar as a scaled floating-point depth value instead of using a second colour attachment. Both directions reached the live marker without later native compilation, in 5.056 and 4.763 s versus 7.365 and 6.788 s. This is about a 31% reduction in this instrumented comparison. The extra intermediate storage costs approximately 6.7 MB at the sampled normal setting.

The first probe assumed a nonempty volume on every frame. The unchanged opening frame is transparent. Compare the empty-frame mask across all arms and require nonempty steam and rupture samples. The two unchanged runs matched in both modes across 84 directed, threshold and camera samples per mode. The candidate changed colour in 9 normal and 11 capture samples, and depth in 14 normal and 17 capture samples. Buffer differences alone do not establish perceptible degradation, but this trial failed the specified equivalence test. Keep the existing renderer. Further work should isolate the first divergence between the computed layer and its representation before changing any output precision.

## Ashfall suit delivery and wireframe inspection

The artist mesh contains 368,417 vertex records. Of those, 91,972 reuse an earlier position. A material boundary can require two different records at the same location. Keep each record, normal, finish, contact value, index, draw order and shader. Change how matching positions travel over the network and how the edge basis is allocated on first inspection.

### Specification and adversarial review

* Retain four parallel [gzip streams](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream). Reserve a high-bit marker outside the range of the source position residuals. Restore the position from a checked backward distance only. Keep every other attribute on the original predictor. The last stream contains both the final 70,917 vertices and the topology suffix. Check revision, stream order, lengths, marker, prior vertex validity and topology before upload. Keep the independent original mesh for fallback and the earlier files for older tabs.
* A per-field choice of prior triangle corner needed selector bits that made the streams bigger in the first screening run. Repeated positions instead fit the reserved code. The smallest duplicate-only encoding used 1,568,095 bytes. Spending 1,401 extra bytes to balance the four requests limits the largest to 394,721 bytes, previously 577,954. The combined total falls from 1,660,532 to 1,569,496 bytes, down 5.48%. This figure covers the compressed suit alone.
* On first Mesh inspection, allocate one or more copies of each original record according to which edge basis its corners need. Assign each triangle all three residues modulo three. The edge shader takes the symmetric minimum. Preserve corner order and the material boundary. Use [indexed draws with byte offsets](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/drawElements) of 0 and 164,328 for 41,082 glass and 1,553,160 body elements. Leave other models on their existing path.
* Review challenged the validity of backward references, basis permutations, shader and draw state, first-use latency, cache revisions and fallback. Verify every source word at all 1,594,242 corners, not just the number of triangles. All six basis permutations were exercised. Main vertex and element buffer digests and shader sources matched the original. Mesh buffer storage changes from 19,130,904 to 4,823,016 plus 6,376,968 bytes, saving 7,930,920 bytes or 41.46%. The first inspection also needs a temporary 4,421,004-byte lookup. This saving does not apply to ordinary playback.

### Fidelity and recovery

Two fresh-process comparisons at 1920 × 1080 independently tested the transfer and inspection changes on 495 poses apiece. Both matched every hash. A previous comparison using successive contexts in one process differed at 41 poses. Four ordered replays reproduced the same 48 changed channels in the unchanged control, each by one level. Neither trial replay introduced any additional difference. The combined build matched all 540 hashes including 45 extra Mesh views. These samples cover the 240 directed frames, orbit and pitch extremes, controls and five display modes. They are finite samples. The unchanged triangle inputs provide an additional check across viewpoints.

The first Mesh submission took 34.4 and 35.1 ms in the combined comparison. Median GPU time on the next 47 inspection samples fell from 0.959 to 0.337 ms in that sweep. These per-draw timings vary with GPU state. Both ordinary delivery and a forced part failure recovered after a WebGL context restart. Switching in and out of Mesh reused the allocation and retained the two expected indexed draws.

### Reproduction

Run from the Pages checkout with Python and current Node.

    python tools/pack-pressure.py --check
    python tools/pack-pressure-repeat.py --check
    node tools/performance/pressure-repeat.mjs
    node tools/performance/pressure-wire.mjs
    python tools/pack-gallery.py --check

The new packer rebuilds the four files from pressure.mesh and checks the full decoded SHA-256. Omit --check to write the streams. The 40 loader tests include fragmented reads, malformed data and an explicit limitation. A valid recompressed file with a modified normal and the original revision bytes can pass browser checks. As in the prior client, the header identifies a revision. Full payload verification occurs in the packer and delivery audit. The browser relies on the version, transport, gzip checks and geometry validation.

### Combined cold launch measurements

Ten alternating pairs reversed the first launch after five pairs. Each used a fresh Chrome process at 1920 × 1080, 65 ms latency and 5 MB/s. Transfer uses CDP encoded bytes at the live marker. The JS heap sample omits native and GPU allocations. Values are medians except the range.

| Path | Ready, ms | Range, ms | Transfer, bytes | Renderer tasks, ms | JS heap, bytes | Last mesh response, ms |
|---|---:|---:|---:|---:|---:|---:|
| Original | 2,475.8 | 2,147–2,781 | 2,006,256 | 922.9 | 3,928,030 | 1,337.3 |
| Combined | 2,438.1 | 2,194–2,889 | 1,914,803 | 857.8 | 3,403,484 | 1,321.6 |

The launch ranges overlap. The asset and inspection savings are directly measurable. No 90% time or resource claim follows from them. The production audit counts network bytes over a different interval.

## Ashfall on Pages · 753ea62

Each release uses a desktop Lighthouse run and three fresh 1080p Chrome launches. The initial GPU interval came from a local reference. The two later intervals are public runs. Their mean drawing areas were 1.80 and 1.93 megapixels. The initial local mean was 2.07 megapixels. GPU timing consequently is not a fixed-resolution comparison. These samples cover ordinary playback. Only the separate inspection test exercises the smaller wireframe buffer.

| Metric | Initial | Iteration 20 | Iteration 26 | Change from initial |
|---|---:|---:|---:|---:|
| Lighthouse score | 100 | 88 | 99 | -1 point |
| LCP, ms | 373 | 388 | 385 | +3.2% |
| Lighthouse bytes | 2,454,131 | 2,037,616 | 1,945,979 | -20.7% |
| Live 3D, ms | 1,869 | 2,283 | 2,428 | +29.9% |
| Bytes at live 3D | 2,418,379 | 2,002,236 | 1,910,309 | -21.0% |
| Startup tasks, ms | 520 | 734 | 818 | +57.4% |
| Next four seconds of tasks, ms | 287 | 415 | 393 | +37.0% |
| Sampled JS heap, bytes | 4,326,136 | 3,096,096 | 4,024,592 | -7.0% |
| Median GPU interval, ms | 4.45 | 8.58 | 8.23 | +84.8% |

The current public readiness median rose by 144 ms from iteration 20. The 91,637-byte reduction in Lighthouse transfer did not produce a quicker handoff on this run. Startup task time and sampled heap also rose from iteration 20. Local cold samples overlap, so a matched public comparison is needed before attributing the timing change to the loader. The next test should trace decompression, buffer uploads, driver compilation and first presentation separately.

All four new streams appeared in the public Lighthouse request list. The predicted wire storage saving was also verified by observing the actual buffer sizes in the deployed page before and after context restoration. A separate browser run forced a missing part and observed the original mesh fallback. The public homepage handoff was tested with motion enabled and reduced, along with the direct Redline route.

## Pressure control experiments

A diagnostic mirror stored the same first moment in a 32-bit float colour channel and in scaled float depth. Twenty normal-quality samples contained 1,094,062 nonzero values. All matched bit for bit and none clipped. Turning off the roof layer in both renderers made all 84 colour and depth comparisons match. With the pressure front disabled instead, the split changed 16 colour and 15 depth samples. All untouched controls matched. These local test-only switches narrow the next investigation to roof evaluation and its merge. They do not prove which expression differs, and they never affect production.
