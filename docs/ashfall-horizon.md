# Western ridge and horizon

At frame 275, look left of the astronaut. The near spur cuts across two more distant peaks, with a narrow band of light between them and the ash above. Orbit toward the window to see the overlap change. The [terrain shader](../studies/ashfall/caldera.js) concentrates more of the existing 928 angular divisions around this part of the valley. It keeps 64 radial intervals and a single continuous surface. Three intersecting slopes, two peaks on the far crest and a finer pattern of eroded ribs give the ridge its shape.

The closer rocks catch grazing light. Dust lightens the far slopes and collects near the valley floor. On the outer sky shell, moving ash dims the high eastern sky while light reaches the western saddle below the cloud bank. The same geometry and sky serve playback, inspection and orbit views. The volcanic cone, plume volumes and launch timing are unchanged.

## Light through the saddle

The principal peak and two far crests now rise above the old lava bench. At frames 78 and 110 look through the narrow gap between the jamb and the helmet. Look again at 159 under the main eruption and at 265 after the camera settles. The western gap closes as the storm crosses it. The [volume shader](../studies/ashfall/air.js) evaluates the gap in lab coordinates so an orbit changes the overlap of the real slopes. Rock reflectance rolls off below the emission threshold. Without that limit some distant sunlit facets looked like holes in the ridge.

The [summit plume](../studies/ashfall/plumes.js) scatters light through a pocket of suspended fines behind the crown. Cooler upper folds screen a hotter underside. Two rivulets start at the outer notches of the [cone](../studies/ashfall/caldera.js). Their arrival depends on distance down the flank. The [main river](../studies/ashfall/ground.js) uses the existing moving ripple, plate texture and bank distances to separate incandescent threads from red bands under the crust. Adjacent ledges receive a softer reflection.

### Full scene comparison with 4348ccb

We used the same 361 exposures and western crop as below. Clip the reference landscape mask to columns 311–599 and rows 173–564, then average the absolute RGB error per exposure. Compute the luma SSIM on the crop and use the same masked mean. This comparison includes the revised landing camera, river and ash. The region may also contain smoke and foreground detail.

| Frames | Previous RGB error | Current RGB error | Previous structural loss | Current structural loss | Worst current RGB error |
|---|---:|---:|---:|---:|---:|
| 0–360 | 8.74% | 7.41% | 43.09% | 41.12% | 12.71% at 11 |
| 35–109 | 10.03% | 7.83% | 52.09% | 49.03% | 10.19% at 35 |
| 110–180 | 6.83% | 5.62% | 27.52% | 25.75% | 6.90% at 177 |
| 181–242 | 9.56% | 9.23% | 52.59% | 51.01% | 10.93% at 231 |
| 243–360 | 7.69% | 6.08% | 35.98% | 34.09% | 6.42% at 287 |

## Isolated comparison

We rendered the 361 frames of revision `bdf12d5` twice in Chrome at 1280 × 704, changing only `caldera.js`. The [capture tool](../tools/ashfall/capture.py) sampled at 24 fps. The [comparison functions](../tools/ashfall/compare.py) used the fixed film frames and reference depth maps offline. Each number is the average of the per-frame values. RGB error is mean absolute channel error as a percentage of full scale. SSIM loss is 100 × (1 − SSIM) on encoded luma. Lower values are better.

| Region | RGB error before | RGB error after | SSIM loss before | SSIM loss after |
| --- | ---: | ---: | ---: | ---: |
| Landscape | 7.282% | 6.987% | 36.657% | 36.057% |
| Western crop | 5.947% | 5.481% | 32.974% | 32.365% |
| Crater | 8.659% | 8.604% | 46.369% | 46.163% |
| Sky and smoke | 6.298% | 5.845% | 18.114% | 17.078% |

The western crop intersects the landscape mask with columns 311–599 and rows 173–564 inclusive. It includes some foreground and sky. The crater box also includes sky, so changes there can affect the crater scores.

### Frames reserved for evaluation

We set aside all frames except the 18 used for tuning (8, 34, 56, 82, 103, 112, 125, 146, 163, 181, 199, 222, 250, 275, 300, 331, 350 and 360). The 343 reserved frames come from this same shot.

| Region | RGB error before | RGB error after | SSIM loss before | SSIM loss after |
| --- | ---: | ---: | ---: | ---: |
| Landscape | 7.285% | 6.991% | 36.671% | 36.071% |
| Western crop | 5.949% | 5.486% | 33.003% | 32.397% |
| Crater | 8.653% | 8.598% | 46.360% | 46.158% |
| Sky and smoke | 6.305% | 5.853% | 18.139% | 17.103% |

The nearer ridge now descends across the far peaks instead of ending abruptly in a deep notch. Both western metrics improved at frames 103, 146, 181, 275 and 350. The silhouette still sits too low during parts of the pullback, and the distant slopes have less relief than the film. Western RGB error increased by 0.33 percentage points at frame 55. Crater SSIM loss increased by 0.12 percentage points at frame 337, just after the second eruption began.

The [visible event checks](../tools/ashfall/landmarks.py) returned the same zero-based frames for both renders. The fingertips cleared at 21, the first hot core appeared at 111, fracture glints appeared at 181 and the second hot core appeared at 331. A separate coarse-pointer capture passed orbit, repeated-seek and diagnostic rendering checks. Those checks ran on a desktop RTX 4090 and cannot establish phone performance.
