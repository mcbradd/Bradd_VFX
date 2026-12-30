# Ashfall • Near arm study

[Inspect the arm](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/arm.html) · [Blender source](../studies/ashfall/arm.blend) · [Runtime GLB](../studies/ashfall/arm.glb) · [Character plan](ashfall-operator.md)

This is an isolated movement test. Frame 0 of the supplied film guided the segmented shoulder, red markings, tapered bracer, cuff and finger guards. Rear fasteners, panel returns, thumb clearance, physical dimensions and the shape of the contact fixture are inferred. The [complete operator](ashfall-take.md) now uses this sleeve pattern on both sides with a separate performance. The new shoulder cap covers the outer deltoid. Its diagonal side cuts expose the ribbed sleeve. Compare the dark upper-arm tension band with the separate light forearm plates.

## Inspect the construction

* Choose **Sleeve only** and **Edge loops**. Compare frame 54 at rest with 72, 90 and 106 at 45°, 90° and 120° of flexion. The 120° button jumps directly to the deepest bend. Use **Triangles** at the same pose to see the actual delivery diagonals. **Weights** mixes the colors assigned to the influencing joints.
* Orbit behind the arm, switch to **Rigid parts** and compare frames 130 and 148. These combine 90° of flexion with opposite 65° forearm twists. Use **Glove only** to inspect the thumb saddle and the connected finger webs.
* Choose **Jamb test**. A stationary orange cylinder represents the grip. Step through frames 15–22 and watch the fingers open before the arm moves away. The rest of the cycle exercises the rig beyond the filmed motion.
* Drag to orbit, use the wheel or pinch to zoom and Shift-drag to pan. Reset restores the original pose, lighting, camera and surface. Open the Blender file to access each part. Reveal the rig in the Outliner and enable viewport overlays to inspect its bones.

## Construction and measurements

The source has 318 mesh objects with 29,538 quads and 2,100 triangles. The pressure sleeve has 40 vertices per ring and 4,680 quads. The connected glove liner has 2,224 quads. Eleven pieces have per-vertex weights. Each of the other 307 has a single rigid owner. The [assembly code](../tools/ashfall/arm/model.py) generates fixed-length motion. Paired joint transforms distribute the inside and outside of the elbow along different arcs. The elbow cup rides the angle bisector. Four helpers distribute twist through the forearm. Each digit has three articulated joints.

The [exporter](../tools/ashfall/arm/export_arm.py) batches compatible parts into one skinned primitive with 47 joints, 48,520 render vertices and 61,176 triangles. Its part table preserves the source names, materials, vertex and index ranges and rigid ownership. Per-triangle edge flags suppress only the additional diagonals in the cage view.

The [surface bake](../tools/ashfall/arm/relief.py) evaluates a 4096² relief field on the matched parts. Each covered sample stores a triangle ID and signed height along the smooth normal. The local master contains 6,316,387 such samples with zero overlapping interior samples. This represents detailed surface displacement on the authored forms. It has no separately sculpted full-body high mesh. The 2048² color, tangent normal and packed occlusion, roughness and metalness maps ship as JPEGs inside the GLB. The Blender source embeds lossless PNGs.

| Test | Measured result | Scope |
|---|---|---|
| Source versus decoded animation | Maximum position difference below 0.0001 mm | Every exported vertex in 201 sampled frames at 24 fps |
| Blender evaluation | Maximum difference below 0.0005 mm | 12 sampled poses |
| Rigid shape preservation | Maximum local vertex drift below 0.0001 mm | Rotation and translation removed independently of scale |
| Sleeve twist | Largest projected ring area decrease 1.993% | Frames 130 and 148 relative to 90 |
| Grip | Six fixed pad samples within 0.994–1.849 mm of the cylinder with no sliding | Static hold at 0–15. The unloaded heel is 13.03 mm away. These samples measure proximity. |
| Clearance | No intersections found in the tested pairs | Sleeve and glove liner self-intersection, selected armor against sleeve and selected guard pieces against cup, at 201 poses. The finite cylinder check samples glove vertices. |

See the [full performance checks](ashfall-take.md) for the fitted hatch, separate glove poses, pack, legs, animated hoses and device limits. This isolated proof does not establish whole-scene similarity.

## Reproduce the test

Run from the Pages repository. Use a local Python environment with NumPy, SciPy, Pillow, Numba, embreex and xatlas 0.0.11. Use Blender 5.2 in background mode and installed Chrome with Python Playwright for the browser check. Keep temporary files outside the site. The split cache is a trusted local build artifact. Use only a cache created in this build.

~~~powershell
$work = Join-Path $env:TEMP 'AshfallArm'
$tool = 'tools/ashfall/arm'
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
python "$tool/export_arm.py" $work "$work/arm.glb"
& $blender --background --factory-startup --python-exit-code 1 --python "$tool/clearance.py" -- $work
python "$tool/verify.py" --work $work --glb "$work/arm.glb"
python "$tool/export_arm.py" $work "$work/arm.glb" --finish --bake
python "$tool/verify.py" --work $work --glb "$work/arm.glb"
& $blender --background --factory-startup --python-exit-code 1 --python "$tool/editable.py" -- $work "$work/arm.blend"
~~~

The unwrap can vary in chart placement. Keep the GLB, split cache, baked maps and Blender source from the same run. Serve the reviewed files from their paths under `studies/ashfall/`. Run `python tools/ashfall/arm/review.py http://127.0.0.1:8266/ "$work/local"` against that checkout, then use the Pages root URL and a fresh capture directory for the live review.
