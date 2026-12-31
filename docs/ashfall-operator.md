# Ashfall astronaut rebuild

> Historical character notes. The [Tripo workflow](ashfall-tripo.md) supersedes the former suit, skeleton and associated build steps.

**Full character WIP.** The [reproducible pipeline](realtime-character/SKILL.md) is the current build procedure. The original plan and rejected baseline below explain the design choices. [Inspect the complete assembly](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/suit.html) or read the [build and review results](ashfall-take.md). Keep the [isolated arm](ashfall-arm.md) for repeatable bend and finger curl tests. The rejected export remains in the project history for comparison.

[Character construction](human-performance.md) · [Baking and delivery](humanoid-rendering.md) · [Indexed posts](character-posts.md) · [Shot timing](ashfall.md) · [Source calibration](ashfall-flight.md)

## Why the previous workflow stops here

The [previous build record](https://github.com/mcbradd/Bradd_VFX/blob/e6204e43b40a925c8834f6c739db5b9578983505/docs/ashfall-operator.md) describes binding the generated UV body and adding a pack and helmet fittings. The build skipped the editable cage that should control how the suit bends. The recorded 98.86% bake hit rate counted texels where a ray found a surface. It said nothing about the flow through an elbow or whether the ray hit the correct part.

| Evidence from the rejected build | What must change |
|---|---|
| The [rejected export](https://github.com/mcbradd/Bradd_VFX/blob/e6204e43b40a925c8834f6c739db5b9578983505/studies/ashfall/astronaut.glb) contained one primitive, 130,760 triangles, 91,638 render vertices and 31 weighted joints. Eight joints are stretch helpers. | Preserve separate editable parts and explicit mount ownership. The number of runtime batches is an optimization decision. |
| Across 361 recorded poses the forearm on side +1 had axial scale from 0.714 to 1.179. | Solve the reach with fixed limb lengths and body movement. Give the guard an unscaled mount. |
| The [legacy audit](../tools/ashfall/audit-operator.mjs) allowed edge ratios of 0.5–2.0. The same edge reached 0.5003 at frame 123 and 1.9998 at 326. | Identify each part and test its mechanical behavior, including fold direction, section shape and solid plate dimensions. |
| The rejected build measured the closest glove vertex against the entire window assembly and against the pane separately. | Fit the near fingertips to the seal and the far fingers to the pane. Track each palm and finger pad over time. A single minimum cannot prove a flat palm. |
| Full-frame RGB error averaged 12.00% and the estimated astronaut region averaged 11.01% of full scale. | Keep the original masks for regression, then inspect tighter regions and motion. Both previous values exceed the 8% target. |

The film is the only visual reference. Use the existing extractions at 0, 107 and 275, cross-checking the actual frames around them. Treat generated rotations and the previous sculpt as hypotheses about hidden forms. Record each inferred seam, fitting and back surface. Use one physical asset in the inspector, directed camera and free orbit. Exclude projected footage, lens-dependent geometry, duplicate performers and painted-in reflections.

## First proof — shoulder, elbow, cuff and glove

**Build the near left arm first.** Frame 0 shows the astronaut installing a window. Follow the striped shoulder plate through the compressed dark elbow to the cuff and fingertips pressing the seal along the fixed reveal. Use the far right fingers bracing the glass and the planted feet as simultaneous reach constraints on the blockout. Test each hand against its own contact surface.

Use four details in frame 0 to judge likeness before weathering. Check the stepped overlap of the shoulder shell over the upper arm, the wedge of exposed textile above the elbow cup, the tapered forearm guard with the recessed red stripe and the gap between the wrist lock and the back of the glove. Check the same shapes from the reverse angle under a neutral light.

1. **Character artist.** Block a rib cage, clavicle, scapula, arm and hand in metres. Fit a small chest and pack proxy for clearance. Place the pane and seal in a common lab frame. Record the assumed depth and fit to the visible edges. Resolve the reach with the bare rig. Reserve a cross-body reach for testing.
2. **Modeler.** Create an editable underarm gusset and sleeve with continuous circumferential rows through the elbow. Show the inner fold and the outside arc in section. Build the shoulder plate, elbow cup, forearm guard, cuff lock, seal and five-digit glove as separate pieces where they meet. Mark the thumb base, palm heel and individual contact pads. Check fit under the plates.
3. **Rigger.** Establish clavicle motion, upper-arm rotation, a stable elbow plane, forearm twist distribution, wrist orientation, thumb opposition and individual digit curls. Bind each flexible layer separately. Give the cup a guided rigid pivot and the guard a rigid forearm mount. Test without correctives first, then add only those required to recover the designed sections.
4. **Runtime engineer.** Export just the proof. Show the same named parts, weights, pivots and any correctives in WebGL. Match poses before texturing. Run one paired high-to-low bake on a sleeve and guard only after the motion passes.
5. **Independent reviewer.** Try to break the assembly with the held-out reach, a camera under the arm, an opposite twist, an interrupted release and random seeks. Mark the first stage where any fault appears. Return that stage for correction before duplicating the assembly.

[Shoulder fitting](field-craft.md#post-31) · [Axial twist fixture](field-craft.md#post-18) · [Layer clearance](field-craft.md#post-37) · [Hand contact](field-tools.md#hand-contact) · [Joint topology](field-craft.md#post-38)

### Test card

The following are starting tolerances for this proof. Record any change against the physical scale and projected error. The motion limits are test inputs, subject to the range of the fitted suit.

| Exercise | Evidence and rejection criteria |
|---|---|
| Rest, 45°, 90° and 120° elbow flexion, straightening, then both directions of forearm twist while bent | Show section overlays, weight heatmaps and inner/outer wire views. Reject inverted or collapsed faces, self-intersection, a hollow elbow or a fold cutting through the guard. Compare sections to the designed pose. Flag over 5% area loss during isolated twist for inspection. |
| Shrug, raised arm, reach across the chest, return to the pane | Check the mount basis for orthonormal axes and determinant +1. Undo translation and rotation only. Target ≤0.1 mm maximum vertex drift in the rest frame. A full matrix inverse could hide scaling or shear. Reject exposed cut edges, plate flex, snapped pivots or unintended intersections at any intermediate frame. |
| Window installation and release, frames 0–34 | Track the same material point on each pad from touchdown against a fixed anchor in glass or seal coordinates. During confirmed loaded contact aim for ≤2 mm absolute normal gap and ≤2 mm total unintended tangential drift from that anchor. End the lock at the first deliberate roll or lift. Inspect pressure, fingertip lift order and clearance in profile. Mark occluded timings as estimates. |
| Source cage, triangulated export and actual player | Compare corresponding posed points and silhouettes with fixed time, seed and lens. Target ≤1 pixel silhouette shift from export at 1280 × 704. Review the closest orbit separately. Reject missing parts, different pose after seeking or corrective loss. |

The review package contains the editable file, part manifest, test clip, runtime file, measurements and matched captures of original quad edges, exported triangles, clay, weights and final lighting. Include front, rear, both sides, the inside bend, the underside and the worst frame. **A wire overlay on the GLB alone cannot establish the source edge flow.**

## Extend the validated construction

| Assembly | Independent pieces and attachment |
|---|---|
| Helmet and collar | Crown, stripe treatment, brow rim, smoked lens, gasket, chin rail, ear units and ports on the head frame. Collar ring on the thorax. Skin the intervening bellows for head turns and the bow. |
| Torso and life support | Fitted chest and spine shells, harness, pack frame, oxygen unit, fan, fasteners and connectors. Support the mass from the torso. Seat socket ends rigidly and animate hose spans with constrained chains. |
| Waist and legs | Abdominal folds, belt, buckle, individual pouches, hip gusset, thighs, knee cups and shin armor. Use independent rigid pouch and plate mounts over a skinned garment. Check squat, kneel, hip twist and forward fold. |
| Boots | Flexible ankle gaiter, fitted heel and toe shells, layered sole and tread. Test heel lift, toe roll, ground penetration and foot drift relative to the platform. |

Reuse the validated construction for the opposite arm and test its weights, handedness and different contact target independently. Fit all assemblies together in clay. Check chest and hips at the turn (80–109), head and breathing hose while looking up (132–161), release and recoil (180–212), settling hands (213–312) and the deep bow (313–360). Verify all 361 exposures, then sweep in-between poses and orbit above, behind and below. Fix failures before final sculpting.

## High detail, export and scene integration

* Author high-resolution pieces individually after fit. Preserve silhouette, bevels, overlaps and panel breaks in geometry. Bake isolated matched pairs onto fixed delivery triangles following the [surface guide](humanoid-rendering.md). Keep a high-resolution master and compare smaller maps under moving light at native scale. Check the normal, roughness, metallic and occlusion response on cloth, rubber, enamel and exposed metal separately.
* The [loader](../studies/ashfall/operator-buffer.js) consumes one skinned batch, the exported joint order and three maps. Preserve the named part ranges in GLB extras. The [shader](../studies/ashfall/performer.js) still infers the visor from color and roughness and the cloth from color. Prefer explicit surface labels when expanding the material library. Validate each part, material, inverse bind and corrective against the export.
* Start with four normalized influences per flexible vertex and one rigid owner per solid. Compare the actual exported pose against the source after pruning. Use the [fixed-length solve](../tools/ashfall/operator/movement.py). The [previous stretch rig](../studies/ashfall/rig.js) is historical. Prove driver support before relying on a corrective. Keep the same actor and time sample in Clay, Mesh, Effects, Split and Final.
* For the initial near comparison, use the previous 130,760 triangles, 15,327,556 transfer bytes and about 64 MiB for three mipmapped 2K RGBA8 textures as cost references. Profile the pose, draw calls, shader, overdraw and upload separately. Reduce distant bevels and texture resolution before sacrificing joint rows. Keep a reduction only if a matched capture and motion test pass at the transition. Document gains and regressions.
* Budget **41.67 ms for the entire 24 fps frame**. Aim for the shot budget of 30 ms render time with room for scheduling and input. Measure the rest of the scene first. Test the actual assembly with smoke, fire and glass active. Log missed exposures, p95 frame intervals, GPU time where available, load time and memory on phone, tablet, laptop and workstation. Desktop viewport emulation leaves hardware performance unverified.
* Integrate into the cutscene after the standalone asset passes. Recheck glass, window seal, suit, lab and camera clearance with one actor. Compare fixed film regions, silhouettes, landmarks, contact timing and motion separately against the [shot acceptance criteria](ashfall.md). Report worst frames and missing evidence. Keep each required domain below 8%. A single film angle supplies no ground truth for the back, so report its orbit review separately.
