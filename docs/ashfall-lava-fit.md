# Ashfall lava field

The [spill over the crater](ashfall-vent.md) feeds a pulse into the existing two channels. Follow the wave from the head of the valley around 150 to the lower bend around 244. The surge lifts the surface inside the banks and widens the hot seams between moving rafts. The height and colour shaders share a pair of overlapping motion phases. The Lava flow control changes their speed and the downstream delay. The surveyed banks and the apron under the performer stay fixed.

## Earlier channel fit

At frame 99, follow the bright threads from the far slope around the eastern bank. The broad lower bend has a cooler centre, and a small spill forks away toward the lab. Rotate the view to see where the rocks hide the flow.

The [ground shader](../studies/ashfall/ground.js) evaluates the melt in metres on the existing terrain. It reduces the glow across broad pools while keeping the broken edges hot. A narrow spill follows the inner bank and fades into the crust before the foundation. Surface normals and distance from the two main channels control the warm light on nearby stone. The distant flow retains more of its color through the haze. These changes leave the bed geometry, footing, rock placement and camera clearance intact.

### Local comparison

We changed only the ground shader against revision `2dcbabc`. After tuning on 24 frames, we compared 31 separate frames in Chrome at 1280 × 704. The [capture tool](../tools/ashfall/capture.py) sampled the scene at film timestamps. The [comparison tool](../tools/ashfall/compare.py) defined each region from the reference. The hot-pixel mask includes the eruption and other hot areas throughout the shot.

| Region | RGB error before | RGB error after | SSIM loss before | SSIM loss after |
| --- | ---: | ---: | ---: | ---: |
| Hot pixels | 20.23% | 19.57% | 65.12% | 65.02% |
| Lava field | 8.63% | 8.21% | 66.23% | 64.06% |
| Full image | 7.97% | 7.90% | 45.35% | 44.98% |

Values average full-scale RGB mean absolute error and 100 × (1 − SSIM) on encoded luma. Lower is better. The reserved frames were 0, 14, 24, 38, 47, 61, 67, 78, 91, 99, 108, 117, 130, 144, 161, 177, 187, 203, 210, 228, 236, 252, 265, 284, 296, 303, 314, 328, 337, 343 and 355.

The lava field and full image had lower SSIM loss on all 31 frames. Both had lower color error on 27 frames. The largest lava color regression was 0.34 percentage points at frame 47. The near bend still looks smoother than the film, and the distant channel follows a tighter path.

Coarse-pointer checks covered five orbit angles at frames 103 and 275, repeated seeks, and the frames immediately before and at each [visible cue](../tools/ashfall/landmarks.py). The fingertips cleared at 21, the first hot core appeared at 111, glass glinted at 181 and the second hot core appeared at 331. These checks ran on desktop hardware.

### Advection around the cooled crust

The moving sheet uses distance along the main channel and signed cross-stream distance divided by local half width. Two overlapping noise samples move down the bed. The inner current moves faster than the margin. Each sample has zero weight and zero blend slope when its phase resets. This gives the folds a finite lifetime without storing previous frames. Dark plates interrupt the narrow seams, and glassy ridges pick up a grazing reflection. The resolve pass damps the long refraction over the brightest part of the source. The short ripple remains visible there.

Run `python tools/ashfall/check_flow.py http://127.0.0.1:8289/Bradd_VFX/ <output-folder>` against the local release server. This holds frame 100 and varies the speed around phase 0.5 and 1.0. Inspect the lower right bend, including the rocks that cross it. Returning to the centre setting must reproduce the same pixels. For bed edits also run `node tools/ashfall/ash/weather.mjs --check` and the orbit clearance test. The channel geometry, pose stream and camera spline are unchanged from e61c882.

The comparison below covers all 361 native frames at 1280 by 704. These measurements include foreground ash, atmospheric refraction and partial occlusion. They measure similarity to the original composition. They cannot establish the physical velocity of a particular fragment of crust.

| Region and metric | e61c882 | Revised |
|---|---:|---:|
| Full image RGB error | 9.559% | 9.534% |
| Lava field RGB error | 9.096% | 8.947% |
| Lava field temporal error | 5.027% | 4.827% |
| Lava field heat error | 1.361% | 1.308% |
| Lava field SSIM loss | 66.702% | 68.076% |
| Projectile region RGB error | 11.673% | 11.800% |

The lava field improved in color and motion while its structural match declined. Inspect the still-visible differences in the bends and where the foreground bank hides the molten edge. The two original opening glove checks still disagree with the installation reference.
