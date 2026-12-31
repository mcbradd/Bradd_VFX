# Ashfall | Tripo suit and film

[Interactive scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) Â· [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) Â· [Inspect the suit](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) Â· [Blender](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/operator.blend) Â· [Animated GLB](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/astronaut.glb)

## Character

Start with the supplied Tripo downloads. Keep both originals private. Verify both input hashes in [inputs.py](../tools/ashfall/tripo/inputs.py). The build preserves the low-poly vertex positions at scene scale, UVs and triangles. It groups the helmet indices for inspection. Only one skinned performer renders in the scene. The 1,352,998-triangle model supplies the bake.

- Project the existing UVs through a 16 mm cage and trace 24 cosine-weighted directions at 3,067,800 covered samples. Combine 44 mm occlusion and 6 mm cavity in red. Retain roughness and metalness in green and blue with a lower roughness on the dark visor. Extend the borders by eight texels. Keep both supplied 4096Â² base and tangent normal images. Recompute a tangent frame on the original UV seams.
- Separate glove and holster influences by connectivity below the armpit. Weld weight calculations across duplicated UV vertices. Anchor the pack to the chest, separate the visor from the neck, and distribute the existing hose between the moving helmet and pack using seven guides. Four extra joints share the elbow and knee rotations. Fit axilla weights across 14 movement samples, then keep at most four normalized influences per vertex.
- Retarget the established 24 Hz blocking from 7a826e7. The private reference sets the timing of the main beats. Only the joint curves survive from the earlier actor. The raised hand rolls off the pane before the bracing hand peels off the lip. At the first audio attack the helmet tucks, turns over the shoulder and follows the fireball. Both arms react to the strike. The helmet follows the falling debris, turns back to the hole and drops before the shoulders. The operator stays bowed as the second jet starts. The baked animation in Blender can be edited via the eight bone collections. Rebuilding overwrites those edits, so save variants separately.
- The gallery and inspector share one pose stream. The GPU can use the indexed weight table on devices with a large enough uniform block. Smaller blocks use direct attributes. The 76 matrices take 4,864 bytes per frame. The crease view shows dihedral changes above about 20 degrees on the supplied triangles.

## Rebuild

Use Node 24.16.0 for the shared flight path and Python 3.12.13, NumPy 2.5.5, SciPy 1.18.1, Pillow 13.0.0, Numba 0.68.1 and embreex 4.4.0.post1 for the actor. Run from the Pages repository root with private inputs outside this tree. The intermediate ORM JPEG and blocking archive are independent checkpoints. Regenerate blocking only with the original commit available. The current archive already contains it.

```powershell
python tools/ashfall/tripo/transfer.py $low $high $orm
python tools/ashfall/tripo/build.py $low $orm
python tools/ashfall/tripo/validate.py $low
python tools/ashfall/pack-operator.py
python tools/ashfall/pack_take.py
python tools/ashfall/ash/bake.py
node tools/ashfall/ash/weather.mjs
node tools/ashfall/ash/pack.mjs
node tools/ashfall/ash/check.mjs
blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/ashfall/tripo/editable.py
python tools/ashfall/pack-operator.py --check
node tools/ashfall/check-take.mjs
node tools/ashfall/check-gaze.mjs
node tools/ashfall/check-skin.mjs
node tools/ashfall/check-wire.mjs
node tools/ashfall/solve-launch.mjs --check
node tools/ashfall/seat-spall.mjs
node tools/ashfall/check-flight.mjs
node tools/ashfall/seat-runoff.mjs --check
node tools/ashfall/check-melt.mjs
node tools/ashfall/orbit-clearance.mjs
python tools/pack-gallery.py
python tools/pack-gallery.py --check
```

Use Blender 5.2.0 LTS. The editable scene contains the animated astronaut. The habitat, lens, effects and lights run in WebGL. With the checked-out site served at `$site`, use the existing Chrome, Playwright, OpenCV and FFmpeg environment. Pass directories outside the repository for both captures. Use the original AAC stream as delivered.

```powershell
python tools/ashfall/capture.py $native --site $site --views --profile --verify-break --verify-shell
python tools/ashfall/preview.py $native
python tools/ashfall/compare.py $native --reference $frames --depth $depth -o $report
python tools/ashfall/landmarks.py $frames $native
python tools/ashfall/capture.py $film --site $site --double
ffmpeg -framerate 24 -start_number 0 -i "$film/%03d.png" -i $reference -map 0:v:0 -map 1:a:0 -map_metadata -1 -vf "scale=1920:1056:flags=lanczos:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -threads 10 -preset medium -crf 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -c:a copy studies/ashfall/ashfall.mp4
```

