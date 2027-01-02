# Ashfall · arm and suit inspection

Use **Final** for the surface comparisons. The isolated arm uses an orange bench cylinder. The suit uses the separate seal and pane contacts of the installation take. Both inspections show dry materials. The contact values are normalized artistic responses. The underlying rig supplies the pose and distances.

## Arm

Select **Curl test** and compare frames 8, 15, 18 and 22. Orbit toward the thumb. The stationary cylinder returns a narrow band of warm light to the rubber. Its response depends on the key orientation, proximity to the cylinder and the number of fingers still holding it. The finish becomes smoother near the contact band. In **Full assembly**, select **Elbow** and compare 54 with 106. The compressed side of the sleeve darkens and the fine textile pattern follows the rest coordinates. The shader fades the pattern at coarse sampling.

The Node probe loads the delivered GLB into the same Three.js animation mixer and samples each of the five skinned finger pads against the finite cylinder. Across frames 0–15, minimum pad gaps ranged from 0.989 to 1.745 mm. The grip response fell to 0.181 at frame 18 and reached zero at 20. The 120° bend reached full compression. The probe also checks the band cutoff, the finish change and the return to frame 15. [Arm contract](scenes/arm.json) · [Probe](scenes/arm.mjs) · [Surface](../../studies/principles/arm.mjs)

## Suit

Open **Gloves** at frame 8, then step to 15 and 22. The warm return follows the near fingertips and the cooler return follows the far group. A six-millimetre seating motion increases the far pane response. The two contact envelopes start releasing after frames 11 and 16. The return follows the actual fingertip anchors and the studio key. The near elbow fold is strongest around frame 22. Compare it with frame 103 under the same key.

The probe evaluates the packed joint matrices at 24 fps. It samples the two groups through the held interval and compares the fold angle at frames 22 and 103. The release envelopes differ by 0.926 at frame 16 and both finish at zero by frame 22. Rotating the key through 24 angles changed the near return by 0.091 at frame 10. The grain phase stayed fixed in rest space. Reconstructing the rest position from the rigid transforms gave a maximum phase error of 0.000013 radians. The existing fit analysis establishes the contact timing. The lighting envelope uses those timings directly. [Suit contract](scenes/suit.json) · [Probe](scenes/suit.mjs) · [Surface](../../studies/principles/suit.mjs) · [Window contact](../../docs/ashfall-take.md)

## Local verification

Matched Chrome captures used 1080 × 730 at DPR 1, the default key angle, paused playback and a second view after eight right-arrow steps. The comparison served the baseline inspector sources from commit `74e6c74` and the current inspector sources with the same local assets. The arm showed a warm line under the fingers and a darker crease at maximum bend. The suit showed distinct returns at the two supports and subtle shading in the bent sleeve. The release removed the grip return. No page or shader errors appeared.

| Observation | Arm | Suit |
| --- | ---: | ---: |
| Grip at frame 8, mean absolute RGB change out of 255 | 0.075 | 0.529 |
| Grip at frame 8, second view | 0.138 | 1.120 |
| Elbow at deep bend, mean absolute RGB change | 0.142 at 106 | 0.053 at 22 |
| Reverse seek to frame 22 after frame 8, maximum RGB difference | 0 | 0 |
| Clay and Weights at frame 106, maximum RGB difference | 0 | 0 |

The validator passed 26 measurements and rejected all 40 deliberately out-of-range values. The existing camera regression passed for both inspectors at 1280 × 800 with keyboard and 375 × 812 with touch emulation. The reset returned the paused image with zero mean pixel difference. The narrow checks used desktop Chrome emulation. [Camera test](../check-inspector-home.py)
