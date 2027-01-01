# Pressure · cold handoff and playback

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 2d3fc65](https://github.com/mcbradd/Bradd_VFX/commit/2d3fc65bba0ae343e4ac595e01bef32c94ae7193) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 6,659 → 4,737 | 31.50 → 56.67 | 56.70 | 54 | 1,367 |
| Tablet | 7,106 → 4,829 | 39.33 → 55.50 | 56.35 | 53 | 1,399 |
| Laptop | 6,555 → 3,936 | 54.83 → 56.83 | 56.70 | 56 | 1,708 |
| Desktop | 5,566 → 4,138 | 53.17 → 56.67 | 56.55 | 56 | 736 |
| Workstation | 5,651 → 3,744 | 47.00 → 56.50 | 56.60 | 56 | 265 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

Target `studies/lab/?study=smoke` and the gallery handoff. Measure navigation to the first presented, full-quality, orbitable WebGL frame under 500 ms. Require at least 24 fps sustained and aim for 60 fps. Retain the vendored Three r188 and WebGL2.

## Implementation and local evidence

The candidate exports `prepare()` from `boiler.js` to start the original asset requests alongside soundtrack setup. It observes early failures and passes the same promises to `build()`. The metal loader configures texture handles immediately. Instruments, foundry and vessel now build during downloads. Direction still follows HDR installation so the authored background wins. Room compilation and presentation retain the existing readiness gates. The changed internal imports use `pressure2027`.

The shader skips the two valve impacts when steam is zero. The shock remains unconditional. No loop limits, ray steps, sampling scales or attachment formats changed. Preloads, dynamic loop ceilings, separate hoists and tighter culling remain experimental.

Node syntax checks passed. A mock renderer and delayed texture loader compared 960 mesh visits at six times against 330b3d5. The hashes of geometry buffers, world matrices, selected material properties and texture metadata matched. A failed dial request rejected the build. A JavaScript translation of the wake arithmetic matched 9,504 sample cases including 5,472 with zero steam. This checks the algebra using representative impact inputs. Driver output, real image decoding, handoff and playback timings require the shared matrix.

## Baseline at 330b3d5

The five `before-lh/smoke-*.json` reports use simulated throttling. Times are rounded milliseconds. Transfer includes preview media. Neither LCP nor script work measures the live handoff or playback rate.

| Profile | LCP | Blocking | Main thread | Transfer B |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 2851 | 3299 | 6796 | 8782692 |
| Tablet | 1129 | 3324 | 7183 | 10045570 |
| Laptop | 451 | 2073 | 4792 | 10045838 |
| Desktop | 351 | 785 | 2607 | 10347433 |
| Workstation | 211 | 1050 | 2593 | 10347373 |

The mobile request list includes 781,961 B of flow, 1,066,608 B of HDR, 2,968,317 B across six surface JPEGs and 1,173,065 B across five boiler WebPs. These alone need roughly 29 seconds at the configured 1,638.4 kbit/s if applied as a sustained link. At 500 ms that link carries at most 102,400 B before latency. This is a wire bound, not a measured waterfall. The current cold dependency set cannot meet that profile. Report the target miss separately from any fast-link success. The 4,196 ms attributed to Three core scripting on mobile warrants profiling callers before assigning blame.

## Startup measurements and further experiments

In `studies/lab/lab.js` trace the dynamic import, soundtrack setup, renderer construction, build, warm, first draw and presentation. In `boiler.js` mark the individual asset promises and synchronous room construction. Record native shader thread spans and first-use stalls with the same driver. The baseline starts gas and optics compilation while downloading, then waits for every asset before constructing instruments, foundry and vessel. The real HDR environment affects room program keys.

1. Measure how much construction overlaps downloads. Check the image response gates, material slots and shader keys. Reject the candidate if image-dependent geometry or material state changes.
2. Generate a Pressure-only preload list from the actual URLs in `boiler-metal.js`, `common.js` and `boiler-fx.js`. Test early discovery on direct navigation before the nested module graph resolves. Match destination, credentials and version exactly. Check for duplicate requests and contention with the first movie segment and audio. Keep only resources with a measured critical-path benefit. Avoid a second preload on gallery entry.
3. In `boiler-fx.js` test a uniform integer loop ceiling for the 38-step stack and then independently for the 76-step front. Initialize the values in the shared uniforms of `prepareAtmosphere` before warm. Keep the original integer start, increment, skip, breaks, jitter and sample positions. The hypothesis is less native unrolling and shorter compilation. Inspect translated code and verify active bindings in each applicable program. Extend to jet, hearth and condensate only after measuring individual wins. Preserve the existing float stage and fallback. Reject first-seek compilation or slower steady rendering.

Three already submits asynchronous compilation. Polling completion can avoid blocking but cannot guarantee a deadline. Keep the existing target restoration around compile calls. [Three renderer](https://threejs.org/docs/pages/WebGLRenderer.html) · [Khronos parallel compilation](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/)

## Playback experiment

Measure GPU time separately for opaque and shadow, steam, roof, rupture, exposure, pyramid and resolve. Use asynchronous disjoint timer queries where supported and discard disjoint samples. Record CPU submission and presentation separately. Inspect time bands before soot, during pooling, during the 0.42 s overlap and after it. [WebGL2 timer queries](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/)

In `boiler-fx.js` test an exact fast path for `stack()`. The two valve impacts are multiplied by `.76*steam` after evaluation. When steam is zero, initialize wake to zero and skip those two calls. Keep the shock impact outside that branch. This targets the steam-disabled variant and the late rupture tail. Independently hoist the rear power, decay and shock terms outside the sample loop without changing expression order. Check for compiler hoisting already present. Inspect signed zero and nonfinite inputs and compare raw outputs. Measure benefit by variant and time band before accepting any change.

If the opaque path dominates, inspect shadow submissions after 9.85 s. In `boiler.js` retain the existing rest cache. Evaluate conservative world bounds on static foundry meshes only after reproducing the iteration 45 result. Keep Three's sphere test and check each view and shadow camera separately. Require capture parity and a measured frame benefit. Never reuse a shadow through a changed caster, cutaway, mode, target or context.

## Prior evidence and stop conditions

* [Iterations 26](../perf-iteration26.md) and [27](../perf-iteration27.md) found late compilation and raw differences with a separate pressure front. [Iteration 28](../perf-iteration28.md) reported 5,209 to 3,917 ms native compilation with the current roof strategy. Preserve exact float transport and merge order.
* [Iteration 31](../perf-iteration31.md) found early uploads delayed first video from 710 to 876 ms and increased startup tasks. Avoid forced uploads. [Iteration 42](../perf-iteration42.md) found a 141 ms median Node decode for Brunsli with only 59 ms estimated net wire saving at 5 MB/s. Avoid adding that decoder.
* [Gallery trials](../perf-gallery.md) found zero-density skipping raised median GPU time from 4.16 to 4.69 ms. [Iteration 45](../perf-iteration45.md) found fewer draws with bounds but unresolved capture parity. The gallery suit streams belong to a different path.

## Acceptance and rollback

Use paired, alternating cold runs with fresh profiles and identical device, driver, network and viewport. Record at least ten pairs per profile, median and p95 live presentation, first preview, first input response, bytes, blocking, peak memory and shader stalls. Verify actual presentation with compositor evidence and an immediate orbit. Separate warm results. For sustained playback record three complete loops after warmup, per-second delivered frames, median and p95 intervals, dropped frames and stalls. Report native hardware separately from emulation and software. Check at 60 Hz or higher. Preserve buffer sizes and quality policy and log any automatic scaling.

Run the following with trailing slashes on site roots and a writable evidence directory. Repeat both frame comparisons with `capture` in place of `normal`.

```sh
node tools/performance/pressure-warmup.mjs <candidate-url>
node tools/performance/pressure-pause.mjs <candidate-url>
node tools/performance/pressure-frames.mjs normal <reference-url> <candidate-url>
node tools/performance/pressure-paired.mjs <reference-dir> <candidate-dir> normal
node tools/performance/pressure-shadow.mjs <reference-dir> <candidate-dir> normal --same-policy
python tools/check-pressure.py <candidate-url>
python tools/check-pressure-media.py
```

Compare all 361 frames at fixed camera, time, DPR and gain in normal and capture paths. Include coarse input, low orbits, cutaways, Split, reverse seeks, resize, context restore and float rejection. Probe both sides of 5.8, 9.85, 13.9 and 14.32 s. Verify the shell at frame 333 and flash at 334. Check the ceiling soot, valve wake, rupture shock, depth occlusion, glass, grain, lens blur, cinders and lighting. Preserve soundtrack alignment, autoplay recovery, mute persistence, pause and replay.

Compare raw gas colour, alpha, depth and final output against repeated stock controls. Isolate any mismatch with the same camera and opaque depth in both launch orders. Reject unexplained differences, degraded quality, new stalls, failed requests or regressions in preview, input or memory. Keep each experiment independently revertible. Restore prior shader strings, asset loading and versioned imports together on rollback. Run the gallery pack and check, then verify deployed main and live handoff before claiming completion.

## Paired comparisons

The strict independent final-frame hashes differed on 4 of 398 normal and 128 of 398 capture comparisons. A paired reference, repeated reference and candidate test measured the size of the changes. Across all normal pairs the candidate differed at one pixel and the repeat at zero. In capture the totals were 503 and 552 respectively. Peak channel difference was one level out of 255. The shadow-policy test retained all caster counts and exact Mesh output. It flagged one normal and 34 capture steps for nonzero differences in either comparison, also at most one level. These small differences remain recorded as failures of exact equality. They are consistent with the repeat variation described in [the lab tests](../perf-lab.md).
