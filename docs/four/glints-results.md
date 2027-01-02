# K01 · Undertow surface glints

**Rejected.** The filtered highlight was indistinguishable at viewing size in the matched frames. Enlarged crops showed a small change in individual pixels without a clear improvement in the water’s appearance. Keep the original `seaSky` shader.

## Comparison

The local Chrome test used the gallery import map, `studies/stage.js` and the actual Undertow scene on WebGL 2 with ANGLE Direct3D 11 and an NVIDIA RTX 4090. The test served the original shader to one page and substituted only the shimmer expression in the second page’s response. The [trial formula](light.md#k01-threejs) estimates the pixel footprint with screen derivatives and scales the peak to preserve energy. The trial changed no production files.

Both pages rendered the final pass at intensity 0.65. The free camera used yaw 0, pitch −0.94 radians, steering 0.5 and amount 0.65. The frame clock ran at 24 exposures per second. I inspected paired images of the water ceiling at exposures 72 and 73 and the directed opening view. I also enlarged the upper-left water region where the absolute difference was largest.

| Buffer | Mean absolute RGB difference at exposure 72 | Largest channel change | Mean absolute change from 72 to 73 in the ceiling crop, original → trial |
| --- | --- | --- | --- |
| 960 × 540 | 0.070 | 5 | 3.714 → 3.592 |
| 480 × 270 | 0.065 | 4 | 2.216 → 2.108 |

Values use the 0–255 channel scale. The crops measured 300 × 190 pixels from (16, 0) and 150 × 95 pixels from (10, 0), respectively. The trial slightly reduced variation in both crops. These two exposures include legitimate motion and cannot isolate flicker. The average brightness shift over the full frame was below 0.005 channel units at both sizes.

Both versions compiled and drew without reported browser or WebGL errors. At 960 × 540, the directed frame at the 15-second endpoint matched frame 0 exactly. The free-camera return to frame 72 also matched the initial capture exactly after resizing and seeking. The directed frame at exposure 359 was rendered as a seam check. This brief comparison did not benchmark throughput or test a physical phone.
