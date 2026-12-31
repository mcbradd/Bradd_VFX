# Ashfall · Complete suit WIP

> Historical character notes. The [Tripo workflow](ashfall-tripo.md) supersedes the former suit, skeleton and associated build steps.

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
* Base color, tangent-space normals and packed occlusion, roughness and metalness share a 4096 × 2048 layout. Blender embeds lossless PNGs. The browser loads 4,298,627 bytes of geometry, 8,942,895 bytes of maps and 954,497 bytes of motion, which expands to 3,465,600 bytes. Mipmapped RGBA8 textures occupy about 128 MiB. The downloadable GLB is 31,808,212 bytes.

## Evidence and open issues

| Check | Result |
|---|---|
| [Animation](../tools/ashfall/operator/check_take.py) | 361 frames, 239 tracks. Maximum matrix difference 2.60 × 10⁻⁷. Rigid vertex drift 0.000131 mm. |
| [Editable](../tools/ashfall/arm/editable.py) and [clean GLB import](../tools/ashfall/pipeline/reopen.py) | Blender 5.2 checked the editable arm and operator at 12 poses each with maximum differences of 0.000412 and 0.001466 mm. All 262,547 reimported vertices agreed with the take within 0.000978 mm over 14 poses. |
| [Contact](../tools/ashfall/operator/fit.py) | Four near pads remained within 2 mm of the seal through frame 16, starting at 0.89–1.57 mm. The four far finger pads began at 1.30 mm from the moving pane. The far thumb began at 1.76 mm. All five stayed within 2 mm through frame 11. No sampled glove vertex crossed the tested planes up to frame 34. The far central palm pad starts 7.74 mm away. This checks vertices, with no pressure estimate. |
| [Clearance](../tools/ashfall/arm/clearance.py) | No detected penetration among 25,756 selected pairs in 361 poses or 12,606 pairs in 201 isolated arm poses. The test skips adjacent triangles sharing vertices and omits many interfaces, including intentional insertions. |
| Deformation still under review | [Liner peak stretch](../tools/ashfall/web_strain.py) fell from 3.335× to 1.736×. The right sleeve has the largest remaining range, 0.276× to 2.332× at 23. The left middle finger distal joint travels 136.45 mm from 28 to 29. The nail moves 141.92 mm in that interval, and the peak second difference reaches 78.58 mm at 27. Review the speed of that drop. Check the thumb web and finger bases for tension before accepting the glove. |
| [Camera sweep](../tools/ashfall/orbit-clearance.mjs) | 3,317,229 camera centers. Minimum clearance was 147 mm to the padded lab, 267 mm to pressure ridge bounds and 212 mm to terrain. Loose stones and near-plane corners are excluded. |
| [Visible events](../tools/ashfall/landmarks.py) | Fingertips clear at 21, hot cores appear at 111 and 331 and fracture glints appear at 181. The settled opening disagrees by 6.34% on average over 136 frames. The near fingertip patch disagrees by 20.89% over frames 0–19, peaking at 38.02% on 19. Wake area error averages 4.00% over 61 detections. |
| [Touch](../tools/ashfall/operator/review_touch.py) | Successive vertical drags, pinch, cancellation, re-entry and crossing the stage boundary passed in Chrome touch emulation. Browser bounce and performance need physical hardware checks. |
| Workstation | On one RTX 4090 the sync draw probe with one-pixel readback at 1280 × 704 measured 5.1 ms p95, 9.2 ms maximum. With a coarse pointer it measured 4.6 ms p95, 8.5 ms maximum. Physical phone, tablet and laptop frame times are unknown. |

## Regional comparison

