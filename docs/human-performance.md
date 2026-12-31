# Character modeling for animation

Start with the movement most likely to break the character. Build enough of the body, costume and surroundings to perform it. Show the editable edge flow, the compressed side of the joint and the exported result in motion **before detailing the rest of the character**.

[Realtime character pipeline](realtime-character/SKILL.md) · [Hand modeling and rigging](hands.md) · [Indexed X research](character-posts.md) · [Surface and lighting guide](humanoid-rendering.md) · [Ashfall production plan](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/ashfall-operator.md) · [Tool inventory](character-projects.md)

The linked posts identify production problems. The construction choices and review tests below are this project's interpretation. The numerical examples come from controlled exercises in the [field notebook](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/field-craft.md). They illustrate failure modes. Set tolerances against the character's scale and cameras.

## 1. Establish the body and the movement

* Identify the nearest view of each joint, the heaviest load, the release and the most extreme combined pose. Define what touches what, where it touches and when it separates. Reserve at least one pose and one viewing angle that will never drive the fit.
* Work in one physical scale, with a neutral A pose, relaxed hands and slightly bent knees and elbows. Place the rib cage, pelvis, clavicles, scapulae, humeral heads and limb axes. Mark the width and depth of joints under the garment. Rotate each joint on a simple body before adding padding. Solve a misplaced shoulder at the skeleton.
* Align front, back and both profiles on common stations. Turn through the diagonals and inspect from below. Preserve the original lens for the final comparison. Keep a short register of observed vs inferred shapes and resolve contradictions in three dimensions. A generated back view is a design hypothesis.

