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
node tools/ashfall/solve-launch.mjs --check
node tools/ashfall/check-flight.mjs
node tools/ashfall/check-melt.mjs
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

The [flight solve](../studies/ashfall/flight-world.js) uses a fictional low-gravity setting of 2.7 m/s². Impulses at the window and ground are art-directed. Incoming flight uses quadratic drag. The two short hops after impact use gravity alone. Rolling heights are sampled from the nearby clinker. The seven hose guides follow the new head animation. The same point drives the suit highlights, ground reflection, wake and ablation. Rebuild the suit and rerun the [contact check](../tools/ashfall/check-flight.mjs) after revising the trajectory.

## Fire, smoke and molten ground

The [lava channels](../studies/ashfall/ground.js) move in world space. The vertex shader pulls troughs below the terrain used by the camera sweep. Slower crust occludes the bright folds as they travel through the bends. The raised rock banks interrupt the flow. One instanced draw carries 1,016 droplets from 32 gas pockets and 620 drifting flecks. Seed 92533 and the shot clock reproduce each burst after a seek. Moving a bend requires updating the bank placement and checking visibility from the landing shot.

The [molten impact](ashfall-impact.md) couples the wake to the flight path. The rind breaks apart at the window. Six trails of melt run down to the sill and drip onto the ground. The [plumes](../studies/ashfall/plumes.js) roll at different rates on the interior and the edges. Test the bright tip against the sky, then test the smoke against the second eruption. Keep the falling debris and the astronaut legible in both views.

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000028 maximum element error. Blender reopened the packed textures and matched all 15,466 vertices within 0.00151 mm on 11 poses. Closest glove points during the holds measured 0.295 to 0.418 mm on the left and 0.010 to 0.504 mm on the right. The 99th percentile of maximum triangle edge extension was 13.34 mm. The largest extension was 48.40 mm. Tight folds can still compress or stretch.

Across 969 subframe samples, only frame 181 touched the pane. The minimum sampled separation between the rock and the astronaut's skinned vertices on frames 150–239 was 618 mm at frame 176. The first and second ground contacts were within 0.1 mm of the sampled surface. The largest sampled error during the roll was 1.08 mm. Those checks use a sphere and local terrain triangles, excluding the changing rind, splash and deformed surface. They do not simulate fracture mechanics.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 2.1 ms median, 4.8 ms p95 and 19.0 ms maximum synchronous drawing time. These measurements exclude presentation and do not establish phone or tablet performance.

## Comparison

The [airborne ash](ashfall-air.md) adds foreground motion, and the [impact](ashfall-impact.md) leaves luminous lava where the reference has a darker opening. The lens widens to show the landing and returns to the pane by frame 237. Across 361 frames, mean RGB error fell from 8.38% in 9bff1f4 to 8.16%. The [comparison](../tools/ashfall/compare.py) still exceeds 8% in several domains.

The brightness detector in landmarks.py triggers at 165. In a second browser load with the pane locked intact (--verify-break), all frames from 165 through 180 matched the normal render exactly. The first change was at 181, with 115,276 different pixels at 1280 × 704. The next three exposures differed by 104,317, 86,312 and 75,649 pixels. Only the paired test isolates the break.

Glove release and the eruptions matched the guide at 21, 111 and 331. All 61 bright wake tips were detected across 120–180. Mean area error fell from 6.25% to 3.56% and mean centre offset fell from 62 to 23.73 pixels. The maximum offset was still 98.96 pixels at 179. Those frames informed the fit. The fingertip and settled opening masks differed by 21.77% and 17.33% respectively using 100 × (1 − intersection over union).

The overlapping masks below use the original camera. Their contents change as the lens moves. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 8.16 | 8.03 | 47.13 | 3.42 | 0.74 | 10.72 (0) |
| Astronaut | 361 | 10.83 | 10.74 | 74.47 | 6.08 | 0.30 | 13.21 (30) |
| Hatch | 361 | 10.24 | 10.05 | 60.11 | 4.10 | 0.64 | 15.20 (181) |
| Glass | 361 | 10.90 | 10.76 | 60.53 | 4.28 | 0.85 | 19.11 (192) |
| Landscape | 361 | 7.21 | 7.10 | 39.12 | 2.68 | 0.90 | 11.11 (0) |
| Crater | 361 | 9.15 | 9.09 | 47.94 | 3.01 | 2.01 | 13.30 (152) |
| Sky smoke | 361 | 6.16 | 6.06 | 22.66 | 1.60 | 0.70 | 10.44 (0) |
| Lava field | 361 | 8.67 | 8.57 | 65.20 | 4.15 | 1.20 | 11.85 (0) |
| Hot pixels | 361 | 22.59 | 24.20 | 70.05 | 6.42 | 11.88 | 33.16 (32) |
| Gloves | 35 | 9.77 | 9.70 | 58.93 | 4.90 | 0.27 | 10.72 (10) |
| Eruption | 82 | 8.80 | 8.74 | 38.77 | 3.47 | 3.10 | 10.27 (152) |
| Projectile | 102 | 12.25 | 12.12 | 63.84 | 11.43 | 2.26 | 27.81 (114) |
| Projectile context | 102 | 12.04 | 12.06 | 58.44 | 11.50 | 3.10 | 23.54 (114) |
| Wake | 84 | 11.44 | 11.39 | 46.68 | 6.96 | 4.19 | 17.34 (117) |
| Broken glass | 180 | 12.28 | 12.09 | 69.69 | 3.44 | 1.09 | 19.11 (192) |
| Hole | 180 | 9.58 | 9.38 | 58.04 | 3.84 | 0.47 | 23.99 (189) |
| Fragments | 32 | 9.84 | 9.40 | 52.79 | 5.74 | 0.45 | 11.22 (196) |
