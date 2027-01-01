# Ashfall | Tripo suit and film

[Interactive scene](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) Â· [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) Â· [Inspect the suit](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) Â· [Blender](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/operator.blend) Â· [Animated GLB](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/astronaut.glb)

## Animation direction for the current cut

Play the repair straight. Give the astronaut time to enjoy the work, discover what hit the sleeve and look back at the very thing he just fixed. The joke lands when the volcano goes off again and he stays bent over. Keep all 361 frames at 24 fps and the original mix. Frame numbers start at zero.

| Frames | What weakened the previous take | Direction for the revised take |
| --- | --- | --- |
| 0–71 | The lift and the two changes of grip already sell the weight. A longer hold here would crowd the retreat. | Keep the hands and latch on their existing marks. Check the pads in the [grip close-up](../studies/ashfall/grip.mp4). |
| 72–110 | The chest caught twice as the last boot came down. The visor tipped up through the line and stayed there. | Let the chest turn in one sweep. The visor dips on “there”, lifts on “go” and settles a little before the interruption. Let the two sleeves trail by different amounts. |
| 111–193 | The head turned promptly, but the body below the collar barely yielded to the blast. | Tuck the helmet first, then curl the chest and load the knees. Keep both feet planted. Preserve the overhead pursuit, glass break at 181 and glancing strike at 193. See the [impact view](../studies/ashfall/impact.mp4). |
| 194–282 | The near glove merged with the chest. Both hands seemed to ask the same question. | Follow the blow down to the bracer. Bring the visor back to the breach. Peak the far wrist on 237 and the near one on 243. Open the near palm against the sky. Let the little finger start the release. Hold the look after the hand falls. |
| 283–360 | The head shake disappeared into the body turn. The helmet had finished dipping before the last line. | Glance back on the sigh, release the shoulders and let the knees give later. Set the right hand on 326 and the left on 331. Lift the chin a little, then drop it through “Damn it”. Keep breathing over the planted hands through the second eruption. See the [full-body ending](../studies/ashfall/bow.mp4). |

### Review against 95cd6ed

Run `python tools/ashfall/tripo/stance.py <previous-take.bin>` after the character build. The Dialogue section uses the current lens for both takes. The knuckle distance measures projected joint centres at 1280 × 704. Check the actual silhouette in the film as well.

| Measure | Previous | Revised |
| --- | ---: | ---: |
| Peak change in chest turn speed, frames 84–110, degrees per frame squared | 1.59 | 0.56 |
| Chest pitch change through the flinch, 110–118 | 0.52° | 6.43° |
| Minimum horizontal distance from sternum to near index knuckle, 244–255 | 93 px | 150 px |
| Visor turn back toward the hole, 293–300 | −0.96° | 12.66° |
| Chin dip, 329–337 | 0.01° | 11.50° |

The boot samples show zero motion across all six plants. The glove check finds no finger crossings. Reopening the Blender export and comparing all 15,466 vertices on each exposure against the GLB gives a maximum difference of 0.00232 mm. These are discrete samples. Review between contacts in orbit.

The older reference comparison in `landmarks.py` still flags fingertip clearance, glove mask, glints, the second hot core and the settled hole on both takes. The fixed hole crop disagrees more with the revised camera move, from 77.76% to 79.38% mask error. The opening uses the later two-handed installation. To check event timing, hold the glass intact with `capture.py --verify-break` and compare the vent draw against a render with only `vent(s)` suppressed. The glass first changes on 181. The vent first contributes pixels on 111 and again on 331. Earlier highlights in those fixed rectangles are already present with the corresponding effect disabled.

## Following the rock from overhead to the deck

Compare with ec951cd at frames 160, 167, 174, 181, 189, 203 and 215. Review a profile view as well as the film angle. The incoming track still uses the same flightPoint positions. Fit the chest-relative yaw, pitch and roll through the high crossing together, limiting head and neck angular acceleration and jerk in world space. Keep the impact pose at 181 fixed. After the hit, use the two-frame delayed fragment target and let the visor catch up in azimuth during landing. Soften the braking across the impact instead of treating the fragment deflection as a sudden neck turn.

Keep the rigid hose fittings on their original joints. Smooth the orientations of interior stations 2–6 around their own moving pivots. The revised neck rotation pushed the 99th percentile of peak mesh edge stretch to 16.06 mm, above the existing 16 mm threshold. Fit only the flexible collar transition against the performed poses in strain.py. The revised result was 15.67 mm across the mesh. This measure cannot exclude local intersections.

Run check-gaze.mjs with no arguments, stance.py and validate.py. The gaze check uses the helmet axis and an estimated eye point. Actual eyes are hidden. Values below are angles in degrees, with angular jerk in degrees per frame cubed at 24 Hz.

| Measurement | Previous | Revised |
| --- | ---: | ---: |
| Peak visor offset at 164–173 | 10.19 | 8.83 |
| Mean visor offset to the fragment at 195–216 | 8.99 | 2.46 |
| Offset at landing, frame 203 | 9.87 | 4.97 |
| Peak head jerk at 153–181 | 1.51 | 0.90 |
| Peak head jerk at 181–216 | 1.10 | 0.74 |
| Peak centre hose jerk at 153–181 | 2.82 | 1.86 |

The helmet still turns off-axis to acquire the rock behind the shoulder. The return to the broken seal after frame 216 peaks at 4.39 degrees per frame versus 3.77 previously. Check the expression at half speed before accepting changes to the recovery.

## Step back from the glass

Review frames 37–100 at half speed from the rear and in profile. The right boot stays down through the first left step. Inspect the next two transfers at 69–70 and 86–87 where abrupt changes in the old knee and ankle paths were most apparent. The lower body alone changes from b91943e. Sole contacts, upper-body performance, latch and flight timing stay fixed.

The swing table in performance.py stores fitted ankle offsets in millimetres. Fit only samples strictly between consecutive contacts. Minimize third differences in the ankle and solved knee positions, plus peak changes in knee flexion. Use the supplied leg lengths and the foot-relative knee pole. Preserve positive tread clearance and one apex per step. Fit heading and tread roll independently by penalizing third differences with the neighboring planted poses fixed. Run footprints.py after the rig build to update stage-space.js. Refresh the wind bake so displaced dust follows the new boot positions. The final right step now has 4 mm of additional lift before applying the fitted offsets.

Run stance.py with the previous take.bin as its optional argument for comparison. Values below use the 24 Hz sample interval. Rotation jerk is the magnitude of the second difference of consecutive world rotation vectors in degrees per frame cubed.

| Peak measure | Left before | Left now | Right before | Right now |
| --- | ---: | ---: | ---: | ---: |
| Knee flexion second difference (degrees/frame²) | 2.14 | 1.66 | 2.35 | 1.65 |
| Ankle jerk (mm/frame³) | 8.43 | 6.81 | 6.71 | 5.87 |
| Boot rotation jerk (degrees/frame³) | 0.70 | 0.52 | 1.14 | 0.79 |

The maximum single right knee bend step increased from 3.39 to 3.42 degrees. Peak boot rotation speeds rose from 3.86 to 3.89 and 5.79 to 5.88 degrees per frame. Both had lower peak acceleration and jerk. validate.py measured zero planted displacement on all six holds. The four sole clearances peaked at 36.4, 32.3, 31.4 and 31.8 mm in time order. The test samples the weighted soles at frame times. It does not establish continuous collision clearance between exposures.

## Window lift and bracing elbow

Compare frames 0, 10, 18, 23, 26 and 36 with 086b443 in the film camera and around the jamb. The near hand grips 55 mm lower on the rail. The high hand still presses the glass. The approach starts 215 mm down and 125 mm out at 5.5 degrees. Leave the seat and two latch timings unchanged. Rotate the near elbow around the shoulder-to-wrist axis by eight degrees, with another eight degrees at peak load. Ease the extra rotation out by frame 36 and the original rotation out by 48. Rebuild the wind field after changing either arm.

Use the installation clip for frames 0–71. The old 335 mm lift rolled the lower wrist up through the shot even as the camera followed the helmet. Keep both hands in the moving pane frame, beginning closer to the opening. Interpolate the following offsets with the clamped cubic in performance.py. In fittings.js divide the first two channels by 1,000 and use the spline derivatives at 10 and 20 for the interior tangents. Verify fractional exposures with check_seating.py.

| Frame | Below seat, mm | Outward, mm | Tilt, degrees |
|---|---:|---:|---:|
| 0 | 215 | 125 | 5.5 |
| 10 | 132 | 82 | 3.4 |
| 20 | 24 | 19 | 0.8 |
| 26 | 0 | 0 | 0 |

