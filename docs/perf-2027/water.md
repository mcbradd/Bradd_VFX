# Tide Pools · cold handoff and playback

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build b6de036](https://github.com/mcbradd/Bradd_VFX/commit/b6de0364b587682c2ad10e95ef2674b851a3f301) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 4,908 → 2,307 | 31.33 → 55.83 | 55.90 | 55 | 4,885 |
| Tablet | 3,236 → 1,619 | 45.83 → 56.00 | 55.95 | 55 | 1,808 |
| Laptop | 2,490 → 1,406 | 54.83 → 56.00 | 55.95 | 55 | 1,509 |
| Desktop | 2,259 → 1,074 | 51.33 → 50.50 | 54.30 | 37 | 310 |
| Workstation | 1,893 → 1,098 | 43.83 → 44.00 | 52.30 | 25 | 143 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

Target the direct `studies/lab/?study=water` route and gallery entry. Measure navigation to the first presented, full-quality, orbitable scene in under 500 ms. Sustain at least 24 fps and aim for 60 fps at the existing drawing-buffer policy. Keep Three r188, WebGL2 and the authored simulation. The proposals below require paired measurements before adoption.

## Evidence at 330b3d5

The five `before-lh/water-*.json` reports use simulated throttling. Times are rounded milliseconds. Transfer covers the audit window, including preview media. These reports contain neither a real-scene presentation timestamp nor sustained frame timings.

| Profile | LCP | Blocking | Main thread | Transfer B |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 1776 | 1286 | 5105 | 10614485 |
| Tablet | 764 | 1192 | 4333 | 8805800 |
| Laptop | 1835 | 856 | 3548 | 8805730 |
| Desktop | 230 | 304 | 1688 | 9283834 |
| Workstation | 198 | 259 | 1641 | 9284626 |

Desktop network records put coastal lighting at 408 ms, reef at 430 ms, drift at 442 ms and foam at 449 ms. Shelf and blade normals complete at 595 and 592 ms. These are recorded network end times, before decode and upload. The first two preview segments transfer 1,049,066 B by 339 ms. The four lighting, field and foam requests alone total 3,887,129 B. Even those four require about 62 Mbps of uninterrupted delivery over 500 ms. Measure the complete critical payload and report the bandwidth floor per profile. A cold slow connection can miss the target even with zero rendering time.

Prior evidence in [Tide trials](../perf-tide.md) puts the unrestricted local marker at 1,690 ms after batching 27 program links. The 5 MB/s, 65 ms profile took 3,424 ms. Fixed 1080p GPU medians were roughly 1.8 ms on the RTX 4090. That leaves room for 60 fps on that rig but says little about mobile or presentation stalls. Keep the existing full spray upload after the rejected partial transfer. Avoid repeating the [five-residual codec](../perf-iteration42.md) for a 73,847 B prototype saving or the [shelf masking trial](../perf-iteration45.md) that grew the exact reconstruction. The [UV coverage study](../perf-iteration44.md) lacks a complete anisotropic footprint.

## Startup experiments in priority order

1. **Shorten discovery.** Trace request initiators and queueing from `studies/lab/index.html` through `lab.js`, `common.js:model` and `water.js:prepare`. The loader import, glTF and external images form a dependency chain. Add water-only early image discovery for the late shelf and blade maps using the exact glTF URLs, matching the loader's CORS and credentials. Generate the list from the authored glTF rather than maintaining parallel filenames. Test the two normals first, then the two base maps separately. Compare against an early modulepreload for `vendor/GLTFLoader.js`. Require one transfer per URL, including on mobile. Check whether these requests displace reef, lighting or the poster. Revert each hint that moves the last required asset later. [Fetch priority](https://web.dev/articles/fetch-priority)
2. **Control preview competition.** In `index.html` and `preview.js:streamPreview` test lower priority for the first segment and subsequent speculative fetches. Keep immediate demand for a seek, stalled playback or an empty buffer. Preserve the 18-second preview, mobile MP4 path, reduced-motion behavior and native fallback. Measure startup and preview stalls together. Keep the current priorities if playback or scrubbing suffers. The desktop record shows competition potential but does not establish contention.
3. **Overlap shader work with the asset tail.** Instrument each promise in `water.js:prepare`, model decode, field verification, mineral worker, renderer creation, build, compile submission, completion, uploads and both startup draws. Separate main-thread tasks from waiting. If compilation starts after a long asset tail, split `prepare` into named promises. Start `sunlight.js:submit` and the water surface program once their actual geometry, shader features, lighting and target state are known. Bind the final textures before drawing. Only use temporary sampler values when they leave the exact program key unchanged. Retain `water.js:warm` for the remaining variants. Compare program source, keys and first-use link counts against the current batch. Restore clip planes and target before every yield. Preserve the r188 guard, serial fallback and generation restart on context loss. Avoid waiting for completion before independent CPU work. [Three renderer](https://threejs.org/docs/pages/WebGLRenderer.html) · [Parallel compilation](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile)
4. **Test one complete handoff draw.** In `lab.js` the first hidden draw precedes a second draw aligned to preview time. Measure first-use uploads and link stalls before testing a water-only path that samples the latest preview time immediately before the first complete draw. Preserve a pending manual seek and the existing fade. Require a valid frame and live input before reporting readiness. Revert if the first visible draw stutters, flashes, loses alignment or misses a restore. Report the 180 ms fade completion separately. This can save a frame interval and duplicate simulation work, with no basis for claiming it closes the full gap.

## Frame experiments

Profile `water.js:update` and `before` separately from the final render in `lab.js`. Record CPU submission, actual frame intervals and asynchronous GPU timings for wetness, rain, caustics, shadow refresh, refraction, reflection and final composition. Use non-overlapping query ranges, collect later and discard disjoint samples. Record the backend, drawing-buffer changes and missed frames. [GPU timer queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query)

- **CPU hypothesis.** In `water.js:tide().update`, the drainage loop evaluates six historical samples per cell and recalculates the same three fall offsets for each cell. Hoist the two scaled offsets into per-tick Float64 arrays beside `drainage`. Preserve operation order, rounding, impact accumulation and byte packing. Compare every output byte before accepting. If the compiler already hoists this work, drop the change. For paused orbit, profile `rollers.update`, `impact` and `spray` under the existing exact-time reuse guard. Skip only proven identical geometry writes with no camera, size or visibility dependency. Invalidate on restoration, mode, gain, elapsed time and any mutable input. Keep `rollers.size` current.
- **GPU hypothesis.** If the final opaque receiver dominates, test a depth-only draw of the exact displaced water surface before opaque shading in a dedicated final-view path. Preserve the existing depth function, MSAA coverage, draw order, clipping and transparent contributions. Restrict the experiment to frames where the water shader writes fully opaque depth and has no discard or blending dependency. Reject if that condition cannot be proven, if any diagnostic pass changes or if the added vertex work outweighs early rejection. Keep the full refraction and existing 0.36 or 0.5 reflection scale. Time-dependent glints and drying film preclude a static mirror cache.

## Implemented in the release candidate

- `water.js:prewarm(renderer)` submits the real sunlight receiver during asset preparation on a fresh r188 renderer with parallel compilation. The caller passes the handle to `build(renderer,prepared,early)` and calls `early?.dispose()` in a finally block. `sunlight.js` preserves the uniform dictionary cached by Three and binds the live uniform entries in place. Adoption checks the renderer, coarse-pointer mode, context generation and sole program identity. A missing or invalid handle uses the existing warm path. The receiver target is restored synchronously. Failure before adoption releases its target, material, geometry and loss listener. The original batch still waits for all links before the four uploads. Surface compilation, the two handoff draws and the fade remain in their original sequence.
- `water.js:tide().update` computes four interpolation offsets once per update and precomputes the scaled drainage rates in Float64 arrays. Historical sampling shares the same cubic expression. The exact-time reuse guard now skips repeated geometry generation and peak deposits along with simulation. The only geometry inputs are the time, gain, mode, elapsed time and fixed seeds or derived simulation state. Camera-dependent sizing stays in `before`. Context restoration and changes to the complete key invalidate reuse.
- The water modules leave discovery hints and preview priority to the shared entry point. The depth prepass and single-draw handoff remain proposals. The depth experiment needs a proven coverage bound before implementation.

### Local evidence

Node syntax checks passed for both modules. Seven mocked renderer cases covered adoption, disabled parallel compilation, abandoned preparation, synchronous compile failure, context loss, program replacement and pointer-mode change. They verified restoration of the previous target, cleanup of unadopted resources and the cached uniform reference. The field and waves shader strings match 330b3d5. These checks exercised no browser or GPU.

The existing `tools/performance/tide-fields.mjs` comparison ran in memory using the 330b3d5 source from Git and the same two packed inputs on both sides. All 796,262,400 bytes across 2,700 poses matched. The combined SHA-256 was `c4c7724ab74894df8fa83850257bbc27fd53e5eb82ff4674bc5c62bb96366bbb`. Median per-update time across ten alternating pairs of 96 calls was 1.742 ms before and 1.580 ms after, a 9.34% reduction with nine wins. This measures only the Node field calculation. The shared matrix owns browser startup, visual parity, sustained playback and live acceptance.

## Acceptance and rollback

Use the same browser, hardware, network profile, viewport, DPR, camera, clock and seed for alternating baseline and candidate runs. Run at least ten fresh-profile pairs per profile. Report median, p95, misses and raw distributions for navigation to first presented live frame, first successful orbit response, fade completion, bytes through handoff and full loop. Correlate a compositor presentation trace with the first complete canvas draw and enabled controls. Record preview LCP separately. Include gallery click to presentation and distinguish warm cache from cold. A selector timestamp alone cannot prove presentation.

Run three complete 18-second loops per mode at native policy and a fixed 1920 × 1080 comparison. Report delivered fps, median and p95 intervals, worst one-second window, stalls, buffer dimensions and resource growth across repeated entry. Target p95 at or below 41.67 ms and preferably 16.67 ms. Test physical mobile hardware separately from emulation. Hold resolution and detail constant for comparisons.

Exercise all four modes and five passes, split alignment, gain endpoints, both zoom and pitch limits, full orbit, horizon crossings, impact tails, rain, reverse seeks, wrap and pause. Compare raw canvas and intermediate maps at matched times against unchanged repeats. Preserve exact decoded fields, texture mips, foam, caustics, reflections, refraction, drying and surface motion. Investigate every difference beyond repeat noise. Include context loss during warmup and playback, resize, background return, reduced motion, pointer and touch. Verify the first frame and both sides of the seam.

Run `tools/check-tide*.py` and the `tools/performance/tide-*.mjs` startup, recovery, restore, orbit, uploads, field and mip checks. Keep each experiment in an independent commit. Revert changes that regress any profile, violate parity, duplicate downloads or shift stalls to first interaction. Retain current asset URLs and recovery files until the replacement passes. Refresh and check the gallery with `python tools/pack-gallery.py` and `python tools/pack-gallery.py --check`. Publish through Pages main and repeat the live route checks. Report outstanding targets explicitly.

## Seek and orbit comparisons

The first independent seek tests flagged a desktop split view and a software-rendered mobile sample. A paired trial found a two-level difference on 48 pixels in the unchanged mobile reference repeat. The candidate was exact in that trial. The native rerun and final three-way test matched all 19 forward and reverse timestamps at both widths. A separate orbit sweep found 328 changed pixels against 48 in a reference repeat, with a peak of one level. Keep the original strict checks. These observations do not establish universal byte equality.
