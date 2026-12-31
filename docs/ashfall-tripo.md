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
python tools/ashfall/capture.py $native --site $site --views --profile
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

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000028 maximum element error. Blender reopened the packed textures and matched all 15,466 vertices within 0.00151 mm on 11 poses. Closest glove points during the holds measured 0.295 to 0.418 mm on the left and 0.010 to 0.504 mm on the right. The 99th percentile of maximum triangle edge extension was 13.34 mm. The largest extension was 48.40 mm. Tight folds can still compress or stretch.

Across 969 subframe samples, only frame 181 touched the pane. The minimum sampled separation between the rock and the astronaut's skinned vertices on frames 150–239 was 529 mm. The first and second ground contacts were within 0.1 mm of the sampled surface. The largest sampled error during the roll was 1.08 mm. Those checks use a sphere and local terrain triangles, excluding the small displacement on the rock shader. They do not simulate fracture mechanics.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 1.5 ms median, 3.4 ms p95 and 6.6 ms maximum synchronous drawing time. These measurements exclude presentation and do not establish phone or tablet performance.

## Comparison

Use the [legacy image metrics](../tools/ashfall/compare.py) as diagnostics. Retaining spatial continuity and revealing the landing increases full-frame RGB error from 8.17% to 8.40%. The earlier 8% target across all domains remains unmet. Fixed image regions include different content during the wider camera move. The glove mask loss fell from 36.39% to 24.45%. The settled opening mask loss rose to 17.15%. The tip test found 58 of 61 frames and measured 76.82% mean area error on those detections.

The fixed brightness probe flagged a glint at 165. In a separate render with the fracture clock clamped at −1 for frames 181 onward, every pixel was identical on 165–180. At 181 the renders differed in 119,318 pixels. Both eruptions and the hand release were detected on 111, 331 and 21 respectively.

The overlapping masks below come from the original camera. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 8.40 | 8.29 | 47.18 | 3.49 | 0.82 | 11.01 (203) |
| Astronaut | 361 | 11.40 | 11.34 | 76.01 | 6.65 | 0.43 | 13.64 (29) |
| Hatch | 361 | 10.25 | 10.07 | 60.05 | 4.14 | 0.57 | 15.98 (208) |
| Glass | 361 | 10.77 | 10.66 | 59.49 | 4.24 | 0.68 | 18.53 (239) |
| Landscape | 361 | 7.44 | 7.35 | 38.83 | 2.67 | 1.01 | 10.68 (0) |
| Crater | 361 | 9.13 | 9.06 | 49.05 | 3.01 | 2.18 | 12.32 (206) |
| Sky smoke | 361 | 6.36 | 6.25 | 20.40 | 1.35 | 0.82 | 9.28 (0) |
| Lava field | 361 | 9.01 | 8.96 | 67.19 | 4.50 | 1.33 | 12.64 (193) |
| Hot pixels | 361 | 22.42 | 24.01 | 69.14 | 6.55 | 11.76 | 32.74 (35) |
| Gloves | 35 | 9.84 | 9.76 | 59.73 | 5.07 | 0.29 | 10.70 (10) |
| Eruption | 82 | 8.98 | 8.93 | 39.12 | 3.42 | 3.34 | 10.06 (149) |
| Projectile | 102 | 11.45 | 10.76 | 58.66 | 10.06 | 0.97 | 26.38 (122) |
| Projectile context | 102 | 12.42 | 12.36 | 54.81 | 10.14 | 2.69 | 25.11 (114) |
| Wake | 84 | 12.31 | 12.35 | 51.96 | 7.78 | 4.49 | 19.64 (114) |
| Broken glass | 180 | 11.96 | 11.82 | 67.65 | 3.43 | 0.75 | 18.53 (239) |
| Hole | 180 | 9.43 | 9.31 | 57.25 | 3.67 | 0.03 | 22.20 (239) |
| Fragments | 32 | 10.39 | 10.18 | 55.68 | 5.70 | 0.20 | 11.90 (196) |