Compared with 83e9356 the peak third differences of wrist position during frames 0–26 dropped from 0.671 to 0.282 on the left and from 0.669 to 0.284 on the right, in mm per frame cubed. These measurements describe motion smoothness. Review the spacing of the gloves and the amount of frame visible separately.

Run check_seating.py, validate.py and stance.py as below. The lift now has its own cuff and glove checks for frames 0–32. The smallest sampled left cuff distance during that interval increased from 1.09 to 13.93 mm. These are vertex samples, so inspect for surface intersections in orbit too. Peak left elbow flexion change per exposure fell from 7.69 to 4.96 degrees. Maximum measured pad slip was below 0.001 mm and both planted feet had zero measured displacement. In 592 browser shader samples the maximum difference from the IK pane transform was below 0.001 mm.

The first 72 frames against First Three Seconds measured 12.153% full-scale RGB error versus 12.126% before. Full-film RGB error against Ashfall Source was 9.568% versus 9.560%. This revision prioritizes the lower grip and smoother bend. Both reference comparisons remain above the fidelity target.

## Cuff clearance during release

Inspect 39, 43, 44, 45, 48 and 51 from the film camera and the far side of the worker. Keep both hands fixed through their individual release frames. The rail arm swings out around the shoulder. On the glass side, transfer the forearm to the moving elbow and rotate it independently so the fingertips clear the jamb. Both corrections use a quintic ease and end before 62. Only poses 34–61 changed from 9d739df.

Run validate.py with the original rigged GLB. The 33–53 interval now has separate clearance checks. Left and right cuff minima went from 0.95 and 0.50 mm to 14.64 and 13.59 mm between sampled vertices. The right glove cleared the pane and frame by at least 17.35 mm after the first five release frames. Distances between vertices do not exclude triangle intersections. Check both sides and the film view. The first 72 frames against First Three Seconds went from 12.121% to 12.126% RGB error using a 1280 × 704 resize. The benefit here is clearance, with no image match gain.

## Following the projectile overhead

Watch frames 127, 150, 164, 166, 170, 176 and 181 from the film lens and from behind the worker. The upper back lifts under the helmet. The near elbow opens during the bank and the far cuff clears the belt as the shoulders unwind. Keep the planted boots and the acoustic startle.

Run check-gaze.mjs on the decoded master. It compares the helmet forward axis with the direction from an estimated eye point to the simulated rock. Against 3d2d528 the mean offset over 127–181 falls from 21.78 to 17.96 degrees. The maximum over 164–173 falls from 22.52 to 10.19 degrees. The rock starts almost behind the worker and is still 35.7 degrees off axis at 127. The opaque visor hides the eyes. This test measures the helmet and cannot verify eye fixation.

Run stance.py and validate.py before repacking. Peak head rotation per exposure rises from 10.22 to 10.62 degrees, with the largest combined collar angle falling from 87.25 to 86.26 degrees. From frame 110 to 195 the smallest sampled vertex distances to the body are 75.27 and 66.59 mm for the gloves and 17.18 and 19.41 mm for the cuffs, left and right. Check nearby frames in orbit because vertex distances do not rule out face intersections.

## Framing the window press

Review the opening at 1, 17, 32, 45, 63, 82 and 108. Use First Three Seconds for the release and the original film for the retreat. The first thirteen translation controls in stage-space.js keep the helmet inside the top border as the cartridge seats. The pan and elevation keys, poses, contact timing and eruption timing remain unchanged. The original spline resumes at 130.

Run validate.py with the supplied rigged GLB. For frames 0–45 it evaluates stageSpace and projects the skinned vertices assigned primarily to the helmet and each glove. At 1280 × 704 the least helmet clearance went from −3.23 px in e2faa47 to 30.49 px. The nearest frame edges for the gloves are now 76.15 px left and 117.55 px right. These are film framing checks before heat distortion. They do not evaluate occlusion, orbit views or screen similarity. Check those separately using capture.py and orbit-clearance.mjs.

## Leaving the window

Follow the release in First Three Seconds through frame 72, then keep the main film's later sound cue. Inspect frames 45, 54, 63, 72, 82, 96 and 108. The hand on the glass drops first. The visor turns away from the rail, the chest unwinds on the crossing steps and the boots retain the previous timing. The eruption at 111 still drives a separate chin tuck.

In stance.py, compare the cumulative increase in world yaw during 45–106, when the heading should decrease. Against a5d60aa the visor changed from 9.02 to 0.00 degrees of reversal and the chest from 4.05 to 0.15. The first crossings below 40 degrees now occur at 58 and 87 respectively, previously 95 and 92. The peak head jerk over the entire film increased from 2.34 to 2.44 degrees per frame cubed, still within the existing limit.

Use validate.py to measure nearest skinned vertices to the body during frames 54–109. Minimum glove distances rose from 0.65 and 19.85 mm to 32.06 and 65.96 mm, left and right. Forearm minima rose from 4.29 and 1.35 mm to 23.81 and 13.49 mm. These are sampled distances and cannot exclude triangle intersections or contact outside those frames. Check the earlier cuff release in orbit as well.

## Eruption recoil

Compare frames 100–135 at quarter speed against 519726d. The helmet starts on exposure 111 and the shoulder response peaks at 115. The eight chest-relative keys in performance.py shape the tuck before gaze acquisition. They were fitted offline at 24 Hz by minimizing peak third differences of the head and neck rotations with bounds on acceleration, retaining the two opening turns and downward visor travel. Keep these keys before the neck split and hose solve. Rebuild the ash cache after changing the recoil.

In the delivered palette the largest change in angular acceleration (degrees per frame cubed) fell from 2.990 to 2.341 for the head, 1.801 to 1.425 for the neck and 1.709 to 1.068 for the right forearm. Head acceleration peaked at 3.34 versus 3.37 degrees per frame squared. Maximum angular step grew slightly from 10.18 to 10.22 degrees. Check the sound onset and pursuit with check-gaze.mjs and the motion bounds with stance.py.

## Reading the motion through the ash

Keep the c514f8e animation, ash cache and camera. The shell now catches a wider warm reflection at grazing angles, with a weaker response on flexible seals. Compare 0, 26, 40, 53 and 71 against First Three Seconds for contact and release. The initial pane tilt follows Habitat. Over 361 poses the largest measured pad gap during holds was 0.572 mm, slip was below 0.001 mm and each planted sole had zero measured displacement. Repeat with the stance and validation scripts below.

Across the film, mean absolute RGB error against the original clip changed from 9.65% to 9.57% overall and from 13.04% to 12.68% in the astronaut region. Bright coverage rose from 0.18% to 0.47% against 0.56% in the reference. The eruption region worsened from 11.17% to 11.40%. Original-clip fingertip clearance, glove mask and tip area still fail the image comparison. The contact measurements use geometry and do not establish screen equivalence.

## Closing slump

Keep the operator turned toward the broken window. The shoulders rise relative to the helmet as the rib cage tips forward. After the initial impact response, use smoothed horizontal shoulder acceleration to drive a damped arm swing. Bake four integration steps per exposure, rotate the arm links and carry the glove with the forearm. This preserves the finger poses and gives the same result on a reverse seek.

Inspect 270, 306, 330 and 355 from the film camera and at yaw 0.92 and pitch −0.09 radians. In `stance.py`, measure horizontal wrist path length relative to the shoulder over 332–348. Against 7938d23 the left path grew from 5.8 to 49.6 mm and the right from 1.9 to 43.6 mm. Over 352–360 they travel another 4.7 and 4.5 mm. Check that the gloves clear the belt during the swing. Rebuild the ash cache from the final poses.

## Reaction to the falling core

At the breach, keep the first recoil. Let the helmet pick up the central piece of basalt after the split. The target is the position of spall cell zero two exposures earlier, transformed into the torso frame and solved from the moving eye. Ease into that target from 184 to 199, hold through 216 and turn back toward the seal. The collar shares the rotation with the head. Check the hose at 185, 199, 210 and 231 from both sides in the suit inspector.

Run `node tools/ashfall/check-gaze.mjs` against the exported palette. Between 195 and 216 the average angle between visor forward and the current central fragment fell from 46.32 degrees on dfeba6a to 8.99 degrees. It is 9.87 degrees at landing on 203. The peak angle to the breach over frames 243–282 remains 0.41 degrees. These angles describe the opaque visor, not the hidden eyes.

## Staggered glove release

Compare the change in height of each wrist from its last held pose to frame 42, with First_Three_Seconds.mp4 as the timing guide. The high glove falls 276 mm while the rail glove falls 114 mm. In 34c5e72 those distances were 175 and 100 mm. Keep contact through frames 33 and 36 respectively. Retime the arm swing in rotation space, lag the palm roll and reconstruct the sleeve and glove from the original link lengths. The local finger curls retain their own timing.

