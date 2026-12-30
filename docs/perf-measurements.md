# Iteration twelve on Pages

Live comparison of the initial site and a54942a. Each row uses one desktop Lighthouse report per build and the median of three fresh Chrome launches at 1920 × 1080 per build. Task duration is a renderer metric. It omits GPU and worker execution. The JS heap sample excludes native allocations and peak use. Concurrent artwork changes and network variability limit attribution. Negative changes in time and bytes are improvements.

| Page | Score | Initial MB | Live 3D s | Startup tasks ms | Next 4 s tasks ms | Heap MB | Ready | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 100 → 99 | 4.69 → 2.48 | 4.90 → 4.36 | 268 → 593 | 368 → 740 | 7.72 → 8.35 | 3/3 | 0 |
| Redline | 96 → 99 | 1.24 → 1.05 | 3.65 → 4.05 | 298 → 519 | 533 → 943 | 8.70 → 7.17 | 3/3 | 0 |
| Tide Pools | 100 → 96 | 21.16 → 11.76 | 2.40 → 2.43 | 544 → 905 | 973 → 1291 | 17.43 → 15.98 | 3/3 | 0 |
| Pressure | 97 → 72 | 18.02 → 11.57 | 5.29 → 8.19 | 984 → 2164 | 642 → 955 | 22.77 → 22.00 | 3/3 | 0 |
| Ashfall | 100 → 100 | 2.45 → 2.04 | 1.87 → 2.46 | 520 → 750 | 287 → 409 | 4.33 → 3.15 | 3/3 | 0 |
| Surveyor | 80 → 69 | 4.76 → 4.30 | 2.21 → 2.89 | 1488 → 2351 | 787 → 785 | 13.88 → 21.40 | 3/3 | 0 |

No route achieved the requested 90% savings in both time and resource use. Independent changes to rendering and artwork are included. The [lab](perf-lab.md) and [water](perf-tide.md) notes document the controlled experiments.

All eleven files matched a54942a on Pages. Checks passed for the homepage handoff under both motion preferences, interactive Redline, gallery input and dialogs, Pressure playback through a stall and loop, 64 pauses, preview recovery, Surveyor motion, Tide Pools playback and 38 software-rendered seek comparisons. Phone checks used emulated viewports. The lab software suite passed all 18 cases before the final arithmetic change. The final water field and orbit tests ran after it.

## GPU intervals · iteration twelve

Original local release f123f12 and public a54942a on Chrome with an RTX 4090. One 19.5-second sample per route at a 1920 × 1080 viewport. Queries span the first WebGL draw through the end of its animation callback. These intervals can include GPU waits, and omit earlier uploads and work in other callbacks. A viewport does not specify the actual drawing buffer. Compare the buffer sizes before interpreting results. Both scenes and hardware load changed between measurements.

| Route | GPU median ms | Change | GPU p95 ms | Draws | Buffer MP | Samples | Discarded or pending |
|---|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 4.79 → 5.90 | +23.2% | 7.65 → 11.20 | 62.0 → 67.1 | 1.07 → 1.07 | 1170 → 1089 | 0 → 0 |
| Redline | 4.33 → 5.57 | +28.8% | 8.68 → 10.69 | 62.0 → 63.5 | 1.60 → 1.47 | 1163 → 1107 | 0 → 0 |
| Tide Pools | 3.32 → 4.03 | +21.4% | 5.18 → 6.95 | 20.0 → 20.0 | 1.01 → 1.01 | 1170 → 1101 | 0 → 0 |
| Pressure | 4.50 → 6.34 | +40.9% | 6.23 → 9.89 | 152.9 → 170.7 | 1.24 → 1.24 | 1170 → 1118 | 0 → 0 |
| Ashfall | 4.45 → 8.22 | +84.6% | 5.68 → 9.98 | 7.7 → 7.7 | 2.07 → 2.07 | 1170 → 1097 | 0 → 0 |
| Surveyor | 4.73 → 4.60 | -2.9% | 7.04 → 6.98 | 265.6 → 390.7 | 0.85 → 0.85 | 1170 → 1106 | 0 → 0 |

