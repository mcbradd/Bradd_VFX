# Ashfall | Tripo suit and film

[Interactive scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) Â· [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) Â· [Inspect the suit](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) Â· [Blender](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/operator.blend) Â· [Animated GLB](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/astronaut.glb)

## Character

Start with the supplied Tripo downloads. Keep both originals private. Verify both input hashes in [inputs.py](../tools/ashfall/tripo/inputs.py). The build preserves the low-poly vertex positions at scene scale, UVs and triangles. It groups the helmet indices for inspection. Only one skinned performer renders in the scene. The 1,352,998-triangle model supplies the bake.

- Project the existing UVs through a 16 mm cage and trace 24 cosine-weighted directions at 3,067,800 covered samples. Combine 44 mm occlusion and 6 mm cavity in red. Retain roughness and metalness in green and blue with a lower roughness on the dark visor. Extend the borders by eight texels. Keep both supplied 4096Â² base and tangent normal images. Recompute a tangent frame on the original UV seams.
- Separate glove and holster influences by connectivity below the armpit. Weld weight calculations across duplicated UV vertices. Anchor the pack to the chest, separate the visor from the neck, and distribute the existing hose between the moving helmet and pack using seven guides. Four extra joints share the elbow and knee rotations. Fit axilla weights across 14 movement samples, then keep at most four normalized influences per vertex.
- Retarget the established 24 Hz blocking from 7a826e7. The private reference sets the timing of the main beats. Only the joint curves survive from the earlier actor. The wrists release separately, fingers close after leaving the seal and both arms react to the strike. The helmet follows the rebound, turns back to the hole and drops before the shoulders. The operator stays bowed as the second jet starts. The baked animation in Blender can be edited via the eight bone collections. Rebuilding overwrites those edits, so save variants separately.
- The gallery and inspector share one pose stream. The GPU can use the indexed weight table on devices with a large enough uniform block. Smaller blocks use direct attributes. The 76 matrices take 4,864 bytes per frame. The crease view shows dihedral changes above about 20 degrees on the supplied triangles.

## Rebuild

Use Node 24.16.0 for the shared flight path and Python 3.12.13, NumPy 2.5.5, SciPy 1.18.1, Pillow 13.0.0, Numba 0.68.1 and embreex 4.4.0.post1 for the actor. Run from the Pages repository root with private inputs outside this tree. The intermediate ORM JPEG and blocking archive are independent checkpoints. Regenerate blocking only with the original commit available. The current archive already contains it.

```powershell
python tools/ashfall/tripo/transfer.py $low $high $orm
python tools/ashfall/tripo/build.py $low $orm
python tools/ashfall/tripo/validate.py $low
python tools/ashfall/pack-operator.py
python tools/ashfall/pack_take.py
blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/ashfall/tripo/editable.py
python tools/ashfall/pack-operator.py --check
node tools/ashfall/check-take.mjs
node tools/ashfall/check-skin.mjs
node tools/ashfall/check-wire.mjs
node tools/ashfall/check-flight.mjs
node tools/ashfall/orbit-clearance.mjs
python tools/pack-gallery.py
python tools/pack-gallery.py --check
```

Use Blender 5.2.0 LTS. The editable scene contains the animated astronaut. The habitat, lens, effects and lights run in WebGL. With the checked-out site served at `$site`, use the existing Chrome, Playwright, OpenCV and FFmpeg environment. Pass directories outside the repository for both captures. Use the original AAC stream as delivered.