### Checking the editable animation

Run the saved-file comparison separately to check an existing Blender export without overwriting it. The optional final path defaults to the published operator file.

~~~powershell
blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/ashfall/tripo/editable.py -- --verify-only
~~~

For each frame the check evaluates Blender’s deformed mesh, computes the GLB skin independently and compares corresponding world positions. Reject a missing image, a different source hash, nonfinite distances or a peak difference of 0.05 mm or more. This tests export parity. Inspect the shoulder, hose sockets and helmet clearance separately in motion. Rebuild the local ash field whenever the head moves. Its pressure boundary follows the head matrix.

The [home tile](../tools/ashfall/preview.py) uses all 96 exposures from 103 through 198. Its canvas follows its own video callback. Check the pause control, panel close, reduced motion and reopen with [home.py](../tools/ashfall/home.py). The other preview tiles share the existing sheet.

## Camera and performance

The reference is an AI-generated timing guide. Keep the window rigid and let the lens follow the action. The old keyed rock changed radius from 232 to 163 mm. At the break its nominal surface was 38 mm short of the glass and its projected contact was 152 mm from the fracture centre in the pane plane. These are measurements of the previous implementation. The source film has no reliable depth or physical scale.

| Frames at 24 fps | Action | Constraint |
|---|---|---|
| 0–21 | Press the insert home, peel the hands off in sequence | Fit fingers against the moving seal with the original arm lengths. |
| 22–110 | Step back to admire the repair | Keep boots planted between steps and leave room for the vent. |
| 111–180 | Flinch, turn and track | Use a constant 163 mm collision radius. The mantle, spray and smoke expand separately. |
| 181 | The glass fails | Place the centre one radius along the pane normal from the tear. Emit shards from the glazing and hold the sightline through contact. |
| 182–235 | Splatter and double take | Hold the break through 188. Widen to include the boots, window and skidding debris. |
| 236–288 | Return to the ruined repair | The lens rises with the visor while the arms drop. |
| 289–360 | Resignation and second eruption | Lead with the head. Hold the bow through ignition at 331. |

The [flight solve](../studies/ashfall/flight-world.js) uses a fictional low-gravity setting of 2.7 m/s². Incoming flight uses quadratic drag. The hot layer stays on the window as ten basalt fragments ricochet. Each follows gravity to its first contact and skids to rest. The largest fragment drives the nearby light and the compact wake after separation. Seven hose guides span the moving helmet and pack. See the [impact notes](ashfall-impact.md) for contact heights and timing.

### Following the fireball

The first audio attack is at frame 111 (4.625 s). Tuck the chin for three frames and let a smaller shrug follow. The target starts almost directly behind the astronaut. Limit the helmet to an over-the-shoulder turn. Share a small part of the rotation down the spine and raise the chest briefly as the rock crosses overhead. Unwind the yaw smoothly through the zenith. Sample the same 3D flight used by the renderer, solving twice for the moving eye offset. Return to the damage inspection by 193.

[Check the exported matrices](../tools/ashfall/check-gaze.mjs) with an optional previous take.bin. Compared with 782c205, all 13 lower-body transforms including hips, knees and boots match exactly across 361 frames. The rest of the rig matches through 110 and from 193. From the estimated eye, the helmet axis is 51° off the stone at 127, 34° at 150, 30° at 166, 7.1° at 176 and 1.3° at 181. The early turn suggests the rest of the gaze behind opaque glass. There are no visible eye controls. Inspect the breathing line over the pack and the compressed collar from both shoulders. For a fixed view of the stance and a side view of the turn, play frames 96–198 at yaw 0.56 and 1.62 radians, pitch 0.03. Compare 110, 113, 127, 166, 176 and 181. Check the shoulder light and reflected glow in motion.

### Seating the gloves

The supplied hands have different jobs. The left glove braces the raised lip. The right glove presses the recessed outer pane. In [performance.py](../tools/ashfall/tripo/performance.py) keep the native segment lengths. Place the wrist in the local seal basis U, Y and N before the elbow solve, and use separate roll and opposition curves. BRACE and PRESS give flexion and finger spread in degrees. Apply spread only at the knuckles. The thumb has its own opposition and flexion. Fade the correction by frame 29.

