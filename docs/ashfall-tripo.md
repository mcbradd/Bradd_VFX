# Ashfall | Tripo suit and film

[Interactive scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) Â· [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) Â· [Inspect the suit](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) Â· [Blender](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/operator.blend) Â· [Animated GLB](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/astronaut.glb)

## Character

Start with the supplied Tripo downloads. Keep both originals private. Verify both input hashes in [inputs.py](../tools/ashfall/tripo/inputs.py). The build preserves the low-poly vertex positions at scene scale, UVs and triangles. It groups the helmet indices for inspection. Only one skinned performer renders in the scene. The 1,352,998-triangle model supplies the bake.

- Project the existing UVs through a 16 mm cage and trace 24 cosine-weighted directions at 3,067,800 covered samples. Combine 44 mm occlusion and 6 mm cavity in red. Retain roughness and metalness in green and blue with a lower roughness on the dark visor. Extend the borders by eight texels. Keep both supplied 4096Â² base and tangent normal images. Recompute a tangent frame on the original UV seams.
- Separate glove and holster influences by connectivity below the armpit. Weld weight calculations across duplicated UV vertices. Anchor the pack to the chest, separate the visor from the neck, and distribute the existing hose between the moving helmet and pack using seven guides. Four extra joints share the elbow and knee rotations. Fit axilla weights across 14 movement samples, then keep at most four normalized influences per vertex.
- Retarget the established 24 Hz blocking from 7a826e7. The private reference sets the timing of the main beats. Only the joint curves survive from the earlier actor. The wrists release separately, fingers close after leaving the seal and both arms react to the strike. The helmet follows the falling debris, turns back to the hole and drops before the shoulders. The operator stays bowed as the second jet starts. The baked animation in Blender can be edited via the eight bone collections. Rebuilding overwrites those edits, so save variants separately.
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

## Fire, smoke and molten ground

The [lava channels](../studies/ashfall/ground.js) move in world space. The vertex shader pulls troughs below the terrain used by the camera sweep. Slower crust occludes the bright folds as they travel through the bends. The raised rock banks interrupt the flow. One instanced draw carries 1,016 droplets from 32 gas pockets and 620 drifting flecks. Seed 92533 and the shot clock reproduce each burst after a seek. Moving a bend requires updating the bank placement and checking visibility from the landing shot.

The [molten impact](ashfall-impact.md) couples the wake to the flight path. The rind breaks apart at the window. Six trails of melt run down to the sill and drip onto the ground. The [plumes](../studies/ashfall/plumes.js) roll at different rates on the interior and the edges. Test the bright tip against the sky, then test the smoke against the second eruption. Keep the falling debris and the astronaut legible in both views.

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000028 maximum element error. Blender reopened the packed textures and matched all 15,466 vertices within 0.00151 mm on 11 poses. Closest glove points during the holds measured 0.295 to 0.418 mm on the left and 0.010 to 0.504 mm on the right. The 99th percentile of maximum triangle edge extension was 13.34 mm. The largest extension was 48.40 mm. Tight folds can still compress or stretch.

The touch at 181 was the only pane contact in 969 trajectory samples. The intact flight sphere cleared the skinned astronaut by at least 618 mm at the sampled poses, with the closest approach at 176. After the split, bounding spheres for the ten shards were tested against the 15,466 animated vertices at each frame from 182 through 360. The smallest clearance was 192 mm at 205. These checks exclude spray and glass. The [flight check](../tools/ashfall/check-flight.mjs) also measures rigid motion and ground clearance on the actual fragment geometry.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 2.3 ms median, 4.1 ms p95 and 8.8 ms maximum synchronous drawing time. These measurements exclude presentation and do not establish phone or tablet performance.

## Comparison

The lens holds the split and follows the skid. It returns to the pane by 228, five frames earlier than in 6736d71. The guide shows an intact stone and a darker hole. Here the [impact](ashfall-impact.md) leaves cooling strands of lava as the hard core separates. A revised [river](ashfall-ground.md) carries more heat through the side channel at the start. Folded basalt catches the low light. The suit has deeper seams, a stronger grazing reflection on the visor and a sharper distinction between the fabric and hard plates. The supplied geometry, weights and performance are unchanged.

Across 361 frames the [comparison](../tools/ashfall/compare.py) gave 7.85% mean RGB error, down from 7.93%. All 17 regions improved on that measure. The eruption fell from 8.31% to 8.02% and the astronaut from 10.74% to 10.50%. The bright pixels still differ by 21.03%. The full-frame heat error rose from 0.74% to 0.76%. Regional targets remain open.

The glint detector in landmarks.py triggers at 168. With the pane held intact (`--verify-break`), renders matched normal playback exactly from 165 through 180. At 181, 115,521 pixels changed at 1280 × 704. The next three exposures differed by 98,248, 82,113 and 74,116 pixels. Only the paired test isolates the break.

Glove release and both eruptions matched the guide at 21, 111 and 331. All 61 bright wake tips were detected across 120–180. Their mean area error was 1.12%, up from 1.10%. Mean centre offset was 16.95 pixels, peaking at 86.83 pixels at 180. The same frames informed the fit. The fingertip patch fell from 22.14% to 20.70% error. The opening mask fell from 9.87% to 7.50% over frames 225–360. Its error peaked at 99.43% at 225, while the lens was rising. Both masks use 100 × (1 − intersection over union).

The overlapping masks below use the original camera. Their contents change as the lens moves. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 7.85 | 7.71 | 46.47 | 3.36 | 0.76 | 10.55 (0) |
| Astronaut | 361 | 10.50 | 10.41 | 72.97 | 5.81 | 0.30 | 13.19 (29) |
| Hatch | 361 | 9.97 | 9.75 | 59.98 | 3.99 | 0.69 | 14.54 (208) |
| Glass | 361 | 10.54 | 10.31 | 60.05 | 4.16 | 0.95 | 18.58 (225) |
| Landscape | 361 | 6.87 | 6.75 | 38.30 | 2.65 | 0.92 | 10.86 (0) |
| Crater | 361 | 8.55 | 8.49 | 47.30 | 3.04 | 1.99 | 12.83 (33) |
| Sky smoke | 361 | 5.85 | 5.75 | 22.29 | 1.64 | 0.66 | 9.38 (0) |
| Lava field | 361 | 8.19 | 8.06 | 63.26 | 3.96 | 1.24 | 11.64 (1) |
| Hot pixels | 361 | 21.03 | 22.54 | 69.01 | 6.42 | 11.45 | 31.23 (33) |
| Gloves | 35 | 9.77 | 9.69 | 59.65 | 5.01 | 0.27 | 10.65 (10) |
| Eruption | 82 | 8.02 | 7.99 | 38.37 | 3.48 | 2.82 | 9.33 (148) |
| Projectile | 102 | 10.72 | 10.19 | 61.42 | 10.58 | 1.50 | 23.20 (194) |
| Projectile context | 102 | 11.19 | 11.04 | 57.51 | 10.85 | 2.82 | 21.47 (183) |
| Wake | 84 | 9.81 | 9.72 | 46.74 | 6.92 | 3.52 | 15.96 (115) |
| Broken glass | 180 | 11.66 | 11.29 | 67.49 | 3.23 | 1.31 | 18.58 (225) |
| Hole | 180 | 8.93 | 8.62 | 55.84 | 3.34 | 0.45 | 22.69 (225) |
| Fragments | 32 | 9.56 | 9.15 | 52.54 | 5.91 | 0.49 | 10.95 (202) |
