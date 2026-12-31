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
* Base color, tangent-space normals and packed occlusion, roughness and metalness share a 4096 × 2048 layout. Blender embeds lossless PNGs. The browser loads 4,298,265 bytes of geometry, 8,927,735 bytes of maps and 902,141 bytes of motion, which expands to 3,465,600 bytes. Mipmapped RGBA8 textures occupy about 128 MiB. The downloadable GLB is 31,787,608 bytes.

## Evidence and open issues

| Check | Result |
|---|---|
| [Animation](../tools/ashfall/operator/check_take.py) | 361 frames, 239 tracks. Maximum matrix difference 2.49 × 10⁻⁷. Rigid vertex drift 0.000128 mm. |
| [Editable](../tools/ashfall/arm/editable.py) and [clean GLB import](../tools/ashfall/pipeline/reopen.py) | Blender 5.2 checked the editable arm and operator at 12 poses each with maximum differences of 0.000408 and 0.001524 mm. All 262,467 reimported vertices agreed with the take within 0.000809 mm over 14 poses. |
| [Contact](../tools/ashfall/operator/fit.py) | Four near pads remained within 2 mm of the seal through frame 16, starting at 1.26–1.32 mm. The four far finger pads began at 1.30 mm from the moving pane. The far thumb began at 1.76 mm. All five stayed within 2 mm through frame 11. No sampled glove vertex crossed the tested planes up to frame 34. The far central palm pad starts 7.74 mm away. This checks vertices, with no pressure estimate. |
| [Clearance](../tools/ashfall/arm/clearance.py) | No detected penetration among 25,756 selected pairs in 361 poses or 12,606 pairs in 201 isolated arm poses. The test skips adjacent triangles sharing vertices and omits many interfaces, including intentional insertions. |
| Deformation still under review | [Liner peak stretch](../tools/ashfall/web_strain.py) fell from 3.335× to 1.736×. The right sleeve has the largest remaining range, 0.273× to 2.335× at 22. The right little finger joint travels 100.96 mm from 25 to 26. Check the thumb web and finger bases for tension before accepting the glove. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,317,229 camera centers. Minimum clearance was 147 mm to the padded lab, 267 mm to pressure ridge bounds and 212 mm to terrain. Loose stones and near-plane corners are excluded. |
| [Visible events](../tools/ashfall/landmarks.py) | Fingertips clear at 21, hot cores appear at 111 and 331 and fracture glints appear at 181. The settled opening disagrees by 6.34% on average over 136 frames. The near fingertip patch disagrees by 27.44% over frames 0–19, peaking at 56.81% on 19. Wake area error averages 4.01% over 61 detections. |
| [Touch](../tools/ashfall/operator/review_touch.py) | Successive vertical drags, pinch, cancellation, re-entry and crossing the stage boundary passed in Chrome touch emulation. Browser bounce and performance need physical hardware checks. |
| Workstation | On one RTX 4090 the sync draw probe with one-pixel readback at 1280 × 704 measured 4.8 ms p95, 11.3 ms maximum. With a coarse pointer it measured 3.2 ms p95, 8.1 ms maximum. Physical phone, tablet and laptop frame times are unknown. |

## Regional comparison

