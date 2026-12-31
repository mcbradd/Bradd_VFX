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
* The source has 1,567 separate costume meshes and 126,800 quads. Of these meshes 1,540 move on single rigid mounts. The other 27 have per-vertex assignments. The browser uses 262,547 render vertices, 268,316 triangles and 150 joints. The studio can reconstruct the cage edges. The separate fitting hand remains hidden in the editable file.
* [Baking](../tools/ashfall/arm/relief.py) samples displacement and surface properties at 4096². The body had 5,050,332 samples and six reported overlaps. The arm had 6,435,272 and zero overlaps. Retain the masters for diagnosis. A separately sculpted high mesh and projected comparison remain open.
* Base color, tangent-space normals and packed occlusion, roughness and metalness share a 4096 × 2048 layout. Blender embeds lossless PNGs. The browser loads 4,298,627 bytes of geometry, 8,942,895 bytes of maps and 942,714 bytes of motion, which expands to 3,465,600 bytes. Mipmapped RGBA8 textures occupy about 128 MiB. The downloadable GLB is 31,808,212 bytes.

## Evidence and open issues

| Check | Result |
|---|---|
| [Animation](../tools/ashfall/operator/check_take.py) | 361 frames, 239 tracks. Maximum matrix difference 2.49 × 10⁻⁷. Rigid vertex drift 0.000131 mm. |
| [Editable](../tools/ashfall/arm/editable.py) and [clean GLB import](../tools/ashfall/pipeline/reopen.py) | Blender 5.2 checked the editable arm and operator at 12 poses each with maximum differences of 0.000412 and 0.001535 mm. All 262,547 reimported vertices agreed with the take within 0.000817 mm over 14 poses. |
| [Contact](../tools/ashfall/operator/fit.py) | Four near pads remained within 2 mm of the seal through frame 16, starting at 0.89–1.57 mm. The four far finger pads began at 1.30 mm from the moving pane. The far thumb began at 1.76 mm. All five stayed within 2 mm through frame 11. No sampled glove vertex crossed the tested planes up to frame 34. The far central palm pad starts 7.74 mm away. This checks vertices, with no pressure estimate. |
| [Clearance](../tools/ashfall/arm/clearance.py) | No detected penetration among 25,756 selected pairs in 361 poses or 12,606 pairs in 201 isolated arm poses. The test skips adjacent triangles sharing vertices and omits many interfaces, including intentional insertions. |
| Deformation still under review | [Liner peak stretch](../tools/ashfall/web_strain.py) fell from 3.335× to 1.736×. The right sleeve has the largest remaining range, 0.273× to 2.335× at 22. The right little finger joint travels 100.96 mm from 25 to 26. Check the thumb web and finger bases for tension before accepting the glove. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,317,229 camera centers. Minimum clearance was 147 mm to the padded lab, 267 mm to pressure ridge bounds and 212 mm to terrain. Loose stones and near-plane corners are excluded. |
| [Visible events](../tools/ashfall/landmarks.py) | Fingertips clear at 21, hot cores appear at 111 and 331 and fracture glints appear at 181. The settled opening disagrees by 6.34% on average over 136 frames. The near fingertip patch disagrees by 20.80% over frames 0–19, peaking at 38.02% on 19. Wake area error averages 4.00% over 61 detections. |
| [Touch](../tools/ashfall/operator/review_touch.py) | Successive vertical drags, pinch, cancellation, re-entry and crossing the stage boundary passed in Chrome touch emulation. Browser bounce and performance need physical hardware checks. |
| Workstation | On one RTX 4090 the sync draw probe with one-pixel readback at 1280 × 704 measured 4.1 ms p95, 6.1 ms maximum. With a coarse pointer it measured 2.8 ms p95, 5.2 ms maximum. Physical phone, tablet and laptop frame times are unknown. |

## Regional comparison

