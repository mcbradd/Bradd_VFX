# Ashfall fountain

The [fountain renderer](../studies/ashfall/vent.js) builds both eruptions from the world-space mouth of the crater in [flight-world.js](../studies/ashfall/flight-world.js). Scrub to frames 111 and 331. The first pulse throws the rock. The second rises behind the astronaut after the bow. A manual launch uses the first pulse with a new time origin.

## Construction

The two sets of timing keys drive separate envelopes for column height, fan width, heat and decay. The renderer forms the jets from overlapping ellipsoids oriented along the flow. It samples noise in their local coordinates and calculates the path from the viewer through each volume. Dense ejecta mix with incandescent spray at the outlet. The same world positions and simulated ages apply throughout an orbit.

The larger pulse samples 2,040 potential trajectories, and the late pulse samples 520. Each particle has a repeatable launch time, velocity, depth, size and cooling history. Cull before launch and after return. A seek therefore recreates the spray without integrating through the previous frames. The [stone and wake](ashfall-flight.md) have separate motion and timing checks.

## Verification

Render all 361 frames with [capture.py](../tools/ashfall/capture.py) and include `--views` for orbit, manual launch, isolated passes and repeated frames. Check hot-core timing using [landmarks.py](../tools/ashfall/landmarks.py). The [current comparison](ashfall-take.md#regional-comparison) reports the eruption region and hot pixels separately. The first region contains part of the sky and crater. The hot-pixel statistic includes the rest of the lava field. Both require inspection alongside the images.
