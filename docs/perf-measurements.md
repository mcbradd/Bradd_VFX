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

Across 232 camera and time samples, 102 pixels differed by one channel level versus 160 on a repeated reference. Require repeated full-loop and wrap tests, diagnostic passes, resolution changes, context restoration and independent timing before release. Both this experiment and the Surveyor change remain local.
