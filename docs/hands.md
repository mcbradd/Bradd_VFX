# Hands for a realtime character

Use the [character guide](human-performance.md) for the whole body. Use the supplied film for shape, proportion, materials and performance. The research below informs how to construct and test the hand.

## Diagnose from the elbow out

1. Freeze contact. View the arm from the side, along the forearm, from the palm and from the back. Remove the rigid shell temporarily. A missing backplate may be inside the forearm. Check the reach and elbow plane before moving a single finger.
2. Draw three lines on the model. Follow the radius into the middle metacarpal, trace the descending knuckle arc, then trace the webs. The flexion pivots sit behind the webs. A rigid rectangular palm with four identical tubes will fold at the web even if the joint count is correct.
3. Check each joint in isolation, then with the neighboring joints flexed. Compare the source cage, the weighted surface and the exported triangles under the same pose and light. The [indexed thumb study](https://x.com/saschkaunseld/status/2135772202599670137), [auto-rig audit](https://x.com/GasimGasimzada/status/2135446072394920309) and [grip study](https://x.com/i/status/2132093428347404408) prompted these separate checks. See the [index](character-posts.md) for scope.

## Build a hand inside the glove

* Mark wrist, knuckle centers, middle and end hinges, tip pads, thumb base and thumb web. Vary length, breadth and height across the rays. Form the heel, a hollow in the palm and a fleshy mass running from the heel to the thumb. Preserve space for the thumb to turn across the palm.
* Run longitudinal strips from the back and palm through each root. Bridge adjacent fingers with a rounded web. Keep poles outside the main fold. Put a row through the hinge and supporting rows on both sides. Let the outside open over a broad knuckle while the palm side makes a shorter crease. Check the bent silhouette before subdividing. See [ArtBlast's topology walkthrough](https://artblast.co/hand-topology/) and [Thunder Cloud Studio's deformation loops](https://thundercloudstudio.artstation.com/blog/G980G/topology-for-low-poly-game-characters-essential-tips-and-tricks-part-2).
* Taper from padded proximal segments through narrower bends to flattened tips. Wrap traction material around the pad. Give each short guard a recessed bed, clearance from the fold and one rigid owner. Put flex relief in the cloth. [Vanderbilt's EVA glove research](https://ntrs.nasa.gov/api/citations/19930018658/downloads/19930018658.pdf#page=63) describes fabric tucks and a flexed pressurized resting pose on an experimental glove. Its angles are specific to that prototype.

## Rig and animate

* Establish the palm plane and signed local curl axis. Verify both mirrored hands with a small positive bend. Place the metacarpophalangeal (MCP) pivots at the knuckles. Give them individual spread and flexion. Use separate proximal and distal interphalangeal (PIP and DIP) hinges. A curl control is useful for blocking. Keep individual controls for the final contact. [Rigify's palm and finger controls](https://docs.blender.org/manual/en/5.3/addons/rigify/rig_types/limbs.html) are a useful comparison.
* Spread weights across the pivot on the back of the hand and bias the inside separately. Blend the base through the palm into the first phalanx. The web has two neighbors. Keep unrelated rays out of the shaft. Normalize after pruning to the shipping influence budget. Watch especially for two adjacent rows at almost the same station, flipped quads, diagonal creases and lost volume when the skin contracts.
* Turn the thumb at the saddle, then flex the two distal segments in its own plane. The pad should turn toward the fingers. [In vivo thumb motion](https://pubmed.ncbi.nlm.nih.gov/28888568/) and [coordination during opposition](https://pubmed.ncbi.nlm.nih.gov/16643926/) motivate this separate path.
* Relax with a shallow curl that increases toward the little finger. Let the wrist, thumb and fingertips settle at different times. Fit loaded contact independently. [A study of 26 activities](https://pubmed.ncbi.nlm.nih.gov/36213496/) found that a relationship fitted in free motion can predict the distal joint poorly in manipulation. A fingertip can flatten while the middle joint remains bent.
* Set a reachable wrist and elbow before solving the pads. Carry pronation through the forearm. Transport planted samples with their surface, transfer load to the remaining fingers, then peel and recover. In Ashfall the far hand seats the glass and the near hand braces the frame. The cylinder in the isolated arm exercise is a bench fixture only.

## Reject a broken take

Inspect the opening, release, free swing, startle, recovery and loop. Check the loaded pad, the thumb web and the underside of the cuff in close-up. Track signed gap, slip, wrist swing after removing twist, and the angular change of each phalanx. Sweep liner self-intersections, neighboring hard guards and glove against cuff. Verify exact rigid weights, unchanged bone lengths and a matching export. A small gap on all four tips can coexist with a severe wrist collision. Record visual failures separately from numeric checks.

## Ashfall fitting source

The [MakeHuman licensing FAQ](https://static.makehumancommunity.org/mpfb/faq/can_i_sell_models.html) covers the bundled output assets under CC0. Keep add-on code licensing separate. The [importer](../tools/ashfall/arm/import_hand.py) checks five source blobs at [MPFB revision 894957c4](https://github.com/makehumancommunity/mpfb2/tree/894957c40086d0751655c05fd75554014d186503/src/mpfb/data). It reads the base, three adult male targets and the stock weights locally. The male target blend is an anatomical starting point. The operator's identity is unknown.

The extract contains 1,685 vertices, 1,673 quads, 20 joint landmarks and 20 weight columns. The fitted 1,638-quad hand keeps the thumb chain through the saddle, knuckle, interphalangeal joint and tip. The tip is an endpoint. [The fitting code](../tools/ashfall/arm/glove.py) aligns the remaining rays with a radial basis function, trims the wrist and builds insulation around the continuous palm and webs. The hidden hand shares the liner's pose and has no separate draw in the shot. A fit comparison can expose a poor silhouette despite matching weights.

Reimport with the locked build interpreter and a local checkout using `python tools/ashfall/arm/import_hand.py PATH_TO_MPFB2 PRIVATE_HAND.npz`. The checked-in extract and repeat import both hashed to `35e478537224b04dd8cff5398a6365f0c7f3b1c1ad80d04d097f271e41f8251c` with SHA-256. The [primer](realtime-character/SKILL.md) explains the validation sequence.

## Interdigital web test

At frame 8 the fitted glove stretched a short edge between the thumb and index from 4.65 to 15.52 mm. On the opposite side, five edges stretched beyond twice their rest lengths. The rigid fingertip contact tests passed despite this. The same issue appeared across the ring and little fingers in free swing.

Keep the imported finger shafts and tip weights. On shared web rows only, blend the weights along existing quad edges, weighting neighbors by inverse squared distance on the padded surface. Guard near-zero edge lengths at 1.2 mm. Normalize the four strongest influences and return them to the shared 1/32 weight grid. Both hands use the same rest-space solution.

Four iterations at 75% interpolation reduced peak strain but caused two self-intersections in each of 17 isolated grip exposures. We tested 42 variants on the loaded grip. Three iterations at 70% passed the full 201-frame bench and 361-frame shot sweeps. In the original skin comparison at 8 the maximum ratios fell from 3.335× to 1.721× on the left and 2.988× to 1.572× on the right. Across the take no delivery edge on either liner exceeded twice its own rest length. This threshold flags concentrated stretch. It does not establish pose accuracy or acceptable compression.

Run `python tools/ashfall/web_strain.py studies/ashfall PRIVATE_REPORT.json` with the locked build interpreter. Compare the peak frame, edge indices, influences, lower tail and frame 8 against [the saved before and after results](../tools/ashfall/pipeline/evidence.json). The test measures 5,484 UV-split triangle edges per hand including diagonals.

## Thumb contact at the moving pane

A test of four fingers missed a visibly splayed thumb. For this shot, measure all five pads against the moving surface until the far hand lifts. Use four pads on the fixed surround because that thumb is clear of the edge. The [test](../tools/ashfall/operator/fit.py) also reports the projected spacing from thumb to index in millimetres using the window basis. Treat that spacing as a pose diagnostic specific to this glove.

Adjust the metacarpal before the two visible hinges. Keep independent checks for distance to the pane, distortion around the web and triangle intersections along the whole release. The first closer pose passed the pad distance check and folded the liner into itself in 13 frames. The [replacement](ashfall-take.md#window-pose-and-camera-comparison) passed all three mechanical checks with the same cage and weights. Review the raised thumb in profile and the other hand against the jamb. The silhouette test on the bracing fingers still fails.

## Measuring insulation

Run `python tools/ashfall/arm/thickness.py` with the locked interpreter. It intersects the fitted hand and glove cages halfway along each phalanx in the bind pose. Width runs across the finger perpendicular to its axis. For the thumb it follows the projected hinge direction. The thumb metacarpal remains inside the palm. Each value below gives the fitted hand width followed by the liner width in mm.

| Digit | Proximal | Middle | Distal |
|---|---:|---:|---:|
| Index | 18.58 → 22.14 | 16.15 → 28.17 | 12.86 → 26.63 |
| Middle | 23.97 → 26.02 | 16.97 → 29.36 | 11.76 → 27.47 |
| Ring | 25.93 → 27.08 | 19.77 → 28.63 | 15.70 → 26.78 |
| Little | 19.73 → 21.00 | 16.03 → 25.74 | 14.21 → 23.19 |
| Thumb | 18.36 → 24.58 | — | 19.07 → 27.40 |

The long fingers gain up to 10% in width along their sidewalls, tapering back into the webs. On the earlier rig we screened 6%, 10%, 13%, 16% and 19%. The three largest variants produced nonadjacent triangle intersections. The 10% version passed the full liner checks after refitting the brace. The thumb uses the oblique hinge axis. A uniform 23.5% increase along this axis cleared all 201 arm poses but folded the right web into the palm in 13 frames of the installation. Delaying the padding on the index side by 22 mm along the thumb kept that space open. Distal width rose from 22.16 to 27.40 mm.

The wider thumb overlapped the isolated grip cylinder by 0.152 mm. A half-degree change to the thumb base in the calibration curl left 0.204 mm of clearance at frame 0. The film uses independent joint tracks. The arm study cylinder is a test fixture. Run the section script before baking to catch this type of interference, then verify the exported arm across all 201 frames.

Widths are diagnostic. A larger span can still hide local clipping. Compare the same orbit in Fit, Liner and Glove, then run the pad, stretch and intersection checks. With the new charts and pose the left and right peak liner edge ratios at frame 8 are 1.721× and 1.244×. Neither liner exceeded 2× over the take.
