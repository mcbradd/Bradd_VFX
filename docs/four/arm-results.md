# N07 · Ashfall arm optimization results

**Rejected. Keep the published arm GLB.** The default exports distorted the fitted hand. Writing separate vertex buffers restored all seven comparison views. The largest compatible saving was 40,920 bytes, or 0.425% of the original. The short playback samples showed similar frame intervals across all five files. [Trial specification](art.md#n07-gltf-transform) · [Optimization checks](optimization.md#combined-verification-with-n07)

## File and playback comparison

Each candidate started from the original. Node 24.16.0 ran glTF Transform 4.5.1 with `NodeIO`, either `dedup()` or `prune()`, and a copy of the original root extras. The second pair used `setVertexLayout(VertexLayout.SEPARATE)`. [Source GLB](../../studies/ashfall/arm.glb) · [Vertex layout](https://gltf-transform.dev/modules/core/classes/NodeIO) · [Deduplication](https://gltf-transform.dev/modules/functions/functions/dedup) · [Pruning](https://gltf-transform.dev/modules/functions/functions/prune)

| Export | Bytes | Saved | First usable pose (ms) | Median interval (ms) | 95th percentile (ms) | Views matching |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 9,618,948 | 0 (0.000%) | 868.1 | 17.8 | 18.3 | 7/7 |
| Dedup, interleaved | 9,577,552 | 41,396 (0.430%) | 554.8 | 17.9 | 18.6 | 6/7 |
| Prune, interleaved | 9,617,152 | 1,796 (0.019%) | 590.5 | 18.0 | 18.6 | 6/7 |
| Dedup, separate | 9,578,028 | 40,920 (0.425%) | 612.2 | 17.8 | 18.3 | 7/7 |
| Prune, separate | 9,617,640 | 1,308 (0.014%) | 570.0 | 17.9 | 18.5 | 7/7 |

Headless Chrome used D3D11 on an RTX 4090 at 1320 × 840 and device scale 1. Playwright served local files through request interception with a new browser context per file. The first usable pose was measured from navigation to the hidden loading indicator and enabled Play button. Each file had one cold navigation and 30 warmed animation-frame intervals after two settling frames. Browser startup and shader caching can affect the first run. These local timings cannot establish a network speedup. No request or page errors occurred in the final run. [Arm viewer](../../studies/ashfall/arm.html)

## Geometry and motion

All four candidates matched the original by decoded accessor values, including positions, normals, tangents, UVs, weights, joint indices, triangle order and inverse bind matrices. The 50 ordered joints and all 70 animation targets, key times, values and interpolation modes matched. The three JPEGs matched by SHA-256 and retained their material bindings. The output explicitly specified the default repeat wrapping. Deduplication reduced the accessor count from 79 to 67. Pruning retained 79.

All root extras matched, including the 402 part records, 59,668 edge flags and 6,696 fitted-hand coordinates. The liner starts at vertex 55,153 and spans 2,232 vertices. Its 9,828 indices start at index 160,872. [Arm assembly](../ashfall-arm.md) · [Viewer implementation](../../studies/ashfall/arm.js)

## Why the fitted hand changed

The viewer writes the fitted coordinates to `position.array` at three floats per vertex. This assumes contiguous positions. The original uses 12 bytes per vertex for positions. Both default exports pack all vertex attributes into a 68-byte stride. The direct write then reaches other attributes instead of the intended liner positions. Separate buffers restored the 12-byte stride and the correct silhouette. A future exporter that uses interleaving would need a stride-aware position update and a repeat of this hand check. [Position update](../../studies/ashfall/arm.js#L61-L65)

Seven full screenshots were compared by maximum absolute RGB difference. The curl at frame 18, sleeve edge loops and triangles at 106, reverse twist at 148, glove liner at 54 and full arm with a 45° key light at 148 were identical across every file. The fitted hand at frame 54 differed by up to 157 levels out of 255 in both interleaved copies. Both separate-buffer copies matched all seven views pixel for pixel.