We compared all 361 exposures at 24 fps against the supplied film. The previous release is [2dcbabc](https://github.com/mcbradd/Bradd_VFX/commit/2dcbabc9ba344c0f3bacef19df0bdae5df39cd77). The [RGB error](../tools/ashfall/compare.py) is mean absolute channel error relative to full scale. Structural loss is 100 times one minus luma SSIM. The reference masks overlap and depend on estimated depth. Each region can include surrounding scenery.

**The shot fails 37 measured checks at the 8% threshold.** Full-frame color and luma errors now both fall below 8%. The largest remaining structural losses include the astronaut, lava and incandescent areas. This pass changed the wrist and finger motion, the first step back, the window finish and the [lava lighting](ashfall-lava-fit.md). During the step back (23–92), astronaut region color error fell from 11.56% to 11.31%. Across frames 93–360 it rose from 10.07% to 10.18% even though every packed joint matrix in those frames remained identical. The region includes the changing scene behind the suit.

| Reference region | Previous RGB error | Current RGB error | Previous structural loss | Current structural loss |
|---|---:|---:|---:|---:|
| Full | 7.89 | 7.80 | 44.67 | 44.21 |
| Astronaut | 10.43 | 10.45 | 72.49 | 72.67 |
| Hatch | 9.68 | 9.67 | 58.74 | 58.61 |
| Glass | 9.68 | 9.69 | 57.56 | 57.67 |
| Landscape | 6.98 | 6.87 | 36.04 | 35.43 |
| Crater | 8.60 | 8.46 | 46.16 | 45.56 |
| Sky smoke | 5.85 | 5.85 | 17.08 | 17.05 |
| Lava field | 8.60 | 8.16 | 65.89 | 63.71 |
| Hot pixels | 20.06 | 19.49 | 65.07 | 64.97 |
| Gloves | 9.58 | 9.54 | 56.95 | 56.96 |
| Eruption | 7.75 | 7.71 | 33.93 | 33.77 |
| Projectile | 6.41 | 6.41 | 46.07 | 46.07 |
| Projectile context | 7.96 | 7.95 | 43.97 | 43.95 |
| Wake | 8.86 | 8.86 | 39.67 | 39.67 |
| Broken glass | 9.07 | 9.08 | 60.92 | 61.23 |
| Hole | 6.92 | 6.92 | 49.26 | 49.27 |
| Fragments | 7.31 | 7.30 | 46.12 | 46.17 |

## Window pose and camera comparison

The [camera](../studies/ashfall/stage-space.js) is unchanged from the previous revision. Compare the visor against the far jamb and the ear seal against the shoulder. A first pass moved the head toward the jamb for too long. The final reach advances the head 28 mm in neck space, reduces the downward pitch by 11 degrees and turns the helmet six degrees toward the pane. The neck returns between frames 10 and 18. The hose helpers and bellows follow the same head motion. Frames 8 and 16 are fitting frames.

We drew the far thumb toward the index at the base and changed the knuckle and end joint together. A first candidate cleared the pane but folded the liner into itself on 13 exposures. We rejected it. The revised [contact test](../tools/ashfall/operator/fit.py) checks the thumb pad with the four fingers through frame 11. It rejects the former 3.89 mm gap. The current gap is 1.76 mm and the centers of the two pads are 56.66 mm apart in the plane at 8. The gap measures vertex proximity to the pane. The far palm is still farther out. The bracing hand uses only its four long fingers on the fixed perimeter.

The [glove pattern](hands.md#measuring-insulation) now widens toward the fingertips. Each finger has an independent contact curl. The near glove slides down the frame from 14 and pulls away after 16. The earlier sideways move carried the tips too far left on 18 and 19. In that trial we kept the far thumb pose and reduced the sky contribution in the recess beside the pane. At 19 the dark fingertip region still extends too far left. The four long fingers remain more separated than in the film.

| Frame 8 measure | Previous | Current |
|---|---:|---:|
| Near fingertip mask loss | 19.19% | 19.13% |
| Near glove RGB error | 10.08% | 10.11% |
| Far glove RGB error | 9.85% | 9.86% |
| Helmet RGB error | 10.77% | 10.64% |
| Shoulder and pack RGB error | 10.78% | 10.77% |

The [proof script](../tools/ashfall/validation.py) records crops, frame IDs and file hashes. The mean disagreement in the near fingertip mask rose from 20.80% to 20.89% across 0–19. Compare the far thumb and fingertip spacing, wrist rotation and guard at 8, 16 and 19. The shoulder stripe still slopes too low, the elbow guard hangs low and the cargo row sits below the filmed position. Check the visor boundary, chin and orange insert from both sides.

The prior update added 5.24 mm across the distal thumb liner compared with [the earlier glove](https://github.com/mcbradd/Bradd_VFX/commit/37eb29c812632a247da356ce29f44a9286b66e25). That volume test held the animation fixed. In the frame 8 far-hand crop, RGB error changed from 9.8521% to 9.8531%. The volume change addresses the fit of the glove. Its effect on the filmed silhouette is small. At frame 8 the reference shows the raised hand nearly edge-on. The current view still exposes too much of its back. Five pads close to the glass establish one plausible contact pose. The film does not establish how much pressure each finger carries.

### Release and step back

The raised forearm rolls up to 39 degrees after frame 11. The wrist lifts 24 mm relative to the former arc, and the thumb follows the index while the long fingers delay their curl. Forcing a larger roll during the hold pulled the pads off the glass. Closing the thumb farther during release folded the liner into the web. A slower return of the elbow caught the cuff at frame 25. Check the two sleeves again whenever the body timing changes.

The [moving crop](../tools/ashfall/validation.py) follows a 231 × 186 pixel window fixed to the film. Its mean RGB error **rose from 11.61% to 11.90%** over frames 0–11 and fell from **10.88% to 10.23%** over frames 12–20. The crop includes the cuff and nearby glass. It differs from the wider frame 8 crop above. The guard and the space between thumb and index remain too visible.

A separate test varied the trunk, pelvis, head and arm motion on frames 23–92 with the old boot targets. Estimated silhouette intersection over union rose from 80.85% to 84.26% across those 70 frames. It improved on 69 frames and fell by 0.10 percentage point at 28. This estimate compares the projected mesh with the film's depth mask above 35% of the frame maximum, using the astronaut region cut and columns 550–1149 before 58, then 475–1149. It excludes rows 600 and below from 75. The crop limits contamination by the hatch and ground. The estimate cannot identify errors inside the suit outline.

The window's metal edges, seal and bolt sockets have stronger material separation. The jamb still drifts during the pullback. Its offset changes direction between frames 103 and 146. A constant translation would spoil the installation contact.

The later stance adjusts the pelvis over planted boots, shoulder spread and gaze around 103, 146, 181, 192, 275 and 350. These are fitting frames. An earlier, larger neck bend folded the breathing hose into itself around 134–156. The revised bend passed the full clearance sweep. Check the speed of the turn and the visor silhouette during the upward glance before accepting it.

## Rebuild

Follow the [realtime character pipeline](realtime-character/SKILL.md) and [locked replay instructions](../tools/ashfall/pipeline/README.md). Keep the film, reference frames, bakes, depth estimates, overlays and generated proof pages outside the site.

The [numeric review](../tools/ashfall/pipeline/review.json) records the failed measures. The separate [rebuild comparison](../tools/ashfall/pipeline/evidence.json) records the deterministic outputs.
