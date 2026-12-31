# Ashfall | Tripo suit and film

[Interactive scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) Â· [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) Â· [Inspect the suit](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) Â· [Blender](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/operator.blend) Â· [Animated GLB](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/astronaut.glb)

## Character

Start with the supplied Tripo downloads. Keep both originals private. Verify both input hashes in [inputs.py](../tools/ashfall/tripo/inputs.py). The build preserves the low-poly vertex positions at scene scale, UVs and triangles. It groups the helmet indices for inspection. Only one skinned performer renders in the scene. The 1,352,998-triangle model supplies the bake.

- Project the existing UVs through a 16 mm cage and trace 24 cosine-weighted directions at 3,067,800 covered samples. Combine 44 mm occlusion and 6 mm cavity in red. Retain roughness and metalness in green and blue with a lower roughness on the dark visor. Extend the borders by eight texels. Keep both supplied 4096Â² base and tangent normal images. Recompute a tangent frame on the original UV seams.
- Separate glove and holster influences by connectivity below the armpit. Weld weight calculations across duplicated UV vertices. Anchor the pack to the chest, separate the visor from the neck, and distribute the existing hose between the moving helmet and pack using seven guides. Four extra joints share the elbow and knee rotations. Fit axilla weights across 14 movement samples, then keep at most four normalized influences per vertex.
- Retarget the established 24 Hz blocking from 7a826e7. The private reference sets the timing of the main beats. Only the joint curves survive from the earlier actor. The raised hand rolls off the pane before the bracing hand peels off the lip. Both arms react to the strike. The helmet follows the falling debris, turns back to the hole and drops before the shoulders. The operator stays bowed as the second jet starts. The baked animation in Blender can be edited via the eight bone collections. Rebuilding overwrites those edits, so save variants separately.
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
node tools/ashfall/check-skin.mjs
node tools/ashfall/check-wire.mjs
node tools/ashfall/solve-launch.mjs --check
node tools/ashfall/seat-spall.mjs
node tools/ashfall/check-flight.mjs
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

## Camera and performance

The reference is an AI-generated timing guide. Keep the window rigid and let the lens follow the action. The old keyed rock changed radius from 232 to 163 mm. At the break its nominal surface was 38 mm short of the glass and its projected contact was 152 mm from the fracture centre in the pane plane. These are measurements of the previous implementation. The source film has no reliable depth or physical scale.

| Frames at 24 fps | Action | Constraint |
|---|---|---|
| 0–21 | Press the insert home, peel the hands off in sequence | Fit fingers against the moving seal with the original arm lengths. |
| 22–110 | Step back to admire the repair | Keep boots planted between steps and leave room for the vent. |
| 111–180 | Launch and approach | Use a constant 163 mm collision radius. The mantle, spray and smoke expand separately. |
| 181 | The glass fails | Place the centre one radius along the pane normal from the tear. Emit shards from the glazing and let the helmet lag the hit. |
| 182–221 | Splatter and double take | Hold the break through 188. Widen to include the boots, window and skidding debris. |
| 222–288 | Return to the ruined repair | The lens rises with the visor while the arms drop. |
| 289–360 | Resignation and second eruption | Lead with the head. Hold the bow through ignition at 331. |

The [flight solve](../studies/ashfall/flight-world.js) uses a fictional low-gravity setting of 2.7 m/s². Incoming flight uses quadratic drag. The hot layer stays on the window as ten basalt fragments ricochet. Each follows gravity to its first contact and skids to rest. The largest fragment drives the nearby light and the compact wake after separation. The head and seven hose guides retain the original performance. See the [impact notes](ashfall-impact.md) for contact heights and timing.

### Seating the gloves

The supplied hands have different jobs. The left glove braces the raised lip. The right glove presses the recessed outer pane. In [performance.py](../tools/ashfall/tripo/performance.py) keep the native segment lengths. Place the wrist in the local seal basis U, Y and N before the elbow solve, and use separate roll and opposition curves. BRACE and PRESS give flexion and finger spread in degrees. Apply spread only at the knuckles. The thumb has its own opposition and flexion. Fade the correction by frame 29.

Check the nearest skinned vertex against the triangulated glazing and raised seal on every held exposure. Measure withdrawal along the same surface normal. The gap must grow on all five exposures after each release. In this take the right glove moved from 0.37 mm at 11 to 110.10 mm at 16, and the left from 0.40 mm at 16 to 121.51 mm at 21. Watch frames 8, 16 and 19 in the film and at an oblique angle. Check for a thumb cutting through the palm, a gap opening under the planted fingers or one glove crossing the other.

The closest vertex check cannot prove continuous contact or detect every intersection between fingers. The image-space test includes the background behind the fingertips. Use the wider glove comparison alongside it. Rebuild the GLB, weight table, Blender file, packed take and near wind field after editing the curves.

## Fire, smoke and molten ground

The [lava channels](../studies/ashfall/ground.js) move in world space. The vertex shader pulls troughs below the terrain used by the camera sweep. Slower crust occludes the bright folds as they travel through the bends. The raised rock banks interrupt the flow. One instanced draw carries 1,016 droplets from 32 gas pockets and 620 drifting flecks. Seed 92533 and the shot clock reproduce each burst after a seek. Moving a bend requires updating the bank placement and checking visibility from the landing shot.

