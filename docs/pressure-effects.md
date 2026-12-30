# Pressure · steam, smoke and fire

[Inspect the volume renderer](../studies/lab/boiler-fx.js) · [Inspect the cinder paths](../studies/lab/boiler-cinders.js) · [Rebuild the turbulence field](../tools/pressure-media.py)

## Reading the shot

At 2.5 seconds, the front jet is visible beyond the gauges. Its range increases as the camera swings around the instrument bank. The first furnace pulse runs from roughly 4 to 7 seconds and the second from 7.7 to 9.5. Follow the hot exhaust where it crosses the cool jet in projection. After the valves close, the gas above the firebox rises. A separate eddy collects under the lip as the longitudinal seam heats up.

At 13.83 seconds, a short flash at the grate, the torn jacket and the back of the vessel illuminates a pair of advancing rolls. Their leading edges lift off the floor at different rates. Sparks escape below them. An oblique clearing between the rolls keeps the damaged boiler visible in the final frames. Orbit the paused shot to see the separation between the hot interior and the advancing smoke.

## Reproducing the field

Run `python tools/pressure-media.py` with NumPy, SciPy and Pillow. With no arguments it rebuilds only `studies/lab/assets/boiler-flow.rgba`. An optional directory argument also rebuilds the three legacy enamel maps from color, normal and ORM PNGs.

The 1 MiB file contains 64³ voxels in RGBA8 order, x changing fastest. Four periodic Gaussian bands, seeded with 152, supply vector potentials. Central differences yield curl vectors in RGB. Alpha holds an independent scalar. This use of a curl field follows [Bridson, Hourihan and Nordenstam](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf). Quantization and the animated deformation introduce approximation. The field drives an authored effect and does not predict flow, temperatures or vessel failure.

## Per-frame integration

1. Reconstruct a world ray and clip its interval to each emission region and the nearest opaque surface. Use a fixed screen-space offset for sampling. The same frame can be revisited without rebuilding history.
2. Advect through the periodic field. Apply further samples at smaller scales to roughen the boundary. Rotate coordinates around each moving roll so its surface turns as it advances. This combination of modeled volumes and finer procedural structure draws on [Guerrilla's Nubis research](https://www.guerrilla-games.com/read/nubis-cubed).
3. For each step, accumulate linear radiance with weight equal to the remaining transmittance times one minus the exponential of negative optical thickness. In the blast, estimate scattering from the flash with distance, local density and an offset sample toward the source. This is a single-sample approximation to light attenuation. See [Physically Based Rendering, section 11.2](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance) for the derivation of beam transmittance.
4. Store an opacity-weighted depth per layer. Merge the layers by their representative depth and supply the resulting color, opacity and depth to the lens pass. A single focus depth cannot resolve every overlapping transparent layer.
5. At the grate, 68 instanced streaks follow short rising paths. During the rupture another 3,132 follow drag-damped trajectories with gravity and a damped floor rebound. The shader projects both endpoints of each short exposure. The gas pass attenuates those streaks and the independently moving solid debris.

## Cost and checks

The CPU changes a small set of uniforms and the active streak count. The GPU performs the deformation and integration. The interactive gas target uses 68% of the scene's linear resolution up to approximately 345,000 pixels and follows the player's adaptive resolution. Offline capture allows approximately 1.2 million gas pixels. Empty intervals return early. The two valve regions take up to 36 steps each, the firebox 68, drifting steam 39 and the blast 76. Earlier emissions fade over the first 0.42 seconds of the blast.

On one local Chrome run using an RTX 4090, the volume-only pass at an 880 × 500 scene size took about 0.27, 0.76 and 0.60 ms per frame at 6.50, 14.05 and 14.82 seconds. These are medians of five warm batches of 32 renders with a synchronizing readback per batch and a fixed opaque input. They exclude the room, post-processing, browser presentation and asset loading. Mobile hardware was not measured.

For a seek check, compare pixels at 6.50 seconds, advance to 14.55, then return to 6.50. Compare Steam, Firebox, Rupture, all five passes and both intensity endpoints. Inspect the floor and shell silhouette again at 14.90 and 15.00 seconds with and without gas to distinguish detached plating from a volume boundary.
