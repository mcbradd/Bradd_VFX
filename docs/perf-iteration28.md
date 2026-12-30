# Iteration 28 · Shader compilation on the first frame

## Baseline and scope

The current Ashfall artwork changed again. On a6368ce the public desktop Lighthouse rerun gave the following results. Use the active canvas for the 3D deadline. Lighthouse can stop before the graphics programs finish and before all the payload arrives.

| Destination | Score | LCP ms | Blocking ms | Bytes |
|---|---:|---:|---:|---:|
| Home | 100 | 428 | 0 | 2,274,190 |
| Redline | 100 | 480 | 25 | 1,054,353 |
| Pressure | 89 | 460 | 277 | 10,142,264 |
| Ashfall | 48 | 8,817 | 722 | 22,538,582 |

## Implementation specification and review

Chrome ANGLE traces on Windows placed the street shader on Redline's critical path. Of 4,920 ms to ready, native compiler spans overlapped for a union of 4,010 ms and street accounted for 3,973 ms. The homepage car decoded by 1,156 ms and street took 3,647 ms. Starting asset requests earlier has limited leverage here. [KHR_parallel_shader_compile](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile) permits polling completion. It does not guarantee concurrency or a particular compile time. Count both wall time and overlapping thread durations.

* Redline and home. Link garage and street independently on the existing float startup path. Partition at the original facade hit, draw directly into both reflection and visible targets, preserve the 4 MiB road tile and omit garage where the diagnostic pass excludes it. Retire all three layers together only after the combined replacement links. Preserve the fallback. Reject a dynamic loop around sky evaluation. Local readiness rose from 4.07 to 9.81 s and from 4.26 to 9.12 s on home.
* Review risk. [GLSL ES 3.00 section 8.13](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf) limits derivative guarantees in nonuniform control flow. Check facade boundaries, road fragments, mirror, lens and diagnostic passes on real hardware. The preliminary split shortened compiler wall time from 3,313 to 2,818 ms but summed overlapping thread spans rose from 15,725 to 17,161 ms. This is a latency tradeoff. Do not score those spans as CPU consumption.
* Pressure. Move the roof calculation into the steam program and reuse it during rupture. Read exact texels from RGBA32F plus a float depth moment scaled by 1/256. Preserve order, ray steps, sample points, shutter and the 0.42 s steam overlap. Keep the original shader if float attachments are unavailable or fail the initial framebuffer check. Dispose obsolete targets when crossing time boundaries, including reverse playback. A prototype reduced the native compilation union from 5,767 to 3,935 ms and summed thread spans from 19,656 to 17,800 ms.
* Reject four horizontal strips. Even with complete attachments the strip path changed color or depth in 22/84 normal and 20/84 capture poses against 1 and 0 unstable controls respectively. Keep full-frame coordinates. At 770 × 437 the measured attachment payload after resetting fell from 8,075,760 to 4,037,880 bytes. During overlap the peak rose from 8,075,760 to 14,805,560 bytes and capture peaked at 69,617,328 bytes. A separate roof draw also runs after rupture. These are target payloads, excluding driver overhead. Reducing temporary storage remains an open task.

## Fidelity gates

The final Redline startup sweep matched all 902 sampled cases at 1080p including film, camera extremes, shutter thresholds and input views. The combined shader remains unchanged. After the preview handoff separate launches occasionally differed by one color code on one or two pixels. The unchanged repeats also differed and the candidate matched a control on the disputed samples.

Pressure matched 398 normal final frames. Capture comparisons across launches found 455 differing pixels against 447 in the repeat, each by a single code. The raw capture sweep matched 494 poses including alpha and depth. One normal orbit discrepancy at 8.25 s triggered reverse launch order and same-input replay. With identical camera and opaque depth the two shaders matched in all eight targeted cases in both orders. Cross-launch equality remains unproven. These finite tests cannot establish equivalence on every driver or at every continuous camera position.

## Integrated timing

Four fresh Chrome launches per arm, ordered ABBA BAAB on localhost, with a 1920 × 1080 viewport on an RTX 4090. A is a6368ce. B includes both changes. No page errors occurred. The host changed speed during exploration, so compare arms within this block only. Task time is sampled at readiness.

| Route | Median A ms | Median B ms | Reduction | Task A / B ms |
|---|---:|---:|---:|---:|
| Home | 3439 | 2914 | 15.3% | 365 / 323 |
| Redline | 3205 | 2834 | 11.6% | 666 / 684 |
| Pressure | 5209 | 3917 | 24.8% | 1204 / 1190 |

Redline startup GPU median was 4.23 ms between 3.82 and 4.95 ms controls. No sustained reduction is established. The two nine-second runs used the discarded dynamic sky loop on port 8968. The final comparisons used ports 8971 and 8972. Pressure also passed with the float extension disabled. A successful 1 × 1 probe cannot guarantee later full-size allocations on a memory-constrained device. Keep the 90% resource and load gates open on every route.

With the initial framebuffer explicitly rejected, Pressure also passed the original shader path. The single 19.5 s GPU playback sample moved from 4.53 to 4.48 ms median and 6.52 to 6.42 ms p95 at identical mean buffer size. Mean draws rose from 159.73 to 160.46. This small timing difference needs replicated samples. Redline's serial and no-float tests each matched 30 poses.

Both local entry points matched the reference for 30 startup samples plus five restored samples apiece. An unchanged homepage repeat varied at index 620. Normal and reduced-motion handoffs to the interactive Redline URL passed.
