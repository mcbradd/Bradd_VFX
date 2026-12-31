# Ashfall | The operator and the lab

> Historical character notes. The [Tripo workflow](ashfall-tripo.md) supersedes the former suit, skeleton and associated build steps.

**Archive only.** This page records the retired 23-joint prototype. The later 31-joint build also failed character review. For all new work follow the [astronaut rebuild plan](ashfall-operator.md). The construction and test commands below apply only to the historical asset.

[Play](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Free view](https://mcbradd.github.io/Bradd_VFX/studies/#ashfall) · [Equipment wall](ashfall-habitat.md) · [Footing](ashfall-ground.md)

## Why the camera changed

The original approval angle concealed a floating pane, disconnected armor sections and incorrect depths. Moving left exposed the back of a casing without a building. A seated window now occupies a sealed instrument wall. A pressure door, control pad, ventilation equipment, roof access plates, rails, service connectors and a bolted footing carry the silhouette around the corners. The reflective face and the dark compartment exposed by the impact are both opaque. The lab has no modeled interior.

The shot supplies the only image and sound reference. The laboratory exterior beyond the window, rear fittings, boots, inside faces of armor, distances and the part of the fall below the shot are inferred. The character and set use a metre-scale local frame with the final stance centered at ground level. The camera, body, standing platform, glove contacts, spray, breach and projectile share that transform. A small lateral alignment adjustment seats the casing in the opening lens as the camera closes in.

## Character

The operator is a 51,740-triangle assembly of closed suit volumes and fitted hardware in one static WebGL buffer. The same vertices render in the directed shot, orbit and all five inspection passes. The skeleton has 23 joints. Each rigid fitting follows one joint. The cloth and breathing lines carry two influences through the bends. Each frame computes joint transforms, multiplies them by the inverse bind transforms, and caches the resulting palette. A vertex mixes the transformed bind position and normal using the normalized weights. There is no alpha stencil around the body.

| System | Implementation | Inspection |
|---|---|---|
| Trunk | Pelvis, waist, chest, neck and head. One torso loft blends through the ribcage, pressure collar and pelvis. | Turn around the astronaut during the head tilt and final bow. Inspect the belt, shoulder overlap and helmet seals. |
| Upper limbs | Both sides have upper arm, forearm, palm, thumb and finger joints. Elbow and wrist depths are regularized along the measured camera rays. Each sleeve has a continuous weighted bend underneath hard armor. | Pause on the opening window contact, step through release, then inspect the raised arms at 197. The four long fingers share a curl joint on each side. |
| Lower limbs | Each side has hip, knee and ankle transforms with a two-link knee solve, stepping foot targets, rigid kneepads, shin guards, insulated boots and tread. | Check the first retreat, second foot plant and the final bow against the same ground. |
| Equipment | Curved visor, concentric ear fittings, cheek seals, striped panels, rear power pack, tanks and sockets. One extra joint per breathing line guides the braid as head and pack rotate apart. | Check a rear three-quarter view at 167 and 330. Inspect the cuff, plate and hose edges in Mesh. |
| Materials | Ash, weave and enamel wear are sampled in bind space. Measured suit albedo supplies fine detail very close to the original lens. The changing inspection view reveals modeled fittings and analytic lighting. | Check both directions across the transition. Its lighting and relative detail differ from the photographed side. |

## Collision and action

The inspection orbit focuses near the operator's waist. A pullback exposes the feet and surrounding ground. A roof elevation constraint raises the camera as the path approaches the lab. It eases out past the end wall, preserving continuous rotation across ±π. The closest low angle is constrained by the ground. The stone reaches the center of the mounted breach at exposure 181. It rebounds into the forecourt, hits the ground, makes a small hop and stays there. The unobserved extension plays when the camera reveals the ground. The original lens still follows the supplied flight until the stone leaves the frame.

## Reproduction

Run these from the repository root.

~~~powershell
node tools/ashfall/check-rig.mjs
node tools/ashfall/orbit-clearance.mjs
python tools/ashfall/capture.py "$work\views" --frames 0 16 22 110 155 167 180 181 197 225 280 330 360 --views --profile
python tools/ashfall/landmarks.py "$work\frames" "$work\release"
~~~

The first test checks the bind buffer, mixed triangles, joint travel and rotations, intermediate hose positions and the mounted window faces. This archived test samples both gloves across frames 0–34. For the current installation, use [the two-glove fit check](../tools/ashfall/operator/fit.py). The orbit sweep tests camera centers against the padded lab, footings and sampled ground triangles throughout 361 poses. The measured 3,302,428 camera samples had zero penetrations. Minimum sampled clearances were 23.2 cm to the exterior envelope and 15.6 cm to terrain. The sweep covers discrete positions and excludes individual stones and near-plane corners. A small folded region inside an armored elbow still compresses strongly at the deepest bend.

The capture command requires the local web server described in [the build notes](ashfall-build.md). The last test needs a complete capture. It measures visible landmarks independently of the joint tracks. It returns a failing status on a threshold miss. The settled hole and near fingertip checks are color-mask comparisons. The wake measurement follows the luminous end of the trail. A low error on a single landmark cannot certify the full shot.
