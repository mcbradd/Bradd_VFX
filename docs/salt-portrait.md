# Salt Circuit pilot portrait

## Current model

This is a helmeted upper-body portrait for the [interactive film](../studies/salt-circuit/). The face, timing, signal-orange paint and worn hardware follow the sample. Unseen details are design decisions. These include the cream racing stripe, 07 stencil, rear filter and the layout of the life-support pack. The skull, helmet and glass move as a unit. The shoulders rise with the breath and turn around a separate collar pivot. The small asymmetric smile and faster blink are acting choices. It does not include a walking rig for the pilot.

| Asset | Construction and inspection |
| --- | --- |
| Head and eyes | The 224,994-triangle local reconstruction uses local displacements around the mouth, cheek, jaw and brow. The eye sockets remain fixed. Affected triangles supply the change in surface normals from the rest pose. Shallow and deep filtered normals soften diffuse light while the cornea, tear margin and fine skin reflections stay sharp. The eyelids use three cached poses. The pupil remains clipped to the aperture throughout the blink. |
| Shell and visor | The crown extends into the brow and tapers below the ear toward the raised rear seat. The curved opening widens at the temples and drives the flange and separate clear sheet. The sheet rises 42 mm at centre in authoring units. It renders both sides in order and reflects the moving key. |
| Helmet hardware | Mirrored ear covers and connectors, centred chin regulator, brow rail, formed rear filter, fasteners, seals, padding and flexible neck boot share the shell frame. The shell, fittings and visor have 63,428 triangles across nine meshes. |
| Surface finish | Object-space wear modulates enamel colour, roughness, relief and exposed alloy. The lining uses the inward surface. The racing number follows the rear curve. Wear can vary on either side of a symmetric shell. |
| Garment | The fitted canvas jacket, shoulder harness, clamps, ribbed hoses, vented pack and gathered scarf share four indexed batches with 61,000 triangles. The scarf tails update 798 vertices. A soft analytic shadow follows the key in suit coordinates. |
| Motion and setting | The shot retains its measured track. Gaze leads head motion. The pilot looks down before the blink at frame 125 and lifts her eyes as the lids reopen. The camera eases out for inspection. The distant bank uses a complete azimuth so the original forward view does not repeat behind the pilot. |

The helmet midplane is at x = 0.009 in its local coordinates. The midpoint of the eye sockets is x = 0.010 on the fitted head. The two mounts subtract their own offsets, placing both midlines at x = 0. Keep the matched y and z translations. The camera has no control over the shapes of the parts. A spatial index limits hair fitting to nearby cheek vertices. The old garment GLB and directed-view dye table stay out of the load path.

## Orbit review

[Compare the blink from the front and at 45°](four/portrait-results.md) for a short check of the eyelid contour, cheek clearance and visor reflection.

Run these commands from the Pages root. PLAYER_URL points to the Salt Circuit film page. The Chrome checks use Playwright with D3D11. The optional review video uses FFmpeg. Keep the local source footage and review output outside the public site.

1. Run `node tools/check-salt-helmet.mjs`. Reflect every equipment vertex, compare shell and lens mounts and project the fitted head against both surfaces together. The smallest sampled gaps are 57.36 mm toward the visor, 57.10 mm laterally, 48.18 mm above and 106.42 mm behind in assembly coordinates. These are axial measurements of the outer envelope. They do not certify padding clearance or physical safety.
2. Run `python tools/check-salt-performance.py PLAYER_URL`. Inspect each frame forward and backward, including the eye midpoint, eyelid seams, pinned hair roots, mouth corner, cheek, brow and breathing at the collar. Project all equipment vertices at the 72 original camera poses and at five elevations and 24 headings on each of three poses. The 432 projections kept the helmet in frame. Eight Split and reset cycles check transparent edges.
3. Run `python tools/salt-pilot-orbit.py PLAYER_URL OUTPUT_DIR --video`. This uses the actual shot module and a centred inspection camera held on frame 100. The contact sheet covers 24 headings at each of 0°, +35° and −35°. The silent 1080p loop contains 300 views at 30 fps. Check both ear covers, the underside, back panel, straps and hose endpoints.
4. Run `python tools/check-salt.py MASTER PLAYER_URL OUTPUT_DIR --orbit-revision`. This retains the 8% full-frame film check on all 447 frames and reports the earlier 4% pilot criterion separately. Without the switch the original strict check still runs. The revision prioritizes three-dimensional fit. The original camera-specific results below no longer describe the live model.