We compared all 361 exposures at 24 fps against the supplied film. The previous build is [fa45fe8](https://github.com/mcbradd/Bradd_VFX/commit/fa45fe8ec07956d4144b8619af2f3ea5744dd2c1). The [RGB error](../tools/ashfall/compare.py) is mean absolute channel error relative to full scale. Structural loss is 100 times one minus luma SSIM. The reference masks overlap and depend on estimated depth. Each region can include surrounding scenery.

**The shot fails 40 measured checks at the 8% threshold.** Full-frame luma error fell from 8.05% to 7.96%. The wake, glass and hot areas improved in both color and structural similarity. The astronaut region, the hole and the near fingertip mask regressed. The opening mask and hole RGB use different tests. One compares the settled silhouette, the other compares a rectangular region including the impact.

| Reference region | Previous RGB error | Current RGB error | Previous structural loss | Current structural loss |
|---|---:|---:|---:|---:|
| Full | 8.20 | 8.11 | 44.91 | 45.10 |
| Astronaut | 10.43 | 10.50 | 71.90 | 72.55 |
| Hatch | 9.89 | 9.69 | 59.06 | 58.75 |
| Glass | 10.26 | 9.68 | 58.93 | 57.58 |
| Landscape | 7.38 | 7.28 | 36.35 | 36.66 |
| Crater | 9.01 | 8.66 | 45.93 | 46.37 |
| Sky smoke | 6.42 | 6.30 | 18.21 | 18.11 |
| Lava field | 8.71 | 8.61 | 64.72 | 65.95 |
| Hot pixels | 22.00 | 20.92 | 67.90 | 67.11 |
| Gloves | 9.83 | 9.65 | 57.34 | 57.15 |
| Eruption | 8.47 | 8.20 | 35.19 | 35.02 |
| Projectile | 6.41 | 6.41 | 46.13 | 46.11 |
| Projectile context | 8.25 | 8.11 | 44.63 | 44.29 |
| Wake | 9.84 | 8.92 | 40.52 | 39.79 |
| Broken glass | 9.99 | 9.07 | 63.56 | 60.92 |
| Hole | 6.90 | 6.92 | 49.09 | 49.26 |
| Fragments | 7.70 | 7.49 | 46.36 | 46.37 |

## Window pose and camera comparison

We locked the [lens](../studies/ashfall/stage-space.js) at the previous revision. Compare the visor against the far jamb and the ear seal against the shoulder. A first pass moved the head toward the jamb for too long. The final reach advances the head 28 mm in neck space, reduces the downward pitch by 11 degrees and turns the helmet six degrees toward the pane. The neck returns between frames 10 and 18. The hose helpers and bellows follow the same head motion. Frames 8 and 16 are fitting frames.

We drew the far thumb toward the index at the base and changed the knuckle and end joint together. A first candidate cleared the pane but folded the liner into itself on 13 exposures. We rejected it. The revised [contact test](../tools/ashfall/operator/fit.py) checks the thumb pad with the four fingers through frame 11. It rejects the former 3.89 mm gap. The current gap is 1.76 mm and the centers of the two pads are 56.66 mm apart in the plane at 8. The gap measures vertex proximity to the pane. The far palm is still farther out. The bracing hand uses only its four long fingers on the fixed perimeter.

| Frame 8 measure | Previous | Current |
|---|---:|---:|
| Near fingertip mask loss | 21.92% | 22.67% |
| Near glove RGB error | 10.36% | 10.31% |
| Far glove RGB error | 10.21% | 9.89% |
| Helmet RGB error | 10.83% | 10.79% |
| Shoulder and pack RGB error | 10.90% | 10.77% |

The [proof script](../tools/ashfall/validation.py) records crop coordinates, exposure IDs and file hashes. All four RGB crops improved, but near fingertip mask loss rose from 26.82% to 27.44% over frames 0–19. Compare the bracing fingers at 19, the visible gap beside the raised thumb at 8 and the far wrist rotation at 16. The shoulder stripe still slopes too low, the elbow guard hangs low and the cargo row sits below the filmed position. The helmet still needs work on the visor boundary, sloping chin and shape of the orange insert. Check those contours and the hand silhouette before another lighting adjustment.

## Rebuild

Follow the [realtime character pipeline](realtime-character/SKILL.md) and [locked replay instructions](../tools/ashfall/pipeline/README.md). Keep the film, reference frames, bakes, depth estimates, overlays and generated proof pages outside the site.

The [numeric review](../tools/ashfall/pipeline/review.json) records the failed measures. The separate [rebuild comparison](../tools/ashfall/pipeline/evidence.json) records the deterministic outputs.
