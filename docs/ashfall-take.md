# Ashfall Â· Complete suit WIP

[Scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) Â· [Suit inspector](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) Â· [Blender source](../studies/ashfall/operator.blend) Â· [Animated GLB](../studies/ashfall/astronaut.glb) Â· [Construction plan](ashfall-operator.md) Â· [Indexed practice](character-posts.md)

## Review the build

[Open the helmet at frame 0](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#helmet) to inspect the profile that fills the opening shot. Drag through the crown and under the chin. Pinch to change magnification. Select **Full suit** to see the helmet on the neck or **Life support** to see the connections to the pack. Switching views preserves the current frame. The direct link starts on the profile and Reset returns to the full figure at frame 103.

[Inspect the armor](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#armor) at frame 103. The shoulder plates cover the outside of the deltoids. The dark pleated hood flares into the vest between two padded straps. Follow the arm openings down to the lower arch above the cargo row. Scrub to 0 and 21 to inspect the strap clearance as each shoulder rolls away from the lab.

The annotated profile and upward view guide the oval shell, projecting visor, ear cartridge, sloping jaw and overhang at the nape. With rigid fittings the shell spans 289 mm across, 317 mm high and 385 mm front to back. The dimensions and hidden closures are inferred. The interior is a dark liner. The visor reflects a simplified lab wall and sky. Compare the upward turn at 83, recoil at 192 and bow at 320.

Choose **Elbow** and **Edge loops** in the suit inspector. Compare frames 0, 21, 107 and 200 from both sides. **Mesh** shows delivery triangles. **Weights** blends bone colors according to influence. Switch to **Life support** and scrub the turn and bow to see the hose articulation. The Blender file opens at frame 107. Enable overlays and reveal the armature in the Outliner to edit the bones.

The visual references are the supplied film and the marked-up stills from it. Frame 0 guides the chipped armor, striped shoulder, ear seal, glove contacts and fan housing. Frames 107 and 275 guide the front plates, control sockets, double row of cargo and different thigh guards. The rear fittings, parallel air bottles, tread, lower guards, precise dimensions and cantilevered latch are inferred. The far palm begins lifting after frame 11 and the near hand after 15. The exact points of contact are partly occluded.

## Construction

* [Torso](../tools/ashfall/operator/torso.py) has a continuous garment under separate rigid chest panels, harness hardware, cargo, belt and pack. [Helmet](../tools/ashfall/operator/helmet.py) has a solid dark faceplate, panel returns, separate ear seals, neck bellows and breathing lines with nine helpers on each side. [Legs](../tools/ashfall/operator/legs.py) use curved compression rows, guided kneecaps, boots and individual tread blocks.
* Both arms share the [tested pattern](ashfall-arm.md). The opposite hand reverses the winding, tangent sign and source-edge flags. The finger poses differ on the latch and glass. [Performance](../tools/ashfall/operator/movement.py) solves leg reach, clavicle movement and two independent hand constraints, then carries the body through the turn, recoil and bow. Every track contains translation or rotation. No limb scale tracks are used.
* The source contains 1,263 mesh objects and 126,284 quads. 1,235 pieces have a single rigid mount. The other 28 use per-vertex ownership. The delivery mesh has 204,308 render vertices and 265,376 triangles. A single indexed draw uses the 153-joint palette. The same positions cast a shadow from the key light. A paused orbit reuses that depth map. The studio reads the source-edge flags for the loop view.
* [Surface baking](../tools/ashfall/arm/relief.py) evaluates displacement along smooth normals on matched component triangles. The two 4096Â² masters contain 5,322,668 body and 6,348,210 shared arm samples with zero overlapping interior samples. The local masters record triangle, height, pigment and surface properties. This is sampled relief on authored forms. A separately sculpted high-poly body and a comparison against its projected bake remain open.
* The 4096 Ã— 2048 delivery maps hold base color, tangent-space normals and packed occlusion, roughness and metalness. They combine one body panel and one panel shared by both arms. Blender embeds lossless PNGs. The browser reads 4,497,913 bytes of geometry, 9,190,782 bytes of JPEGs and 821,907 bytes of packed motion that expand to 3,534,912 bytes. Three RGBA8 maps with mip chains occupy about 128 MiB. The 28,097,896-byte GLB is available for download and geometry fallback.

## Evidence and open issues

| Check | Observed result |
|---|---|
| [Animation audit](../tools/ashfall/operator/check_take.py) | All 361 GLB poses matched the runtime matrices within 0.000000193 per component. Maximum rigid vertex drift was 0.000125 mm. |
| [Editable source](../tools/ashfall/arm/editable.py) | Blender 5.2 evaluated all parts at 12 poses with maximum positional error below 0.0009 mm. |
| [Opening contacts](../tools/ashfall/operator/fit.py) | The closest sampled glove points start 0.61 mm from the latch and 1.10 mm from the glass. No tested vertex enters the post or intact hatch over frames 0â€“34. This excludes fittings and triangle interiors. Proximity does not prove pressure at each pad. |
| [Self-intersection sweep](../tools/ashfall/arm/clearance.py) | Blender found no self-intersections in 1,235 rigid parts checked individually in the first pose or nine deforming pieces across all 361 poses. These include the sleeves, glove liners, legs, hood and breathing hoses. Shared vertices and contacts between separate parts are excluded. |
| Motion limits | Sampled edge lengths span 0.239 times rest length on the vest liner at 329 to 2.406 on the left glove at 15. The near glove moves up to 95.29 mm in one frame at 28. Some hidden webbing and gussets still intersect during the reach. A separate 120Â° knee test caused thigh and calf overlap outside this take. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,302,428 sampled camera centers. Minimum clearances were 147 mm to the padded lab and 169 mm to terrain. Loose stones and near-plane corners are outside this check. |
| Frame comparison | Over 361 paired 1280 × 704 frames, mean full-scale RGB error fell from 11.51% to 10.34% overall. It rose from 11.16% to 11.91% in the estimated astronaut region. The region includes some background, and the score includes pose, lighting and framing. Both scores exceed 8%. |
| Effects | The glove cleared at frame 21, hot cores first appeared at 111 and 331 and fracture glints appeared at 181. All four cues match. The settled window opening mask averaged 6.66% disagreement over 136 frames. The fingertip mask still disagrees by 48.18% on average. All 61 wake tips registered with 7.46% mean area error, 18.23% p95 and 3.32 px mean center distance. |
| Full-shot checks | RGB error measured 8.34% for the projectile, 12.76% for the wake, 7.24% for sky and smoke, 14.48% for the hatch and 25.82% for hot pixels. Mean structural loss was 51.45%. The camera moves independently of the hips after the window breaks. |
| [Touch regression](../tools/ashfall/operator/review_touch.py) | The previous pitch clamp froze the model after the first vertical swipe in either direction. All twelve successive vertical drags changed the image with the new quaternion controller. Pinch, cancellation, re-entry and dragging across the stage boundary passed in Chrome touch emulation. No page scroll occurred in that environment on either build. Physical browser bounce remains unverified. |
| Workstation | A 361-frame sequential WebGL run with one-pixel readback in Chrome on the RTX 4090 had a 3.3 ms p95 and 4.9 ms maximum. This measures draw and sync cost. Physical mobile, tablet and laptop budgets remain unverified. |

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
node tools/ashfall/check-skin.mjs
python tools/ashfall/check-mirror.py
node tools/ashfall/orbit-clearance.mjs
python tools/ashfall/operator/review.py $site $views
python tools/ashfall/operator/review_touch.py $site $touchViews
```

The pre-rebuild rig and audit scripts remain for historical comparisons. Use the checks above for the current take. Keep the source video, pose diagnostics and raw bakes out of the public tree.
