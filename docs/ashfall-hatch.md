# Ashfall window installation and fracture

The [supplied shot](ashfall.md#direction-and-timing) is the only visual reference. Keep the glazing, steelwork and recessed cover on the [laboratory mount](ashfall-habitat.md) for the directed shot and every orbit. Use the film offline to judge shape, contact and timing. Keep its pixels out of the materials.

## Geometry and finish

[The window renderer](../studies/ashfall/hatch.js) reads [hatch.bin](../studies/ashfall/hatch.bin). Each corner stores four signed 16-bit values. The first two are local drawing coordinates in sixteenths of a unit. The last two give the recess in millimetres and the part number. The 11,740 triangles include both pane states. The glass is 7 mm thick, with a dark cover 80 mm behind the front face.

The opening follows the connected dark region in frame 280, as recorded in the geometry section of the [original builder](../tools/ashfall/hatch.py). The renderer narrows the torn lip while retaining the gasket position. A match on that exposure is a fit check. For revisions, model the cut and its inside faces in local space and inspect the resulting silhouette from both sides. Run `python tools/ashfall/hatch.py <reference-directory> --mesh-only` to regenerate the binary from `frames/280.png`. Use `--check-mesh` to compare without writing. Both switches bypass the obsolete texture generation path.

A sloping return used to place its front in the casing and its sides in the column transform. These faces now share one frame. The two thin overlapping strips below the glass have been replaced by a solid sill with a recessed metal lip and bolted ends in [the lab mesh](../studies/ashfall/habitat.js). Inspect the underside from behind the operator. The lip should sit against the casting for its entire length.

The opaque glazing shader estimates a sky, ash and lava reflection from the viewing direction. The broken finish combines procedural radial cracks with a 128 × 256 distance field computed at load time from the cut edges. Frost follows that field. Chips on the sill are shading detail.

## Contact and replay

The operator seats the window with both hands. The last 6 mm of travel from frames 1 to 10 is an estimate. The glass moves inward along the normal of the fixed surround. The hand solver follows this displacement, and the shading uses distances to the actual glove joints in the scene. The near left fingertips press the seal along the fixed reveal while the far right fingers brace the pane. The glass shader measures the reflected ray against segments on the far glove, using the animated fingertips, middle joints, thumb and palm. The reflected contour softens with travel and fades after the lift. Inspect frames 0, 12, 16 and 21 in profile. The contact shadow and reflection should follow the fingers independently. A dark patch above the fingers suggests an incorrect bind point.

[The stage](../studies/ashfall.js) draws the lab and window, then the stone and its impact effects, then the glass spray. At frame 181 the pierced pane and its edge faces replace the intact pair. A manual launch begins at 111 and reaches contact 70 ticks later. Through frame 219 the spray draw submits 3,700 spinning tetrahedra, each with its own delay, velocity and lifetime. [The meteor pass](../studies/ashfall/meteor.js) supplies additional debris, glints, powder and soot.

Use the [capture checks](ashfall-build.md#verify-the-shot) to step 180 → 181 → 180. Verify that the intact pane returns, the discharge repeats and the backstop stays visible through the hole after rebound. Inspect the recess and cut thickness in Clay and Mesh at oblique angles. [The landmark check](../tools/ashfall/landmarks.py) looks for the first sustained glints in frames 165–199 and measures the dark opening from frame 225 onward. It cannot establish the depth of the recess.