We compared all 361 exposures at 24 fps against the supplied film. The baseline before both glove changes is [bdf12d5](https://github.com/mcbradd/Bradd_VFX/commit/bdf12d54e055381e6df12d2f5184f1564642837c). The [RGB error](../tools/ashfall/compare.py) is mean absolute channel error relative to full scale. Structural loss is 100 times one minus luma SSIM. The reference masks overlap and depend on estimated depth. Each region can include surrounding scenery.

**The shot fails 37 measured checks at the 8% threshold.** Full-frame color and luma errors now both fall below 8%. The largest remaining structural losses include the astronaut, lava and incandescent areas. This pass changed the [western ridge](ashfall-horizon.md), arm volume, contact lighting and body motion. Differences in overlapping regions cannot be assigned to one change.

| Reference region | Previous RGB error | Current RGB error | Previous structural loss | Current structural loss |
|---|---:|---:|---:|---:|
| Full | 8.11 | 7.89 | 45.10 | 44.67 |
| Astronaut | 10.50 | 10.43 | 72.55 | 72.49 |
| Hatch | 9.69 | 9.68 | 58.75 | 58.74 |
| Glass | 9.68 | 9.68 | 57.58 | 57.56 |
| Landscape | 7.28 | 6.98 | 36.66 | 36.04 |
| Crater | 8.66 | 8.60 | 46.37 | 46.16 |
| Sky smoke | 6.30 | 5.85 | 18.11 | 17.08 |
| Lava field | 8.61 | 8.60 | 65.95 | 65.89 |
| Hot pixels | 20.92 | 20.06 | 67.11 | 65.07 |
| Gloves | 9.65 | 9.58 | 57.15 | 56.95 |
| Eruption | 8.20 | 7.75 | 35.02 | 33.93 |
| Projectile | 6.41 | 6.41 | 46.11 | 46.07 |
| Projectile context | 8.11 | 7.96 | 44.29 | 43.97 |
| Wake | 8.92 | 8.86 | 39.79 | 39.67 |
| Broken glass | 9.07 | 9.07 | 60.92 | 60.92 |
| Hole | 6.92 | 6.92 | 49.26 | 49.26 |
| Fragments | 7.49 | 7.31 | 46.37 | 46.12 |

## Window pose and camera comparison

The [camera](../studies/ashfall/stage-space.js) is unchanged from the previous revision. Compare the visor against the far jamb and the ear seal against the shoulder. A first pass moved the head toward the jamb for too long. The final reach advances the head 28 mm in neck space, reduces the downward pitch by 11 degrees and turns the helmet six degrees toward the pane. The neck returns between frames 10 and 18. The hose helpers and bellows follow the same head motion. Frames 8 and 16 are fitting frames.

We drew the far thumb toward the index at the base and changed the knuckle and end joint together. A first candidate cleared the pane but folded the liner into itself on 13 exposures. We rejected it. The revised [contact test](../tools/ashfall/operator/fit.py) checks the thumb pad with the four fingers through frame 11. It rejects the former 3.89 mm gap. The current gap is 1.76 mm and the centers of the two pads are 56.66 mm apart in the plane at 8. The gap measures vertex proximity to the pane. The far palm is still farther out. The bracing hand uses only its four long fingers on the fixed perimeter.

The [glove pattern](hands.md#measuring-insulation) now widens toward the fingertips. Each finger has an independent contact curl. The near glove slides down the frame from 14 and pulls away after 16. The earlier sideways move carried the tips too far left on 18 and 19. We kept the far thumb pose and reduced the sky contribution in the recess beside the pane. At 19 the dark fingertip region still extends too far left. The four long fingers remain more separated than in the film.

| Frame 8 measure | Previous | Current |
|---|---:|---:|
| Near fingertip mask loss | 22.67% | 19.19% |
| Near glove RGB error | 10.31% | 10.08% |
| Far glove RGB error | 9.89% | 9.85% |
| Helmet RGB error | 10.79% | 10.77% |
| Shoulder and pack RGB error | 10.77% | 10.78% |

The [proof script](../tools/ashfall/validation.py) records crops, frame IDs and file hashes. The mean disagreement in the near fingertip mask dropped from 27.44% to 20.80% across 0–19. Compare the far thumb and fingertip spacing, wrist rotation and guard at 8, 16 and 19. The shoulder stripe still slopes too low, the elbow guard hangs low and the cargo row sits below the filmed position. Check the visor boundary, chin and orange insert from both sides.

The thumb liner gains 5.24 mm across its distal section compared with [the previous glove](https://github.com/mcbradd/Bradd_VFX/commit/37eb29c812632a247da356ce29f44a9286b66e25). The same animation drives both versions. In the frame 8 far-hand crop, RGB error changed from 9.8521% to 9.8531%. The volume change addresses the fit of the glove. Its effect on the filmed silhouette is small. At frames 8 and 16 the reference shows the raised hand nearly edge-on. The current view exposes too much of its back. Five pads close to the glass establish one plausible contact pose. The film does not establish that all five carry pressure. Compare alternative wrist and forearm rotations with measured contact and web clearance before changing that assumption.

The later stance adjusts the pelvis over planted boots, shoulder spread and gaze around 103, 146, 181, 192, 275 and 350. These are fitting frames. An earlier, larger neck bend folded the breathing hose into itself around 134–156. The revised bend passed the full clearance sweep. Check the speed of the turn and the visor silhouette during the upward glance before accepting it.

## Rebuild

Follow the [realtime character pipeline](realtime-character/SKILL.md) and [locked replay instructions](../tools/ashfall/pipeline/README.md). Keep the film, reference frames, bakes, depth estimates, overlays and generated proof pages outside the site.

The [numeric review](../tools/ashfall/pipeline/review.json) records the failed measures. The separate [rebuild comparison](../tools/ashfall/pipeline/evidence.json) records the deterministic outputs.
