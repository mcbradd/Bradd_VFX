# Ashfall window installation and fracture

The [supplied shot](ashfall.md#direction-and-timing) is the only visual reference. Keep the glazing, steelwork and recessed cover on the [laboratory mount](ashfall-habitat.md) for the directed shot and every orbit. Use the film offline to judge shape, contact and timing. Keep its pixels out of the materials.

## Geometry and finish

[The window renderer](../studies/ashfall/hatch.js) reads [hatch.bin](../studies/ashfall/hatch.bin). Each corner stores four signed 16-bit values. The first two are local drawing coordinates in sixteenths of a unit. The last two give the recess in millimetres and the part number. The 11,932 triangles include both pane states. The glass is 7 mm thick, with a dark cover 80 mm behind the front face.

The opening follows the connected dark region in frame 280, as recorded in the geometry section of the [original builder](../tools/ashfall/hatch.py). The renderer narrows the torn lip while retaining the gasket position. A match on that exposure is a fit check. For revisions, model the cut and its inside faces in local space and inspect the resulting silhouette from both sides. The old builder also writes obsolete image assets. Keep it out of the current build.

The opaque glazing shader estimates a sky, ash and lava reflection from the viewing direction. The broken finish combines procedural radial cracks with a 128 × 256 distance field computed at load time from the cut edges. Frost follows that field. Chips on the sill are shading detail.

## Contact and replay

The operator seats the window with both hands. The last 6 mm of travel from frames 1 to 10 is an estimate. The glass moves inward along the normal of the fixed surround. The hand solver follows this displacement, and the shading uses distances to the actual glove joints in the scene. The near left fingertips press the seal along the fixed reveal while the far right fingers brace the pane. Inspect the hands in profile and check that the shadows fade where the gloves lift away.

[The stage](../studies/ashfall.js) draws the lab and window, then the stone and its impact effects, then the glass spray. At frame 181 the pierced pane and its edge faces replace the intact pair. A manual launch begins at 111 and reaches contact 70 ticks later. Through frame 219 the spray draw submits 3,700 spinning tetrahedra, each with its own delay, velocity and lifetime. [The meteor pass](../studies/ashfall/meteor.js) supplies additional debris, glints, powder and soot.

Use the [capture checks](ashfall-build.md#verify-the-shot) to step 180 → 181 → 180. Verify that the intact pane returns, the discharge repeats and the backstop stays visible through the hole after rebound. Inspect the recess and cut thickness in Clay and Mesh at oblique angles. [The landmark check](../tools/ashfall/landmarks.py) looks for the first sustained glints in frames 165–199 and measures the dark opening from frame 225 onward. It cannot establish the depth of the recess.
