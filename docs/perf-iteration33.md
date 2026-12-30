# Iteration 33 · Measuring startup work across processes

## Public measurements after 04661b6

Pages deployed 5748430, which includes 04661b6 and an unrelated arm review change. All 13 changed files matched their local bytes. Desktop Lighthouse measured the initial page. Three fresh Chrome profiles per route measured time from navigation to the live draw marker at a 1920 × 1080 viewport. All 18 launches succeeded without page exceptions. Both motion settings passed homepage to Redline handoff, Pressure startup and worker-enabled Tide Pools startup. The Ashfall playback and navigation check also passed.

Change is relative to the initial audit. Negative time or byte changes are savings. MB counts encoded page response bodies through four seconds of live rendering. The startup task column measures main-thread task duration, including waits. Work in other threads and graphics allocations requires separate accounting.

Page|Score|Live ms|Change|MB|Change|Startup tasks ms|Change|GPU ms|Change
---|---|---|---|---|---|---|---|---|---
Homepage|100|2,933|-40.1%|2.26|-51.6%|263|-1.9%|5.68|+18.5%
Redline|100|2,731|-25.2%|2.95|-6.1%|260|-12.8%|4.62|+6.7%
Tide Pools|98|1,798|-25.1%|9.57|-52.1%|478|-12.2%|4.20|+26.4%
Pressure|90|3,858|-27.1%|9.19|-48.9%|769|-21.9%|5.39|+19.9%
Ashfall|83|997|-46.7%|13.43|+455.2%|457|-12.1%|2.19|-50.8%
Surveyor|83|1,397|-36.9%|4.29|-9.7%|675|-54.6%|3.40|-28.0%

GPU intervals cover the first instrumented draw through the end of that animation callback on an RTX 4090. A single 19.5 s normal playback window is sensitive to adaptive resolution and camera timing. In particular, the original Ashfall was a different presentation. Its 1,170 original callbacks at 2.07 MP compare with 468 at 1.37 MP for the current directed film. The median difference cannot be credited entirely to optimization. Current Ashfall map and geometry responses alone total 10.45 MB against a 0.242 MB budget. Its original baseline is retained for transparency.

## Direct Tide Pools comparison

The three public runs took 1,490 to 1,866 ms versus 1,080 ms median on the earlier release. An additional interleaved test on the same public build used four worker and four original WebP launches in fresh browsers. Block only the mineral worker constructor in the WebP arm. Confirm the corresponding file request in every run.

Metric | Original WebP | Worker
---|---:|---:
Live marker, ms | 1,069 | 1,062
Page response bodies by preview exit, MB | 10.47 | 9.09
Main-thread tasks, ms | 470 | 455
Renderer process CPU, ms | 687 | 828
All observed process CPU, ms | 4,380 | 4,488

The 7 ms difference does not establish a live speedup. The initial slowdown did not recur in either arm. Lighthouse observed an additional 14,267 bytes for the worker recipe. Treat page-session counters as approximate when workers perform requests. The [Chrome process counters](https://chromedevtools.github.io/devtools-protocol/tot/SystemInfo/#method-getProcessInfo) cover threads in each observed process through the second animation callback after the marker. They can miss processes that exit early. GPU process CPU time is separate from device execution. Avoid summing main-thread task duration and process CPU.

## Pressure turbulence experiment

The existing [bake](../tools/pressure-media.py) filters 16 periodic fields, computes curl and quantizes to a 64 cubed RGBA texture. Recreate the PCG64 stream, [Gaussian filters](https://docs.scipy.org/doc/scipy/reference/generated/scipy.ndimage.gaussian_filter.html) and original normalization constants in a dedicated SIMD worker. At turbulence startup, keep the existing parallel loading of audio, textures and programs. Accept only the exact original digest. Retain the existing 794,235-byte compressed and raw fallbacks.

Review predicted high CPU cost and transient allocations. Compute curl before density, reuse scratch storage for the third potential and pack output into the expired scratch buffer. The first double-precision version took 122 ms in cold Node with 16.84 MB of linear memory. The 41,415-byte single-precision version took 92 ms with 9.50 MB plus a 1.05 MB transferable copy. Correcting 18 fixed rounding differences yielded exact agreement on all 1,048,576 bytes. Surveyor terrain and Pressure iron use lossy source encodings. Repeating the bake alone would change those sampled bytes.

Four fresh launches per arm on each connection gave the following medians. Both delivery paths fed the same renderer. The worker matched 125 timed 1080p Final, Mesh and other inspection comparisons with no differing pixels.

Connection | Preview ms | Live ms | Renderer CPU ms
---|---:|---:|---:
Local | 862 → 560 | 3,795 → 3,746 | 919 → 959
5 MB/s and 65 ms latency | 890 → 959 | 4,191 → 4,228 | 1,270 → 1,265

Reject the worker. The download shrank, but the constrained preview and live marker regressed and the worker added temporary memory pressure during startup. Keep the original texture decoder.

## Homepage and Redline startup

Historical traces showed a 194 ms gap on Redline and 214 ms on the homepage between final module response and opening the main context. The 14 initial link calls occupied less than 1 ms of submission time. Native compilation spanned about 2.8 s. Reordering submissions offers little room. Test moving the existing driver warmup earlier in each document. Retain one worker, one real context, the preview clock, all programs, the original selection and the original live marker.

Adversarial checks include duplicate workers, orphaned contexts on cancellation, deferred module races and preview contention. Make ownership transfer once, clean up on page exit or expiry and leave other routes alone. Reject less than 5% reduction in median live time or a slower preview. Check initial links, actual worker messages and the handoff timing instead of attributing the entire historical gap to the worker. See the [worker lifecycle](https://html.spec.whatwg.org/multipage/workers.html) and [parallel shader compilation](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/) for the underlying APIs.

### Scheduling results

Three alternating pairs per route and connection served as the screening test. All launches used exactly one successful driver worker. Times are medians in ms. The direct Redline route starts with a still image.

Connection | Page | Worker message | First link | Live | Preview
---|---|---:|---:|---:|---:
Local | Homepage | 593 → 586 | 604 → 661 | 2929 → 3091 | 426 → 484
Local | Redline | 105 → 101 | 306 → 282 | 2733 → 2795 | —
5 MB/s and 65 ms latency | Homepage | 664 → 671 | 682 → 688 | 3084 → 2996 | 656 → 649
5 MB/s and 65 ms latency | Redline | 479 → 445 | 491 → 470 | 2822 → 2746 | —

Neither route passed the local threshold. Leave both entry points unchanged. No renderer change followed from this trial.

## Remaining work

All six pages exceed at least one time and resource budget. [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) favor asynchronous compilation and avoiding synchronous driver queries. Keep native compiler work and GPU execution separate. The next experiments should instrument individual render passes with disjoint-safe GPU timings and identical 1080p camera paths. Compare control repeats against candidates before attributing sub-millisecond differences to a shader change. Never infer subpixel coverage from a single distant pose.
