# Ashfall | Tripo suit and film

[Interactive scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) · [Inspect the suit](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) · [Blender](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/operator.blend) · [Animated GLB](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/astronaut.glb)

## Character

Start with the supplied Tripo downloads. Keep both originals private. Verify both input hashes in [inputs.py](../tools/ashfall/tripo/inputs.py). The build preserves the low-poly vertex positions at scene scale, UVs and triangles. It groups the helmet indices for inspection. Only one skinned performer renders in the scene. The 1,352,998-triangle model supplies the bake.

- Project the existing UVs through a 16 mm cage and trace 24 cosine-weighted directions at 3,067,800 covered samples. Combine 44 mm occlusion and 6 mm cavity in red. Retain roughness and metalness in green and blue with a lower roughness on the dark visor. Extend the borders by eight texels. Keep both supplied 4096² base and tangent normal images. Recompute a tangent frame on the original UV seams.
- Separate glove and holster influences by connectivity below the armpit. Weld weight calculations across duplicated UV vertices. Anchor the pack to the chest, separate the visor from the neck, and distribute the existing hose between the moving helmet and pack using seven guides. Four extra joints share the elbow and knee rotations. Fit axilla weights across 14 movement samples, then keep at most four normalized influences per vertex.
- Retarget the established 24 Hz blocking from 7a826e7. The private reference drives the timing. Only the joint curves survive from the earlier actor. The wrists release separately, fingers close after leaving the seal and both arms react to the strike. The head follows the rock and then drops as the second jet starts. The baked animation in Blender can be edited via the eight bone collections. Rebuilding overwrites those edits, so save variants separately.
- The gallery and inspector share one pose stream. The GPU can use the indexed weight table on devices with a large enough uniform block. Smaller blocks use direct attributes. The 76 matrices take 4,864 bytes per frame. The crease view shows dihedral changes above about 20 degrees on the supplied triangles.

## Rebuild

Use Python 3.12.13, NumPy 2.5.5, SciPy 1.18.1, Pillow 13.0.0, Numba 0.68.1 and embreex 4.4.0.post1 for the actor. Run from the Pages repository root with private inputs outside this tree. The intermediate ORM JPEG and blocking archive are independent checkpoints. Regenerate blocking only with the original commit available. The current archive already contains it.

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

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000028 maximum element error. Blender reopened the packed textures and matched all 15,466 vertex positions within 0.00151 mm on 11 poses. Across the hold, the closest left glove point measured −0.16 to +0.77 mm from the seal and the right measured +1.19 to +1.27 mm. The 99th percentile of maximum triangle edge extension was 13.05 mm. The largest extension was 50.69 mm on the inside of the raised sleeve. Compression and local stretch remain possible in tight folds.

The two eruption cores appear on frames 111 and 331. The gloves clear on frame 21. Fracture glints start at 181. All four detections match the reference frame. Mean settled opening mask loss was 6.34%. All 61 wake tips were detected with 5.41% mean bright area error and a 2.19 px mean centroid distance. The worst area error was 19.01% on frame 177. The glove silhouette test fails at 36.39% mean mask loss for the replacement mesh. The director accepts a different character silhouette.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. On an RTX 4090 at 1280 × 704 in Chrome 159, synchronous render time was 1.5 ms median and 2.8 ms p95, with one 49.8 ms outlier during concurrent work. Desktop viewport emulation cannot establish phone or tablet GPU performance.

## Comparison

The earlier 8% target is still unmet. This table uses all applicable native frames against the private clip, with overlapping reference masks. Values are percentages of full scale. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. The last column identifies the frame with maximum RGB error. See [comparison code](../tools/ashfall/compare.py) and [intermediate effects review](ashfall-tripo-effects.md). The brightest pixels and the positions of fine lava branches differ substantially. Lighting, fragments and smoke silhouettes also diverge.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 8.17 | 8.08 | 45.98 | 3.13 | 0.91 | 11.17 (26) |
| Astronaut | 361 | 11.41 | 11.43 | 76.02 | 6.00 | 0.49 | 14.55 (29) |
| Hatch | 361 | 9.72 | 9.55 | 58.89 | 3.82 | 0.61 | 14.48 (181) |
| Glass | 361 | 9.79 | 9.63 | 58.18 | 3.88 | 0.73 | 16.02 (165) |
| Landscape | 361 | 7.27 | 7.19 | 37.49 | 2.32 | 1.13 | 10.87 (18) |
| Crater | 361 | 8.76 | 8.64 | 46.97 | 2.60 | 2.12 | 11.84 (12) |
| Sky smoke | 361 | 6.38 | 6.28 | 19.40 | 1.20 | 1.08 | 9.32 (14) |
| Lava field | 361 | 8.66 | 8.64 | 66.39 | 3.86 | 1.37 | 12.21 (12) |
| Hot pixels | 361 | 19.90 | 21.44 | 67.66 | 6.06 | 11.52 | 31.46 (39) |
| Gloves | 35 | 10.00 | 9.91 | 59.96 | 5.12 | 0.32 | 11.33 (0) |
| Eruption | 82 | 9.94 | 9.89 | 39.83 | 3.36 | 4.77 | 11.69 (124) |
| Projectile | 102 | 7.86 | 6.68 | 55.06 | 8.54 | 1.38 | 12.24 (181) |
| Projectile context | 102 | 8.13 | 7.58 | 48.37 | 7.64 | 1.83 | 14.49 (183) |
| Wake | 84 | 9.68 | 9.60 | 44.71 | 5.77 | 3.65 | 18.16 (113) |
| Broken glass | 180 | 9.18 | 8.98 | 61.71 | 2.22 | 0.83 | 13.19 (182) |
| Hole | 180 | 7.02 | 6.88 | 49.54 | 2.15 | 0.05 | 14.00 (183) |
| Fragments | 32 | 7.46 | 7.31 | 46.64 | 4.15 | 0.22 | 8.11 (191) |