Check the nearest skinned vertex against the triangulated glazing and raised seal on every held exposure. Measure withdrawal along the same surface normal. The gap must grow on all five exposures after each release. In this take the right glove moved from 0.37 mm at 11 to 110.10 mm at 16, and the left from 0.40 mm at 16 to 121.51 mm at 21. Watch frames 8, 16 and 19 in the film and at an oblique angle. Check for a thumb cutting through the palm, a gap opening under the planted fingers or one glove crossing the other.

The closest vertex check cannot prove continuous contact or detect every intersection between fingers. The image-space test includes the background behind the fingertips. Use the wider glove comparison alongside it. Rebuild the GLB, weight table, Blender file, packed take and near wind field after editing the curves.

## Fire, smoke and molten ground

The [lava channels](../studies/ashfall/ground.js) move in world space. The vertex shader pulls troughs below the terrain used by the camera sweep. The current stretches around slow clinker. The crust splits over low mounds and closes again downstream. Dark rafts collect along the edges. Raised folds carry broken reflections of the sky, while the open seams expose the moving melt. The raised rock banks interrupt the flow. One instanced draw carries 1,016 droplets from 32 gas pockets and 620 drifting flecks. Seed 92533 and the shot clock reproduce each burst after a seek. Moving a bend requires updating the bank placement and checking visibility from the landing shot.

The [molten impact](ashfall-impact.md) couples the wake to the flight path. The rind breaks apart at the window. One heavy lobe clears the sill first. A smaller one sticks longer and cools faster. The [plumes](../studies/ashfall/plumes.js) roll at different rates on the interior and the edges. Test the bright tip against the sky, then test the smoke against the second eruption. Keep the falling debris and the astronaut legible in both views. The second fountain opens into a wider fan for its first pressure pulse. Compare the width of the incandescent base and its reflected light on the helmet as the astronaut bows.

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000027 maximum element error. Blender reopened the packed textures and matched all 15,466 vertices within 0.00241 mm on all 361 poses. The peak occurred at frame 88. Closest glove points during the holds measured 0.395 to 0.517 mm on the left and 0.367 to 0.675 mm on the right. The 99th percentile of maximum triangle edge extension was 15.68 mm. The largest extension was 48.26 mm. Tight folds can still compress or stretch.

The touch at 181 was the only pane contact in 969 trajectory samples. The intact flight sphere cleared the skinned astronaut by at least 654 mm at the sampled poses, with the closest approach at 176. The [GLB validation](../tools/ashfall/tripo/validate.py) tested bounding spheres for the ten shards against the 15,466 animated vertices at each frame from 181 through 360. The smallest clearance was 229 mm at 205. These checks exclude spray and glass. The [flight check](../tools/ashfall/check-flight.mjs) also measures rigid motion and ground clearance on the actual fragment geometry.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 3.7 ms median, 6.0 ms p95 and 9.9 ms maximum synchronous drawing time during the full capture. These measurements exclude presentation and do not establish phone or tablet performance.

## Camera registration

Render a native colour take and a second, sparse depth pass from the same revision. Use a separate empty directory for the depth pass. The [capture tool](../tools/ashfall/capture.py) reads the real depth attachment before heat distortion, packing positive camera Z in millimetres into red and green, up to 65.535 m. Opaque surfaces supply the depth. Reflections, smoke, transparent particles and disocclusions can mislead a fit.

~~~powershell
python tools/ashfall/capture.py $take --site $site
python tools/ashfall/capture.py $depth --site $site --lens-depth --frames 0 38 79 95 181 232 360
python tools/ashfall/lens_fit.py $reference $take $depth
python tools/ashfall/lens_fit.py $take $take $depth
~~~

The [solver](../tools/ashfall/lens_fit.py) estimates small corrections using luminance gradients at three blur scales. It uses the 1280 × 704 projection and the pivot in [stage space](../studies/ashfall/stage-space.js). Update the derivatives and depth conversion if the lens changes. The last command should return exactly zero translations and rotations. It did so on all 13 sample frames in the control run.

Use the estimates to guide a few continuous keys. Convert the millimetres and milliradians to metres and radians, with positive Y down. Leave the character, lab and effects on one clock. Render all frames again, inspect the overlay, run the camera sweep and check the glass strike both ways. The reference and depth passes stay offline. No image warp runs in the player.

## West flank vent

The [caldera](../studies/ashfall/caldera.js) and [hot gas](../studies/ashfall/plumes.js) share the fissure position in the lab. Follow the opening from the close view through the retreat. Keep the gas attached to the incandescent stone and let the pressure fall as the view widens. The volume adds one bounded draw with 16 samples or nine for coarse pointers. Check grazing views because the entry face has a depth test but the march can still include gas behind the slope.

