# Iteration ten on Pages

All six routes were retested after Pages published f5b7fe8. All 26 changed files matched the release bytes. One Lighthouse desktop run per route measures initial transfer. Three independent launches measure the median live canvas marker. Hardware, artwork revisions and network delays limit comparisons. The full 90% target remains open.

| Page | Lighthouse | Initial MB | Median live 3D seconds | Live launches | Page errors |
|---|---:|---:|---:|---:|---:|
| Homepage | 100 → 99 | 4.69 → 2.48 | 4.90 → 4.64 | 3/3 | 0 |
| Redline | 96 → 98 | 1.24 → 1.05 | 3.65 → 4.64 | 3/3 | 0 |
| Tide Pools | 100 → 92 | 21.16 → 11.75 | 2.40 → 2.62 | 3/3 | 0 |
| Pressure | 97 → 72 | 18.02 → 11.57 | 5.29 → 8.82 | 3/3 | 0 |
| Ashfall | 100 → 100 | 2.45 → 2.04 | 1.87 → 2.46 | 3/3 | 0 |
| Surveyor | 80 → 69 | 4.76 → 4.30 | 2.21 → 2.93 | 3/3 | 0 |

Original values appear first. All six transferred fewer bytes. Five scenes took longer to reach the live marker. Median renderer task duration rose on all six pages in each observation window.

The independent Salt Circuit deployment e9518e8 retained all 26 audited files. The live queue passed every check including both homepage motion settings, 615 Redline startup frames, 64 Pressure pauses and 38 Tide Pools software seek comparisons.

## Cold launch resources · iteration ten

Each cell shows the median of three independent live Chrome launches in the order **original → iteration nine → iteration ten**. All 54 launches reached the live canvas marker without a recorded page error. The probes used a 1920 × 1080 viewport and ANGLE on the RTX 4090. Releases nine and ten were 743f962 and f5b7fe8.

| Route | Startup tasks (ms) | Next four seconds (ms) | JS heap at endpoint (MB) |
|---|---:|---:|---:|
| Homepage | 268.26 → 494.26 → 511.41 | 367.59 → 723.48 → 763.37 | 7.72 → 7.08 → 8.47 |
| Redline | 297.70 → 511.64 → 644.43 | 532.96 → 897.77 → 982.80 | 8.70 → 7.12 → 6.83 |
| Tide Pools | 544.05 → 861.48 → 895.09 | 973.30 → 1439.90 → 1498.00 | 17.43 → 16.55 → 23.88 |
| Pressure | 984.47 → 1931.99 → 2144.47 | 642.25 → 711.64 → 916.72 | 22.77 → 12.40 → 20.82 |
| Ashfall | 519.77 → 771.53 → 677.68 | 287.21 → 395.22 → 412.00 | 4.33 → 3.07 → 3.13 |
| Surveyor | 1488.46 → 2212.91 → 2323.94 | 786.96 → 943.31 → 1033.21 | 13.88 → 15.90 → 21.42 |

## Change in iteration ten

Positive values indicate more measured work or a larger heap sample. Percentages use unrounded medians.

| Route | Startup vs original | Next four seconds vs original | Heap vs original | Startup vs nine | Next four seconds vs nine | Heap vs nine |
|---|---:|---:|---:|---:|---:|---:|
| Homepage | +90.6% | +107.7% | +9.8% | +3.5% | +5.5% | +19.7% |
| Redline | +116.5% | +84.4% | -21.5% | +26.0% | +9.5% | -4.1% |
| Tide Pools | +64.5% | +53.9% | +37.0% | +3.9% | +4.0% | +44.3% |
| Pressure | +117.8% | +42.7% | -8.6% | +11.0% | +28.8% | +67.9% |
| Ashfall | +30.4% | +43.4% | -27.6% | -12.2% | +4.2% | +2.0% |
| Surveyor | +56.1% | +31.3% | +54.3% | +5.0% | +9.5% | +34.8% |

All six routes recorded more startup and subsequent renderer task time than the original. Ashfall had the largest reduction in the heap sample. Only Ashfall reduced startup task time relative to iteration nine. No route demonstrated the requested 90% reduction on these measures.

## Measurement limits

- The probe converts Chrome DevTools Protocol TaskDuration from seconds to milliseconds. The startup column is the cumulative counter sampled after observing the readiness marker. The next column subtracts that reading from the second sample after a nominal four-second wait. This includes a small amount of measurement overhead and tracks renderer task duration as a CPU proxy. It excludes a complete accounting of process CPU, GPU execution and energy.
- JSHeapUsedSize is a single endpoint sample converted from bytes using 1 MB = 1,000,000 B. It is sensitive to garbage collection. It omits peak residency, native buffers, textures, GPU memory and other processes. The startup and playback windows use different durations, and the four-second interval may contain different scene phases or audio work.
- Three samples per build cannot isolate the contribution of one code change. For example, the iteration-ten homepage took 4.47–7.13 s to reach its live marker. Pressure task time during the subsequent interval ranged from 648 to 1,359 ms. Network variation, graphics caches, driver work and independent artwork revisions can all influence these observations.


## Iteration eleven experiments

Pressure’s experimental shader skips lighting for samples with zero remaining mass. The instrumented shader found no changed contributions, but the production-style candidate changed 11 pixels by one channel level in frames 355, 357, 358 and 360. The two unmodified renders matched throughout the normal test. We rejected this change. In capture mode 366 pixels differed across 99 frames, compared with 341 across 92 frames in the control. The one-level tolerance in the exploratory harness is insufficient as a release test.

Tide Pools skipped history lookups at 4,220,588 of 13,459,202 eligible screen positions. The 48 diagnostic views found no missed wetting. Across 451 samples including the loop seam, the candidate differed in 51 pixels and the repeated reference differed in 43. Both peaked at a single channel level. This does not establish identical coverage throughout camera travel.

In two paired tests of paused Swell at 1080p, low gain gave a split result with a mean of the two median GPU times of 3.078 versus 3.051 ms. High gain lost both pairs, rising from 3.497 to 4.583 ms. This interval includes all rendering passes after simulation. It excludes update work. We rejected the change on these early results. Neither experimental shader was published.

The production Tide Pools seek check repeated 19 timestamps at each of two widths with software rendering. This verifies deterministic seeking separately from native GPU measurements.

For future trials, compare both normal and capture output against two unmodified renders. Investigate every repeatable candidate-only difference. For water, measure the complete draw and the update separately at both gain limits and with advancing clocks. Reject changes that consistently increase whole-frame cost even when the isolated draw improves.
