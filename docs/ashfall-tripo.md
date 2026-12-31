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
python tools/ashfall/ash/bake.py
node tools/ashfall/ash/weather.mjs
node tools/ashfall/ash/pack.mjs
node tools/ashfall/ash/check.mjs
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

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 1.7 ms median, 4.0 ms p95 and 7.9 ms maximum synchronous drawing time. These measurements exclude presentation and do not establish phone or tablet performance.

## Comparison

The new [airborne ash](ashfall-air.md) adds foreground movement and extinction beyond what the timing guide shows. The [metrics](../tools/ashfall/compare.py) use the same fixed regions throughout. The wider landing shot keeps the rock, feet and window visible together. These regions include different objects as the camera moves. Across 361 frames, mean RGB error rose from 8.32% in 7922f7f to 8.38%. The all-domain 8% target remains open.

The brightness detector in `landmarks.py` triggers on a glint at 165. A second browser load with the pane locked intact (`--verify-break`) produced identical images at 165–180. At 181, the first 118,983 pixels differed at 1280 × 704. The next three exposures differed by 112,747, 80,721 and 71,937 pixels respectively. Keep both tests, since only the paired render isolates the fracture.

The glove release and eruptions matched the guide at 21, 111 and 331. All 61 bright wake tips were detected at 120–180. Mean area error was 6.25% with a mean centre offset of 62 pixels. The trajectory preserves the contact point even where it diverges from the guide. The fingertip and settled opening masks differed by 21.96% and 17.46% respectively using 100 × (1 − intersection over union).

The overlapping masks below come from the original camera. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 8.38 | 8.25 | 47.67 | 3.45 | 0.74 | 10.56 (0) |
| Astronaut | 361 | 11.00 | 10.91 | 74.54 | 6.10 | 0.29 | 13.17 (29) |
| Hatch | 361 | 10.10 | 9.93 | 59.84 | 4.15 | 0.57 | 14.76 (202) |
| Glass | 361 | 10.52 | 10.41 | 59.04 | 4.24 | 0.69 | 18.31 (239) |
| Landscape | 361 | 7.51 | 7.40 | 39.81 | 2.69 | 0.92 | 10.64 (0) |
| Crater | 361 | 9.21 | 9.16 | 48.62 | 3.08 | 2.08 | 12.07 (144) |
| Sky smoke | 361 | 6.51 | 6.39 | 23.07 | 1.62 | 0.75 | 8.79 (0) |
| Lava field | 361 | 9.16 | 9.07 | 66.32 | 4.13 | 1.19 | 12.60 (0) |
| Hot pixels | 361 | 21.28 | 22.86 | 69.25 | 6.37 | 11.83 | 31.32 (32) |
| Gloves | 35 | 9.62 | 9.54 | 58.48 | 4.89 | 0.28 | 10.66 (10) |
| Eruption | 82 | 9.02 | 8.98 | 40.05 | 3.54 | 3.26 | 9.93 (149) |
| Projectile | 102 | 12.65 | 12.62 | 61.77 | 9.86 | 1.55 | 28.58 (122) |
| Projectile context | 102 | 12.20 | 12.33 | 55.71 | 9.98 | 2.78 | 21.95 (114) |
| Wake | 84 | 11.83 | 11.83 | 51.83 | 7.42 | 4.40 | 17.98 (113) |
| Broken glass | 180 | 11.57 | 11.44 | 66.80 | 3.41 | 0.77 | 18.31 (239) |
| Hole | 180 | 9.26 | 9.16 | 57.21 | 3.63 | 0.03 | 22.20 (239) |
| Fragments | 32 | 9.52 | 9.30 | 52.60 | 5.34 | 0.19 | 10.47 (191) |
