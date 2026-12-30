# Tide Pools | Breaking water and moving bed

[Live study](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=water) · [Field guide 35](https://mcbradd.github.io/Bradd_VFX/studies/lab/guide.html#post-35) · [Earlier optical trials](tide-trials.md)

## Diagnosis

Release 747dc86 rendered one displaced grid for the entire inlet. Whitewater drops, a foam mask and an impact fan could not make the ordinary swell overturn. In profile each vertical ray still hit the bulk surface only once. The submerged shingle was rigid, clouding existed only after a stone strike, and the same 18 seconds drove every layer.

## Specification

1. Keep the grid for long-range wave propagation. Find steep, converging fronts near shelves using the velocity and depth fields at bake time. Select local maxima with a spatial and temporal exclusion radius. Retain position, direction, span and strength. Follow the local water height when replaying. A low-energy crest spills in a small tongue. A breaker grows an asymmetric overhang with a visible underside, plunges and flattens. Allow several simultaneous fronts with independent ages. Use world coordinates for every layer so a paused orbit reveals the overhang.
2. Use a shared clock and location for each spill. Let the advancing lip release upward spray. At the toe create a transient foam streak and a submerged, expanding trail of rising air. Carry secondary air through quieter water, varying bubble size and path. The camera must see underwater detail through the refracted scene. Avoid drawing an opaque white stripe or a second parallel surface.
3. Drive erosion cues with near-bed velocity. Backtrace suspended sand, inject above a shear threshold on submerged substrate, then remove settled material. Confine the visible plume to near-bed paths. Show mobile grains at the exposed bottom, especially when the surface is calm. A rock entry should disturb the bed after immersion. Do not translate every pebble with the wave.
4. Preserve reproducible seeks. Continue the interactive clock across loops, vary swell phase and secondary details without hard reseeds. Keep the finite downloadable preview a seamless replay. Compare live samples one period apart, and verify repeated seeks within a take. Keep manual time control, intensity, split, clay, mesh and effect views.
5. Use the two full scans as offline donors and hydrodynamic boundaries. Weld seams, simplify by geometric error, preserve dimensions, unwrap with padding, and project the donor's albedo, normal and packed occlusion/roughness/metalness onto the low mesh. Transform the donor tangent normal into the new tangent basis. Preserve the shape of the loose shingle at its smaller screen size. Make a dedicated tiled sand material. Light direction, glossy run-up, shadows, reflections and caustics remain dynamic.
6. Bound particle pools, use instancing for repeated solids, choose resolution by projected importance, and avoid repeating submerged draws in the mirror. Keep new passes off when invisible. Verify the three viewport profiles, reverse seeking, silhouettes and projected triangle counts. Record cold asset bytes separately from frame timing.

## Design audit before implementation

| Failure test | Decision |
|---|---|
| More grid cells and a sharper normal still fail the vertical-ray test | Require actual folded geometry with a changing horizontal position and contact at both ends. Reject sheets spanning dry rock. |
| A circular tube repeated every second reads as a prop | Derive births from the solver, taper the cross-section at the sides, stagger the plunge across the crest and vary the speed. Check in profile and from above. |
| Independent foam, air and sediment turn into unrelated noise | Pass the same event location to all layers. Keep the bed response slower than the toe splash. |
| Baking a shadow into the base color doubles the real shadow | Transfer only material properties, use ambient occlusion for indirect light and leave direct sunlight dynamic. Inspect tangent seams with oblique light. |
| Reducing the rock mesh can open a dry gap at the waterline | Restore original bounds, compare object masks from multiple directions and keep the dense collision bake. |
| A random draw every frame breaks pause and scrub | Use indexed events, smooth phases and deterministic seeds. Test both adjacent playback and nonsequential time jumps. |
| Full volumetric pressure iteration on every phone would compete with reflection and refraction | Use bounded local geometry and transported fields. This does not conserve the volume of every sheet or simulate grain collisions. |

The design adapts [Thürey et al. on overturning fronts](https://cgl.ethz.ch/Downloads/Publications/Papers/2007/Thue07b/Thue07b.pdf), [plunging jets and entrained air](https://www.sciencedirect.com/science/article/pii/S0378383996000567), [Wētā's bubble and foam work](https://www.wetafx.co.nz/assets/Uploads/PDFs/2022-Guided-Bubbles-and-Wet-Foam-for-Realistic-Whitewater-Simulation.pdf), [oscillatory sand transport](https://doi.org/10.1017/jfm.2016.246) and [tangent-space baking conventions](https://docs.blender.org/manual/en/5.0/render/cycles/baking.html). The artistic thresholds below are specific to this inlet.
