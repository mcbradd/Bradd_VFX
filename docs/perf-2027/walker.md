# Surveyor · walker

## Specification before changes

The target is a cold, interactive, fully shaded scene within 500 ms of navigation and sustained 24 fps or better, preferably 60. The budgets are 41.67 and 16.67 ms per frame. Count the presented scene after assets, shadows, lens and handoff, then exercise input. Measure first use with fresh profiles and compare warmed repeats separately.

### Live baseline

Each row is one Lighthouse run from the matching before-lh/walker JSON. Times are milliseconds, rounded. Paint and blocking metrics describe page behavior. Only the shared playback matrix can establish usable scene timing and fps.

| Profile | FCP | LCP | TBT | Normal map request | Normal map end |
|---|---:|---:|---:|---:|---:|
| Workstation | 90 | 510 | 1137 | 1091 | 1244 |
| Desktop | 150 | 711 | 1263 | 925 | 956 |
| Laptop | 274 | 512 | 2660 | 836 | 877 |
| Tablet | 522 | 2366 | 4331 | 876 | 911 |
| Mobile | 1013 | 3839 | 4742 | 1098 | 1410 |

The two ground maps transfer about 1.15 MB in every profile. Both are mandatory before build returns. Start these requests at route discovery if the shared loader can reuse the exact image requests. Check duplicate downloads and contention with Three, HDR and preview. At 1.6 Mbps the maps alone require about 5.8 seconds of wire time. A universal 500 ms target under that constraint requires a different delivery strategy. Keep the existing beauty-only compile overlap. A historical seven-pair trial moved the median marker from 3017 to 2131 ms with unchanged initial upload bytes. [Historical measurements](../perf-measurements.md#surveyor)

### Implementation candidates

1. Specialize indexed terrain normal accumulation for the fixed Float32 buffers. The first build covers 20 strips of 188 × 32 cells plus a 384 × 20 skyline, totaling 256,000 triangles. Keep triangle order, cross product operands, Float32 rounding after each addition and reciprocal-length normalization exactly as in the vendored Three r188. Avoid temporary vector operations. Verify all attribute bytes against the original implementation. [Three BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html)
2. Reuse the preceding strip's final normal row for the next strip's first row when world coordinates match in the same update. Both use the same central differences. This saves 19 × 189 × 4 terrain samples on initial construction. Keep separate buffers and recompute the first boundary on each update. Test backward travel, wraps and edits. Measure both full generation and one-strip recycling.
3. Profile the GPU separately before further changes. The lens samples 24 paired depths plus the center and up to 12 defocus depths per pixel. Investigate moving the opaque sky behind opaque terrain in draw order so depth rejection can skip expensive star calculations. Verify MSAA edges, transparency, wire and split before adoption. Measure shadow submission and lens cost independently using asynchronous queries where supported. Avoid synchronous readback in the timed path. Keep WebGL and existing Three while testing these hypotheses. [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

### Acceptance and rollback

Run the existing surveyor-terrain test against the clean reference and a paired CPU benchmark with real Three geometry and stubbed maps. Compare the solver and rig contacts, terrain, shadows, optics and all diagnostic modes. Keep original seeds, sampling, rock counts, camera motion, texture resolution, lighting, AA, lens taps and render scale. Compare fixed-time images at the opening, tripod transfers, mid-loop, seam and seek. Exercise pause, replay, orbit, inspection, overhead, split, wire, effects, rig, resize, context restoration and fallback paths. Use the shared matrix for repeated cold and sustained runs, including frame intervals, p95 and stalls. Check actual GPU and distinguish simulated profiles. Reject changes with unexplained image differences or regressions. Restore the prior ground module and its import version together, then refresh the entry version and rerun checks.

## Local candidate results

Implemented the first two candidates in surveyor-ground.js and updated the import to terrain27. The sky draw order remains a profiling hypothesis. The shared startup path owns asset discovery.

- `node tools/performance/surveyor-terrain.mjs ../reference` passed ten paired geometry cases, active instance density edits, pending map overlap and failure handling. Initial field calls fell from 141,860 to 128,712.
- `node tools/performance/walker-grid.mjs ../reference` matched all normal bytes for six travel states across eight alternating pairs. Node 24.16 with stubbed maps, two warmup pairs and six measured pairs gave median full generation of 147.3 → 120.3 ms and median mean strip recycling of 6.54 → 5.32 ms across ten forward and reverse updates. These are local CPU timings.
- Syntax checks passed for both scene modules and the benchmark. Browser performance, visual acceptance and live verification remain pending.
