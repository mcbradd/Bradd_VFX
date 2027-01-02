# Borrowing time · ear-cup repair

Open **Inspect the aligned patch** below the comparison. Opening it pauses playback on a source exposure. The panel follows the selected frame and measures the aligned patch independently of the split position. During a synthesized midpoint it prompts the viewer to pause. The donor displacement is evaluated at the ear-cup center from the stored rigid transform. The correlation refers to the surrounding 51–107 px rim used during registration.

The browser and the regression probe share the crop coordinates, frame clock, registration and pixel calculations. The probe decodes the published lossless WebP sheets using Pillow and checks the opening and continuation against the fallback sheet. It also reads the signed motion field and recomputes the 128 recorded errors from all four interventions on 32 frames.

| Check | Observed |
| --- | --- |
| Lowest rim correlation | 0.99213 |
| Largest deviation from a rigid transform | 0.000000059 |
| Smallest error reduction over a direct donor | 0.443 decoded channel levels |
| Largest mean channel bias inside the fault | 1.072 levels |
| Largest mean seam error | 1.610 levels |
| Largest change beyond 62 px | 0 levels |
| Lowest retained horizontal gradient magnitude | 66.64% of the reference |
| Largest score difference from recorded values | 0.000500 levels |
| Largest half-step displacement | 7.993 px |
| Timing and seek errors | 0 |

In local Chrome at 1260 × 880 and 375 × 812, the aligned crop showed both fasteners and the curved metal rim at frame 29. The frame 29 → 25 → 29 seek reproduced the same crop and panel text. The donor shift changed from 8.89 to 0.69 px. Seam error fell from 1.47 to 1.19 levels. The panel suspended the measurements on intermediate exposures and resumed them on pause. Both layouts fit the viewport.

The existing field checks passed on desktop and emulated touch. The plate regression compared 480 exact frame, score and split combinations plus 120 checks each for missing opening and continuation files. The worker matched the synchronous renderer in 480 comparisons. A missing middle sheet preserved the contiguous range. Corrupt or missing motion fell back to 16 fps. The contract accepted all 11 metrics and rejected a synthetic channel bias of 1.5 levels.

The checks describe a dry, rigid prop in a single recorded shot. Rim registration and edge retention measure image-space attachment. Three-dimensional contact requires other views. The gradient measure captures edge strength across the crop and can miss a single lost fastener, so the visual check covers the two screws separately.
