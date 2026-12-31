# Ashfall | Molten impact

[Play](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) · [Wind bake](ashfall-air.md) · [Full measurements](ashfall-tripo.md#comparison)

All frames start at zero at 24 fps. The joke depends on the instant failure of the reinforced window. Hold the astronaut's reaction long enough for a second, slower action to register as the lava drains off the frame.

| Frames | Inspect | Failure to watch for |
|---|---|---|
| 111–180 | Bright flame catching on a tumbling dark crust, with a growing smoke column behind | Detached fire, identical repeating puffs or a hole opening early |
| 181–186 | The hot face spreads along the pane, tears and sheds material while glass bursts outward | A round silhouette surviving the hit or lava floating over the hole |
| 187–202 | Ten jagged pieces spin apart as the strands thin and streams reach the lower lip | A second ball, a stationary glow or strands that follow the camera |
| 203–220 | The largest fragment skids, ash rises and drops land below the sill | Drops vanishing above the apron or an impact obscured by the camera |
| 221–330 | Look back up at the ruined seal. The last beads cool to dark crust | A glowing trail that resets during the hold |

## Flight and fire

The [trajectory](../studies/ashfall/flight-world.js) uses metres and positive Y down. A 163 mm collision sphere leaves the vent at 111 and touches the pane at 181. With still air for the trajectory, [NASA Glenn's drag equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/) gives the quadratic form of the opposing acceleration. We chose an effective coefficient of 0.04 per metre for this fictional fragment. Gravity is 2.7 m/s². Neither parameter is measured from the source.

The [launch solver](../tools/ashfall/solve-launch.mjs) fits three velocity components against the contact point. Speed falls from 7.457 to 5.236 m/s. Cache 420 fourth-order Runge–Kutta steps at 144 Hz and evaluate cubic Hermite positions between samples. Before the surface noise, the molten rind adds 39% to the core radius on exit and 20% by 129. The outer melt thins from 165 and still adds 12.6% at 179. The final collapse takes two frames. Use the same radius envelope in the vertex displacement and the shutter coverage estimate. From 160 through 180, integrate eleven poses around the actual position. Narrow the exposure from 90° to 60° between 170 and 178 so the broken crust stays legible on the fast approach. Keep a single exposure for the instant of fracture. Cap the forward surface against the glass before contact.

The [smoke pass](../studies/ashfall/column.js) sweeps rings through previous positions of drifting gas. March the view ray through each local cross section with 12 samples for fine pointers and seven for coarse pointers. Distort the boundary with broad folds and faster filaments, tint the sunward edges, and integrate extinction through the denser core. [Flame and embers](../studies/ashfall/meteor.js) ride the hot end. A short pulse connects the crater to the launch. A thin bright band hugs the moving rind, then breaks into darker rolling smoke. The hot gas radius keys only affect the flame. Separate wisps rise from the falling debris, the opening and the landing. The cooling surfaces also lift dust in the wind bake.

The [camera](../studies/ashfall/stage-space.js) follows the arc with a single lens. Keep the rock, smoke, shadow and ash on the original simulation clock. A separate shutter offset for the rock would put the light and the wind on different clocks. The offset fades away during orbit. At impact, let the lens settle before following the falling debris. A fast return made the largest shard appear to spring upward while it was falling in the lab.

## Contact and cooling

The [intact pane](../studies/ashfall/hatch.js) samples the core in lab space. Test the reflected eye ray against its silhouette, soften the return with distance and attenuate the sky light over a broader penumbra. The rough glass picks up orange light around the dark edge. At fracture the exposed melt lights fresh cracks for one frame. Preserve intermittent glints from rotating flakes as the faster glass spray disperses.

[Surface deformation](../studies/ashfall/clast.js) compresses the leading face in the pane normal and spreads the rim along the oblique strike. At 181 the liquid spreads across the window as the [broken core](../studies/ashfall/spall.js) emerges through it. The liquid sheet stays in pane coordinates while the basalt moves away. A weighted Voronoi cut divides a flattened, oblique core into ten angular pieces. Matching faces share the same irregular relief. Fresh breaks cool quickly, leaving thin orange veins on the darker facets. To prevent a second round silhouette, check half the surface area of each closed piece against the incoming disk. This upper bound on the orthographic projected area fell from 87.93% to 38.58% for the largest piece. It does not account for perspective or overlapping fragments.

Each hard piece has its own exit direction, spin and landing time. Solve the vertical velocity from gravity and the target height. Pieces land at 194, 196, 198, 201, 203, 205, 207, 208, 211 and 215. Each slides for five frames with diminishing speed, following the [terrain triangles](../tools/ashfall/apron.mjs). The largest lands at 203 and stays put from 208. That contact drives one burst of ash. Anchor the small splashes beneath all ten pieces to the first point of contact on the terrain. After edits to the shards or apron, run `node tools/ashfall/seat-spall.mjs --write` to regenerate each contact and the six heights along each skid. Rebuild the [near wind](ashfall-air.md) when the lead trajectory changes, then run the checks below.

The [melt pass](../studies/ashfall/melt.js) builds one indexed mesh. Twenty-five radial paths spread across the glass, then thin curtains hang from the edges, stretch down and tear. As they drain, reduce their cross section while the free tips keep falling. Up to 113 small spray fragments follow short ballistic arcs. The longer-lived runoff follows six ridges on the remaining glass and [frame](../studies/ashfall/hatch.js). The lip sits 566 mm below impact. Each path releases three progressively smaller drops at increasing intervals. A gravity solve gives the time of contact with the sampled ground. The cooling strands pinch into beads and leave narrow, irregular deposits. Little crowns and pools form there, with reflected light on the [terrain](../studies/ashfall/ground.js).

The shot clock and fixed seeds control the effect. The paths are authored. Fragments move independently after separation and can overlap. The mesh does not conserve melt volume, trace heat transfer through the glazing or feed the ash velocities back into the trajectory. If the frame moves, resample all drain heights and the sill, rerun the launch solver, rebake both wind fields and check the camera sweep.

## Measuring the approach

Use the private 1280 × 704 PNG sequences. Run the [profile](../tools/ashfall/impact_profile.py) alongside landmarks.py. The area of the hot tip can agree while the jet arrives too far behind the stone in screen space.

~~~powershell
python tools/ashfall/impact_profile.py $frames $captures > "$review/approach.json"
~~~

At frames 120–180, locate the bright tip independently in each image, then divide the distance between centroids by the apparent stone diameter from the original flight measurements. This reports the position of the luminous gas. The projected stone size is approximate. The test fails for a missing tip or a mean offset of at least 8% of that diameter. A reference self-comparison gave zero error. Relative to 179c063, the mean fell from 18.83% to 5.506%. The largest error is 47.27% at 159. The threshold applies to the mean. Inspect the turnover near the crest and the final five exposures in motion.

The glass probe counts green-channel values above 148 at the original cue, including warm debris. At 181 it counted 23 pixels against 51 in the guide. At 182 it found 62 against 96. This moves the 24-pixel glint threshold one frame later than the physical break at 181. The later cue at 198 still differs, with 0 against 27. The landing camera already shows the sill by then. Keep the ten angular ricochets separate from the liquid sheet.

In the wake, preserve the young plume near the throat and smooth the older sweep with additional passes after six frames of travel. Shear its shaded and illuminated flanks with different phases. Tune the flame spread after any change to the shell thickness or shutter. Mean bright tip area error is 2.12%.

In the [glazing shader](../studies/ashfall/hatch.js), the thermal response of the deposit is separate from its coverage. Between 48 and 120 frames after each stain arrives, the thinner edges flake away. Keep a partial dark trace and thicker black inclusions along the scar. This is an authored surface change. The sheet, strands and falling drops retain their original paths.

## Regression checks

Run from the Pages checkout with Node 24.16.0. Follow the [capture and encoding steps](ashfall-tripo.md#rebuild) for paired intact images, alternate cameras, playback modes and video. Keep the supplied reference and overlays private.

~~~powershell
node tools/ashfall/solve-launch.mjs --check
node tools/ashfall/seat-spall.mjs
node tools/ashfall/check-flight.mjs
node tools/ashfall/check-melt.mjs
node tools/ashfall/orbit-clearance.mjs
~~~

- Maximum path discrepancy against the independent integration was below 0.000001 m across 1,680 pre-impact samples. The contact test found only one strike in 969 samples. The paired render first changed at 181.
- The flight check rotates both the centre and the corners through yaw and pitch. Minimum clearance for the core with its 10% allowance and the leading shard was 31.45 pixels. The separate raster check with --verify-shell includes the molten layer, shutter and surface displacement. Minimum clearance was 13 pixels at 182 in the 1280 × 704 shot.
- Check that the projected centre of the largest shard drops from 181 through 187 as the splatter separates. Once the lens follows the landing the piece can rise in the frame while it continues to fall in the lab.
- The maximum gap magnitude at landing was 0.664 mm. Across the skids, signed surface gaps ranged from −1.333 to +3.651 mm. The lead shard never rose during its skid.
- The mesh peaked at 11,878 of 15,360 vertices including 2,862 solid vertices at frame 185. All 361 buffer signatures repeated in reverse. The 18 drops reached the apron between frames 209.07 and 311.82, with at most 2.99 mm difference between the sampled heights and the terrain triangles.
- On the test workstation, 66 times from 0 to 334 at authored yaw and a 0.6 radian offset matched exactly on reverse playback. Recheck both angles and cold starts after shader edits. Full-frame image error and physical device testing remain separate acceptance criteria.