Check frames 30–71 with `stance.py`. Peak third differences of left and right elbow positions fell from 6.71 and 6.08 to 4.79 and 4.56 mm per frame cubed. Use `validate.py` to check the closest projected glove vertex against the moving pane and rail. Require increasing clearance during the first five intervals after contact, then over 10 mm clearance where the projections overlap through frame 68. The high cuff passes closest at frame 41 with 17.05 mm clearance in the latter interval. These are discrete samples, so inspect the release from above as well.

## Boot contact and swing

Review frames 37–100 at half speed in the film camera and from behind the suit (yaw 2.25, pitch 0.02 radians). Each set of airborne keys in `performance.py` starts one frame after liftoff and ends one frame before landing. Keep both endpoints locked. The offsets are in bind-space millimetres before the knee solve. After changes, run `stance.py` and `validate.py`, then rebuild the operator, packed take and ash field.

Against af83814, peak third differences in joint position fell from 10.89 to 9.35 on the left knee and 7.13 to 5.80 on the right. At the ankles the changes were 9.70 to 8.43 and 7.85 to 6.71 respectively, in mm per frame cubed at 24 fps. Peak left knee speed increased from 72.1 to 75.0 mm per frame. All four swings have a single clearance peak and both planted treads remain stationary. These measurements describe the rig, independent of reference image similarity.

## Launch cue and animation review

Compare the seated gloves and the step back in Final and Clay at half speed. The 361 delivered poses keep at least one boot transform fixed across every frame interval. The left boot settles at 86 and the right at 100. Knee flexion spans 20–82.3 degrees and elbow flexion spans 19.1–95 degrees across both sides. The seating test measures panel motion against the IK target, not the gap to every skinned finger.

Keep the source of the turn visible below the plume. At frame 111 the first fountain starts feeding the vent, holds through 36 frames of age and loses pressure over the next 42. Split the spark pool between near-vent streaks and wider ejecta. Review at 117, 135, 155, 181 and 347, including reverse seeks. Compared with 5069f45 the eruption-region RGB mean absolute error falls from 12.62% to 11.17% and full-frame error from 9.69% to 9.63% against the original film. The animation and camera are unchanged in this comparison.

## Installation, retreat and eruption

Keep both hands inside the opening shot, including the bottom edge of the near glove while the cartridge is tipped. Inspect frames 0, 15, 28, 35, 39, 42, 46, 50 and 58. Compare the contact and release to First_Three_Seconds and the lift to Habitat. The original Ashfall shot releases earlier, so its fingertip-clearance timing and glove mask still fail the original comparison.

The first twelve lens controls in [stage-space.js](../studies/ashfall/stage-space.js) follow the lift before easing out. Evaluate the uniform cubic spline at every integer frame from 0 to 125. Compared with 81ee314, peak anchor travel increases from 22.13 to 24.77 mm per frame, while peak second difference falls from 1.42 to 0.82 mm per frame squared. Peak pan step falls from 0.40° to 0.24°. These measure the authored camera path only. The lens matches the previous path from 120 through 360. Run `node tools/ashfall/orbit-clearance.mjs` after any move.

Keep momentum through frames 10 and 20. A clamped cubic spline in `performance.py` hits both marks and seats at 26. The Hermite form in `fittings.js` uses the same derivatives in metres and degrees per frame. After a timing edit, run [check_seating.py](../tools/ashfall/tripo/check_seating.py) with Playwright and Chrome installed. It collects WebGL vertex results for four points per quarter frame through release and rejects mismatches above 0.01 mm. Also run the skin and stance checks. Compared with ed67d90, the largest third difference in world wrist position during frames 0–26 dropped from 11.68 to 0.98 mm per frame cubed. This measures the hand trajectory, separate from contact error.

During the four steps, use the pelvis height curve before the leg reach limit. The low points absorb load during double support. Retain the exact ankle paths. The largest knee flexion change per exposure fell from 5.43° to 4.90° on the left and from 4.68° to 3.70° on the right. Check the final transfer around 86–90 in orbit.

The opening follows the installation in Habitat.mp4. Start the loose pressure cartridge 460 mm below the reveal, 270 mm out and tipped 18 degrees. Lift and seat all three layers together. Two mechanical contacts from First_Three_Seconds.mp4 land at exposures 26 and 29. Release the gloves on separate clocks. The eruption draws on the radial burst near seven seconds in Habitat.mp4. Retain the first eruption cue from Ashfall_Source.mp4 at 111. The blast starts at the crater while the worker’s hands are down.

The new lab shell and moving bezel use two text-prompted Tripo high detail masters, kept privately alongside the separate Smart Low Poly exports. The packed module has 19,291 triangles and the bezel has 11,924. The glazing, fracture and seal remain independent geometry. Run Blender 5.2 in background mode with [unpack_lab.py](../tools/ashfall/unpack_lab.py) and pass each realtime GLB after --. Run [pack_lab.py](../tools/ashfall/pack_lab.py) with the resulting NPZ and either module or bezel. Keep the image extracts next to the NPZ. Review the materials and silhouette from the roof and side in addition to the opening view.

[Stance checks](../tools/ashfall/tripo/stance.py) project the actual toe direction and knee bend onto the plane normal to each hip-to-ankle axis. Each pole now follows that boot with a small hip contribution. The guard shares the two segments’ hinge. Compared with 7071ec5, peak left deviation fell from 70.35° to 2.58° and right from 65.05° to 13.63°. Simultaneous boot transform changes fell from 42 frame intervals to zero. This checks the support timing and bend direction. It does not measure pressure under the foot. Inspect the step from front, rear and both sides.

For the opening grip, compare First_Three_Seconds.mp4 at 0, 0.75, 1.25 and 1.5 seconds. Keep the lower left hand fanned across the raised frame while the right presses the glass. Both hands follow the carried panel in its own coordinates. The upper hand releases after frame 33, the near hand after 36. Inspect 37–55 for clean clearance and wrist rotation as the elbows drop. [Validation](../tools/ashfall/tripo/validate.py) skins the indexed glove vertices against the panel geometry. Track the same distal vertex on each digit relative to the window pivot, removing both pitch and translation. Check that all ten stay on the intended surface. The left fingers brace the rail, the left thumb meets the recessed pane and the entire right hand presses the pane. Measured gaps are under 0.6 mm and the largest movement of a tracked point during the hold is under 0.001 mm. After separation the little finger relaxes first and the index last, four exposures apart. The measurements cover the modeled collision surfaces, without simulating glove compression.

The first animation pass samples unconstrained motion. The second filters the pelvis, wrists, elbow poles and head targets before solving the two-link chains. Preserve the sound cue at 111 and the approach through 181. Allow the visor to continue down briefly after impact. Check head rotation relative to the chest. The shot-specific limits measure the complete helmet turn across the collar and neck. They are animation checks, not medical limits.

| Motion check at 24 fps | 13ca836 | Revised |
| --- | ---: | ---: |
| Maximum right elbow bend change per frame | 25.59° | 6.18° |
| Maximum right knee bend change per frame | 21.64° | 4.68° |
| Maximum left elbow bend change per frame | 13.69° | 8.29° |
| Maximum left knee bend change per frame | 12.40° | 5.43° |

Measure the bend between the forearm and the line from the wrist to the middle knuckle. Compared to 37031e2, peak left bend at pickup fell from 86.4° to 67.1°. During release (frames 33–64), the right peak fell from 74.2° to 47.6°. Peak glove rotation per frame fell from 8.28° to 6.48° on the left and 13.87° to 11.97° on the right. Compared with e2213ef, turning the high glove upright raises its peak wrist bend at pickup from 58.4° to 67.1°. These are shot measurements in the delivered rig. The second pass smooths the free glove as a unit about its wrist pivot, leaving local digit rotations and the pressure poses intact.

Check forearm twist even when elbow flexion passes. For each pair of adjacent world rotations, convert the relative rotation to a rotation vector in world space. Take consecutive differences of those vectors before measuring their lengths so a sudden reversal remains visible. Compared with f395da8, the right forearm’s peak step fell from 17.1° to 11.6° and the largest velocity change fell from 6.5° to 2.4° per frame squared. The free arm pass filters orientations and reconstructs the links from the shoulder at fixed lengths. Its weight is zero while the fingers press the glass. For the high hand, isolate the rotation about the forearm after it clears the glass. Apply it through the wrist to the whole glove from frames 40–64. Compared with a10b423, its peak orientation step fell from 11.97° to 10.36° while the maximum wrist bend during release stayed at 47.6°.

