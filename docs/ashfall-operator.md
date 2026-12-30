# Ashfall | Field operator

The shot and studio use the same skinned [astronaut GLB](../studies/ashfall/astronaut.glb). The camera can move around the operator because the garment, helmet and pack have depth on all sides. The earlier image cutouts, camera-aligned suit patches and procedural body lofts belong to historical builds.

## Sculpt and surface transfer

Local cutouts from frames 0, 107 and 275 isolated the suit. The built-in image generator reconstructed front, rear and profile views using only frames 0, 107, 130, 275 and 330. The reconstructed views fill in surfaces hidden from the film camera.

Local Atelier produced a 3,448,686-triangle sculpt and a 113,496-triangle UV body in the same coordinate space. The fit script adds 17,264 triangles of modeled [helmet and ear fittings](../tools/ashfall/fittings.py) and [life-support pack](../tools/ashfall/pack.py), bringing the assembly to 130,760 triangles.

[The baker](../tools/ashfall/surface-bake.py) rasterizes UV charts at texel centers and traces rays in both directions along the interpolated body normal. It picks the nearest compatible surface within 1.2% of the longest body dimension. The sculpt has inconsistent winding, so the baker orients each sampled normal toward the body normal. It separates mirrored tangent frames and pads chart edges by 16 pixels at 2048 or 32 at 4096.

The 4096 bake matched 8,174,982 of 8,269,576 covered texels (98.86%). Inspect `coverage.png` for missed areas in gray and hits in white. The baker leaves neutral normal, cavity and relief values at misses. Relief records signed projection distance for inspection.

[The finish script](../tools/ashfall/finish.py) registers `front.png` to the rest mesh using landmarks on individual panels. It transfers fine contrast from visible, color-matched surfaces to the original UV layout. The visor, hands and rear equipment stay outside the transfer. The fit script uses `paint.png` from the bake folder as its base color when present and falls back to the UV mesh texture otherwise.

The baker supplies an OpenGL tangent-space normal map and 32-ray ambient occlusion. Cavity adjusts roughness. The shared linear texture stores occlusion in red, roughness in green and metallic in blue. The 2048 export reserves the bottom 1/32 of the atlas for eight equipment swatches. PNG and GLB coordinates start at the upper left. The normal map's green axis points toward decreasing GLB V. [Khronos glTF material conventions](https://github.com/KhronosGroup/glTF-Tutorials/blob/main/gltfTutorial/gltfTutorial_010_Materials.md)

## Fit and motion

[The fit script](../tools/ashfall/fit-operator.py) assigns weights in the sculpt frame, smoothing across coincident points so UV seams move together. It fits the body to the metre-scale rest pose and rebuilds normals and tangents. Optional [weight relaxation](../tools/ashfall/relax-skin.py) samples the performance to penalize edge stretch, compression and extreme changes in triangle area.

The 31 weighted joints follow 361 exposures at 24 fps from frame 0 through 360. The GLB uses Y up and a forward-facing positive Z axis. Eight limb joints use separate stretch leaves to keep their scale from propagating to the next joint. The [WebGL loader](../studies/ashfall/operator-buffer.js) checks the joint order. The [shot driver](../studies/ashfall/performer.js) uses the live pose palette from [rig.js](../studies/ashfall/rig.js).

## Rebuild from the private Atelier exports

Run from the repository root with Node and Python 3.12. Install NumPy, SciPy, trimesh, Pillow, numba and embreex in the bake environment. Keep the source GLBs and intermediate maps outside the site. These PowerShell commands produce a separate operator export for inspection.

```powershell
$bake = 'C:\Projects\AshEvidence\bake-env\Scripts\python.exe'
$high = 'G:\Atelier\output\ashfall_film-sculpt_00001_.glb'
$low = 'G:\Atelier\output\ashfall_film-uv_00001_.glb'
$front = 'C:\Projects\AshEvidence\flight-suit\front.png'
$maps = 'C:\Projects\AshEvidence\flight-4k'
& $bake tools/ashfall/surface-bake.py --high $high --low $low --size 4096 --samples 32 --cage .012 --output $maps
& $bake tools/ashfall/finish.py --mesh $low --reference $front --output "$maps\paint.png"
& $bake tools/ashfall/fit-operator.py $low $maps C:\Projects\AshEvidence\operator.glb
```

The fit script defaults to 2048 embedded textures. To refine the weights, supply both `--relax` with a PyTorch-enabled Python executable and `--weights` with a private `.npy` output path. Reuse that file with `--weights` alone for subsequent exports of the same mesh.

## Fitting checks

After adding `--relax $torch --weights weights.npy --training movement.npz` to the fitting command above, run the following with the same PyTorch interpreter. The first pass refines the four weights on each moving vertex. The second pass can also move the bind cage near the affected edges. Check the new positions against the sculpt and view the folds in motion.

```powershell
& $torch tools/ashfall/condition.py movement.npz weights.npy conditioned.npy
& $torch tools/ashfall/refit.py movement.npz conditioned.npy final.npz
& $bake tools/ashfall/fit-operator.py $low $maps studies/ashfall/astronaut.glb --weights final.npz
node tools/ashfall/audit-operator.mjs
```

The audit measures every pose at film cadence. It reports the worst edge stretch and area change, invalid joints, motion across UV seams, boot placement and the initial contact against the pane. Crossing an edge threshold can happen within a fold. The audit does not measure self-intersections. Inspect arm clearance, pouch deformation, hose routing and the overlap of the helmet and collar at each change of direction.

## Review

Both the 2048 stage export and the 4096 studio master pass the glTF validator with zero errors and zero warnings. The stage and web inspector share the 2048 export. The private Blender file retains the 4096 textures. The stage export has 91,638 vertices after splitting material coordinates and tangent frames.

The independent GLB audit across 361 poses found no open edges, collapsed faces, unweighted joints or moving gaps at UV seams. The closest point on each glove stayed within 3.3 mm of the pressure rim through frame 12. Worst edge ratios were 0.5003 and 1.9998 in a fold at the neck. Nine Blender samples reproduced the WebGL joint matrices with maximum element error below 0.000001.

The shot remains work in progress. At 1280 by 704, mean absolute RGB error over 361 frames was 12.00% of full scale overall and 11.01% inside the estimated astronaut region. The estimated mask includes some background. These values exceed the 8% target. Bake coverage measures contact with the source mesh, independently of similarity to the film.
