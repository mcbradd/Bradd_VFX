# Ashfall · Complete suit WIP

[Scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Suit inspector](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) · [Blender source](../studies/ashfall/operator.blend) · [Animated GLB](../studies/ashfall/astronaut.glb) · [Construction plan](ashfall-operator.md) · [Indexed practice](character-posts.md)

## Review the build

[Open the helmet at frame 0](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#helmet) to inspect the profile that fills the opening shot. Drag through the crown and under the chin. Pinch to change magnification. Select **Full suit** to see the helmet on the neck or **Life support** to see the connections to the pack. Switching views preserves the current frame. The direct link starts on the profile and Reset returns to the full figure at frame 103.

[Inspect the gloves at frame 8](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#window). Orbit behind the wrist to see the rigid bridge, latch and hinge on the forearm side, the flexible seal and the separate hand guard. The latch is modeled closed. For a comparison at the same pose and angle use the arm study's [fitted hand](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/arm.html#fit), [liner](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/arm.html#liner) and [assembled glove](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/arm.html#hand). Change layers in the same window to retain the orbit.

[Inspect the armor](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html#armor) at frame 103. Look for the rigid shoulder cheeks, separate elbow cup, chest return behind the storage row and the pleated hood between the straps. The two portrait stills guide the truncated oval shell, projecting visor, inset orange panel, gray crown, ear cartridge and overhang behind the jaw. The smoked visor hides the face and hair throughout. Check the reflection at 83, recoil at 192 and bow at 320.

Choose **Elbow** and **Edge loops** in the suit inspector. Compare frames 0, 21, 107 and 200 from both sides. **Mesh** shows delivery triangles. **Weights** blends bone colors according to influence. Switch to **Life support** and scrub the turn and bow to see the hose articulation. The Blender file opens at frame 107. Enable overlays and reveal the armature in the Outliner to edit the bones.

The visual references are the supplied film and the marked-up stills from it. Frame 0 guides the chipped armor, striped shoulder, ear seal, glove contacts and fan housing. Frames 107 and 275 guide the front plates, control sockets, double row of cargo and different thigh guards. The rear fittings, parallel air bottles, tread, lower guards and precise dimensions are inferred. The operator presses the window home over an estimated 6 mm from frames 1 to 10. The far hand begins lifting after frame 11 and the near hand after 16. The exact points of contact are partly occluded.

## Construction

* [Torso](../tools/ashfall/operator/torso.py) has a continuous garment under separate rigid chest panels, harness hardware, cargo, belt and pack. [Helmet](../tools/ashfall/operator/helmet.py) has a solid dark faceplate, panel returns, separate ear seals, neck bellows and one breathing hose with nine helpers and a separate short jaw lead. [Legs](../tools/ashfall/operator/legs.py) use curved compression rows, guided kneecaps, boots and individual tread blocks.
* Both arms share the [tested pattern](ashfall-arm.md). The opposite hand reverses the winding, tangent sign and source-edge flags. The finger poses differ on the fixed seal and moving glass. [Performance](../tools/ashfall/operator/movement.py) solves leg reach, clavicle movement and two independent hand constraints, then carries the body through the turn, recoil and bow. Every track contains translation or rotation. No limb scale tracks are used.
* The source has 1,567 separate costume meshes and 126,800 quads. Of these meshes 1,540 move on single rigid mounts. The other 27 have per-vertex assignments. The browser uses 262,467 render vertices, 268,316 triangles and 150 joints. The studio can reconstruct the cage edges. The separate fitting hand remains hidden in the editable file.
* [Baking](../tools/ashfall/arm/relief.py) samples displacement and surface properties at 4096². The body had 5,050,332 samples and six reported overlaps. The arm had 6,455,267 and zero overlaps. Retain the masters for diagnosis. A separately sculpted high mesh and projected comparison remain open.
* Base color, tangent-space normals and packed occlusion, roughness and metalness share a 4096 × 2048 layout. Blender embeds lossless PNGs. The browser loads 4,298,265 bytes of geometry, 8,927,735 bytes of maps and 899,467 bytes of motion, which expands to 3,465,600 bytes. Mipmapped RGBA8 textures occupy about 128 MiB. The downloadable GLB is 31,787,608 bytes.

## Evidence and open issues

| Check | Result |
|---|---|
| [Animation](../tools/ashfall/operator/check_take.py) | 361 frames, 239 tracks. Maximum matrix difference 2.41 × 10⁻⁷. Rigid vertex drift 0.000132 mm. |
| [Editable](../tools/ashfall/arm/editable.py) and [clean GLB import](../tools/ashfall/pipeline/reopen.py) | Blender 5.2 checked the editable arm and operator at 12 poses each with maximum differences of 0.000408 and 0.001524 mm. All 262,467 reimported vertices agreed with the take within 0.000811 mm over 14 poses. |
| [Contact](../tools/ashfall/operator/fit.py) | Four near pads remained within 2 mm of the seal through frame 16, starting at 1.26–1.32 mm. Far finger pads began at 1.30 mm from the moving pane and passed through frame 11. No sampled glove vertex crossed the tested planes up to frame 34. The far central palm pad starts 7.74 mm away. This checks vertices, with no pressure estimate. |
| [Clearance](../tools/ashfall/arm/clearance.py) | No detected penetration among 25,756 selected pairs in 361 poses or 12,606 pairs in 201 isolated arm poses. The test skips adjacent triangles sharing vertices and omits many interfaces, including intentional insertions. |
| Deformation still under review | [Liner peak stretch](../tools/ashfall/web_strain.py) fell from 3.335× to 1.736×. The right sleeve has the largest remaining range, 0.273× to 2.334× at 22. The right little finger joint travels 101.86 mm from 25 to 26. Check the thumb web and finger bases for tension before accepting the glove. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,317,229 camera centers. Minimum clearance was 147 mm to the padded lab, 193 mm to pressure ridge bounds and 212 mm to terrain. Loose stones and near-plane corners are excluded. |
| [Visible events](../tools/ashfall/landmarks.py) | Fingertips clear at 21, hot cores appear at 111 and 331 and fracture glints appear at 181. The settled opening disagrees by 6.40% on average over 136 frames. The near fingertip patch disagrees by 26.82% over frames 0–19, peaking at 56.10% on 19. Wake area error averages 4.02% over 61 detections. |
| [Touch](../tools/ashfall/operator/review_touch.py) | Successive vertical drags, pinch, cancellation, re-entry and crossing the stage boundary passed in Chrome touch emulation. Browser bounce and performance need physical hardware checks. |
| Workstation | On one RTX 4090 the sync draw probe with one-pixel readback at 1280 × 704 measured 4.4 ms p95, 8.6 ms maximum. With a coarse pointer it measured 2.7 ms p95, 4.1 ms maximum. Physical phone, tablet and laptop frame times are unknown. |

## Regional comparison

The previous column is the take published before the MPFB glove rebuild. The current results cover 361 paired exposures at 24 fps. [RGB error](../tools/ashfall/compare.py) is mean absolute error relative to full scale. Structural loss is 100 times one minus luma SSIM. The reference masks overlap and depend on estimated depth. Regions can include surrounding scenery. **The shot fails the 8% target.** The new construction improved the opening mask and fingertip alignment while several color scores regressed.

| Reference region | Previous RGB error | Current RGB error | Current structural loss |
|---|---:|---:|---:|
| Full | 7.98 | 8.20 | 44.91 |
| Astronaut | 10.00 | 10.43 | 71.90 |
| Hatch | 9.47 | 9.89 | 59.06 |
| Glass | 9.37 | 10.26 | 58.93 |
| Landscape | 7.18 | 7.38 | 36.35 |
| Crater | 8.65 | 9.01 | 45.93 |
| Sky smoke | 6.46 | 6.42 | 18.21 |
| Lava field | 8.23 | 8.71 | 64.72 |
| Hot pixels | 21.60 | 22.00 | 67.90 |
| Gloves | 9.43 | 9.83 | 57.34 |
| Eruption | 8.47 | 8.47 | 35.19 |
| Projectile | 6.41 | 6.41 | 46.13 |
| Projectile context | 8.19 | 8.25 | 44.63 |
| Wake | 9.84 | 9.84 | 40.52 |
| Broken glass | 8.67 | 9.99 | 63.56 |
| Hole | 7.05 | 6.90 | 49.09 |
| Fragments | 7.55 | 7.70 | 46.36 |

## Camera comparison and next correction

The [lens track](../studies/ashfall/stage-space.js) is estimated from the film. Both references and captures use zero-based exposures. At 8, compare the jamb, front visor, center of the ear seal, outer shoulder stripe, fan axis and both contacts before adjusting light. Changing the camera for the whole approach made the far-hand error worse. Keeping the hold stable until 11 and easing into the retreat by 20 recovered that crop. The lens rejoins the original path by 59. The camera stays independent of the model.

| Frame 8 measure | First new build | Revised camera |
|---|---:|---:|
| Near fingertip mask loss | 27.74% | 21.92% |
| Near glove RGB error | 10.41% | 10.36% |
| Far glove RGB error | 10.23% | 10.21% |
| Helmet RGB error | 10.94% | 10.83% |
| Shoulder and pack RGB error | 10.86% | 10.90% |

The [proof script](../tools/ashfall/validation.py) records exact crop coordinates, exposure IDs and file hashes. The shot comparison is a fitting check. The camera has seen the source. The ear and chin still sit too far right, the shoulder stripe slopes too low, the far thumb opens away from the palm, the elbow guard hangs low and the cargo row sits below its filmed position. Adjust these in rig or geometry space with the approved camera fixed. The profile needs its own silhouette review even when the color score improves.

## Rebuild

Follow the [realtime character pipeline](realtime-character/SKILL.md) and [locked replay instructions](../tools/ashfall/pipeline/README.md). Keep the film, reference frames, bakes, depth estimates, overlays and generated proof pages outside the site.

The [numeric review](../tools/ashfall/pipeline/review.json) records the failed measures. The separate [rebuild comparison](../tools/ashfall/pipeline/evidence.json) records the deterministic outputs.
