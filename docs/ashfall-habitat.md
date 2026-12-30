# Ashfall laboratory exterior

The [film](ashfall.md#direction-and-timing) shows the operator installing a window from outside the laboratory. The pressure door, terminal, cooling packs, roof covers, lifting points and jack feet extend that view into an inferred, sealed building. The [broken window](ashfall-hatch.md) exposes a recessed cover. There is no playable interior.

## Fixed mount

[habitat.js](../studies/ashfall/habitat.js) defines the common transform in metres. The wall origin on the floor is (−1.28, 0, −0.94) relative to the stage anchor. Along the wall, the XZ direction is (0.31, 0.951). Out toward the operator it is (0.951, −0.31). Local elevation increases upward, while stage Y increases downward. Keep the shell, pane and [stepped footing](../studies/ashfall/ground.js) aligned to these axes as the camera moves.

The frame and seal stay fixed. The near left fingertips roll against the seal along the window reveal while the far right fingers brace the glass. There is no handle. [The hand solver](../tools/ashfall/operator/movement.py) treats these as separate contacts. Use [the fit check](../tools/ashfall/operator/fit.py) to compare both gloves with the intact window triangles. Inspect each fingertip, thumb, palm and heel in profile through frame 34. The closest point on a glove alone cannot establish how pressure is distributed.

## Construction and inspection

The exterior comes from `fabrication()` in [habitat.js](../studies/ashfall/habitat.js). Each vertex stores local position, a material index and two trim values. [The mesh worker](../studies/ashfall/mesh-worker.js) indexes the generated triangles and the hatch mesh separately, preserving the corner distinctions needed for wire display. [The loader](../studies/ashfall/mesh-jobs.js) can draw the original triangles if packing is unavailable.

Orbit past the window edge at frames 0 and 22, around the back at 181 and down toward the feet at 280. Check that the shell stays opaque and the footing meets the ground. Run `node tools/ashfall/orbit-clearance.mjs` after changes to the mount, ground or camera. Its [sweep](../tools/ashfall/orbit-clearance.mjs) tests the lens center against terrain triangles and simplified building and footing bounds. Individual fittings, loose stones and near-plane corners require separate inspection.