```powershell
python tools/ashfall/capture.py $native --site $site --views --profile --verify-break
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
| 182–221 | Rebound and double take | Widen to hold the feet, broken window and landing together. Shed hot chips at 203 and 213. Follow the rock with a two-frame lag. |
| 222–288 | Return to the ruined repair | The lens rises with the visor while the arms drop. |
| 289–360 | Resignation and second eruption | Lead with the head. Hold the bow through ignition at 331. |

The [flight solve](../studies/ashfall/flight-world.js) uses a fictional low-gravity setting of 2.7 m/s². Impulses at the window and ground are art-directed. Between contacts the centre follows constant acceleration. Rolling heights are sampled from the nearby clinker. The seven hose guides follow the new head animation. The same point drives the suit highlights, ground reflection, wake and ablation. Rebuild the suit and rerun the [contact check](../tools/ashfall/check-flight.mjs) after revising the trajectory.

## Fire, smoke and molten ground

The [lava channels](../studies/ashfall/ground.js) move in world space. The vertex shader pulls troughs below the terrain used by the camera sweep. Slower crust occludes the bright folds as they travel through the bends. The raised rock banks interrupt the flow. One instanced draw carries 1,016 droplets from 32 gas pockets and 620 drifting flecks. Seed 92533 and the shot clock reproduce each burst after a seek. Moving a bend requires updating the bank placement and checking visibility from the landing shot.

The [wake](../studies/ashfall/meteor.js) follows the flight tangent and the surface of the rock. Its hot mantle fades at contact. The [plumes](../studies/ashfall/plumes.js) roll at different rates on the interior and the edges. Test the bright tip against the sky, then test the smoke against the second eruption. Keep the falling debris and the astronaut legible in both views.

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000028 maximum element error. Blender reopened the packed textures and matched all 15,466 vertices within 0.00151 mm on 11 poses. Closest glove points during the holds measured 0.295 to 0.418 mm on the left and 0.010 to 0.504 mm on the right. The 99th percentile of maximum triangle edge extension was 13.34 mm. The largest extension was 48.40 mm. Tight folds can still compress or stretch.

Across 969 subframe samples, only frame 181 touched the pane. The minimum sampled separation between the rock and the astronaut's skinned vertices on frames 150–239 was 529 mm. The first and second ground contacts were within 0.1 mm of the sampled surface. The largest sampled error during the roll was 1.08 mm. Those checks use a sphere and local terrain triangles, excluding the small displacement on the rock shader. They do not simulate fracture mechanics.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 1.5 ms median, 3.7 ms p95 and 5.0 ms maximum synchronous drawing time. These measurements exclude presentation and do not establish phone or tablet performance.

## Comparison

Use the [image metrics](../tools/ashfall/compare.py) as diagnostics. The wider landing shot keeps the rock, feet and window visible together. Fixed image regions contain different objects during this move. The previous version with this camera (a8f4634) scored 8.40% mean RGB error across 361 frames. This pass measured 8.32%. Lava field RGB error fell from 9.01% to 8.88% while its structural loss rose from 67.19% to 67.50%. The earlier wake test detected 58 of 61 tips with 76.82% mean area error.

The brightness detector in `landmarks.py` triggers at 165 on a reflection. The optional `--verify-break` test holds the glazing intact in a second browser load. At 1280 × 704 the two renders were identical at 165–180. At 181 the renders differed by 119,318 pixels. Each of the next three frames differed by over 72,000 pixels. This isolates the visible break from highlights on the intact window.

The glove release and eruptions matched the reference timing at 21, 111 and 331. All 61 bright wake tips were detected at 120–180, with a mean area error of 3.76% and a mean centre offset of 62 pixels. The trajectory preserves the contact point even where it diverges from the guide. The fingertip and settled opening masks differed by 24.45% and 17.15% respectively using 100 × (1 − intersection over union). The all-domain 8% target remains open.

The overlapping masks below come from the original camera. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 8.32 | 8.19 | 47.15 | 3.44 | 0.81 | 10.89 (202) |
| Astronaut | 361 | 11.39 | 11.30 | 76.08 | 6.57 | 0.44 | 13.72 (29) |
| Hatch | 361 | 10.25 | 10.07 | 60.05 | 4.14 | 0.57 | 15.97 (208) |
| Glass | 361 | 10.77 | 10.66 | 59.49 | 4.24 | 0.68 | 18.53 (239) |
| Landscape | 361 | 7.34 | 7.22 | 38.81 | 2.60 | 1.00 | 10.77 (0) |
| Crater | 361 | 9.06 | 8.99 | 48.92 | 3.00 | 2.18 | 12.27 (144) |
| Sky smoke | 361 | 6.26 | 6.15 | 20.19 | 1.34 | 0.78 | 9.28 (0) |
| Lava field | 361 | 8.88 | 8.74 | 67.50 | 4.32 | 1.37 | 12.40 (193) |
| Hot pixels | 361 | 22.09 | 23.72 | 68.77 | 6.29 | 11.75 | 32.26 (32) |
| Gloves | 35 | 9.83 | 9.75 | 59.73 | 5.07 | 0.29 | 10.70 (10) |
| Eruption | 82 | 8.77 | 8.75 | 38.72 | 3.40 | 3.27 | 10.08 (149) |
| Projectile | 102 | 11.33 | 10.75 | 58.62 | 10.00 | 1.14 | 26.37 (122) |
| Projectile context | 102 | 12.30 | 12.25 | 54.59 | 10.05 | 2.72 | 22.15 (114) |
| Wake | 84 | 12.11 | 12.16 | 51.55 | 7.56 | 4.50 | 18.49 (114) |
| Broken glass | 180 | 11.96 | 11.82 | 67.65 | 3.43 | 0.75 | 18.53 (239) |
| Hole | 180 | 9.43 | 9.31 | 57.25 | 3.67 | 0.03 | 22.20 (239) |
| Fragments | 32 | 10.35 | 10.15 | 55.61 | 5.67 | 0.20 | 11.86 (196) |