[Body before costume](https://x.com/sam_builds/status/2137692576748580957) · [Gridded rotations](https://x.com/EvanFurniss/status/2137652826583322942) · [Four views](https://x.com/mikewty/status/2136490021700128991) · [Reverse view in motion](https://x.com/i/status/2137852729582354736)

## 2. Divide the asset by how it moves

Give each manufactured piece a stable name, local frame, thickness where visible, material, mating surfaces and motion owner. Maintain a source collection for each assembly. One actor can contain many open or closed meshes. A cuff can hide an open sleeve termination if it stays hidden throughout the tested range. Model returns on visible edges and check from behind with backface culling enabled.

| Behavior | Build and bind | Review in isolation |
|---|---|---|
| Fabric or skin | Continuous editable quad flow through each flexing panel. Fit cloth over a moving body proxy. Weight each garment independently. | Hide plates. Inspect the compressed fold, outside tension and clearance over the body. |
| Rigid equipment | One object per independently placed piece. Parent to an unscaled mount or give every vertex full weight on the same rigid joint. | Hide cloth. Remove only rigid rotation and translation. Check every point for drift and the mount for scale or shear. |
| Floating armor | A separate rigid carrier can pivot or slide over a deforming skirt. Drive the carrier from the adjacent joints. | Hold a bent pose and rotate the limb. Check the lip against the fabric, adjacent plate and torso. |
| Hose, harness or seal | Separate rigid terminals from the flexible span. Pin sockets and distribute bend along the span. | Move the endpoints apart and together. Check pullout, kinks, stretch and collision. |

[Accessory separation](https://x.com/0x4C756973/status/2099459183984734484) · [Sleeve weights](https://x.com/rionaifantasy/status/2137894444087271694) · [Independent parts and seams](https://x.com/zer0point_eth/status/2132125211768053930) · [Body and clothing inspection](https://x.com/i/status/2127319225224069158)

## 3. Draw the loops in the poses that need them

Sketch the hinge, inside crease, outer arc and attachment boundaries on the rest and bent sections. Lay down continuous rings on either side of the hinge. Connect longitudinal strips through the bend. Shape the intervening rows in flexion so the inside can stack into a fold and the outer arc stays rounded. Return to rest and check spacing. Move terminations, high-valence poles and long thin faces onto quiet areas. Keep the editable cage separate from the fixed triangles used for baking and delivery.

| Region | Route the topology | Expose a bad solution |
|---|---|---|
| Shoulder and armpit | Wrap the deltoid cap. Fan flow into the chest and shoulder blade. Give the axillary gusset its own depth and folding rows. | Shrug, reach across the chest, then overhead. Look into the armpit for a web, hollow or swallowed sleeve. |
| Elbow and forearm | Carry strips around the elbow tip. Stagger the inner fold away from the sharpest outside bend. Continue rotation down the forearm into the cuff. | Flex, then pronate and supinate while bent. Inspect flattening from the elbow end and scissoring from inside. |
| Wrist and gloved hand | Wrap each knuckle. Continue through finger webs into the palm. Give the thumb a saddle and an opposing arc across the palm. | Spread, oppose thumb, grip, plant and peel off finger by finger. Inspect both faces of the glove. |
| Hip and knee | Route the seat into the thigh around the groin gusset. Wrap the kneecap and add a separate compression zone behind it. | Step, squat and kneel. Watch the seat, the inner thigh and the fold behind the knee from low rear views. |
| Neck, waist and boot | Allow rows to telescope between rigid boundaries. Keep the boot sole stable up to its intended forefoot break. | Combine pitch and twist, bow, then roll the foot. Check for an exposed cut edge, crushed seal or bending buckle. |

Use density to buy silhouette or movement. In [field test 38](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/field-craft.md#post-38), four segments across a 60 mm quarter arc missed the curve by 1.153 mm. Eight missed by 0.289 mm. At 4 pixels/mm that is 4.6 versus 1.2 pixels. Measure the posed outline at delivery scale. More subdivisions on a collapsed bend preserve the collapse.

[Sculpt and retopology breakdown](https://x.com/Southclaws/status/2137628757951209720) · [Underarm comparison](https://x.com/One2xDatalab/status/2135176730159817111) · [Refit shoulder and elbow](https://x.com/thechriscooper/status/2133952290646106219) · [Thumb pivot](https://x.com/saschkaunseld/status/2135772202599670137)

## 4. Bind, diagnose and correct

1. Check rest matrices, handedness, joint order and one-axis rotations in the destination player. Keep skeletal lengths fixed. Move the clavicle, shoulder girdle, torso or stance to make the reach. Never scale a plate to close a contact gap.
2. Start with weight gradients across rows. Paint the inside and outside of a bend separately. Inspect stray influence from the adjacent arm, finger or garment. Normalize, prune to the actual runtime limit and repeat after quantization and UV splits. Preserve identical motion across each intended continuous seam.
3. Distribute axial rotation along twist joints. In [field test 18](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/field-craft.md#post-18), a ring blended equally between two rotations 120° apart retained half its radius. Compare cross sections in planes perpendicular to the limb before and after twist. For flexion, judge against a designed bent section with an intentional inside fold.
4. Correct remaining volume loss or pinching with local helpers or pose-driven shapes. Test combined bend and twist and the return to neutral. Convert a sculpted posed correction into the space the player evaluates. For [glTF morph targets](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#morph-targets), apply mesh deltas before skinning. Reconstruct the driver in the player or bake its values and verify playback. A modifier visible only in Blender fails this test.
5. Track named contact patches in the touched object's frame. Measure signed gaps and drift from a fixed touchdown anchor until that pad starts to roll or lift. Keep the same material samples across frames. Include an independent collision test for other surfaces. One nearby fingertip cannot prove palm contact. Test forward playback, reverse seeks and repeated jumps.

[Pivot adjustment](https://x.com/GregKara6/status/2096494642049290256) · [Rig inspection](https://x.com/GasimGasimzada/status/2135446072394920309) · [Grip path](https://x.com/i/status/2133258277274124651) · [Contact from a second camera](https://x.com/kptshk/status/2137540114880295398) · [Repeatable IK](https://x.com/i/status/2137363863553425887)

## 5. Review the smallest complete assembly

Deliver the editable source, named part list, skeleton, weight heatmaps, test clip and a runtime export. Use the same clock and camera for source cage, exported triangle wire, clay and shaded views. Include neutral, first contact, peak compression, release, the held-out pose and the worst measured frame. Scrub the intervals and orbit with time frozen. A still cannot expose a snap between keys.

If the body fails alone, correct pivots or proportions. If cloth fails alone, fix flow, weights or correctives. If assembling breaks the motion, fix clearances and mounts. If only the export fails, isolate triangulation, inverse binds, driver loss and attribute decoding. Repeat the affected proof before extending the design to the rest of the character.

[Source and player comparison](https://x.com/i/status/2134922964399231265) · [Synchronized passes](https://x.com/hol_0x_/status/2134258684486156424) · [Intersections](https://x.com/realWeZZard/status/2137732109225918556)

## Secondary motion and levels of detail

Keep contact, mount and corrective semantics stable across levels. A prior [rig inspector study](character-projects.md) recorded 23,830, 38,260 and 50,000 triangles across three tiers with the same 113 deform bones and 36 morphs. Geometry savings alone say little about pose cost. Profile each stage. Reduce secondary joints only where the resulting silhouette, contact and settling still pass. Use fixed steps or cached poses for repeatable secondary motion. Cross each detail boundary during a grip and a fast turn. See [surface and runtime checks](humanoid-rendering.md) for the delivery procedure.
