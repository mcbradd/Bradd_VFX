# Ashfall · Complete suit WIP

[Scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Suit inspector](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) · [Blender source](../studies/ashfall/operator.blend) · [Animated GLB](../studies/ashfall/astronaut.glb) · [Construction plan](ashfall-operator.md) · [Indexed practice](character-posts.md)

## Review the build

[Open the helmet at frame 0](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#helmet) to inspect the profile that fills the opening shot. Drag through the crown and under the chin. Pinch to change magnification. Select **Full suit** to see the helmet on the neck or **Life support** to see the connections to the pack. Switching views preserves the current frame. The direct link starts on the profile and Reset returns to the full figure at frame 103.

[Inspect the armor](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#armor) at frame 103. Each cap has a narrower front cheek and a steeper lower diagonal. The crown, pivot and outer tip retain their original dimensions. The gusset stays visible below it. The shoulder webbing narrows as it meets the upper breastplate. The lower arch extends 11 mm farther down at the sides. The pouch row sits 13 mm lower. The dark pleated hood flares into the vest between two padded straps. Follow the arm openings down to the lower arch above the cargo row. Scrub to 0 and 21 to inspect the strap clearance as each shoulder rolls away from the lab.

The annotated profile and upward view guide the oval shell, projecting visor, ear cartridge, sloping jaw and overhang at the nape. With rigid fittings the shell spans 289 mm across, 317 mm high and 385 mm front to back. The dimensions and hidden closures are inferred. The interior is a dark liner. The visor reflects a simplified lab wall and sky. Compare the upward turn at 83, recoil at 192 and bow at 320.

Choose **Elbow** and **Edge loops** in the suit inspector. Compare frames 0, 21, 107 and 200 from both sides. **Mesh** shows delivery triangles. **Weights** blends bone colors according to influence. Switch to **Life support** and scrub the turn and bow to see the hose articulation. The Blender file opens at frame 107. Enable overlays and reveal the armature in the Outliner to edit the bones.

The visual references are the supplied film and the marked-up stills from it. Frame 0 guides the chipped armor, striped shoulder, ear seal, glove contacts and fan housing. Frames 107 and 275 guide the front plates, control sockets, double row of cargo and different thigh guards. The rear fittings, parallel air bottles, tread, lower guards and precise dimensions are inferred. The operator presses the window home over an estimated 6 mm from frames 1 to 10. The far hand begins lifting after frame 11 and the near hand after 16. The exact points of contact are partly occluded.

## Construction

* [Torso](../tools/ashfall/operator/torso.py) has a continuous garment under separate rigid chest panels, harness hardware, cargo, belt and pack. [Helmet](../tools/ashfall/operator/helmet.py) has a solid dark faceplate, panel returns, separate ear seals, neck bellows and breathing lines with nine helpers on each side. [Legs](../tools/ashfall/operator/legs.py) use curved compression rows, guided kneecaps, boots and individual tread blocks.
* Both arms share the [tested pattern](ashfall-arm.md). The opposite hand reverses the winding, tangent sign and source-edge flags. The finger poses differ on the fixed seal and moving glass. [Performance](../tools/ashfall/operator/movement.py) solves leg reach, clavicle movement and two independent hand constraints, then carries the body through the turn, recoil and bow. Every track contains translation or rotation. No limb scale tracks are used.
* The source contains 1,268 mesh objects and 127,556 quads. 1,240 pieces have a single rigid mount. The other 28 use per-vertex ownership. The delivery mesh has 205,600 render vertices and 267,932 triangles. A single indexed draw uses the 153-joint palette. The same positions cast a shadow from the key light. A paused orbit reuses that depth map. The studio reads the source-edge flags for the loop view.
* [Surface baking](../tools/ashfall/arm/relief.py) evaluates displacement along smooth normals on matched component triangles. The two 4096² masters contain 5,299,137 body and 6,364,683 shared arm samples with zero overlapping interior samples. The local masters record triangle, height, pigment and surface properties. This is sampled relief on authored forms. A separately sculpted high-poly body and a comparison against its projected bake remain open.
* The 4096 × 2048 delivery maps hold base color, tangent-space normals and packed occlusion, roughness and metalness. They combine one body panel and one panel shared by both arms. Blender embeds lossless PNGs. The browser reads 3,798,390 bytes of geometry, 9,218,012 bytes of JPEGs and 903,731 bytes of packed motion that expand to 3,534,912 bytes. Three RGBA8 maps with mip chains occupy about 128 MiB. The 28,247,376-byte GLB is available for download and geometry fallback.

## Evidence and open issues

| Check | Observed result |
|---|---|
| [Animation audit](../tools/ashfall/operator/check_take.py) | All 361 GLB poses matched the runtime matrices within 0.000000264 per component. Maximum rigid vertex drift was 0.000133 mm. |
| [Editable source](../tools/ashfall/arm/editable.py) | Blender 5.2 evaluated all parts at 12 poses with maximum positional error below 0.0016 mm. |
| [Opening contacts](../tools/ashfall/operator/fit.py) | The four near pads stay 1.30 mm from the seal through frame 16. The four far pads stay 1.19–1.44 mm from the pane through frame 11. The nearest far liner vertex starts 0.80 mm away. The far central palm pad sits 7.63 mm off the glass. No tested glove vertex enters the selected window surfaces over frames 0–34. This test excludes triangle interiors and does not measure pressure. |
| [Self-intersection sweep](../tools/ashfall/arm/clearance.py) | Blender found no self-intersections in 1,240 rigid parts checked individually in the first pose or nine deforming pieces across all 361 poses. These include the sleeves, glove liners, legs, hood and breathing hoses. Shared vertices are excluded from the self-intersection test. |
| Moving interfaces | Blender tested 548 pairs across 361 poses. The chest returns cleared the main pockets. These cleared the hip bags, and the front shoulder pieces cleared the sampled harness, hoses and sleeves. The test excludes other pairs, such as fasteners inserted into a mounting tile. |
| Motion limits | Sampled edge lengths span 0.184 times rest length on the left hose at 158 to 2.354 on the right sleeve at 22. A point on the far little finger moves 114.2 mm in one frame at 26. Some hidden webbing and gussets still intersect during the reach. A separate 120° knee test caused thigh and calf overlap outside this take. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,317,229 sampled camera centers. Minimum clearances were 147 mm to the padded lab, 193 mm to the pressure ridge bounds and 212 mm to terrain. Loose stones and near-plane corners are outside this check. |
| Frame comparison | Over 361 paired 1280 × 704 frames, mean RGB error relative to full scale fell from 8.60% to 7.98%. Mean luma error measured 7.81%. The astronaut region still exceeds 8%. It includes some background, and the score includes pose, lighting and framing. |
| Effects | The glove cleared at frame 21, hot cores first appeared at 111 and 331 and fracture glints appeared at 181. All four cues match. The settled opening mask averaged 7.40% disagreement over 136 frames. The near fingertip mask averaged 30.79% over 20 frames, peaking at 60.36% on frame 19. All 61 wake tips registered with 4.02% mean area error, 9.58% p95 and 1.74 px mean center distance. |
| Full-shot checks | Mean structural loss measured 44.26%. Glove RGB error fell to 9.43%, glass to 9.37% and the eruption region to 8.47%. Hot pixels worsened from 21.29% to 21.60%. Bright streaks along the lava channels remain displaced during the pullback. Neither gesture timing nor overall color establishes a match across all domains. |
| [Touch regression](../tools/ashfall/operator/review_touch.py) | The previous pitch clamp froze the model after the first vertical swipe in either direction. All twelve successive vertical drags changed the image with the new quaternion controller. Pinch, cancellation, re-entry and dragging across the stage boundary passed in Chrome touch emulation. No page scroll occurred in that environment on either build. Physical browser bounce remains unverified. |
| Workstation | Chrome on one RTX 4090 rendered all 361 frames with a one-pixel readback. The desktop profile took 3.6 ms p95 and 21.2 ms maximum. The coarse pointer profile took 3.1 ms p95 and 4.7 ms maximum, with mean RGB error of 7.98%. These measure draw and sync cost. Physical mobile, tablet and laptop budgets remain unverified. |

## Regional comparison

The previous column uses the captured installation take from 9cab1f8. The current pass updates the light on the same rig, the glove reflection, the sill and the volcanic landscape. The current results cover all 361 frame pairs at 24 fps. Each row uses the active exposures of its own reference mask. Regions overlap. Numbers are percentages, rounded to two decimals. [RGB error](../tools/ashfall/compare.py) measures mean absolute color difference relative to full scale. Structural loss uses 100 times one minus luma SSIM. [Timing and shape tests](../tools/ashfall/landmarks.py) run separately. The shot remains above the 8% target across several domains.

| Reference region | Previous RGB error | Current RGB error | Current structural loss |
|---|---:|---:|---:|
| Full | 8.60 | 7.98 | 44.26 |
| Astronaut | 11.07 | 10.00 | 70.59 |
| Hatch | 10.29 | 9.47 | 57.28 |
| Glass | 10.59 | 9.37 | 55.64 |
| Landscape | 7.68 | 7.18 | 36.21 |
| Crater | 9.94 | 8.65 | 45.90 |
| Sky smoke | 6.56 | 6.46 | 18.56 |
| Lava field | 8.95 | 8.23 | 64.07 |
| Hot pixels | 21.29 | 21.60 | 67.15 |
| Gloves | 11.13 | 9.43 | 55.60 |
| Eruption | 10.15 | 8.47 | 35.19 |
| Projectile | 6.81 | 6.41 | 46.10 |
| Projectile context | 8.54 | 8.19 | 44.32 |
| Wake | 10.02 | 9.84 | 40.52 |
| Broken glass | 9.49 | 8.67 | 59.43 |
| Hole | 7.63 | 7.05 | 49.86 |
| Fragments | 7.86 | 7.55 | 45.55 |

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
