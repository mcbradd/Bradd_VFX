# Ashfall effects and setting review

This intermediate capture uses the former actor and predates the final effects adjustments. See the [integrated review](ashfall-tripo.md) for the final build.

The local cinema build misses the [8% target](ashfall.md#production-sequence-and-review) for several effects and setting regions. The first ignition, fracture glints and second ignition match the film at frames 111, 181 and 331. The bright end of the wake is the clearest regression.

## Measurements

I captured all 361 exposures at 1280 Ã— 704 and 24 fps in Chrome on an RTX 4090. The [comparison tool](../tools/ashfall/compare.py) used the same film frames and depth maps for the earlier 64421 capture and this working build. The table gives per-frame means in percent of full scale. Structural loss is 100 Ã— (1 âˆ’ luma SSIM). Motion error measures the difference between successive signed luma changes. The last column gives the frame and value of the highest RGB error.

| Region | Earlier RGB | Current RGB | Luma | Structural loss | Motion | Worst RGB |
|---|---:|---:|---:|---:|---:|---|
| Landscape | 6.87 | 7.26 | 7.17 | 37.40 | 2.32 | 0 (10.97) |
| Sky and smoke | 5.85 | 6.34 | 6.25 | 19.32 | 1.19 | 0 (9.25) |
| Lava field | 8.16 | 8.71 | 8.67 | 66.40 | 3.88 | 4 (12.48) |
| Crater | 8.46 | 8.69 | 8.59 | 46.89 | 2.58 | 12 (11.84) |
| Eruption | 7.71 | 9.81 | 9.83 | 39.75 | 3.32 | 124 (11.57) |
| Hot pixels | 19.49 | 19.83 | 21.35 | 67.76 | 6.07 | 39 (31.06) |
| Projectile | 6.41 | 7.93 | 6.83 | 55.13 | 8.69 | 181 (12.39) |
| Projectile and surroundings | 7.95 | 8.11 | 7.57 | 48.55 | 7.70 | 183 (14.46) |
| Wake | 8.86 | 9.52 | 9.47 | 44.63 | 5.68 | 113 (17.06) |
| Fragments | 7.30 | 7.47 | 7.32 | 46.64 | 4.16 | 191 (8.12) |
| Broken glass | 9.08 | 9.18 | 8.98 | 61.71 | 2.22 | 182 (13.18) |
| Opening | 6.92 | 7.02 | 6.88 | 49.54 | 2.16 | 183 (14.00) |

The [landmark checks](../tools/ashfall/landmarks.py) found all 61 wake tips. Mean absolute area error rose from 4.00% to **22.50%**. At frame 176 the detector counted 1,532 bright pixels against 1,012 in the film. At 180 it counted 560 against 998, with a 32.65 px centroid displacement. The settled opening passed with 6.34% mean mask loss and 7.43% worst loss at 226.

## Visual review and priorities

- **Launch and descent.** Frames 120, 132 and 151 show a brighter, more detailed crust and a more legible trail against the larger smoke column. At 174â€“180, the hot rim spreads across the stone and the bright pocket narrows abruptly before contact. Reduce the green contribution of the added rim and exhaust through 178, then check the pocket separately at 179â€“180. Keep the dark leading face readable.
- **Vent and sky.** At 120â€“151 the first jet has a broader orange halo and less distinct white filaments. The eruption window averages 3.17 percentage points brighter than the film. Narrow the halo and recover the thin jets. At 260, 335 and 350 the smoke separates into rounded lobes above the cone. Break up their silhouettes and retain the second flare's clear onset.
- **Terrain.** At 8, 49 and 103 the bright threads read well, but the foreground river forks and dark banks diverge from the film. The lava field's mean luma is within 0.17 percentage points while its RGB error is 8.71%. Prioritize channel placement and bank relief. The reference hot pixels average 56.48% luma against 40.45% in the render, so a global exposure increase would also brighten the surrounding rock.
- **Impact.** At 181 and 192 the fracture reads clearly. The film shows a wider fan of fine glints and larger airborne chips. The render retains more molten surface around the rebound. Concentrate the remaining glow on the right edge and review the spray against the dark pane.

## Limits

The regions overlap and include occlusion. Estimated depth and manually placed windows can include adjacent scenery and foreground. The two captures differ across several modules, so changes cannot be attributed to one shader. This review covers the sampled working build during concurrent edits. Recheck the integrated version before release.

Synchronous draw and readback across 361 frames measured 1.8 ms median, 3.9 ms p95 and 7.6 ms maximum, all below the 41.67 ms frame budget. This desktop run did not measure display cadence, missed exposures or mobile playback. Structural losses exceed 8% in every listed region. The film view alone cannot establish 3D shape or hidden surfaces.
