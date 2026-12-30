# Ashfall ground and inspection views

The ground uses the actor's floor as its origin. It covers a radius of 22 m with a radial mesh, a closed center and a rising outer bank. Its height flattens at both boot positions and at the lab foundation. The uneven basalt, ash and hot channel use the same spatial noise field as the valley. The new ground samples stone from the existing basalt material, without a second texture download.

A fixed seed places clinker fragments around the site. The fragments shrink within the boot clearance zone and near the lens to avoid cutting through soles or blocking low viewpoints. Directional shading and contact darkening follow both boot positions. The foundation consists of two stepped solids beneath the lab footprint, aligned with the hatch's right and forward axes.

## One landscape for the shot and orbit

The tracked camera, free camera and diagnostic views draw one continuous set. The horizon is an angular ridge mesh inside a spherical procedural sky. A separate radial mesh carries the broken rim and runnels of the volcano. A sundown layer catches light through the moving ash. Ray integration through the vent volumes supplies the near smoke. A rising column rolls around smaller lobes before joining the high cloud. The shorter summit release swells and cools independently. The viewport receives no movie frames or captured backgrounds.

[Terrain generation](../studies/ashfall/ground.js) stores two channel centers and half widths along the valley axis in metres. Cubic interpolation runs once at startup and produces a 16 KiB table. Vertex and fragment stages manually interpolate adjacent samples. This avoids requiring float texture filtering. The [clearance sweep](../tools/ashfall/orbit-clearance.mjs) interpolates the same table and reproduces the bed elevation and the saddle in front of the volcano.

Molten material flows past islands of crust using two time offsets. Each offset reaches zero weight at its reset. Evaluate the two branch distances separately near the fork, then blend the emitted light. Mixing the two signed distances first creates a false bright line between the channels. The smaller spill darkens during the pullback. This is an authored cooling cue, without a fluid solver. The inferred bed curves cannot align with every exposure in the film.

The east bank uses 465 instances of one closed 80-triangle rock. The blocks share a draw call and have individually rotated, uneven crowns. Their positions follow the two beds. The sweep bounds all 465 using the full range of the vertex displacement. These fixed ridges stay outside the boot contact region.

The rear orbit revealed a glowing line across the hillside. It occurred where the unsigned distance to the encircling stream blended into a negative distance to a channel. The shader now evaluates the ring independently, then blends the two light contributions over the transition. Inspect a reverse view at yaw 1.6 and pitch 0.23 radians on frames 0 and 280 after changing the beds.

## Checks

The current pass covers 361 exposures and eight frames with five additional viewpoints each. The camera center sweep sampled 3,317,229 positions. Minimum clearances measured 0.212 m to terrain, 0.147 m to the lab proxy and 0.193 m to the pressure ridge bounds. It excludes small dressing, loose clinker and the corners of the near clip plane. The boot shadows approximate foot contact. See [the WIP measurements](ashfall-take.md#evidence-and-open-issues) for timings and remaining visual errors.