Keep the initial recoil at frame 111 and let the chin finish tucking at 114. Use a least squares fit on the unwrapped angles in chest space for frames 111–119, pinning three samples on each end outside the interval. The cost is squared departure from the pose plus 3.7 times squared third differences. Weight frame 112 fivefold to preserve the first sharp reaction. Validate on the exported world rotations. Compared with a10b423, peak head jerk fell from 5.01 to 2.98 degrees per frame cubed and peak angular acceleration from 4.93 to 3.33 degrees per frame squared. Neck jerk fell from 2.90 to 1.80 while its peak step rose from 5.20° to 5.25°. These limits apply to this shot at 24 fps.

Shift the pelvis toward each supporting boot before lifting the other foot. Pitch the boot during the swing only and return to the original ground transform before taking weight. The left boot stays planted on 0–37, 53–70 and 86–360. The right boot stays planted on 0–54, 69–87 and 100–360. The skinned tread samples show zero displacement in each interval. Compared with 0752fb2, the intermediate contacts move 32 mm on the left and 79 mm on the right. The pelvis lowers during the last transfer. Between frames 86 and 90, minimum right knee flexion rises from 17° to 36°. Measure the lowest point of the skinned tread on every frame. Each swing must clear the deck, reach a single peak and settle without bouncing. The four peaks are 42.0 mm at frame 45, 35.8 mm at 63, 45.2 mm at 79 and 34.7 mm at 94.

Rebuild the local ash when these paths change. A ring of displaced dust follows each descending sole. Check all four landings for increased local curl over the preceding stride apex.

The film uses a continuous cubic spline and holds the torn window after impact. In the 1280 × 704 captures, optical tracking of the lab on the left gave peak displacement of 7.94 px/frame versus 32.81 previously and 6.93 in the original clip. Vertical displacement from frames 185 to 205 was −51.7 px versus −361.0 previously and −29.3 in the clip. A gradual 116 mm drop from frames 169 to 233 raises the broken seal in the final composition. The settled opening mask error fell from 13.78% to 7.28% across 136 frames. The two vent ignitions and the first glass glint register at 111, 331 and 181 respectively. The bright tip area error fell from 16.83% to 3.02%. The center offset rose from 24.06 to 24.94 pixels. The local ballistic path and strike point remain unchanged. The new installation differs from the old fingertip release and glove mask. These measurements do not establish an overall match. The opening framing and release timing deliberately differ from the original.

After impact, follow the fragments down, then look back to the hole over frames 222–243. Keep the visor on the breach for 40 exposures before easing out through frame 306. Use the pane contact from `flight-world.js` in the rig's bind coordinates. Update the eye estimate as the neck rotates. Run `node tools/ashfall/check-gaze.mjs` on the exported skin stream. Compared with a7c02fa, mean visor axis error during the hold fell from 12.10° to 0.20° and peak error from 14.51° to 0.41°. This measures helmet aim using an approximate eye position.

Lower the far arm over 219–261 and the near arm four exposures later. Keep both gloves hanging relative to gravity as the torso bows. Spread the return turn through the waist and rib cage, leaving the pelvis and planted legs alone. Compare frames 215, 244, 270, 294, 315 and 340 from the film camera and free orbit.

Against the original clip, mean RGB error in the astronaut region across 182–360 rose from 13.04% to 13.10% compared with a7c02fa. The stare at the hole increased the difference across 243–282 from 13.32% to 13.57%. The slump across 306–360 improved from 13.30% to 13.24%. The region includes moving ash and the background. Use the visor measurement above for the direction of the look.

During frames 182–360, measure the nearest skinned glove vertex to the trunk or lower body. Exclude the arm, shoulder and hose. The right minimum is 23.9 mm at 313 and the left minimum is 23.7 mm at 269. Check skinned forearm clearance from frame 227 as well. The closest samples are 18.6 mm on the left and 22.7 mm on the right. This sampling catches a glove drifting into the belt but cannot guarantee continuous triangle separation. Keep the IK targets and the helmet tracking through impact unchanged.

## Character

Start with the supplied Tripo downloads. Keep both originals private. Verify both input hashes in [inputs.py](../tools/ashfall/tripo/inputs.py). The build preserves the low-poly vertex positions at scene scale, UVs and triangles. It groups the helmet indices for inspection. Only one skinned performer renders in the scene. The 1,352,998-triangle model supplies the bake.

- Project the existing UVs through a 16 mm cage and trace 24 cosine-weighted directions at 3,067,800 covered samples. Combine 44 mm occlusion and 6 mm cavity in red. Retain roughness and metalness in green and blue with a lower roughness on the dark visor. Extend the borders by eight texels. Keep both supplied 4096Â² base and tangent normal images. Recompute a tangent frame on the original UV seams.
- Separate glove and holster influences by connectivity below the armpit. Weld weight calculations across duplicated UV vertices. Anchor the pack to the chest, separate the visor from the neck, and distribute the existing hose between the moving helmet and pack using seven guides. Four extra joints share the elbow and knee rotations. Fit shoulder, hip, knee and ankle weights across representative poses, then keep at most four normalized influences per vertex.
- Retarget the established 24 Hz blocking from 7a826e7. The private reference sets the timing of the main beats. Only the joint curves survive from the earlier actor. The raised hand rolls off the pane before the bracing hand peels off the lip. At the first audio attack the helmet tucks, turns over the shoulder and follows the fireball. Both arms react to the strike. The helmet follows the falling debris, turns back to the hole and drops before the shoulders. The operator stays bowed as the second jet starts. The baked animation in Blender can be edited via the eight bone collections. Rebuilding overwrites those edits, so save variants separately.
- The gallery and inspector share one pose stream. The GPU can use the indexed weight table on devices with a large enough uniform block. Smaller blocks use direct attributes. The 76 matrices take 4,864 bytes per frame. The crease view shows dihedral changes above about 20 degrees on the supplied triangles.

## Rebuild

Use Node 24.16.0 for the shared flight path and Python 3.12.13, NumPy 2.5.5, SciPy 1.18.1, Pillow 13.0.0, Numba 0.68.1 and embreex 4.4.0.post1 for the actor. Run from the Pages repository root with private inputs outside this tree. The intermediate ORM JPEG and blocking archive are independent checkpoints. Regenerate blocking only with the original commit available. The current archive already contains it.

```powershell
python tools/ashfall/tripo/transfer.py $low $high $orm
python tools/ashfall/tripo/build.py $low $orm
python tools/ashfall/tripo/validate.py $low
python tools/ashfall/tripo/stance.py
python tools/ashfall/tripo/check_seating.py
python tools/ashfall/tripo/footprints.py
python tools/ashfall/pack-operator.py
python tools/ashfall/pack_take.py
python tools/ashfall/ash/bake.py
node tools/ashfall/ash/weather.mjs
node tools/ashfall/ash/pack.mjs
node tools/ashfall/ash/check.mjs
blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/ashfall/tripo/editable.py
python tools/ashfall/pack-operator.py --check
node tools/ashfall/check-take.mjs
node tools/ashfall/check-gaze.mjs
node tools/ashfall/check-skin.mjs
node tools/ashfall/check-wire.mjs
node tools/ashfall/solve-launch.mjs --check
node tools/ashfall/seat-spall.mjs
node tools/ashfall/check-flight.mjs
node tools/ashfall/seat-runoff.mjs --check
node tools/ashfall/check-melt.mjs
node tools/ashfall/orbit-clearance.mjs
python tools/ashfall/mix_opening.py $reference $windowClip $mixedWav
python tools/pack-gallery-audio.py --check
python tools/pack-gallery.py
python tools/pack-gallery.py --check
```

Use Blender 5.2.0 LTS. The editable scene contains the animated astronaut. The habitat, lens, effects and lights run in WebGL. With the checked-out site served at `$site`, use the existing Chrome, Playwright, OpenCV and FFmpeg environment. Pass directories outside the repository for both captures. Use Habitat as the second input to mix_opening.py. The supplied Ashfall performance continues after the new contact mix. Encode the resulting stereo WAV with the film.

```powershell
python tools/ashfall/capture.py $native --site $site --views --profile --verify-break --verify-shell
python tools/ashfall/preview.py $native
python tools/ashfall/compare.py $native --reference $frames --depth $depth -o $report
python tools/ashfall/landmarks.py $frames $native
python tools/ashfall/capture.py $film --site $site --double
ffmpeg -framerate 24 -start_number 0 -i "$film/%03d.png" -i $mixedWav -map 0:v:0 -map 1:a:0 -map_metadata -1 -vf "scale=1920:1056:flags=lanczos:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -threads 10 -preset medium -crf 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -c:a aac -b:a 256k -ar 48000 studies/ashfall/ashfall.mp4
```

### Checking the editable animation

Run the saved-file comparison separately to check an existing Blender export without overwriting it. The optional final path defaults to the published operator file.

~~~powershell
blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/ashfall/tripo/editable.py -- --verify-only
~~~

