# Western ridge and horizon

At frame 275, look left of the astronaut. The near spur cuts across two more distant peaks, with a narrow band of light between them and the ash above. Orbit toward the window to see the overlap change. The [terrain shader](../studies/ashfall/caldera.js) concentrates more of the existing 928 angular divisions around this part of the valley. It keeps 64 radial intervals and a single continuous surface. Three intersecting slopes, two peaks on the far crest and a finer pattern of eroded ribs give the ridge its shape.

The closer rocks catch grazing light. Dust lightens the far slopes and collects near the valley floor. On the outer sky shell, moving ash dims the high eastern sky while light reaches the western saddle below the cloud bank. The same geometry and sky serve playback, inspection and orbit views. The volcanic cone, plume volumes and launch timing are unchanged.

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
