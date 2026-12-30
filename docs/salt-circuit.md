# Salt Circuit production assets and visual verification

[Play the film](../studies/salt-circuit/) · [Station and pilot](salt-station.md) · [Studio and discharge](salt-studio.md) · [Rally](salt-rally.md)

## Pilot revision

[Portrait construction and measured results](salt-portrait.md) · [Human modeling and motion guide](human-performance.md) · [Character tools](character-projects.md) / [Research index](character-posts.md)

The current Pilot uses a centred head mount, a rounded helmet with a raised neck seat, an independent visor and a fitted torso with a complete pack and harness. A glance leads a small smile, with cheek, brow, jaw and shoulder motion keyed to the shot. Check the [orbit review](salt-portrait.md#orbit-review) for reproducible mesh, motion and framing checks. The original single-view 4% result belongs to the earlier rig. The current 72 pilot frames averaged 5.7795% RGB error and peaked at 5.8946%. All 447 frames remained under 8% in the full-film comparison. Earlier comparisons below document prior revisions.

## Asset list

The initial inventory covered the master, hero vehicles and rigging, salt flat and horizon, PBR materials, atmosphere, shadows, cameras, runtime exports and comparison renders. Inspection of the master resolved those categories into the following shot list.

| Frames | Models and rigging | Materials, lighting and effects |
|---|---|---|
| 0–65 | Two parabolic receivers, yokes, foundations, towers, tidal bar and jointed walker | Surveyed facades, red suit, reflective brine, damp sediment, crystal lip and windblown dust |
| 66–137 | Sculpted head, pressure helmet, visor, animated lids, scarf, collar, pack, jacket and shoulder harness | Weathered orange enamel, glass, skin, machined rings and canvas |
| 138–214 | Pixal scout shell, aperture, claw and feet, camera turntable and studio cove | Enamel, joint metals, rubber, contact shadows, area lights and floor bounce |
| 215–252 | Animated discharge, particle trajectories, ring and energy core | Hot debris, blue light, reflection and bloom |
| 253–338 | Caged rover, hood, grille, windows, segmented tread, steering, axle travel, telescoping shocks, salt ruts and mesas | Tire and paint relief, metal roughness, occlusion, salt deposits, rust powder, airborne particles and tracking lens |
| 339–446 | Shared rover driving away from the camera, tracking camera, receding terrain and paired wakes | Sunset volume, solar scatter, furrows, mineral streaks and dust extinction |

Runtime modules live under [scenes/salt](../studies/realtime/scenes/salt). The matching mesh, motion, material and light data are under [data/salt-circuit](../studies/realtime/data/salt-circuit). The original meshes and tracked takes remain the basis of the production. The film constructs additional geometry, textures and rigs locally. The browser never needs the reference video for playback.

## Calibration method

Use the 447-frame original edit, 1280 × 720 at 24 Hz. The standalone salt take is only the opening. Decode limited-range BT.709 to full-range RGB once. Compare each presentation index at neutral light and original camera, Final pass and intensity 1. Compute 100 × mean absolute display-code error / 255 over all RGB pixels in that frame. Every frame must be below 8%. The film mean alone hid all 86 failing rover frames in the initial build.

| Initial shot | Mean | Peak |
|---|---:|---:|
| Station | 3.94% | 4.30% |
| Pilot | 6.37% | 6.56% |
| Studio | 2.54% | 3.04% |
| Discharge | 0.31% | 0.51% |
| Rover | 8.53% | 9.42% |
| Pursuit | 5.68% | 6.72% |

The initial film mean was 5.09%. The second complete comparison reached 4.46% with 19 failures, the largest at frame 330. A camera registration experiment on that frame reduced mean error in the subject rectangle by only 0.33 code values, so further work focused on the geometry, lighting and dust.

The check uses the actual Chrome WebGL canvas, a digest-pinned master, FFmpeg, NumPy, Python Playwright and OpenCV. Run from the repository root with local paths to the master and a private evidence directory.

    python tools/check-salt.py MASTER.mp4 https://mcbradd.github.io/Bradd_VFX/studies/salt-circuit/ EVIDENCE

Inspect the per-channel CSV and alternate views. The tool tests a sample of orbit, reset and split behavior for every shot and verifies the discharge blacks out at zero intensity. It measures directed presentation frames by seeking. Continuous playback interpolates some poses. Repeated samples in this edit are correlated. These are calibration results, with no claim of independent holdout performance, feature-level equivalence, physical display timing or fidelity of hidden surfaces.

## Shot review and mechanical revision

The [opening survey](salt-station.md), [portrait](salt-portrait.md) and [shared vehicle](salt-body.md) describe the updated meshes. The driving camera follows the door and wheel centers through the push-in. The pursuit lens moves back to accommodate the height of the shared vehicle. A denser seam of powder builds along the course. The two tires shed oxide close to the ground and a paler suspended fraction. The wake rolls around the direction of travel and casts a shadow on the road.

Chrome 159 with D3D11 measured a mean of 4.7107% across the directed edit. The reconstructed driver, working links, rear equipment, forward departure and changes to the dust increased the two driving means slightly versus 7a7ddf8. The opening and pilot means decreased.

| Shot | Mean | Peak | Peak frame |
|---|---:|---:|---:|
| Station | 3.7420% | 4.0987% | 65 |
| Pilot | 6.7522% | 7.1296% | 137 |
| Studio | 2.3169% | 2.7100% | 214 |
| Discharge | 0.2835% | 0.4433% | 236 |
| Rover | 7.2031% | 7.9294% | 336 |
| Pursuit | 5.2215% | 6.4595% | 339 |

Local checks use the same absolute RGB error within fixed rectangles. Pixel ranges below exclude their upper bounds. These are small regions with substantial residual differences. The full-frame limit cannot establish a match within them.

| Frames inclusive | Region | X | Y | Mean |
|---|---|---|---|---:|
| 4–65 | Walker | 411–454 | 515–589 | 11.87% |
| 66–137 | Eyes | 740–865 | 230–296 | 13.92% |
| 66–137 | Face | 716–880 | 185–420 | 13.49% |
| 253–338 | Rover | 320–1177 | 216–625 | 12.15% |
| 339–420 | Pursuit body | 555–746 | 360–500 | 17.57% |
| 339–420 | Wake | 425–890 | 500–720 | 16.08% |

### Foley and timing

The directed stereo print matches the first 891,840 decoded stereo sample pairs of the local master. Its loop is padded to 894,000 pairs for 447 frames at 48 kHz. The [stem builder](../tools/salt-foley.py) uses the original wind, servo and ignition recordings at 0, 5.6 and 9.55 seconds. It preserves the 239-sample lookahead delay measured against the master. A separate stereo side signal follows orbit angle. It sums to zero in mono and has zero gain at the directed angle. The score stays in the original mix. A delayed stem joins at the active playback offset.

Run `python tools/check-salt-sound.py REEL_PATH FILM_URL` to check print equality, signal peaks, stereo cancellation, seeking and mute. Run `python tools/check-salt-rig.py FILM_URL` to check the shared geometry, travel and trail direction.

## Revised models at 7a7ddf8

See the [skinned walker](salt-walker.md), [helmet and portrait](salt-portrait.md) and [shared rally chassis](salt-body.md) for build and inspection notes. The pursuit shot shows the rear as the rover drives away. That change and the redesigned silhouettes increase pixel error versus the original edit. The figure and vehicle also need inspection from outside the directed camera.

Chrome 159 with D3D11 measured 4.7883% across all 447 frames of the revised film. Every frame stayed below 8% on this machine. The smallest margin is 0.0296 percentage points. Recheck after changes to the lighting, lens or renderer.

| Shot | Mean | Peak | Peak frame |
|---|---:|---:|---:|
| Station | 3.8215% | 4.1824% | 65 |
| Pilot | 7.2457% | 7.8531% | 78 |
| Studio | 2.3169% | 2.7100% | 214 |
| Discharge | 0.2835% | 0.4433% | 236 |
| Rover | 7.1798% | 7.9704% | 335 |
| Pursuit | 5.1835% | 6.2358% | 411 |

## Earlier release measurements at 6314ad2

Chrome 159 on the Windows workstation with D3D11 returned 4.2607% across 447 frames. None reached 8%. Each peak below is a full-frame measurement. The individual shot notes retain earlier material and feature diagnostics. For example, sampled walker and suit errors reached 12.07% and 10.42% even though the overall shots passed.

| Cut | Mean | Peak | Peak frame |
|---|---:|---:|---:|
| Station | 3.8227% | 4.1823% | 65 |
| Pilot | 4.4141% | 4.7073% | 118 |
| Studio | 2.3169% | 2.7100% | 214 |
| Discharge | 0.2835% | 0.4433% | 236 |
| Rover | 7.0166% | 7.9183% | 335 |
| Pursuit | 5.0168% | 6.0205% | 415 |

## Field notes for future shots

- Fit the banks and lighting separately. A coarse weather grid softened the silver edges. The higher-resolution grid initially made the result worse because its depth placed the upper cloud boundary five pixels too low. Reproject the cloud bank with the measured camera before tuning scatter. The revised bank is 2,119 scene units forward. The sky error in the first 360 rows of frame 351 fell from 2.54% to 1.98%.
- [Rebuild the storm field](../tools/salt-storm.py) from an authorized full-range PNG of frame 351. A constrained fit assigns nonnegative weights to clear air, shadowed interior and lit rim. Only the latter two scalar weights are stored. The shader samples a world-space volume along five points and shades it from the current direction. These weights approximate coverage. They are not measured optical depths. For the distinction see [PBRT on transmittance](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance), [Guerrilla on volumetric cloud lighting](https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn) and [GPU Gems on atmospheric scattering](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-16-accurate-atmospheric-scattering).
- Allocate ridge triangles to the full moving camera envelope and continue the contour outside the reference view. Shaping the ridge only inside a central frame produced an abrupt vertical end to the plateau. The revised mesh has fixed world geometry as the camera orbits.
- Reuse the solid scene depth from the dust pass to reconstruct the visible wheel surface in each steering frame. Integrate motion tangent to the tire and keep the paint sharp. The half-frame shutter at the 16 Hz source cadence and nominal speed are artistic estimates. The short defocus kernel follows the difference in reciprocal distances to the surface and the focal plane. See [PBRT on projective cameras](https://pbr-book.org/3ed-2018/Camera_Models/Projective_Camera_Models).