For each frame the check evaluates Blender’s deformed mesh, computes the GLB skin independently and compares corresponding world positions. Reject a missing image, a different source hash, nonfinite distances or a peak difference of 0.05 mm or more. This tests export parity. Inspect the shoulder, hose sockets and helmet clearance separately in motion. Rebuild the local ash field whenever the head moves. Its pressure boundary follows the head matrix.

The [home tile](../tools/ashfall/preview.py) uses all 96 exposures from 103 through 198. Its canvas follows its own video callback. Check the pause control, panel close, reduced motion and reopen with [home.py](../tools/ashfall/home.py). The other preview tiles share the existing sheet.

## Camera and performance

The reference is an AI-generated timing guide. Keep the window rigid and let the lens follow the action. The old keyed rock changed radius from 232 to 163 mm. At the break its nominal surface was 38 mm short of the glass and its projected contact was 152 mm from the fracture centre in the pane plane. These are measurements of the previous implementation. The source film has no reliable depth or physical scale.

| Frames at 24 fps | Action | Constraint |
|---|---|---|
| 0–36 | Lift the cartridge, press it home, peel the hands off in sequence | Fit fingers against the moving seal with the original arm lengths. |
| 37–110 | Step back to admire the repair | Keep boots planted between steps and leave room for the vent. |
| 111–180 | Flinch, turn and track | Use a constant 163 mm collision radius. The mantle, spray and smoke expand separately. |
| 181 | The glass fails | Place the centre one radius along the pane normal from the tear. Emit shards from the glazing and hold the sightline through contact. |
| 182–228 | Splatter and double take | Hold the break through 188. Let the fragments drop out of view. Tilt down in free orbit to inspect the landing. |
| 229–288 | Return to the ruined repair | Hold on the astronaut and torn seal while the arms drop. |
| 289–360 | Resignation and second eruption | Lead with the head. Hold the bow through ignition at 331. |

The [flight solve](../studies/ashfall/flight-world.js) uses a fictional low-gravity setting of 2.7 m/s². Incoming flight uses quadratic drag. The hot layer stays on the window as ten basalt fragments ricochet. Each follows gravity to its first contact and skids to rest. The largest fragment drives the nearby light and the compact wake after separation. Seven hose guides span the moving helmet and pack. See the [impact notes](ashfall-impact.md) for contact heights and timing.

### Following the fireball

The first audio attack is at frame 111 (4.625 s). The chin tucks over three frames before the shoulder turn. The broad weight transfer in the original blocking competed with the look. Blend toward the frame 110 stance during flight and solve the knees to the existing ankles. The spine carries progressively more rotation toward the shoulders. Release the constraint from impact through frame 197 so the suit can recoil. The helmet follows the rendered flight with two iterations for the moving eye position. Ease the turn across the crown toward the window to avoid an azimuth flip.

Run [check-gaze.mjs](../tools/ashfall/check-gaze.mjs) on the current stream. The optional previous-take argument asserts identical upper-body animation during the pursuit and is only for changes that should preserve that performance. For a comparison with 2905352, check every foot and toe transform directly. All were unchanged.

Finish the turn toward the boot heading over frames 82–109. Distribute it across the pelvis (12°), chest (21°) and gaze (17°), then keep the pelvis settled until impact. From frames 110 through 181 the hip pivot moves at most 9 mm and turns less than 2°. The chest forward vector turns 26.76°. Allow the upper spine to bank 10° as the visor tracks over the shoulder. Measure the combined head rotation relative to the chest, since independent Euler checks missed an excessive 98.2° turn in 7fb29fa. The peak fell from 89.57° in 2905352 to 87.25° here. Peak neck speed increased from 5.25° to 6.09° per exposure.

The [flight check](../tools/ashfall/check-gaze.mjs) measures the angle between the visor axis and the line from the approximate eye point to the rock. Compared with 2905352, the mean offset during frames 127–181 fell from 30.07° to 21.78°. At 127 the offset is still 36.54°. The vent starts behind the astronaut, so the visor cannot align directly at first. Protect the combined neck limit through the ascent. Guide the chin lift with the projection of the rock onto the vertical plane of the look direction and unwind before the overhead crossing. The offset falls below 4° at 176 and reaches 0.30° at impact. This measures the helmet. Eye motion inside it is invisible.

The vent starts nearly behind the suit. An over-the-shoulder look implies eye movement behind the opaque glass. The helmet axis is 53.0° from the stone at 127, 42.1° at 140, 35.3° at 150, 24.4° at 166, 3.4° at 176 and 0.3° at contact. Holding the torso back increases the early offset. The visor tracks the overhead crossing and descent more closely. Watch frames 96–198 at yaw 0.56 and 1.62 radians, pitch 0.03, to see the stance and check the breathing hose over the pack.

### Seating the gloves

The supplied hands have different jobs. The left glove braces the raised lip. The right glove presses the recessed outer pane. In [performance.py](../tools/ashfall/tripo/performance.py) keep the native segment lengths. Place the wrist in the local seal basis U, Y and N before the elbow solve, and use separate roll and opposition curves. BRACE and PRESS give flexion and finger spread in degrees. Apply spread only at the knuckles. The thumb has its own opposition and flexion. Fade each grip on its own release clock.

Check the nearest skinned vertex against the triangulated glazing and raised seal on every held exposure. Measure withdrawal along the same surface normal. The gap must grow on all five exposures after each release. In this take the right glove moved from 0.43 mm at 33 to 53.57 mm at 38, and the left from 0.45 mm at 36 to 52.78 mm at 41. Watch frames 8, 26, 33, 36 and 41 in the film and at an oblique angle. Check for a thumb cutting through the palm, a gap opening under the planted fingers or one glove crossing the other.

The closest vertex check cannot prove continuous contact or detect every intersection between fingers. The image-space test includes the background behind the fingertips. Use the wider glove comparison alongside it. Rebuild the GLB, weight table, Blender file, packed take and near wind field after editing the curves.

## Fire, smoke and molten ground

The [lava channels](../studies/ashfall/ground.js) move in world space. The vertex shader pulls troughs below the terrain used by the camera sweep. The current stretches around slow clinker. The crust splits over low mounds and closes again downstream. Dark rafts collect along the edges. Raised folds carry broken reflections of the sky, while the open seams expose the moving melt. The raised rock banks interrupt the flow. One instanced draw carries 1,016 droplets from 32 gas pockets and 620 drifting flecks. Seed 92533 and the shot clock reproduce each burst after a seek. Moving a bend requires updating the bank placement and checking visibility from the landing shot.

The [molten impact](ashfall-impact.md) couples the wake to the flight path. The rind breaks apart at the window. One heavy lobe clears the sill first. A smaller one sticks longer and cools faster. The [plumes](../studies/ashfall/plumes.js) roll at different rates on the interior and the edges. Test the bright tip against the sky, then test the smoke against the second eruption. Keep the falling debris and the astronaut legible in both views. The second fountain opens into a wider fan for its first pressure pulse. Compare the width of the incandescent base and its reflected light on the helmet as the astronaut bows.

## Validation

All 361 GLB samples agree with browser skin matrices to 0.00000027 maximum element error. Blender reopened the packed textures and matched all 15,466 vertices within 0.00256 mm on all 361 poses. The peak occurred at frame 0. Closest glove points during the holds measured 0.449 mm on the left and 0.433 mm on the right. The 99th percentile of maximum triangle edge extension was 15.08 mm. The largest extension was 43.21 mm. Tight folds can still compress or stretch.

The touch at 181 was the only pane contact in 969 trajectory samples. The intact flight sphere cleared the skinned astronaut by at least 696 mm at the sampled poses, with the closest approach at 176. The [GLB validation](../tools/ashfall/tripo/validate.py) tested bounding spheres for the ten shards against the 15,466 animated vertices at each frame from 181 through 360. The smallest clearance was 281.1 mm at 204. These checks exclude spray and glass. The [flight check](../tools/ashfall/check-flight.mjs) also measures rigid motion and ground clearance on the actual fragment geometry.

The final capture includes 40 alternate views, four diagnostic modes at eight timestamps, four manual launches and seek repeats. The camera sweep passed 3,317,229 samples against the terrain and habitat proxies. Chrome 159 on an RTX 4090 at 1280 × 704 measured 3.0 ms median, 4.7 ms p95 and 12.6 ms maximum synchronous drawing time in the capture benchmark. These measurements exclude presentation and do not establish phone or tablet performance.

## Camera registration

Render a native colour take and a second, sparse depth pass from the same revision. Use a separate empty directory for the depth pass. The [capture tool](../tools/ashfall/capture.py) reads the real depth attachment before heat distortion, packing positive camera Z in millimetres into red and green, up to 65.535 m. Opaque surfaces supply the depth. Reflections, smoke, transparent particles and disocclusions can mislead a fit.