At native 1280 × 720 in Chrome on an RTX 4090 the player submitted 34 draws and 378,648 triangles for the Pilot shot. The preceding orbit revision used 35 draws and 377,916 triangles. These are complete frame counts, including the environment and transparent surfaces. The current full-frame comparison measured 5.7795% mean and 5.8946% maximum over the 72 pilot frames. It exceeds the earlier 4% target. The 447-frame mean was 4.6148% and the maximum was 7.9873% at frame 331.

## Previous directed-view model

The following assembly, calibration and comparison describe the previous version of the shot. The head reconstruction remains in use. The single-angle dye bake and garment extraction are historical procedures.

The film loads a 224,994-triangle synthetic head, a separate garment and collar, an enamel pressure shell and an independently rendered clear visor. The face is a reconstruction from an original local portrait. Its unseen anatomy, fitted hair, pigmentation and scattering distances are artistic estimates. The master footage supplies timing, landmarks, material calibration and visual comparisons. It stays outside the player.

* Generate the head and eyelid atlas with `python tools/salt-head.py INPUT.glb NEUTRAL.png OUTPUT/head.glb`. The input pair is a matching local Pixal reconstruction and 1024 px neutral portrait. The fitted topology and projection are specific to this pair. The builder welds coincident vertices for normal filtering, preserves UV splits and removes eye color before projecting skin detail. Keep private source material outside the deployment tree.
* Run `python tools/salt-garment.py portrait.glb garment.glb` on the old combined asset to retain the suit, pack and recessed pressure coupling. Place all three outputs under `studies/realtime/data/salt-circuit/station/pilot/`.
* The head shader blends two spatially filtered diffuse normals with the original surface, weighted per color channel. The 2.1 and 5.7 mm filter settings use reconstruction units before rig scaling. Preserve sharp surface reflections on the lips and nose, soften the cheek response and suppress pore detail at distance. This is an approximation to subsurface transport. See [human rendering research](humanoid-rendering.md).
* The cornea, iris, sclera, tear margin, lids and lashes move on a shared curved surface. Closing the aperture clips the iris and moves the lash roots. The blink depends on the source frame so scrubbing restores the same state. The face has its own orientation within the helmet. The coif compresses tied hair only in the assembled rig. Loose locks have moving tips that follow the cheek.
* The independent 229,772-triangle helmet assembly uses a common edge curve for the shell, gasket and clear bubble. Its surface uses a dielectric Fresnel response with an assumed index of 1.49. Reflected sky, ground and sun are analytic. The film hides the bubble for clay and wire inspection. See [NASA suit architecture](https://www.nasa.gov/reference/11-0-spacesuits-vol-2/), [PBRT on dielectric reflection](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission) and [Filament materials](https://google.github.io/filament/Materials.html).

## Matching the directed close-up

The [human performance guide](human-performance.md) covers the general workflow. For this shot, start with the equipment in profile. At frame 100 the brow flange, regulator and ear cover anchor the fit. Compare the outline at 20-pixel height intervals. Adjust the rear quarter widths without changing the opening. The shell, seal and sheet share the same aperture. The bubble has a 52 mm central rise in the unscaled model. Check the brow and chin joins under a grazing light after editing either pole.

The camera retains its authored lens and track. The four values after each frame number in `performance.js` are two image displacements, a magnification and a roll. They drive a single parent transform. Preserve held frames and time the gaze, blink and loose hairs separately. Refit the garment along the lens axis using the coupling centres before joining it to the pressure seal. Front and rear views exposed a gap that was invisible to the directed camera.

### Surface calibration

After changing a fitted mesh, generate native 1280 × 720 RGB PNGs from the same local reference used by the player test. Preserve zero-based presentation indices and decode limited-range BT.709 to full-range RGB. With a local preview running, run `python tools/salt-pigment.py BASE_URL PNG_DIRECTORY` from the repository root. Use the site base including the project path. The script requires NumPy, OpenCV, Playwright and Chrome. Keep the frame directory private.

The bake compares uncorrected renders and reference frames 74, 100 and 131. A surface ID and depth pass rejects hidden vertices. Low-pass color ratios are pooled across those poses in log space with bounded chroma. Skin transitions fade at occlusions and grazing angles. Unobserved vertices get neutral gain. The resulting `pilot-dye-v2.bin` contains three quantized coefficients per participating vertex in traversal order. The material uses them for a diffuse tint and residual lighting adjustment. They are fitted to the original lighting and can retain shadows when the key moves. They are unsuitable as a general intrinsic albedo map. No per-frame color lookup runs in the player.

### Repeatable checks

1. Run `python tools/check-salt-head.py BASE_URL OUTPUT_DIR` for 16 isolated views. Review the front, profiles, rear hair, clay, gaze, full closure and moving key. The final row compares the fixed view with relief, sebum and diffusion disabled one at a time. The checker fails if any control has no image effect.
2. Run `node tools/check-salt-helmet.mjs` using the same mounts as the player. In helmet coordinates the measured minimum projected gap to the sampled visor triangles is 46.24 mm. There are zero sampled head vertices crossing the visor. The 18 mm limit is axial. A nearest Euclidean distance between continuous surfaces would be a different measurement. The ten registered assembly meshes have no invalid or zero-area triangles.
3. Run `python tools/check-salt.py MASTER PLAYER_URL OUTPUT_DIR`. Each of frames 66 through 137 must have mean absolute 8-bit RGB error below 4% of 255. The whole film retains the 8% per-frame limit. The checker verifies the master digest, captures the player at native resolution and also checks orbit, split and reset behavior. It emits `pilot.csv` and `delta.csv`.
4. Inspect the windows separately. The helmet window is x 650–1169, y 0–499. The wider face is x 716–879, y 185–419. The eyes are x 740–864, y 230–295. The lower garment is x 650–1279, y 510–719. These fixed windows include neighboring materials and some background. The shot is a fit to known footage, including the three calibration frames. The result measures reproduction at the directed view. Check unseen camera angles and facial likeness separately.
5. Run `python tools/check-salt-performance.py PLAYER_URL`. It compares Split against Clay and Final and checks reset over eight cycles of frame 100. Drawing both sides of the transparent visor in a single pass had produced intermittent discrepancies of up to five 8-bit levels around the silhouette. The two-pass material draws the back faces first. The test also evaluates each of the 72 poses forward and backward on the actual scene meshes. It checks the visor mount, the head transform relative to the shell, hair roots, blink timing, tear margin and lash position.

## Previous directed-view comparison

Chrome 159 with D3D11 rendered the following native-resolution results for the 72-frame close-up. The previous independent portrait averaged 6.37% over the same full frames. The clothing, eye area, individual chips, direction of the strands and the shape of the chin fitting remain visible differences. The rigid fit and depth-corrected collar also support orbit inspection. The face is a synthetic reconstruction and the rig covers the actions in this shot.

| Region | Mean RGB error | Maximum | Frame |
| --- | ---: | ---: | ---: |
| Full frame | 2.9492% | 3.2303% | 115 |
| Helmet window | 4.3598% | 4.5174% | 67 |
| Face | 6.4460% | 6.8065% | 67 |
| Eyes | 6.8113% | 7.4296% | 120 |
| Garment window | 7.7645% | 9.6760% | 110 |

The updated flange, raised rear coupling, deeper brow seal and revised wear improved the helmet window from 4.5712% to 4.3598% mean error relative to the first portrait release. The eye window worsened slightly from 6.6446% to 6.8113% mean error even as the peak improved. The directed shot still shows differences in the brow shadow, far eyelid and strand direction.

For a separate diagnostic, `pilot-detail.csv` reports SSIM on BT.709 luma within each fixed crop. A normalized 11 × 11 Gaussian with sigma 1.5 uses only full windows. The constants use 1% and 3% of the 255 range. The change columns measure the absolute difference between consecutive luma changes in the render and in the master, averaged and scaled to percent of 255. Frame 66 has no preceding Pilot frame. SSIM is a similarity score with a maximum of one. The change metric captures timing and motion errors, including moving edges.

| Window | Mean SSIM | Mean change error |
| --- | ---: | ---: |
| Helmet | 0.7251 | 1.7514% |
| Face | 0.5845 | 2.6960% |
| Eyes | 0.5775 | 2.6618% |

## Earlier combined bust

The following sections record the previous release and the source of the garment extraction.

The close-up uses a new authored bust from a local Atelier concept and a Pixal3D reconstruction. Its fixed head, helmet, shoulders and backpack share one continuous mesh. The original portrait reconstruction had a distorted face at oblique views and abrupt seams around the shoulder. The replacement uses the original shot camera and garment tracks with a rigid pose around the helmet pivot.

## Asset preparation

The 179,996-triangle export has 123,744 vertices and two 2048 × 2048 textures. Rebuild with Python, Pillow, NumPy, OpenCV and SciPy from the project root.

    python tools/salt-portrait.py PATH_TO_PIXAL_GLB PATH_TO_MASK_PNG studies/realtime/data/salt-circuit/station/pilot/portrait.glb

The inputs are the local Salt Circuit flight export and corresponding 1024 × 1024 foreground mask. The build keeps the original UV charts and changes the front facial relief within the helmet aperture. It fits the brow, orbital recesses, corneas, nose bridge and tip, mouth and chin on the existing vertices. It transfers skin and coif detail from the concept into the UV atlas, with edge padding for filtered samples. The base color uses sRGB. Roughness and metalness use the linear green and blue channels. Lossless WebP keeps both maps inside the GLB. A repeated bake produced identical bytes.

The camera has a 1080 px focal length and a 1280 × 720 viewport. The helmet's rest angle and offset align the profile with the original shot. The entire bust follows the small position and orientation changes in the garment track. A shader moves the upper lids and shades the closed lash line during the blink. The gaze shifts slightly near the horizon. Subtle head motion follows the breathing cycle, with a separate wind ripple in the scarf tail and flyaway hair. The mouth remains closed. The join between the wrinkled suit and the new padding can be seen from below.

## Surface treatment

The independent curved visor follows the helmet opening. Its warm glint shifts with the inspection light and fades at grazing angles. A reflected sky gradient, grazing highlights and a rotating key light preserve the face behind the glass. The helmet uses object-space noise to introduce enamel chips, with reductions in reflected light toward the rear. Amber-beige fabric, two gathered folds and a hanging scarf tail sit below the neck ring. The scene uses geometry and material passes for orbit, clay, mesh and effects inspection.

## Fittings and motion

The visor and its pressure seal share a curved perimeter. The lower guard extends to the regulator. The paired service covers, couplings, gaskets, fasteners and chin fitting follow the scan in millimetres. The camera tracks laterally and in depth as the helmet turns. A weighted comparison of the eye and cheek regions guided the final pose. A whole-frame fit alone produced a slightly lower overall error and a worse eye line.

## Historical combined-bust comparison

Across 72 directed frames the mean was 6.7522% and the peak was 7.1296% at frame 137. The eye region averaged 13.92% and the wider face region 13.49%, using the inclusive bounds below. The original and reconstruction differ in the visible fraction of the far eye, nose and jaw contour, helmet width and fabric.

## Development comparison before final fitting

Native Chrome captures of frames 66–137 were compared with the decoded original reel. Mean absolute RGB error divided by 255 was 7.243% across 72 frames. The maximum was 7.850% at frame 78. The eye region at x = 740–864 and y = 230–295 averaged 15.58% across the shot, down from 17.74%. The broader face region at x = 716–879 and y = 185–419 averaged 14.96%, down from 15.49%. These fixed windows include some visor and coif pixels. The 8% target applies here to every full-frame result. Eye and mouth shapes, the pack, shoulder fittings and individual paint chips still differ from the source. Inspect those details separately from the overall image score.

Eight views covered the directed camera, oblique portrait, side, front, opposite side, rear, low and high angles. The procedural suit extension adds a padded jacket, sleeve cuffs, a stitched chest panel, zipper, waist restraint and continuing harness webbing. The extension follows the original garment track. Low inspections at 0.85 and 1.047 rad pitch and the overhead view at −0.8 rad were checked at −0.65 rad yaw. The waist and lower arms remain outside the directed close-up. The new model is intended for the original close-up and camera inspection around the helmet.