The [molten impact](ashfall-impact.md) couples the wake to the flight path. The rind breaks apart at the window. Six trails of melt run down to the sill and drip onto the ground. The [plumes](../studies/ashfall/plumes.js) roll at different rates on the interior and the edges. Test the bright tip against the sky, then test the smoke against the second eruption. Keep the falling debris and the astronaut legible in both views.

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000027 maximum element error. Blender reopened the packed textures and matched all 15,466 vertices within 0.00151 mm on 11 poses. Closest glove points during the holds measured 0.395 to 0.517 mm on the left and 0.367 to 0.675 mm on the right. The 99th percentile of maximum triangle edge extension was 13.62 mm. The largest extension was 48.26 mm. Tight folds can still compress or stretch.

The touch at 181 was the only pane contact in 969 trajectory samples. The intact flight sphere cleared the skinned astronaut by at least 618 mm at the sampled poses, with the closest approach at 176. The [GLB validation](../tools/ashfall/tripo/validate.py) tested bounding spheres for the ten shards against the 15,466 animated vertices at each frame from 181 through 360. The smallest clearance was 229 mm at 205. These checks exclude spray and glass. The [flight check](../tools/ashfall/check-flight.mjs) also measures rigid motion and ground clearance on the actual fragment geometry.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 3.1 ms median, 5.4 ms p95 and 18.0 ms maximum synchronous drawing time during the full capture. These measurements exclude presentation and do not establish phone or tablet performance.

## Comparison

The [impact](ashfall-impact.md) keeps the molten film attached while small angular pieces ricochet. The fractured rim catches light on the crushed layers. Older smoke rises in narrower, uneven rolls. The suit uses a softer reflection from the window on the gloves and a narrow warm return on the raised cuff. The camera, impact trajectory and audio are unchanged from 698de4f.

Across 361 exposures the [comparison](../tools/ashfall/compare.py) gave 7.81% mean RGB error, down from 7.82%. The wake improved from 9.80% to 9.64%, broken glass from 11.74% to 11.66% and the eruption from 7.999% to 7.980%. Lava went from 8.078% to 8.080%. The brightest pixels still differ by 20.80%. Regional targets remain open.

The detector and the paired intact-pane render both put the fracture at 181. Holding the glass intact produced identical images from 165 through 180. The next four exposures changed 107,967, 104,597, 87,227 and 77,002 pixels at 1280 × 704.

Glove release and both eruptions matched the guide at 21, 111 and 331. All 61 bright wake tips were detected across 120–180. Mean area error rose from 1.12% to 1.15%. Mean centre offset was 17.35 pixels, peaking at 86.83 pixels at 180. The same frames informed the fit.

The near fingertip patch fell from 20.66% to 16.67% mean error. The worst frame was 19 at 22.38%, down from 41.55%. This still fails the landmark check. The opening mask averaged 7.42% over frames 225–360, peaking at 99.45% at 225 while the lens was rising. Both masks use 100 × (1 − intersection over union).

The overlapping masks below use the original camera. Their contents change as the lens moves. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 7.81 | 7.67 | 46.41 | 3.32 | 0.75 | 10.52 (14) |
| Astronaut | 361 | 10.50 | 10.39 | 73.00 | 5.78 | 0.28 | 13.23 (29) |
| Hatch | 361 | 9.96 | 9.73 | 59.86 | 3.93 | 0.69 | 14.76 (183) |
| Glass | 361 | 10.48 | 10.25 | 59.73 | 4.05 | 0.96 | 18.78 (194) |
| Landscape | 361 | 6.81 | 6.70 | 38.27 | 2.61 | 0.91 | 10.84 (0) |
| Crater | 361 | 8.52 | 8.47 | 47.26 | 3.03 | 1.98 | 12.83 (33) |
| Sky smoke | 361 | 5.83 | 5.73 | 22.18 | 1.62 | 0.65 | 9.38 (0) |
| Lava field | 361 | 8.08 | 7.95 | 63.41 | 3.91 | 1.23 | 11.55 (0) |
| Hot pixels | 361 | 20.80 | 22.30 | 68.86 | 6.29 | 11.47 | 31.19 (33) |
| Gloves | 35 | 9.92 | 9.82 | 59.51 | 5.09 | 0.27 | 10.77 (14) |
| Eruption | 82 | 7.98 | 7.95 | 38.23 | 3.46 | 2.78 | 9.22 (156) |
| Projectile | 102 | 10.79 | 10.32 | 61.22 | 10.56 | 1.56 | 26.20 (183) |
| Projectile context | 102 | 11.26 | 11.15 | 57.43 | 10.75 | 2.92 | 23.94 (183) |
| Wake | 84 | 9.64 | 9.57 | 46.14 | 6.72 | 3.46 | 15.96 (115) |
| Broken glass | 180 | 11.66 | 11.30 | 67.59 | 3.23 | 1.38 | 18.78 (194) |
| Hole | 180 | 8.98 | 8.67 | 56.27 | 3.32 | 0.52 | 23.62 (194) |
| Fragments | 32 | 9.34 | 9.02 | 51.91 | 5.60 | 0.40 | 11.09 (203) |
