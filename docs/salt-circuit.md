# Salt Circuit production assets and visual verification

[Play the film](../studies/salt-circuit/) · [Station and pilot](salt-station.md) · [Studio and discharge](salt-studio.md) · [Rally](salt-rally.md)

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

## Revised models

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