## Best observed results against the 90% budgets

Each cell gives the lowest observed value divided by the requested budget. A value above 1.00 exceeds the budget. Values come from different runs. They do not describe a single build. The original build is included. Load time is the median first live canvas marker for releases with at least three successful cold launches. Lighthouse supplies initial transfer and largest contentful paint. Renderer task time and the ending heap sample are proxies. GPU, worker and native allocations are separate.

| Scene | Live time | Initial transfer | Transfer at +4 s | Startup tasks | Next 4 s tasks | JS heap | LCP |
|---|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 7.12× | 5.27× | 5.25× | 10.00× | 10.00× | 9.01× | 5.25× |
| Redline | 9.10× | 8.47× | 9.39× | 9.04× | 10.00× | 5.36× | 8.63× |
| Tide Pools | 8.04× | 5.55× | 5.88× | 8.97× | 9.66× | 7.58× | 6.97× |
| Pressure | 8.70× | 5.59× | 5.41× | 9.67× | 8.75× | 5.44× | 7.64× |
| Ashfall | 8.99× | 8.30× | 8.28× | 6.14× | 8.57× | 7.10× | 8.76× |
| Surveyor | 9.01× | 9.03× | 9.02× | 8.23× | 7.89× | 9.69× | 10.00× |

The display compares measured builds with adaptive rendering enabled. Separate controlled tests are required for any causal claim, especially after a change of artwork.

## Thirteenth iteration · isolate the startup bottleneck

### Pressure