~~~powershell
python tools/ashfall/capture.py $take --site $site
python tools/ashfall/capture.py $depth --site $site --lens-depth --frames 0 38 79 95 181 232 360
python tools/ashfall/lens_fit.py $reference $take $depth
python tools/ashfall/lens_fit.py $take $take $depth
~~~

The [solver](../tools/ashfall/lens_fit.py) estimates small corrections using luminance gradients at three blur scales. It uses the 1280 × 704 projection and the pivot in [stage space](../studies/ashfall/stage-space.js). Update the derivatives and depth conversion if the lens changes. The last command should return exactly zero translations and rotations. It did so on all 13 sample frames in the control run.

Use the estimates to guide a few continuous keys. Convert the millimetres and milliradians to metres and radians, with positive Y down. Leave the character, lab and effects on one clock. Render all frames again, inspect the overlay, run the camera sweep and check the glass strike both ways. The reference and depth passes stay offline. No image warp runs in the player.

## West flank vent

The [caldera](../studies/ashfall/caldera.js) and [hot gas](../studies/ashfall/plumes.js) share the fissure position in the lab. Follow the opening from the close view through the retreat. Keep the gas attached to the incandescent stone and let the pressure fall as the view widens. The volume adds one bounded draw with 16 samples or nine for coarse pointers. Check grazing views because the entry face has a depth test but the march can still include gas behind the slope.

## Installation and light

The [visor movement](../tools/ashfall/tripo/performance.py) raises the chin during contact and again as the operator pulls back to inspect his work. It returns to the existing animation by frame 104. The supplied mesh, UV layout and textures are retained. Two independent builds from the local low-poly file and the same ORM image produced identical GLB and animation bytes.

At the close angle, check the amber line on the near carriage against the narrow edge of the laminate. The reflection on the [metal](../studies/ashfall/habitat.js) follows the eye direction around the upright. The rolled far bevel and the gasket have separate responses. The liner stays darker when the cut is exposed. A wider return made a second bright border.

The [basalt](../studies/ashfall/ground.js) catches grazing light along its raised contours. Heat falls off across the dark facets with distance from the molten bed. The western saddle and suspended ash start in low orange light which fades during the withdrawal. Inspect both banks in orbit. Raising the intensity of the entire bed widened the flow and obscured the darker plates.

## Comparison before the stance revision

The following full-frame breakdown records build 427438a. The new stance retains the four event timings at 21, 111, 181 and 331. Fracture differences in the new capture measure 77,527, 78,554, 77,669 and 78,157 pixels at 181–184. The glove and settled opening still miss the 8% target.

