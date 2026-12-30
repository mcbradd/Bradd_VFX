# Ashfall · Complete suit WIP

[Scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Suit inspector](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) · [Blender source](../studies/ashfall/operator.blend) · [Animated GLB](../studies/ashfall/astronaut.glb) · [Construction plan](ashfall-operator.md) · [Indexed practice](character-posts.md)

## Review the build

[Open the helmet at frame 0](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#helmet) to inspect the profile that fills the opening shot. Drag through the crown and under the chin. Pinch to change magnification. Select **Full suit** to see the helmet on the neck or **Life support** to see the connections to the pack. Switching views preserves the current frame. The direct link starts on the profile and Reset returns to the full figure at frame 103.

The reference has a domed shield, a rising cheek guard and a red insert on a swept brow. The previous build had a flatter brow, a higher ear cartridge and a long exposed collar. The new assembly carries a separate smoked bubble, a stepped seal, a curved temple arch over a lower ear unit and nested chin hardware. The visor reflects a simplified lab wall and sky. The rear service hatch and concealed couplings are inferred. Compare the profile at 0, upward turn at 83, recoil at 192 and bow at 320. The shell still reads larger in some three-quarter views and the brow badge and hose path differ from the source.

Choose **Elbow** and **Edge loops** in the suit inspector. Compare frames 0, 21, 107 and 200 from both sides. **Mesh** shows delivery triangles. **Weights** blends bone colors according to influence. Switch to **Life support** and scrub the turn and bow to see the hose articulation. The Blender file opens at frame 107. Enable overlays and reveal the armature in the Outliner to edit the bones.

The supplied film is the only visual reference. Frame 0 guides the chipped armor, striped shoulder, ear seal, glove contacts and fan housing. Frames 107 and 275 guide the front plates, control sockets, double row of cargo and different thigh guards. The rear fittings, parallel air bottles, tread, lower guards, precise dimensions and cantilevered latch are inferred. The far palm begins lifting after frame 11 and the near hand after 15. The exact points of contact are partly occluded.

## Construction

* [Torso](../tools/ashfall/operator/torso.py) has a continuous garment under separate rigid chest panels, harness hardware, cargo, belt and pack. [Helmet](../tools/ashfall/operator/helmet.py) has a solid dark faceplate, panel returns, separate ear seals, neck bellows and breathing lines with nine helpers on each side. [Legs](../tools/ashfall/operator/legs.py) use curved compression rows, guided kneecaps, boots and individual tread blocks.
* Both arms share the [tested pattern](ashfall-arm.md). The opposite hand reverses the winding, tangent sign and source-edge flags. The finger poses differ on the latch and glass. [Performance](../tools/ashfall/operator/movement.py) solves leg reach, clavicle movement and two independent hand constraints, then carries the body through the turn, recoil and bow. Every track contains translation or rotation. No limb scale tracks are used.
* The source contains 1,228 mesh objects and 117,770 quads. 1,200 pieces have a single rigid mount. The other 28 use per-vertex ownership. The delivery mesh has 190,073 render vertices and 247,308 triangles. A single indexed draw uses the 153-joint palette. The same positions cast a shadow from the key light. A paused orbit reuses that depth map. The studio reads the source-edge flags for the loop view.
* [Surface baking](../tools/ashfall/arm/relief.py) evaluates displacement along smooth normals on matched component triangles. The two 4096² masters contain 5,683,993 body and 6,762,043 shared arm samples with zero overlapping interior samples. The local masters record triangle, height, pigment and surface properties. This is sampled relief on authored forms. A separately sculpted high-poly body and a comparison against its projected bake remain open.
* The 4096 × 2048 delivery maps hold base color, tangent-space normals and packed occlusion, roughness and metalness. They combine one body panel and one panel shared by both arms. Blender embeds lossless PNGs. The browser reads 4,430,426 bytes of geometry, 9,216,795 bytes of JPEGs and 777,063 bytes of packed motion that expand to 3,534,912 bytes. Three RGBA8 maps with mip chains occupy about 128 MiB. The 26,904,540-byte GLB is available for download and geometry fallback.

## Evidence and open issues

| Check | Observed result |
|---|---|
| [Animation audit](../tools/ashfall/operator/check_take.py) | All 361 GLB poses matched the runtime matrices within 0.000000213 per component. Maximum rigid vertex drift was 0.000166 mm. |
| [Editable source](../tools/ashfall/arm/editable.py) | Blender 5.2 evaluated all parts at 12 poses with maximum positional error below 0.0009 mm. |
| [Opening contacts](../tools/ashfall/operator/fit.py) | The closest sampled glove points start 0.61 mm from the latch and 1.10 mm from the glass. No tested vertex enters the post or intact hatch over frames 0–34. This excludes fittings and triangle interiors. Proximity does not prove pressure at each pad. |
| [Self-intersection sweep](../tools/ashfall/arm/clearance.py) | The original far thumb crossed the liner during the hold. After reducing thumb opposition, Blender found no self-intersections on either glove liner, pressure sleeve or leg, the neck bellows or either breathing hose in 361 exposures. The test excludes triangle pairs sharing vertices and contacts between separate parts. |
| Motion limits | The right elbow sleeve spans 0.168–2.437 times rest edge length at frame 21. The near glove moves up to 112.26 mm in one frame at 28. Hose edge lengths span 0.136 to 2.651 times rest length as the folds compress and extend. Review compression, the quick release, hose extension and inter-layer intersections before accepting the rig. A separate 120° knee test caused thigh and calf overlap outside this take. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,302,428 sampled camera centers. Minimum clearances were 147 mm to the padded lab and 169 mm to terrain. Loose stones and near-plane corners are outside this check. |
| Frame comparison | 361 paired 1280 × 704 frames. Mean full-scale RGB error was 11.51% overall and 11.16% in the estimated astronaut region. The previous build measured 11.82% and 11.45%. Both current metrics exceed 8%. |
| Effects | The hot cores and fracture glints first registered at 111, 331 and 181, matching the clip. All 61 exhaust tips were detected with 4.43% mean area error, 11.03% p95 and 3.41 px mean center distance. The near fingertips cleared eight frames late. The glove and settled opening masks missed the target with 68.44% and 64.76% mean disagreement. |
| Full-shot checks | The fitted projectile and wake improved from 11.41% and 17.49% to 9.66% and 13.24% RGB error. The hot-pixel region regressed from 29.03% to 29.66%, sky and smoke from 10.14% to 10.55%, and hatch from 14.90% to 15.12%. Mean structural loss was 54.61% over the full frame. No overall acceptance claim. |
| [Touch regression](../tools/ashfall/operator/review_touch.py) | The previous pitch clamp froze the model after the first vertical swipe in either direction. All twelve successive vertical drags changed the image with the new quaternion controller. Pinch, cancellation, re-entry and dragging across the stage boundary passed in Chrome touch emulation. No page scroll occurred in that environment on either build. Physical browser bounce remains unverified. |
| Workstation | A 361-frame sequential WebGL run with one-pixel readback in Chrome on the RTX 4090 had a 2.3 ms p95 and 2.9 ms maximum. This measures draw and sync cost. Physical mobile, tablet and laptop budgets remain unverified. |

## Rebuild

Prepare the [arm bake](ashfall-arm.md) first. Use a private scratch folder for the bake cache and interchange. From the Pages checkout run the following with the Python environment used for the arm.

```powershell
python tools/ashfall/operator/assembly.py $work --arm $arm --bake --editable
& $blender --background --factory-startup --python-exit-code 1 --python tools/ashfall/arm/editable.py -- $work studies/ashfall/operator.blend
& $blender --background --factory-startup --python-exit-code 1 --python tools/ashfall/arm/clearance.py -- $work
python tools/ashfall/pack_take.py
node tools/ashfall/check-take.mjs
python tools/ashfall/pack-operator.py
python tools/ashfall/pack-operator.py --check
python tools/ashfall/operator/fit.py
python tools/ashfall/operator/check_take.py
node tools/ashfall/check-wire.mjs
node tools/ashfall/orbit-clearance.mjs
python tools/ashfall/operator/review.py $site $views
python tools/ashfall/operator/review_touch.py $site $touchViews
```

The pre-rebuild rig and audit scripts remain for historical comparisons. Use the checks above for the current take. Keep the source video, pose diagnostics and raw bakes out of the public tree.