Instrument only the selected local scene. Use Chrome DevTools tracing with the gpu.angle and GPU service categories. Record the browser, renderer, program hashes, link and readiness timestamps, compiler intervals, diagnostic severity and thread. Keep all rendering passes and exposure settings unchanged. A short JavaScript link call can return before native compilation finishes. Overlapping intervals cannot be added to estimate wall time. Consult the [ANGLE D3D11 renderer](https://github.com/google/angle/blob/main/src/libANGLE/renderer/d3d/d3d11/Renderer11.cpp) and [compiler diagnostics](https://github.com/google/angle/blob/main/src/libANGLE/renderer/d3d/HLSLCompiler.cpp) when interpreting the trace.

One local Chrome 159 trace with D3D11 on an RTX 4090 recorded 7.03 seconds compiling the rupture pixel shader and 3.64 seconds compiling steam. The intervals overlapped. The first live frame arrived after 7.99 seconds. The 46 programs generated 92 native compiler calls. A [read-before-initialization diagnostic](https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/hlsl-errors-and-warnings) appeared on a different pixel shader thread. Subsequent traces classified X4000 as a warning. We found no retry on that thread and no page error. Do not blame it for the rupture delay.

Two source experiments targeted the longest compilation. One expanded the inner two-sample lighting loop in the original order. The other grouped spatial predicates using boolean vectors while retaining the time guards. Review questioned whether the driver would already do the same optimization and whether changing compiler decisions would change floating-point results. Reject any timing loser before testing pixel equivalence. Require exact volume and depth comparisons, full directed frames, orbit and near-transition cases, and sustained GPU measurements before accepting a winner.

Each arm ran twice in forward and reverse order with a fresh Chrome process, the same local assets and tracing enabled. All submitted 46 programs. The translated steam source hash remained constant and each experiment changed the translated rupture source. The values below are the means of two observations in milliseconds. This diagnostic sample is too small to estimate a population effect.

| Local source | Rupture compile | Steam compile | Union of compiler intervals | Live 3D |
|---|---:|---:|---:|---:|
| Published a54942a | 7,323 | 3,883 | 7,365 | 8,363 |
| Expanded light loop | 7,651 | 3,905 | 7,694 | 8,649 |
| Grouped predicates | 7,493 | 4,000 | 7,536 | 8,534 |

Both changes lost against the reference in each ordering. Reject both. No claim of equal output is made for these unpublished shaders. This evidence applies to the observed D3D11 path. Apple and mobile shader compilers can behave differently.

### Homepage

The previous network trace contained five different Redline preview groups. None was a duplicate. The experimental build generated nine low-priority module hints from the packed scene graph for eligible large screens. It retained the original car request and bypassed the hints on constrained, hidden and reduced-motion visits. The proposed acceptance test required a consistent improvement above 5% with no delayed preview or redundant transfers.

Six fresh alternating pairs used 65 ms simulated latency and 5 MB/s at 1920 × 1080. In the first pair, child module discovery moved from about 450 to 258 ms. Across all pairs, median preview start moved from 588.5 to 594.1 ms and median live 3D from 4,450.1 to 4,482.2 ms. Renderer task medians were 549.8 and 550.2 ms. Each launch requested the car once and validated the night atlas. Reject the hints. This does not address the cost of the five preview fragments or the first-use driver work.

### Surveyor

Test whether submitting only beauty shaders against a temporary linear target before the real draw can overlap first-use waits. Avoid diagnostic meshes and retain the real lens, environment, shadow and depth passes. Require the ordinary path without parallel compilation. Compare actual images and program sources as well as the interactive marker. A faster class change could hide unfinished work.

Seven alternating pairs on the same simulated network reached the interactive marker in 3,016.6 versus 2,130.9 ms at the median. All seven improved. Renderer task time fell from 2,259 to 1,257 ms. Initial buffer uploads remained 11,743,544 bytes. Median sampled JavaScript heap rose from 14.08 to 15.56 MB with mixed pairwise results. Video presentation was inconsistent, including one missing reference sample. A separate diagnostic checked program source lengths and fingerprints through 1.5 seconds after the marker. The three fewer links (26 to 23) corresponded to repeat links of existing sources. In 361 controlled samples, 798 pixels differed from the reference versus 724 in an unchanged repeat. Maximum differences were one channel level in both. Check repeatability, video handoff, context loss, fallback paths and GPU time before adoption.

### Tide Pools

The ten curling wave slots have independent vertex ranges. Test restricting normal calculations to the active prefix without changing the drawn indices, positions or material. Across 19 synthetic states at each of two resolutions, 933,432 active normal bytes matched. In 320 paused and 320 advancing updates per build, the median triangle count visited for these normals fell from 11,520 to 6,912 paused and 4,608 advancing. Median normal time fell from 1.0 to 0.8 ms paused and 1.0 to 0.4 ms advancing. Full measured callback medians moved from 3.8 to 3.7 and 6.2 to 5.4 ms respectively. The advancing reference had large outliers. Compare only within this instrumented run.

Across 232 camera and time samples, 102 pixels differed by one channel level versus 160 on a repeated reference. Require repeated full-loop and wrap tests, diagnostic passes, resolution changes, context restoration and independent timing before release. The original overlays remained local. A revised Surveyor implementation shipped in 9dbb56d.

## Fourteenth release · Surveyor on Pages

Commit 9dbb56d reached Pages. All seven changed files matched and the camera check passed. The public Surveyor motion test passed 64,800 contact samples. The field guide, Pressure playback, homepage handoff under both motion preferences, Redline startup, construction and fidelity, gallery input and dialog checks passed. See the [Surveyor specification, review and 433 camera comparisons](perf-lab.md#fourteenth-iteration--surveyor-first-draw).

| Desktop metric | Original | a54942a | 9dbb56d |
|---|---:|---:|---:|
| Lighthouse performance | 80 | 69 | 70 |
| Initial transfer, MB | 4.76 | 4.30 | 4.30 |
| Interactive marker, ms | 2,214 | 2,890 | 2,009 |
| Video playing event, ms | 580 | 1,132 | 1,207 |
| Startup renderer tasks, ms | 1,488 | 2,351 | 1,782 |
| Renderer tasks in the next four seconds, ms | 787 | 785 | 870 |
| JS heap sample, MB | 13.88 | 21.40 | 16.10 |
| Median GPU interval, ms | 4.73 | 4.60 | 4.82 |

Three new cold launches reached the interactive marker in 1,985, 2,009 and 2,110 ms with no page errors. This is a 30.5% reduction at the median from the previous release, 9.3% from the original. Startup renderer time improved from the preceding release but remains higher than the original. The video event can lag actual playback. The new 19.5-second GPU sample included 1,105 intervals at 849,325 pixels with a 6.96 ms p95. No sustained GPU reduction was established. The original GPU sample used the local original release. Other rows in the earlier six-route survey retain their original measurement dates.

## Pressure · moving time calculations out of the ray loop

The rupture shader contains 84 distinct smoothstep calls driven by age. Grouping four scalar [smoothstep](https://github.com/KhronosGroup/OpenGL-Refpages/blob/main/es3.0/smoothstep.xml) calls per vector preserves their inputs. The compiler can reorder the resulting instructions. The first trial evaluates all 21 groups just after the inactive-ray guard. The next two use 20 four-component and two two-component groups. Both compute the first 62 ramps near their first use. The remaining 22 are either evaluated after the empty-interval guard or inside the march.

Two further trials move groups of ramps to the fullscreen quad vertices. The same uniform age goes to every vertex. Flat interpolation uses the value of a single vertex. This does not guarantee identical arithmetic across shader stages. Including the existing texture coordinates, moving the first 56 ramps requires 15 fragment input vectors, the minimum supported limit under [GLSL ES 3.00, sections 4.3 and 7.3](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf). Moving the last 28 requires eight. Compare both shader stages and retain a validated fallback on devices with insufficient capacity.

| Local trace group | Rupture compile ms | Live marker ms |
|---|---:|---:|
| 14 reference | 7,001 | 8,017 |
| 14 grouped at entry | 5,675 | 6,703 |
| 15 reference | 6,954 | 7,949 |
| 15 after interval guard | 5,601 | 6,577 |
| 15 in march | 5,852 | 6,903 |
| 16 reference | 7,093 | 8,101 |
| 16 first 56 at vertices | 5,321 | 6,309 |
| 16 last 28 at vertices | 5,413 | 6,416 |

Each row is the midpoint of two fresh local Chrome D3D11 runs, alternating forward and reverse within its group. All 16 launches produced 46 links and 92 compiler calls, no trace loss or page errors and the same translated steam fingerprint. Compilation overlaps other startup work. The first vertex trial improved native compilation by about 25% and interactive startup by 22% in these traces. The review identified the shader input limit, precision across stages, possible register pressure and driver variability. Require checks of direct color and depth values, transition endpoints, interaction, sustained GPU time and untraced starts before any publication. All Pressure variants here are local experiments.

The 56-ramp vertex version changed 10 of 362 full-HD frame digests. The 28-ramp vertex version changed six of 28 late frames. The unchanged build reproduced all 28 late digests. A separate probe read the actual volume through an integer target, packing the stored half-float colors and sampled depth bits. Two unchanged launches matched in all 22 quick samples. Comparing at equal dimensions, the 56-ramp trial changed 14 color and 10 depth digests. The 28-ramp trial changed seven color and 11 depth digests. An initial probe with unequal dimensions was discarded and repeated after resize settled. Reject both vertex versions. Identical scalar inputs did not guarantee identical results across shader stages.

The fragment-only implementation that evaluates 22 ramps before the march matched every late frame from 333 to 360 and all 22 quick capture-quality color and depth samples. A broader normal-quality sweep included 431 samples at ramp thresholds, on either side of those thresholds and under alternate views. It revealed nine reproducible stored-color differences and no depth differences. All reference repeats matched. The following ages, in seconds after rupture, reproduce the differences.

    0.41401  0.43999  0.44001  0.46404  0.48700  0.50499  0.68000  0.69000  0.75001

Replaying those ages plus twelve camera cases reproduced the nine differences for both group 15 variants. Reject both. The earlier all-at-entry version matched all 21 stress samples. This comparison is why checking only the film's frame timestamps is insufficient for an interactive scene.

The group 14 version then matched all 431 normal-quality volume color and sampled depth digests. Each frame was 773 × 435 at the volume stage. Separate 1920 × 1080 final renders compared all 361 film frames and returned to frame zero. The first run matched the film but differed on the extra wrap sample. The reverse-order run matched every sample, including the wrap. The changed rupture program is inactive at time zero. The discrepancy remains unexplained. Retain the production shader until the loop, high-quality path and sustained runtime are verified.

## Ashfall · index storage and submission cost

The original suit uses 368,417 vertices and 1,594,242 indices. The first experiment restores the original geometry, then rewrites the indices as 16-bit offsets into seven contiguous ranges of the original vertex buffer. Six ranges cover the body and one covers the visor. Align each base to a multiple of three to preserve the existing vertex ID remainder. Keep every local index below the primitive restart value 65,535. Preserve triangle order, glass separation and the expanded wireframe. The second version fuses range validation, index decoding and vertex prediction in one pass over the compressed index lanes. Keep the independent full-mesh fallback.

The CPU proof compared every corner and all 19,130,904 expanded wireframe bytes. The fused trial restored normal, fragmented and fallback inputs. Seven damaged fixtures fell back. The successful output allocation fell from 10,797,980 to 7,609,496 bytes. Over 24 alternating Node trials, median reconstruction fell from 15.86 to 12.55 ms. This excludes decompression and upload.

Both browser trials reduced indexed geometry uploads from 10,797,972 to 7,609,488 bytes. Each compared 495 full-HD frames including orbit and inspection views. The first comparison differed in 41 frames. Repeating those 41 on the reference changed the same 48 channels by one level each. Both experimental paths matched one of the unchanged outputs on every frame.

The adaptive runs used different pixel counts, so a second test fixed both sides at 1920 × 1080. In reference, fused, fused, reference order, 11-second median GPU intervals were 8.22, 8.52, 9.08 and 8.32 ms. The p95 values were 9.63, 10.36, 10.29 and 16.60 ms. Mean draws rose from about 7.45 to 18.46 per sample. Both candidate startup renderer task samples exceeded both controls. A 29.5% geometry saving alone cannot justify the extra submission cost. Retain the existing production path. No transfer saving was observed or expected.

## Pressure release follow-up

The earlier hold on the first fragment grouping was resolved by [paired timing and pixel tests](perf-lab.md#pressure-rupture-timing-and-fidelity). The startup benefit survived reversed launch order. The high-quality volume passed the same threshold sweep as normal quality. Keep the strict final-frame hash failures in the record alongside the unchanged-reference measurements.

## Pressure on Pages · 7b55463

The grouped fragment ramps reached the public site. All ten files matched the production Git commit. The live camera, homepage, Redline handoff, gallery, Pressure desktop and mobile, pause, Surveyor and field checks passed. Three fresh hardware Chrome probes reached live 3D at 6.832, 6.877 and 7.055 seconds.

| Measurement | Original | Iteration 12 | Iteration 17 |
|---|---:|---:|---:|
| Desktop Lighthouse | 97 | 72 | 72 |
| Largest contentful paint, ms | 577 | 642 | 434 |
| Total blocking time, ms | 152 | 818 | 866 |
| Lighthouse transfer, MB | 18.02 | 11.57 | 11.29 |
| Interactive, s | 5.294 | 8.191 | 6.877 |
| Playing event, s | 0.599 | 1.034 | 2.125 |
| Startup renderer tasks, ms | 985 | 2,164 | 2,321 |
| Next four seconds of renderer tasks, ms | 642 | 955 | 638 |
| JS heap after four seconds, MB | 22.77 | 22.00 | 21.59 |
| Median GPU interval, ms | 4.50 | 6.34 | 6.24 |

Relative to iteration twelve, interactive startup improved 16.0%. Relative to the original it remains 29.9% slower. The playing event regressed on two public samples and startup task time rose. The local paired trial showed similar playing times. The original GPU run was local. The two later samples were live, with 1,118 queries each, at 1477 × 839. GPU variation and changing preview segment counts preclude attributing small GPU or transfer differences to the shader. Keep all of these budgets open.

## Tide Pools on Pages · d1b2fe8

Twenty public files matched the release. The browser also loaded the twelve production JPEGs at their ordinary URLs. The encoded hashes matched the release and the actual 123 GPU mip levels matched the original 38,797,296 RGBA bytes. The original URL policy preserves usable cached copies. Only fresh downloads receive the new encoding.

Three hardware Chrome cold launches reached interactive 3D in 2.274, 2.343 and 2.530 seconds. The median fell from 2.432 seconds in iteration twelve to 2.343 seconds. The original was 2.400 seconds. Lighthouse remained 96. Largest contentful paint moved from 710 to 522 ms and blocking time from 154 to 171 ms.

The JPEG payload shrank by 231,852 bytes. The observed total depends on preview transfer. Lighthouse counted 459,803 bytes for preview segment 3 that contributed zero in the earlier capture. Lighthouse page transfer therefore rose from 11,755,354 to 11,983,369 bytes. Separate launch probes measured a median 11,507,224 bytes at four seconds past handoff, down from 11,738,741. Startup renderer tasks fell from 905 to 784 ms. The next four seconds rose from 1,291 to 1,314 ms. Median heap moved from 15.98 to 24.62 MB. These are point measurements. Identical textures occupy the same GPU storage.

## Latest live results by route through iteration eighteen

Dedicated release tests cover the changed pages. The other entries retain their most recent complete audit. The starting point is the first production audit. The GPU reference used the original checkout locally. Each comparison uses the same time window, though adaptive rendering can change buffer sizes. Negative percentages indicate reductions. No route achieved 90% across the requested metrics.

| Page | Iteration | Lighthouse | Live 3D s | Change | Lighthouse MB | Change | Startup tasks ms | Next 4 s tasks ms | Heap MB | GPU median ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 12 | 99 | 4.363 | -10.9% | 2.48 | -47.1% | 593 | 740 | 8.35 | 5.90 |
| Redline | 12 | 99 | 4.045 | +10.9% | 1.05 | -15.3% | 519 | 943 | 7.17 | 5.57 |
| Tide Pools | 18 | 96 | 2.343 | -2.4% | 11.98 | -43.4% | 784 | 1314 | 24.62 | 3.77 |
| Pressure | 17 | 72 | 6.877 | +29.9% | 11.29 | -37.4% | 2321 | 638 | 21.59 | 6.24 |
| Ashfall | 12 | 100 | 2.456 | +31.4% | 2.04 | -17.0% | 750 | 409 | 3.15 | 8.22 |
| Surveyor | 14 | 70 | 2.009 | -9.3% | 4.30 | -9.7% | 1782 | 870 | 16.10 | 4.82 |

## Homepage and Redline on Pages · 60584f3

The homepage scored 99 and Redline 100. Three cold launches per page put the homepage median at 4.311 s, previously 4.363 s. Redline took 4.102 s, previously 4.045 s. Redline LCP went from 474 to 805 ms and blocking time from 83 to 37 ms. The live indicator follows a draw submission. It does not measure the compositor's presentation time or when every control accepts input.

The [controlled tests](perf-gallery.md#redline--retained-mesh-memory-and-wireframe-inspection) saved 2,971,928 retained backing bytes per Redline load, including its homepage use. GPU buffer bytes in wireframe fell 39.8%. These are specific allocations. Normal adaptive playback GPU intervals moved from 5.90 to 5.07 ms on the homepage and 5.57 to 6.54 ms on Redline. Different render sizes prevent attributing those changes to the release.

All 14 deployed files matched. The homepage handoff, Redline startup, construction, fidelity, mud, gallery input and dialogs passed. All 617 settled wireframe comparisons against the previous build were exact on the public release.

## Six-route retest on Pages · 7e5d9de

All six pages were tested against one release. Each has one desktop Lighthouse trace, three separate cold Chrome launches and a GPU timing run. Tide Pools fetched both new streams without requesting either original in Lighthouse and in four startup checks. See [the field tests](perf-tide.md#lossless-delivery-of-the-complete-tide-loop) for the controlled comparison. Preview traffic can vary between launches.

The two packed files finished at 737 and 741 ms in the Lighthouse trace. The previous originals finished at 1,034 and 970 ms in a separate trace. Tide Pools transfer fell from 11,983,369 to 11,423,709 bytes. LCP rose from 522 to 1,633 ms and TBT from 171 to 245 ms. The median live marker across 2.919, 2.375 and 2.675 s was 332 ms later than the previous 2.343 s. Startup task duration rose from 784 to 863 ms. These non-concurrent samples show a transfer reduction with no demonstrated public timing gain.

Compared with the first production audit, only Surveyor and the homepage reached the live marker sooner. All six transferred fewer bytes. Startup task duration increased on five of six. No route reached the requested 90% across load and resource metrics. Next, separate native shader costs from asset downloads, verify the visible output and input response after the marker, and reject any optimization that moves work past the measurement window.

The clock records the scene's live class after a submitted draw. The compositor and input can follow later. Startup task samples run through the subsequent measurement call. The next four seconds start there. Heap is a point estimate. GPU medians cover timed draws on adaptive buffers, excluding earlier uploads. The original GPU reference used a local checkout. Negative changes denote reductions relative to the first audit.

| Page | Iteration | Lighthouse | Live 3D s | Change | Lighthouse MB | Change | Startup tasks ms | Next 4 s tasks ms | Heap MB | GPU median ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 20 | 100 | 4.417 | -9.8% | 2.48 | -47.1% | 531 | 700 | 8.02 | 6.17 |
| Redline | 20 | 100 | 4.105 | +12.5% | 1.05 | -15.3% | 477 | 909 | 6.98 | 6.65 |
| Tide Pools | 20 | 85 | 2.675 | +11.5% | 11.42 | -46.0% | 863 | 1356 | 18.70 | 3.79 |
| Pressure | 20 | 72 | 6.761 | +27.7% | 10.72 | -40.5% | 2046 | 563 | 22.50 | 6.25 |
| Ashfall | 20 | 88 | 2.283 | +22.2% | 2.04 | -17.0% | 734 | 415 | 3.10 | 8.58 |
| Surveyor | 20 | 71 | 1.947 | -12.0% | 4.30 | -9.7% | 1467 | 605 | 18.24 | 4.59 |

### Next experiments from local traces

One instrumented cold launch per route on 7e5d9de recorded overlapping native D3DCompile spans. Their union before handoff covered 3.150 of 4.001 s on Redline and 3.046 of 4.015 s on the homepage. The longest individual pixel compile took 3.115 and 3.008 s. On Redline the car decoded by 910 ms. The road program was observed ready at 2.785 s and the street program at 3.875 s. Observation order can obscure when subsequent programs finished. The trace cannot establish the exact cost of each source program. Network routing disabled HTTP caching. These diagnostic launches are separate from the public series.

Try isolating garage shading on the existing floating-point tile only after confirming program attribution. Preserve faced-ray coverage, tile edges, the mirror and camera movement. Count additional draws and compare both startup and settled playback. Reject a program split that degrades either path or defers work into input.

In two preliminary Tide Pools pairs, submitting the isolated caustic receiver and main scene without waiting between them cut local marker time from 4.078 to 3.866 s and from 4.141 to 3.871 s. The test restores the original target before the main scene submission. The two world passes share materials and must keep separate readiness checks. This experiment is unpublished. Require repeated pairs, identical shader and target state, full playback, orbit and recovery comparisons, fallback without parallel compilation, and input checks before adoption.

## Tide Pools on Pages · 456af28

All seven changed files matched the public site. Three cold 1920 × 1080 launches reached the live marker in 1.699, 1.704 and 1.694 s. The median improved 36.5% against iteration twenty and 29.2% against the initial 2.400 s. The smaller improvement in controlled pairs is the better estimate of the scheduling effect. Median first-byte time fell from 177 to 93 ms between public samples. The live class follows draw submission and precedes the end of the fade. It does not prove the exact presentation time.

| Production measure | Initial | Iteration 20 | Iteration 21 |
|---|---:|---:|---:|
| Lighthouse score | 100 | 85 | 90 |
| Largest contentful paint ms | 608 | 1,633 | 486 |
| Total blocking time ms | 5 | 245 | 260 |
| Lighthouse transfer MB | 21.16 | 11.42 | 10.96 |
| Playing event ms | 552 | 515 | 515 |
| Live marker ms | 2,400 | 2,675 | 1,699 |
| Startup task duration ms | 544 | 863 | 977 |
| Next four seconds of tasks ms | 973 | 1,356 | 1,319 |
| JS heap at sample MB | 17.43 | 18.70 | 15.73 |
| Transferred four seconds after marker MB | 19.97 | 10.95 | 10.95 |
| GPU median ms | 3.32 | 3.79 | 3.82 |

The current 1,110 GPU intervals had no discarded or pending queries. The original GPU baseline came from a local checkout. Both recent public runs used matching adaptive buffer sizes. The 459,194-byte reduction in Lighthouse transfer did not persist four seconds after handoff. Asset content was unchanged. Browser task duration through startup increased 13.2% over the previous sample. The 90% target remains open.

### Unpublished reflection trial

The water renderer hides the bed, gravel and suspended particles from every clipped reflection. The compiler traverses hidden children, so the candidate submits the other world roots individually with the same target, lights, camera and material identities. The fallback submits the original hierarchy if the roots or lighting change. A diagnostic sweep of playback and inspection modes found 30 startup links on the current build and 27 on the candidate. Totals including interaction were 39 and 36. The actual source sets used for drawing matched. This result establishes which programs were used in the sweep. It cannot prove equal images, less total CPU time or identical behavior on other devices.

## Tide Pools reflection on Pages · b17851a

All six deployed files matched. Three cold hardware launches reached 3D at 1.677, 1.611 and 1.692 seconds. The median improved 1.3% from 1.699 s in iteration twenty-one. This is small relative to run variation. The [controlled results](perf-tide.md#tide-pools-reflection-programs) establish three fewer program links and give weaker evidence for a timing effect.

Lighthouse scored 89 after 90. Largest paint rose from 486 to 1,059 ms and blocking time fell from 260 to 245 ms. The median playing event moved from 515 to 462 ms. Median startup task duration fell from 977 to 829 ms and the following four seconds increased from 1,319 to 1,399 ms. Transfer at four seconds remained 10,948,312 bytes. The 1,106 GPU intervals at the same adaptive size had no discards or pending samples.

The public heap sample rose from 15.73 to 27.87 MB. A local follow-up used four alternating pairs of fresh Chrome launches at reduced motion, five identical seeks, a pause and two garbage collections. Median retained JS heap went from 8,045,480 to 8,036,878 bytes. Backing storage went from 33,892,841 to 33,893,335 bytes. This is a separate test of retained allocations. It does not erase the larger public sample or measure the peak driver footprint.

### Latest six routes

Only Tide Pools changed after the six-route run. The other five rows retain that run's measurements. Changes use the original production audit. The 90% reduction target remains unmet.

| Page | Iteration | Lighthouse | Live 3D s | Change | Lighthouse MB | Change | Startup tasks ms | Next 4 s tasks ms | Heap MB | GPU median ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 20 | 100 | 4.417 | -9.8% | 2.48 | -47.1% | 531 | 700 | 8.02 | 6.17 |
| Redline | 20 | 100 | 4.105 | +12.5% | 1.05 | -15.3% | 477 | 909 | 6.98 | 6.65 |
| Tide Pools | 23 | 89 | 1.677 | -30.1% | 10.96 | -48.2% | 829 | 1399 | 27.87 | 3.74 |
| Pressure | 20 | 72 | 6.761 | +27.7% | 10.72 | -40.5% | 2046 | 563 | 22.50 | 6.25 |
| Ashfall | 20 | 88 | 2.283 | +22.2% | 2.04 | -17.0% | 734 | 415 | 3.10 | 8.58 |
| Surveyor | 20 | 71 | 1.947 | -12.0% | 4.30 | -9.7% | 1467 | 605 | 18.24 | 4.59 |
