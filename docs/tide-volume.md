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

## Implementation and acceptance audit

The [reef bake](../tools/bake-reef.py) finds 96 fronts using downslope flux, speed, compression and positive displacement. Suppress competing peaks within eight samples and 0.83 m. Shrink each strip until its sampled path clears the shore. One indexed draw holds ten strips, each 32 by 18 cells on desktop or 18 by 12 on coarse pointers. The leading edge advances, turns back and then dives through the surface. The lip samples the reflected scene, sun and foam textures. Blending over the refracted water approximates transmission through the thin sheet. The grid still handles propagation and shoaling.

The column cache adds 1,301,201 compressed bytes for 216 frames of 64 by 64 velocity, entrained air and sand. Only the interpolated frame is uploaded. Air decays faster than sediment. Each landing adds local foam and bubble density. Two point batches permit 4,100 submerged particles and 1,080 droplets on desktop, or 1,800 and 440 on touch. Depth testing hides buried grains. Submerged particles draw before refraction and stay out of the mirror. Depth-averaged speed approximates bed shear. The system omits permanent erosion, independent bubble pressure and full three-dimensional fluid simulation.

### Solid assets

Install the Python dependencies listed in the [mesh transfer](../tools/bake-tide-assets.py) header. Run the transfer and then the reef bake from the repository root. Keep the two full scans for collision and projection offline. Inspect the [numeric audit](../studies/lab/assets/tide/audit.json) before changing budgets.

| Solid | Source triangles | Render triangles | Minimum / mean silhouette IoU, 24 views |
|---|---:|---:|---:|
| Blade | 14,844 | 1,250 | 98.37% / 98.85% |
| Shelf | 12,416 | 1,100 | 96.82% / 97.97% |
| Gravel chip | 12,416 donor | 36 | 80.36% / 87.75% |
| Sand | Procedural | 2 | Flat bed |

The main pair saves 91.4% of triangles. They also supply the five moving stones. The shore uses two instanced draws and gravel uses one. The chip replaces an 80-triangle primitive. Its outline loss is visible at donor scale, so reserve it for small gravel. Each solid has color, tangent normals and packed occlusion, roughness and metalness. The 18 runtime files total 3,151,351 bytes. A cold, paused desktop launch transferred about 13.42 MB of encoded subresources locally, including the rest of the lab. Neither donor was fetched. Lighting stays dynamic on liquid sheets and droplets.

### Reproduction

Serve the Pages path and pass its site root to each check.

- [Geometry](../tools/check-tide-volume.py) casts vertical rays into individual sheets at 36 times in Breakers. In the local build 36 desktop and 34 touch samples had a gap above 12 mm on a single sheet. Every sample contained spray, underwater air and submerged grains. This includes potentially occluded geometry. A low orbit caught fin-like shapes in the initial pass. Widening clear paths, limiting the height parameter to 24.2% of span and staggering collapse improved their profiles.
- [Seeking](../tools/check-tide-seek.py) compares 19 frames per viewport after reverse scrubbing. [Playback](../tools/check-tide.py) checks both previews, four modes and three layouts. The local RTX 4090 Chrome run measured a 16.7 ms median callback interval throughout. Touch layouts exercise mobile budgets on desktop hardware. Physical-device throttling remains unmeasured.
- [Continuous play](../tools/check-tide-wrap.py) checks that identical slider times differ after a wrap and repeat within the same take. The first take matches the 18-second preview. Later playback varies wave phase, energy, spill intensity, particle paths and stone timing. The underlying bathymetry, sequence of major fronts and five impact sites remain finite.
