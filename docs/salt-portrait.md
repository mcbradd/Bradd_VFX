# Salt Circuit pilot portrait

## Current assets and rig

The film loads a 224,994-triangle synthetic head, a separate garment and collar, an enamel pressure shell and an independently rendered clear visor. The face is a reconstruction from an original local portrait. Its unseen anatomy, fitted hair, pigmentation and scattering distances are artistic estimates. The master footage is used for visual comparison and timing.

* Generate the head and eyelid atlas with `python tools/salt-head.py INPUT.glb NEUTRAL.png OUTPUT/head.glb`. The input pair is a matching local Pixal reconstruction and 1024 px neutral portrait. The fitted topology and projection are specific to this pair. The builder welds coincident vertices for normal filtering, preserves UV splits and removes eye color before projecting skin detail. Keep private source material outside the deployment tree.
* Run `python tools/salt-garment.py portrait.glb garment.glb` on the old combined asset to retain the suit, pack and recessed pressure coupling. Place all three outputs under `studies/realtime/data/salt-circuit/station/pilot/`.
* The head shader blends two spatially filtered diffuse normals with the original surface, weighted per color channel. The 2.1 and 5.7 mm filter settings use reconstruction units before rig scaling. Preserve sharp surface reflections on the lips and nose, soften the cheek response and suppress pore detail at distance. This is an approximation to subsurface transport. See [human rendering research](humanoid-rendering.md).
* The cornea, iris, sclera, tear margin, lids and lashes move on a shared curved surface. Closing the aperture clips the iris and moves the lash roots. The blink depends on the source frame so scrubbing restores the same state. The face turns within the helmet and the coif compresses the tied hair only on the assembled rig.
* The independent 144,560-triangle helmet assembly uses a common edge curve for the shell, gasket and clear bubble. Its surface uses a dielectric Fresnel response with an assumed index of 1.49. Reflected sky, ground and sun are analytic. The film hides the bubble for clay and wire inspection. See [NASA suit architecture](https://www.nasa.gov/reference/11-0-spacesuits-vol-2/), [PBRT on dielectric reflection](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission) and [Filament materials](https://google.github.io/filament/Materials.html).

## Repeatable checks

Run `python tools/check-salt-head.py BASE_URL OUTPUT_DIR` to render twelve isolated head views in Chrome. Inspect the two profiles, clay, open and closed eyes, the rear hair and rotating key light. Run `node tools/check-salt-helmet.mjs` from the project root. The fitted head had 0 sampled vertices crossing the visor and a minimum axial separation of 0.0773 in helmet coordinates before the common 0.949 scale. This measures depth at each projected vertex within the aperture. It does not establish the nearest distance between continuous surfaces. All nine assembly meshes were registered and no invalid or zero-area triangles were found. Check the rear crown and both eyes again in the assembled scene after changing the head transform.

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

## Final comparison

Across 72 directed frames the mean was 6.7522% and the peak was 7.1296% at frame 137. The eye region averaged 13.92% and the wider face region 13.49%, using the inclusive bounds below. The original and reconstruction differ in the visible fraction of the far eye, nose and jaw contour, helmet width and fabric.

## Development comparison before final fitting

Native Chrome captures of frames 66–137 were compared with the decoded original reel. Mean absolute RGB error divided by 255 was 7.243% across 72 frames. The maximum was 7.850% at frame 78. The eye region at x = 740–864 and y = 230–295 averaged 15.58% across the shot, down from 17.74%. The broader face region at x = 716–879 and y = 185–419 averaged 14.96%, down from 15.49%. These fixed windows include some visor and coif pixels. The 8% target applies here to every full-frame result. Eye and mouth shapes, the pack, shoulder fittings and individual paint chips still differ from the source. Inspect those details separately from the overall image score.

Eight views covered the directed camera, oblique portrait, side, front, opposite side, rear, low and high angles. The procedural suit extension adds a padded jacket, sleeve cuffs, a stitched chest panel, zipper, waist restraint and continuing harness webbing. The extension follows the original garment track. Low inspections at 0.85 and 1.047 rad pitch and the overhead view at −0.8 rad were checked at −0.65 rad yaw. The waist and lower arms remain outside the directed close-up. The new model is intended for the original close-up and camera inspection around the helmet.
