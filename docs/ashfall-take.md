# Ashfall · Complete suit WIP

[Scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Suit inspector](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) · [Blender source](../studies/ashfall/operator.blend) · [Animated GLB](../studies/ashfall/astronaut.glb) · [Construction plan](ashfall-operator.md) · [Indexed practice](character-posts.md)

## Review the build

Choose **Elbow** and **Edge loops** in the suit inspector. Compare frames 0, 21, 107 and 200 from both sides. **Mesh** shows delivery triangles. **Weights** blends bone colors according to influence. Switch to **Life support** and scrub the turn and bow to see the hose articulation. The Blender file opens at frame 107. Enable overlays and reveal the armature in the Outliner to edit the bones.

The supplied film is the only visual reference. Frame 0 guides the chipped armor, striped shoulder, ear seal, glove contacts and fan housing. Frames 107 and 275 guide the front plates, control sockets, double row of cargo and different thigh guards. The rear fittings, parallel air bottles, tread, lower guards, precise dimensions and cantilevered latch are inferred. The far palm begins lifting after frame 11 and the near hand after 15. The exact points of contact are partly occluded.

## Construction

* [Torso](../tools/ashfall/operator/torso.py) has a continuous garment under separate rigid chest panels, harness hardware, cargo, belt and pack. [Helmet](../tools/ashfall/operator/helmet.py) has a solid dark faceplate, panel returns, separate ear seals, neck bellows and breathing lines with nine helpers on each side. [Legs](../tools/ashfall/operator/legs.py) use curved compression rows, guided kneecaps, boots and individual tread blocks.
* Both arms share the [tested pattern](ashfall-arm.md). The opposite hand reverses the winding, tangent sign and source-edge flags. The finger poses differ on the latch and glass. [Performance](../tools/ashfall/operator/movement.py) solves leg reach, clavicle movement and two independent hand constraints, then carries the body through the turn, recoil and bow. Every track contains translation or rotation. No limb scale tracks are used.
* The source contains 1,166 mesh objects and 100,176 quads. 1,138 pieces have a single rigid mount. The other 28 use per-vertex ownership. The delivery mesh has 165,687 render vertices and 211,288 triangles. A single indexed draw uses the 153-joint palette. The same positions cast a shadow from the key light. A paused orbit reuses that depth map. The studio reads the source-edge flags for the loop view.
* [Surface baking](../tools/ashfall/arm/relief.py) evaluates displacement along smooth normals on matched component triangles. The two 4096² masters contain 5,994,330 body and 6,762,043 shared arm samples with zero overlapping interior samples. The local masters record triangle, height, pigment and surface properties. This is sampled relief on authored forms. A separately sculpted high-poly body and a comparison against its projected bake remain open.
* The 4096 × 2048 delivery maps hold base color, tangent-space normals and packed occlusion, roughness and metalness. They combine one body panel and one panel shared by both arms. Blender embeds lossless PNGs. The browser reads 4,783,237 bytes of geometry, 9,265,505 bytes of JPEGs and 3,534,912 bytes of motion before HTTP compression. Three RGBA8 maps with mip chains occupy about 128 MiB. The 24,806,300-byte GLB is available for download and geometry fallback.

## Evidence and open issues

| Check | Observed result |
|---|---|
| [Animation audit](../tools/ashfall/operator/check_take.py) | All 361 GLB poses matched the runtime matrices within 0.000000213 per component. Maximum rigid vertex drift was 0.000125 mm. |
| [Editable source](../tools/ashfall/arm/editable.py) | Blender 5.2 evaluated all parts at 12 poses with maximum positional error below 0.0009 mm. |
| [Opening contacts](../tools/ashfall/operator/fit.py) | The closest sampled glove points start 0.61 mm from the latch and 1.10 mm from the glass. No tested vertex enters the post or intact hatch over frames 0–34. This excludes fittings and triangle interiors. Proximity does not prove pressure at each pad. |
| [Self-intersection sweep](../tools/ashfall/arm/clearance.py) | The original far thumb crossed the liner during the hold. After reducing thumb opposition, Blender found no self-intersections on either glove liner, pressure sleeve or leg, the neck bellows or either breathing hose in 361 exposures. The test excludes triangle pairs sharing vertices and contacts between separate parts. |
| Motion limits | The right elbow sleeve spans 0.168–2.437 times rest edge length at frame 21. The near glove moves up to 112.26 mm in one frame at 28. Review compression, the quick release, hose extension and inter-layer intersections before accepting the rig. A separate 120° knee test caused thigh and calf overlap outside this take. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,302,428 sampled camera centers. Minimum clearances were 147 mm to the padded lab and 155 mm to terrain. Loose stones and near-plane corners are outside this check. |
| Frame comparison | 361 paired 1280 × 704 frames. Mean full-scale RGB error was 11.82% overall and 11.45% in the estimated astronaut region. The earlier build measured 12.00% and 11.01%. Both current metrics exceed 8%. |
| Effects | The first visible core was one frame late. The fracture flash and second ignition met the reference frames 181 and 331. The fingertip detector did not register a clear frame. The wake, settled hole and fragment masks still differ. |
| Workstation | A 361-frame sequential WebGL run with one-pixel readback in Chrome on the RTX 4090 had a 2.6 ms p95 and 6.9 ms maximum. This measures draw and sync cost. Physical mobile, tablet and laptop budgets remain unverified. |

## Rebuild

Prepare the [arm bake](ashfall-arm.md) first. Use a private scratch folder for the bake cache and interchange. From the Pages checkout run the following with the Python environment used for the arm.

```powershell
python tools/ashfall/operator/assembly.py $work --arm $arm --bake --editable
& $blender --background --factory-startup --python-exit-code 1 --python tools/ashfall/arm/editable.py -- $work studies/ashfall/operator.blend
& $blender --background --factory-startup --python-exit-code 1 --python tools/ashfall/arm/clearance.py -- $work
python tools/ashfall/pack-operator.py
python tools/ashfall/pack-operator.py --check
python tools/ashfall/operator/fit.py
python tools/ashfall/operator/check_take.py
node tools/ashfall/check-wire.mjs
node tools/ashfall/orbit-clearance.mjs
python tools/ashfall/operator/review.py $site $views
```

The pre-rebuild rig and audit scripts remain for historical comparisons. Use the checks above for the current take. Keep the source video, pose diagnostics and raw bakes out of the public tree.
