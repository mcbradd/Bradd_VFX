# Salt Circuit pilot blink and visor review

**Keep the current fit.** The pilot’s pupils stay within the visible eyelid openings, and the near cheek stays inside the helmet rim in all eight captures. The 45° view reveals a narrow strip of clear visor in front of the nose. The far cheek is partly hidden by the rim at that angle.

The inspection adapts Face Lab’s front and oblique contour comparison to the existing Salt Circuit performer. It uses the film’s own geometry, expressions and light. [Fitting method](character.md#d01--anime-character-ai-guide-and-face-lab) · [Portrait construction](../salt-portrait.md) · [Interactive film](../../studies/salt-circuit/)

| Source frame | Front | 45° around the helmet |
| --- | --- | --- |
| 66 | Both eyes are open. The dark pupils sit within the lid contours and the ears are visible inside the side seals. | The near eye is clear. The nose and lips sit behind the curve of the glass. |
| 125 | The upper and lower lids meet in a narrow seam. Both pupils disappear. | The near lid seam curves around the eye. The bright visor reflection sits above the brow. |
| 128 | A thin opening returns under each upper lid. The gaze is still low. | The near iris appears through the opening. The cheek and loose hair remain inside the rim. |
| 134 | Both eyes have reopened. The slight difference in mouth corner height remains visible. | The near pupil and corneal highlight return. The bright patch on the visor stays above the eye. |

## Reproduce the check

Serve the Pages checkout at `/Bradd_VFX/` and use the inspection camera in [salt-pilot-orbit.py](../../tools/salt-pilot-orbit.py). Before each render, call `shot.update` with the source frame, time equal to frame divided by 24, intensity 1, light 0 and the final pass. Update the scene matrices and recompute the camera up vector and centre from the current pilot mount. Keep the 1.12-unit radius and zero elevation. Render yaw 0° and +45° for each row. The [blink keys](../../studies/realtime/scenes/salt/pilot.js) give closure values of 0.05, 0.99, 0.60 and 0.095 respectively.

The local Chrome run used Playwright, ANGLE D3D11 and an NVIDIA RTX 4090. All eight 1920 × 1080 renders passed the WebGL error check. The review used full helmet views and native-resolution eye crops. The observations cover visible contours at four poses. For physical spacing, use the separate vertex measurements in the portrait guide.