The [storm pass](ashfall-air.md#powder-visibility-and-charge) gives the volcano a history of older flow fronts and repeated cuts. Wind shelters trap powder behind rock and machine details. These changes deliberately depart from the guide. Compared with 4348ccb, mean full-frame RGB error fell from 9.24% to 9.03%, structural loss from 51.87% to 51.32% and motion error from 3.97% to 3.90%. [Light through the saddle](ashfall-horizon.md#light-through-the-saddle) improved the western landscape. The astronaut region rose from 11.09% to 11.15% RGB error and the projectile region from 10.88% to 11.06%. These masks cover more than the individual objects. The pose stream and flight path are unchanged. The original 8% target remains unmet.

The camera sweep tests the new elevation profile. The glass broke at 181. Paired intact and normal renders matched through 165–180. The first four affected frames differed by 77,549, 78,503, 77,658 and 78,223 pixels at 1280 × 704. The two-frame glint test now detects the flash at 181. See the [impact measurements](ashfall-impact.md#measuring-the-approach).

Glove release and both eruptions matched the guide at 21, 111 and 331. All 61 bright wake tips were detected across 120–180. Mean area error was 7.24%. Mean centre offset was 5.30 pixels. The mean offset relative to the projected stone diameter was 6.07%.

The fingertip patch averaged 18.55% mask disagreement, unchanged from 4348ccb. The timing of the glove release is unchanged. The opening averaged 14.34% from 225 through 360, down from 14.93% in 4348ccb. The worst case rose from 97.71% to 98.85% at 237. The lens holds the floor while the guide returns to the window. Both masks use 100 × (1 − intersection over union).

The overlapping masks below use the original camera. Their contents change as the lens moves. Structural loss is 100 × (1 − luma SSIM). Motion compares consecutive signed luma changes. See the [earlier effects study](ashfall-tripo-effects.md) for the preceding camera and lighting experiments.

| Region | Frames | RGB | Luma | Structural loss | Motion | Heat | Peak RGB (frame) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full | 361 | 9.03 | 8.85 | 51.32 | 3.90 | 0.82 | 12.78 (229) |
| Astronaut | 361 | 11.15 | 11.06 | 75.34 | 6.53 | 0.31 | 13.65 (194) |
| Hatch | 361 | 10.70 | 10.55 | 63.99 | 4.65 | 0.60 | 17.60 (183) |
| Glass | 361 | 11.37 | 11.30 | 64.79 | 4.79 | 0.72 | 19.83 (237) |
| Landscape | 361 | 8.28 | 8.08 | 43.58 | 3.09 | 1.03 | 12.75 (229) |
| Crater | 361 | 9.74 | 9.54 | 51.75 | 3.45 | 2.16 | 14.79 (235) |
| Sky smoke | 361 | 7.80 | 7.65 | 29.04 | 2.13 | 0.92 | 14.61 (65) |
| Lava field | 361 | 8.97 | 8.75 | 66.16 | 4.44 | 1.25 | 12.05 (1) |
| Hot pixels | 361 | 24.76 | 26.22 | 72.41 | 6.88 | 13.59 | 45.28 (205) |
| Gloves | 35 | 10.54 | 10.47 | 62.67 | 5.53 | 0.27 | 11.54 (0) |
| Eruption | 82 | 8.79 | 8.60 | 39.28 | 3.43 | 3.03 | 10.74 (156) |
| Projectile | 102 | 11.06 | 10.53 | 62.77 | 10.36 | 1.08 | 21.19 (182) |
| Projectile context | 102 | 11.26 | 11.10 | 57.68 | 9.88 | 2.22 | 22.39 (182) |
| Wake | 84 | 9.68 | 9.43 | 48.96 | 6.61 | 3.25 | 16.67 (115) |
| Broken glass | 180 | 12.48 | 12.41 | 71.67 | 3.92 | 0.88 | 19.83 (237) |
| Hole | 180 | 9.91 | 9.84 | 59.75 | 3.81 | 0.07 | 21.29 (237) |
| Fragments | 32 | 10.11 | 9.91 | 57.14 | 5.97 | 0.17 | 11.57 (202) |

### Reviewing the window press and pursuit at 24 fps

Use the first three seconds of the installation clip for hand intent. In the opening the left hand braces the raised lip and the right hand spreads against the recessed pane. Inspect frames 0, 16 and 32 from the film camera and a grazing orbit. The hands release in sequence after the seat. The older source video clears the fingers at 21, so its silhouette and clearance detector cannot stand in for contact verification.

Run the Tripo validator against the supplied low-poly file. It now measures flexion from joint centres on every exported frame, with zero at full extension. Relative helmet rotations use the bind-corrected palette. Compare the angle between successive orientations, including the brief pursuit before fracture. These are regression limits for this choreography, not anatomical limits.

| Exported motion | Range in degrees | Largest change per frame |
|---|---:|---:|
| Left knee | 20.01–82.26 | 3.96° |
| Right knee | 23.81–81.84 | 3.42° |
| Left elbow | 21.85–78.25 | 4.96° |
| Right elbow | 20.98–99.03 | 6.02° |
| Head relative to upper chest | up to 86.87 | 9.37° |

The sharpest turn is 177–178. Review it in motion with the projectile visible. All six measured boot holds had zero sole displacement. Deliberate steps peak at 45, 62, 79 and 94. The largest fingertip gap across the holds was 0.572 mm. The camera follows a cubic spline over the opening and flight apex. Keep these lens changes independent of the hand targets, joint solves and fracture clock.

### Bracing arm follow-through

Compare exposures 42, 46, 49 and 52 with the installation clip at 24 fps. At 42 the glass wrist has dropped 242 mm while the bracing wrist has dropped 97 mm from their respective latch positions. The left wrist reaches a 347 mm drop by 49, previously 308 mm. Its fingers stay fixed through 36. Inspect both the orbit along the jamb and the side view for cuff clearance.

The free swing accelerates after the initial peel. A second smoothing pass on the left arm includes the outward clearance arc. Weight large third differences in the rotation matrices more heavily, pin the three end samples on either side, project back onto rotations and reconstruct the links from the shoulder. The test in stance.py measures third differences of exported joint positions in mm per frame cubed. Compared with 2b1fcea the wrist peak fell from 4.48 to 4.35 and the elbow peak from 4.74 to 4.38 over frames 30–71. Regenerate the pose stream, GLB, Blender source, packed geometry and ash cache together.

### Screen-space brace check

Run `python tools/ashfall/tripo/brace_motion.py <installation-frames> <capture>` on 1280 × 704 frames at 24 fps. Use the first 27 frames from First_Three_Seconds.mp4 and the corresponding native renders. The tracker follows an initial glove patch in each shot and discards features that fail forward and backward tracking. Check the selected crop when changing the lens or staging. The measure excludes the initial position offset and cannot establish fingertip contact.

Against 83e9356 (use `--center 322 504` for that take) the vertical span dropped from 126.18 to 16.83 pixels. The clip spans 10.58 pixels. Mean displacement error fell from 81.72 to 20.74 pixels. The hand still moves about 21 pixels less to the left than in the clip. Keep the separate full-frame and silhouette comparisons in the review.


### Shoulder and helmet during installation

The left elbow now bends while the worker takes the weight and starts to extend as the seal takes over. Check the four flexion samples in stance.py. The camera and fixed pane targets are unchanged from e2dae9c.

| Frame | Previous left elbow | Revised left elbow |
|---|---:|---:|
| 0 | 18.69° | 46.48° |
| 12 | 23.47° | 58.69° |
| 20 | 44.54° | 61.12° |
| 26 | 49.05° | 53.22° |

The shoulder leads the press. The collar extends as the visor rises to the upper seal. Run brace_motion.py as above to track the rigid ear fitting on the same 27 exposures. On e2dae9c use --helmet-center 764 163. The revised starting centre is 729 177. Motion error relative to each starting point fell from 17.83 to 6.37 pixels. The bracing patch error moved from 20.74 to 21.04 pixels. These are feature tracks at native resolution, so recheck both crops after any framing change. Confirm the air hose, upper cuff and visor clearances in a side orbit before approving a new pose.

### Following the impact through the chest

Use the installation clip through the press and the original film for the recoil and settling of the gloves. Inspect frames 176, 184, 196, 203, 222 and 248 from the film camera and in orbit. Leave the feet and pelvis on their existing tracks. The upper spine begins to pitch at 170, shares the turn as the fragment falls and unwinds during the return to the broken seal. The falling fragment target lags by one exposure. The glove drop starts 13 exposures later than in 6c5fd31, with the far glove still leading by four frames.

Run `python tools/ashfall/tripo/stance.py <previous-take.bin>` and `node tools/ashfall/check-gaze.mjs` after rebuilding. The relative step uses the angle of the rotation between consecutive chest-relative helmet orientations. The fall arc measures the largest displacement from neutral. Jerk is measured in degrees per frame cubed. The other measures are in degrees.

| Measure at 24 Hz | 6c5fd31 | Revised |
|---|---:|---:|
| Largest relative step, frames 153-216 | 9.37 | 8.18 |
| Largest relative arc, frames 195-216 | 82.66 | 70.32 |
| Peak helmet jerk, frames 153-181 | 0.896 | 0.651 |
| Peak helmet jerk, frames 181-216 | 0.742 | 0.594 |
| Peak neck jerk, frames 181-216 | 0.426 | 0.441 |
| Mean visor offset from falling fragment, frames 195-216 | 2.46 | 1.60 |
| Mean visor offset during approach, frames 127-181 | 17.58 | 17.74 |
| Largest relative arc, entire take | 86.87 | 87.49 |

The full-take arc includes the overhead turn. Check the collar, shoulder clearance and hose from the back as well as the visor silhouette. The first 151 pose samples and every hip, leg, foot, knee guard and toe transform matched the previous palette. The six measured sole holds had zero displacement. The tests use an estimated eye point inside the helmet.
The 361-frame native RGB mean error against the original moved from 9.545 to 9.554 percent. The early glove mask and release frame still differ from the original due to the later installation reference.

### Glove loading through the latch

At the seated pose project the line from the wrist to the middle fingertip into the plane of the pane. Measure from the leftward rail direction toward vertical. The brace moved from +3.72 to -7.26 degrees, the pressing hand from 71.34 to 79.34 degrees. The lower wrist moved 9 mm toward the edge and 10 mm up. Each finger has its own curl and spread to stay on the narrow rail. The thumb lands on the glass. The upper glove remains spread on the glass through 33. The lower glove holds through 36.

Run stance.py against the preceding take.bin and validate.py against the source GLB. Relative to fff130f, maximum wrist flexion during the release interval changed from 52.75 to 50.16 degrees on the left and from 49.08 to 53.29 degrees on the right. The largest measured gap at a pad was 0.572 mm. Maximum measured slip was under 0.001 mm. No leg or pelvis transforms changed.

Use a local server with the same base path as Pages. Run `python tools/ashfall/tripo/check_contact.py http://127.0.0.1:8289/Bradd_VFX/ <capture-folder>` in the browser test environment. This compares two renders with the same palette. Only the glove occlusion and reflection are disabled in the control. Check that the shadows remain through the latch, separate with the fingers and disappear by 54. Seeking back to 36 must produce identical pixels. Use the installer clip to judge the action and inspect the pose from both sides in orbit.

The bracing patch still moves 21.6 pixels less to the left than the clip through frame 26. Against the original film across 361 frames, RGB mean error moved from 9.554 to 9.559 percent. The original glove mask and release time still disagree with the chosen installation clip.

### Opening camera and glove travel

Keep the pane, finger contacts and boot supports in their shared space. The first seven camera controls change translation only. The existing cubic spline rejoins the previous path at frame 70. The lens turns at the same rate as before, keeping the sky steady during the push.

Run `python tools/ashfall/tripo/brace_motion.py <installer-frames> <capture-folder>` at 1280 by 704 and 24 Hz. Use frames 0 through 26 of First_Three_Seconds. Compare displacement from each starting point so differences in glove size and framing do not count as travel. Check the final offset independently to catch an early stop.

| Measure in pixels | aaba7d9 | Revised |
|---|---:|---:|
| Bracing glove mean displacement error | 20.98 | 5.34 |
| Bracing glove leftward travel against 43.22 in the clip | 21.63 | 42.24 |
| Helmet fitting mean displacement error | 6.24 | 3.16 |

The glove ends 1.77 pixels from the reference displacement. The upper glove starts more upright than in the clip. The comparison measures travel, so check the spread and release by eye too. Across the first 72 frames the mean RGB difference from the installation clip increased from 12.02 to 12.12 percent. This change favors motion. The rig and all six sole holds are unchanged.

### Upper glove lift and second contact

In First_Three_Seconds the right glove starts in contact, separates visibly, then turns upright for the push. This supersedes the continuous upper hold described above. The left hand carries the rail through frame 36. Measure the right pads at frame 0 and again from 16 through 33. Reset their material point origins on landing. Check the intervening gaps for a single smooth positive arc. The glass and fingertip shadows share the pose palette.

The raised hand turns from 51.34 to 79.34 degrees in the pane basis. The wrist lifts 70 mm along the pane normal and the fingers curl separately. The closest point on the glove clears 63.66 mm at frame 8. The two cubic segments on each side of the apex meet at continuous velocity and acceleration. Peak wrist jerk over the lift and landing is 2.98 mm per frame cubed at 24 Hz. Run stance.py and validate.py to measure the distinct lift and hold intervals. Check the film view at 0, 4, 8, 12 and 16 with check_contact.py.

Against 1131282 the pose changes affect only frames 0 through 15. The leg and pelvis matrices match throughout. Blender reconstruction across all 361 poses differs from the source palette by at most 0.003 mm at the vertices. The mean absolute RGB difference in the upper glove crop (x 255 to 534, y 68 to 323, 1280 by 704, frames 0 through 16) falls from 12.01 to 11.28 percent against the installation clip. The reference hand still appears more edge-on during the lift.

### Closing sigh and window seating

The right hand settles onto the right thigh on frame 332 and the left hand follows at 334. Both targets live in the local upper-leg frame. The shoulders can keep dropping while the elbows bend and the boots stay planted. This replaces the late free swing. The camera follows the action down by shifting the stage vertically over frames 291 to 337 so the hands remain visible.

Validate the delivered palette with stance.py and validate.py. Check wrist travel in the thigh frame from 334 to 360, distances from the deformed gloves to the thigh vertices, and clearance from the rest of the body. The previous blanket 20 mm clearance prevented this action. It still applies to every other body region through the sigh. Check both arms from the side and back in orbit. The pose up to and including frame 304 matches b8dccb6.

Run `python tools/ashfall/check_window_depth.py <site-root> <capture-folder>` with the same environment as capture.py. Compare LESS and LEQUAL at identical times to isolate equal-depth draws. The gasket land sits 3 mm behind the retaining face. The long metal returns at drafting coordinates 118 and 127 have transverse depth to separate them from the parallel jamb walls. At 1280 by 704 the frame 35 count dropped from 8,810 to 23 pixels with differences above four channel values. The test detects coincident faces and does not rule out all aliasing.

### Earlier grip study

The moving cartridge now has a chamfered grip shoe with a 90 × 232 mm contact face. It stands 21 mm above the fixed reveal at the seated pose. Previously the contact test transformed the entire jamb with the pane even though the visible jamb stayed behind. The fixed surfaces now stay in lab space. Check the carrier against the deployed hand in profile as well as the film lens.

The four near fingers hook over the shoe and the thumb presses on the glazing. Each knuckle takes its share of the load on a different exposure. To flex a middle joint without sliding a pad, solve the triangle between the knuckle, the last hinge and a weighted point on the glove surface. The high glove curls as it lifts. The thumb clears the lip before the lower wrist drops.

Run the contact, stance and validation checks above. Also run `python tools/ashfall/tripo/check_support.py studies/ashfall` with the bake environment. It tests triangle edges between separately weighted fingers on every exposure, then the glove against the body during the closing brace. Webbing, coplanar triangles and time between frames are outside that test. The right hand comes within 5 mm of the thigh on 326 and the left on 330. At least three left digits and four right digits stay within 7 mm from 334 through 360. These are fingertip supports. On the installation, the greatest measured pad gap is 0.572 mm, with less than 0.001 mm of slip during the holds.

### Habitat opening direction

Use the first five seconds of Habitat for the base and installation up to the satisfied line. The empty cabin opening and the removable unit must be distinct. Follow the pickup from below, the quick toss to improve the grip, the catch, the full push into the opening and the separate check at the sill. Keep the cabin light, the recessed window on the opposite wall, the heavy painted frame and the silhouette of the astronaut against the lava. Match the sound to the load transfers. Preserve the eruption, the breach, the watchful silence and the defeated line from the original performance.

In Habitat at 24 Hz, the near glove reaches its high point at 26. The window keeps rising through 29 as the hand moves down relative to the rim. The cartridge seats around 38. The arm pushes for several more frames. Both gloves move to the sill around 60–65, the near glove leaves first and the visor turns out before the chest. Inspect the whole gesture at normal speed and the grip change frame by frame.

### Two-handed installation at 24 fps

The current opening uses the first five seconds of Habitat as a movement and set reference. The camera holds the installation in profile and starts its turn toward the volcano during the retreat. The clock runs slightly ahead of Habitat after seating to preserve the original Ashfall dialogue and the first eruption on frame 111. The near hand enters the bottom of the composition during the pickup. Both gloves are fully framed from 16 through seating.

| Frame | Load and contact |
| --- | --- |
| 0–4 | He crouches with the cartridge 745 mm low and pitched back 16 degrees. Both grips hold. |
| 5–17 | The far glove lifts clear and opens into a high press. The near glove carries the frame. |
| 19–32 | The near hand lets go, then catches 166 mm lower. The pane rises 39 mm above its final mark on 29. |
| 37–44 | The heel lands and the catches engage in sequence. The torso follows the hands into the seal. |
| 53–58 | He checks the lower seat, releases the near hand on 56, then the far hand on 58. |
| 65–107 | The visor leads the chest into the turn. The nod and lift accompany “There we go.” |

The clamped cubic in `tools/ashfall/tripo/installation.py` drives the rigid window transform. Its knots and derivatives are encoded in metres in `fittings.js`. The fitted shoe has a 90 × 556 mm ribbed surface and a separate sloping thumb rest bonded to the glass. The shoe and the 102 mm wide thumb rest turn together by 12° about the outer lip. This lets the forearm follow the grip with the elbow still out and the thumb opposing all four pads. The glove lifts clear for the toss. When the fingers let go at frame 56, the bend between forearm and middle knuckle drops from 41° to 6° over eight frames. It breaks away into the lock at impact. The airlock uses a ray intersection with inner walls behind the seal, with parallax in the rear port and lamp.

At each hold the angle between the thumb base-to-tip vector and wrist-to-middle-finger vector is 83–86 degrees to the nearest degree. The index-to-little-finger spread at the tips is 140–144 mm. The measured pad gaps stay below 0.51 mm, with less than 0.001 mm travel relative to the contact surface. The validation checks fixed distal vertices on all six holds and clearance between them. These are samples at the frame rate of the film. They do not measure contact force. The four planted boot transitions have no measurable sole drift. The far glove adjustment and the little toss clear the surfaces by 27 and 45 mm respectively.

The sound edit uses the heave, rim strike, catch and smaller handling sounds from the supplied Habitat clip. Listen around frames 18, 32, 37, 44 and 54. The gallery sample stream returns to the original Ashfall recording by three seconds. To check the mix and the mute, loop, seek and resume behaviour, run `python tools/check-ashfall-audio.py $reference --base "$site/studies/"`. Keep reference video, test frames and the uncompressed mix outside the repository.

### After the latch

The [full-body impact view](../studies/ashfall/impact.mp4) covers frames 84–239. The trailing right boot turns an extra 22° outward during the swing from 94 to 107. The knee follows by 8° about the hip-to-ankle axis. The sole stays planted through the closing bow. Use `--double --orbit .46 .167 --frames (84..239)` with `capture.py` and the portrait crop below to reproduce this view.

As the window breaks on 181, a thin smoke trail follows the wedge of basalt to the left forearm. The wedge strikes at 193 (8.04 s). Smoke emission stops there and the last wisps disperse by 204. The film camera follows one continuous spline. The flight check tracks a fixed point in the set through the hit to catch a sudden change of camera speed. The sparks, contact light and repitched metal sounds from Habitat coincide with the hit. The arm and shoulder give first. The spot on the bracer drops 49 mm by frame 200. Over ten frames the hips shift 87 mm across, 40 mm back and 24 mm down as the knees bend. The boots stay planted throughout. The visor starts following the bracer about a quarter second after impact. From 209 through 217 he inspects the spot on the moving bracer. The rock lands on the apron at 219. Use `check-flight.mjs` to verify both ballistic arcs and `tripo/validate.py` to check the oriented wedge against the posed sleeve. `check-gaze.mjs` follows the contact point in forearm space through the inspection.

The first vent interrupts the satisfied turn on 111. The elbows break out from the body, the cuffs follow two frames later and the visor catches up to the rock. The glass first gives way on 181. Hold on the fragments before pushing in to see the same glove that caught the window turn palm up. Keep the hole in view through that pause. The hand falls through the sigh. The helmet dips on the last line, the right hand finds the thigh on 326 and the left follows on 331.

Check `stance.py` on the exported pose stream. During the lift through frame 40, the near elbow stays at least 235 mm out from the chest centreline. On the first flinch the near and far elbows open another 67 and 18 mm from their positions on 111. These are projections onto the moving chest axis. For the gesture, compare the palm normal and wrist height relative to the elbow at 224, 250 and 280. The wrist goes from 27 mm below the elbow to 59 mm above, then falls 228 mm below it. Run `check-gaze.mjs` to confirm the visor stays on the hole as the hand rolls over. Check the hands, head and opening together in the film view and inspect the stance from the rear in orbit.

### Forward collapse

The [full-body view](../studies/ashfall/bow.mp4) starts at 10 seconds. Check the transition at 3.5 seconds in that clip. The pelvis unwinds first, the waist follows, and the helmet stays on the broken seal through frame 282. The chin drops as the knees give. The hips travel back between the planted feet while the upper spine rounds and the elbows open. The gloves come to rest on the fronts of the thigh plates.

Use `stance.py` to check the exported animation from frame 320 through 360. It measures the bow in the average toe direction of both boots. With the right boot turned out, the maximum sideways displacement of the helmet pivot from the hip pivot is 46 mm. The largest difference in heading between the pelvis and either upper leg is 13 degrees. Check both fingertip supports with `check_support.py` after changing the hip or shoulder motion.

For a repeatable inspection in PowerShell, run `python tools/ashfall/capture.py $folder --site $site --double --orbit .438 -.147 --frames (240..360)`. The portrait clip uses the central 960 × 1408 pixels at 24 fps, reduced to 720 × 1056, with the last 121 frames of the mix.

### Grip review

Run `python tools/ashfall/preview.py <double-capture-folder> --grip` to make the [silent close-up](../studies/ashfall/grip.mp4). It plays the first 66 frames at 8 fps without interpolation. The near hand lets go at 2.4 seconds in this view. Look for space behind the fingers just before the apex, the new position of the thumb at 4 seconds and the fingertips relaxing after the sill check at 7 seconds.