## Installation and light

The [visor movement](../tools/ashfall/tripo/performance.py) raises the chin during contact and again as the operator pulls back to inspect his work. It returns to the existing animation by frame 104. The supplied mesh, UV layout and textures are retained. Two independent builds from the local low-poly file and the same ORM image produced identical GLB and animation bytes.

At the close angle, check the amber line on the near carriage against the narrow edge of the laminate. The reflection on the [metal](../studies/ashfall/habitat.js) follows the eye direction around the upright. The rolled far bevel and the gasket have separate responses. The liner stays darker when the cut is exposed. A wider return made a second bright border.

The [basalt](../studies/ashfall/ground.js) catches grazing light along its raised contours. Heat falls off across the dark facets with distance from the molten bed. The western saddle and suspended ash start in low orange light which fades during the withdrawal. Inspect both banks in orbit. Raising the intensity of the entire bed widened the flow and obscured the darker plates.

## Comparison

The [storm pass](ashfall-air.md#powder-visibility-and-charge) gives the volcano a history of older flow fronts and repeated cuts. Wind shelters trap powder behind rock and machine details. These changes deliberately depart from the guide. Compared with 6249dcf, mean full-frame RGB error moved from 9.38% to 9.24%, structural loss from 52.22% to 51.87% and motion error from 3.96% to 3.97%. The original 8% target remains unmet.

The camera sweep tests the new elevation profile. The glass broke at 181. Paired intact and normal renders matched through 165–180. The first four affected frames differed by 77,541, 78,486, 77,750 and 78,087 pixels at 1280 × 704. The two-frame glint test now detects the flash at 181. See the [impact measurements](ashfall-impact.md#measuring-the-approach).

Glove release and both eruptions matched the guide at 21, 111 and 331. All 61 bright wake tips were detected across 120–180. Mean area error was 7.20%. Mean centre offset was 5.30 pixels. The mean offset relative to the projected stone diameter was 6.07%.

The fingertip patch averaged 18.55% mask disagreement, down from 19.87% in 6249dcf. The timing of the glove release is unchanged. The opening averaged 14.93% from 225 through 360, down from 21.63% in 6249dcf. The worst case was 97.71% at 240. The lens holds the floor while the guide returns to the window. Both masks use 100 × (1 − intersection over union).

The overlapping masks below use the original camera. Their contents change as the lens moves. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 9.24 | 9.08 | 51.87 | 3.97 | 0.82 | 13.00 (234) |
| Astronaut | 361 | 11.09 | 11.01 | 75.33 | 6.54 | 0.27 | 13.52 (27) |
| Hatch | 361 | 10.88 | 10.73 | 64.24 | 4.72 | 0.60 | 17.60 (183) |
| Glass | 361 | 11.50 | 11.43 | 65.02 | 4.83 | 0.72 | 19.87 (239) |
| Landscape | 361 | 8.57 | 8.40 | 44.35 | 3.18 | 1.05 | 12.58 (235) |
| Crater | 361 | 9.77 | 9.54 | 51.82 | 3.46 | 2.18 | 14.61 (195) |
| Sky smoke | 361 | 7.92 | 7.81 | 29.88 | 2.20 | 0.94 | 15.03 (65) |
| Lava field | 361 | 9.12 | 8.93 | 66.48 | 4.60 | 1.26 | 12.51 (1) |
| Hot pixels | 361 | 25.59 | 27.06 | 72.75 | 6.97 | 13.97 | 44.64 (201) |
| Gloves | 35 | 10.62 | 10.55 | 62.78 | 5.53 | 0.27 | 11.49 (0) |
| Eruption | 82 | 8.79 | 8.58 | 38.99 | 3.38 | 3.03 | 10.46 (156) |
| Projectile | 102 | 10.88 | 10.34 | 62.28 | 10.22 | 1.01 | 21.17 (182) |
| Projectile context | 102 | 11.15 | 10.99 | 57.29 | 9.86 | 2.20 | 22.39 (182) |
| Wake | 84 | 9.68 | 9.42 | 48.94 | 6.61 | 3.25 | 16.67 (115) |
| Broken glass | 180 | 12.74 | 12.68 | 72.15 | 4.01 | 0.88 | 19.87 (239) |
| Hole | 180 | 10.04 | 9.98 | 60.21 | 3.95 | 0.08 | 21.71 (241) |
| Fragments | 32 | 10.09 | 9.90 | 57.05 | 6.09 | 0.19 | 11.28 (204) |
