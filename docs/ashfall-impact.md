# Ashfall | Molten impact

[Play](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) · [Wind bake](ashfall-air.md) · [Full measurements](ashfall-tripo.md#comparison)

All frames start at zero at 24 fps. The joke depends on the instant failure of the reinforced window. Hold the astronaut's reaction long enough for a second, slower action to register as the lava drains off the frame.

| Frames | Inspect | Failure to watch for |
|---|---|---|
| 111–180 | Bright flame catching on a tumbling dark crust, with a growing smoke column behind | Detached fire, identical repeating puffs or a hole opening early |
| 181–186 | The hot face spreads along the pane, tears and sheds material while glass bursts outward | A round silhouette surviving the hit or lava floating over the hole |
| 187–202 | The remnant falls while the strands thin and streams reach the lower lip | A second ball, a stationary glow or strands that follow the camera |
| 203–220 | Two ground contacts, a slumping core and the first drops landing below the sill | Drops vanishing above the apron or an impact obscured by the camera |
| 221–330 | Look back up at the ruined seal. The last beads cool to dark crust | A glowing trail that resets during the hold |

## Flight and fire

The [trajectory](../studies/ashfall/flight-world.js) uses metres and positive Y down. A 163 mm collision sphere leaves the vent at 111 and touches the pane at 181. With still air for the trajectory, [NASA Glenn's drag equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/) gives the quadratic form of the opposing acceleration. We chose an effective coefficient of 0.04 per metre for this fictional fragment. Gravity is 2.7 m/s². Neither parameter is measured from the source.

The [launch solver](../tools/ashfall/solve-launch.mjs) fits three velocity components against the contact point. Speed falls from 7.457 to 5.236 m/s. Cache 420 fourth-order Runge–Kutta steps at 144 Hz and evaluate cubic Hermite positions between samples. The two brief hops use gravity and authored impulses. The external rind grows by up to 19% before thinning on approach. Cap the forward surface against the glass before contact.

The [smoke pass](../studies/ashfall/column.js) sweeps rings through previous positions of drifting gas. March the view ray through each local cross section with 12 samples for fine pointers and seven for coarse pointers. Distort the boundary with broad folds and faster filaments, tint the sunward edges, and integrate extinction through the denser core. [Flame and embers](../studies/ashfall/meteor.js) ride the hot end. Separate wisps rise from the falling rock, the opening and the landing. The cooling surfaces also lift dust in the wind bake.

## Contact and cooling

[Surface deformation](../studies/ashfall/clast.js) compresses the leading face in the pane normal and spreads the rim along the oblique strike. A depression remains after separation. The first bounce flattens the mass against the ground. The second sheds more volume. Bright fissures recede into dark rock.

The [melt pass](../studies/ashfall/melt.js) builds one indexed mesh. Twenty-five radial paths spread across the glass, some stretching back toward the moving core. Up to 113 small spray fragments follow short ballistic arcs. The longer-lived runoff follows six ridges on the remaining glass and [frame](../studies/ashfall/hatch.js). The lip sits 566 mm below impact. Each path releases three progressively smaller drops at increasing intervals. A gravity solve gives the time of contact with the sampled ground. Little crowns and pools form there, with reflected light on the [terrain](../studies/ashfall/ground.js).

The shot clock and fixed seeds control the effect. It is a one-way approximation. The mesh does not conserve melt volume, trace heat transfer through the glazing or feed the ash velocities back into the trajectory. If the frame moves, resample all drain heights and the sill, rerun the launch solver, rebake both wind fields and check the camera sweep.

## Regression checks

Run from the Pages checkout with Node 24.16.0. Follow the [capture and encoding steps](ashfall-tripo.md#rebuild) for paired intact images, alternate cameras, playback modes and video. Keep the supplied reference and overlays private.

~~~powershell
node tools/ashfall/solve-launch.mjs --check
node tools/ashfall/check-flight.mjs
node tools/ashfall/check-melt.mjs
node tools/ashfall/orbit-clearance.mjs
~~~

- Maximum path discrepancy against the independent integration was below 0.000001 m across 1,680 pre-impact samples. The contact test found only one strike in 969 samples. The paired render first changed at 181.
- The mesh peaked at 8,944 of 12,800 vertices at frame 185. All 361 buffer signatures repeated in reverse. The 18 drops reached the apron between frames 209.07 and 311.82, with at most 2.99 mm difference between the sampled heights and the terrain triangles.
- On the test workstation, 14 times from 144 to 320 at authored yaw and a 0.6 radian offset matched exactly on reverse playback. Recheck those angles after shader edits. Full-frame image error and physical device testing remain separate acceptance criteria.
