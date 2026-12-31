# Ashfall | Molten impact

[Play](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) · [Wind bake](ashfall-air.md) · [Full measurements](ashfall-tripo.md#comparison)

All frames start at zero at 24 fps. The joke depends on the instant failure of the reinforced window. Hold the astronaut's reaction long enough for a second, slower action to register as the lava drains off the frame.

| Frames | Inspect | Failure to watch for |
|---|---|---|
| 111–180 | Bright flame catching on a tumbling dark crust, with a growing smoke column behind | Detached fire, identical repeating puffs or a hole opening early |
| 181–186 | The hot face spreads along the pane, tears and sheds material while glass bursts outward | A round silhouette surviving the hit or lava floating over the hole |
| 187–202 | Ten jagged pieces spin apart as the larger lobe slides off the lower lip | A second ball, a stationary glow or strands that follow the camera |
| 203–220 | The largest fragment skids, ash rises and the larger mass spreads over the ground | Drops vanishing above the apron or an impact obscured by the camera |
| 221–330 | The small mass reaches the apron at 223. Start the return at 228 and settle by 243 | A glowing trail that resets during the hold |

## Flight and fire

The [trajectory](../studies/ashfall/flight-world.js) uses metres and positive Y down. A 163 mm collision sphere leaves the vent at 111 and touches the pane at 181. With still air for the trajectory, [NASA Glenn's drag equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/) gives the quadratic form of the opposing acceleration. We chose an effective coefficient of 0.04 per metre for this fictional fragment. Gravity is 2.7 m/s². Neither parameter is measured from the source.

The [launch solver](../tools/ashfall/solve-launch.mjs) fits three velocity components against the contact point. Speed falls from 7.457 to 5.236 m/s. Cache 420 fourth-order Runge–Kutta steps at 144 Hz and evaluate cubic Hermite positions between samples. Before the surface noise, the molten rind adds 39% to the core radius on exit and 20% by 129. The outer melt thins from 165 and still adds 12.6% at 179. The final collapse takes two frames. Use the same radius envelope in the vertex displacement and the shutter coverage estimate. From 160 through 180, integrate eleven poses around the actual position. Narrow the exposure from 90° to 60° between 170 and 178 so the broken crust stays legible on the fast approach. Keep a single exposure for the instant of fracture. Cap the forward surface against the glass before contact.

The distant cone uses a 96× geological scale relative to a fixed survey point. Through frame 159 the rendered approach and wake transition into the local ballistic solve. This compresses the flight for the shot. The launch speed given here applies to the local trajectory. The distant flight is an artistic scale transition.

The [smoke pass](../studies/ashfall/column.js) sweeps rings through previous positions of drifting gas. March the view ray through each local cross section with 12 samples for fine pointers and seven for coarse pointers. Distort the boundary with broad folds and faster filaments, tint the sunward edges, and integrate extinction through the denser core. [Flame and embers](../studies/ashfall/meteor.js) ride the hot end. Each parcel retains its emission time. After five frames its cross section expands, its concentration falls and crosswind and buoyancy separate the loose wisps. The detached tail fades progressively by age. A short pulse connects the crater to the launch. A thin bright band hugs the moving rind, then breaks into darker rolling smoke. The hot gas radius keys only affect the flame. Separate wisps rise from the falling debris, the opening and the landing. The cooling surfaces also lift dust in the wind bake.

The [camera](../studies/ashfall/stage-space.js) follows the arc with a single lens. Keep the rock, smoke, shadow and ash on the original simulation clock. A separate shutter offset for the rock would put the light and the wind on different clocks. The offset fades away during orbit. At impact, ease to a hold on the broken window. Inspect the falling debris by tilting the camera down in free orbit. A fast return made the largest shard appear to spring upward while it was falling in the lab.

### Flame attached to the incoming rock

In [meteor.js](../studies/ashfall/meteor.js), the hot gas uses one existing ellipsoid. Rotate its long axis along the vector from the rock to the first hot pocket in lab space. Give both transverse axes the same radius. Advect the strands along that axis, warm the inner stream and fade the leading side where the rock crosses overhead. The turbulence uses the existing texture. The change adds no instances, sampler bindings or draw calls. The direction is defined for this flight because the pocket remains behind the rock and its displacement has a nonzero XY projection.

The nozzle keys are relative radii sampled at 24 Hz. Fit against the isolated hot region on frames 120–180. After fitting, penalize the second differences of adjacent radii to avoid abrupt size changes. For the current curve, solve (I + 0.06 DᵀD) r = fitted radii, where D is the second difference matrix, then round to three decimals. Apply this offline once. The checked-in keys already contain the smoothing. Keep the trajectory, camera, ash field and impact clock unchanged.

Compare with 8c35678 using landmarks.py and impact_profile.py at 1280 × 704. Mean hot-area error fell from 28.38% to 4.62% over 61 frames. The 95th percentile is 15.30%. Mean centroid offset fell from 24.49 to 23.22 pixels. Relative to the projected reference diameter, the mean offset fell from 29.04% to 27.44%. Position remains outside the target. The size measurement describes the bright gas alone. Review the entire approach in motion and orbit around the nozzle before changing either result.

## Contact and cooling

Spin the crust and its network of recessed hot cracks together. The leading face blocks part of the glow of the exhaust. Check the first appearance, crest and descent from two angles. The visor returns a reflection only when the reflected ray from the observer passes close to the incoming hot mantle. Fall off with angular distance and remove the return as the crust splits. Each exposed glass facet has a separate normal. The initial flash from the core gives way to a narrow highlight along each laminate.

The [intact pane](../studies/ashfall/hatch.js) samples the core in lab space. Test the reflected eye ray against its silhouette, soften the return with distance and attenuate the sky light over a broader penumbra. The rough glass picks up orange light around the dark edge. At fracture the exposed melt lights fresh cracks for one frame. Preserve intermittent glints from rotating flakes as the faster glass spray disperses.

[Surface deformation](../studies/ashfall/clast.js) compresses the leading face in the pane normal and spreads the rim along the oblique strike. At 181 the liquid spreads across the window as the [broken core](../studies/ashfall/spall.js) emerges through it. The liquid sheet stays in pane coordinates while the basalt moves away. A weighted Voronoi cut divides a flattened, oblique core into ten angular pieces. Matching faces share the same irregular relief. Fresh breaks cool quickly, leaving thin orange veins on the darker facets. To prevent a second round silhouette, check half the surface area of each closed piece against the incoming disk. This upper bound on the orthographic projected area fell from 87.93% to 38.58% for the largest piece. It does not account for perspective or overlapping fragments.

Each hard piece has its own exit direction, spin and landing time. Solve the vertical velocity from gravity and the target height. Pieces land at 194, 196, 198, 201, 203, 205, 207, 208, 211 and 215. Each slides for five frames with diminishing speed, following the [terrain triangles](../tools/ashfall/apron.mjs). The largest lands at 203 and stays put from 208. That contact drives one burst of ash. The hard pieces leave no pools. After edits to the shards or apron, run `node tools/ashfall/seat-spall.mjs --write` to regenerate each contact and the six heights along each skid. Rebuild the [near wind](ashfall-air.md) when the lead trajectory changes, then run the checks below.

The [melt pass](../studies/ashfall/melt.js) makes a short impact fan and fine spray. Only two loads remain on the jamb. Each closed surface stretches into a pendant, pinches free and collapses into lobes on a separate patch of [sampled terrain](../studies/ashfall/lava-bed.js). The shader keeps the fractured crust in material coordinates. As the load folds outward the exposed rim shows hotter melt between cooler plates. Local light reaches the adjacent basalt even at grazing angles. The same two positions drive bounce light on the glass, ground and suit and buoyancy in the ash field.

| Initial radius | Relative mass | Release | Contact | Half-life on apron |
|---|---:|---:|---:|---:|
| 73 mm | 1.00 | 194.83 | 208.09 | 1.60 s |
| 39 mm | 0.15 | 206.58 | 222.59 | 0.86 s |

In the [motion model](../studies/ashfall/runoff.js), weight scales with the cube of radius and pinning force with the contact perimeter. Integrate a linear drag law to the lip, 584 mm below the strike. The heavier load slides faster and leaves with greater momentum. Both then accelerate at 2.7 m/s². The smaller mass loses more heat per unit volume. The loss rates, pinning coefficient and launch speeds are art direction. The deforming shell approximates spreading without solving conservation of volume or phase change. The camera pulls back from 188 through 205. Hold the lab, the entire suit and the apron together, with the eye about 1.52 m above the lab datum and 5.05 m back. Drift sideways while the lighter load hangs on. Begin to lift the framing at 228. Rejoin the original camera by 243. The lower eye keeps the erupting cone behind the astronaut during the landings. On a free orbit terrain can still occlude either pool.

If a landing moves, update its support using landingY in apron.mjs and regenerate the two height grids with seat-runoff.mjs. Rebuild the local wind and check the camera sweep.

## Measuring the approach

Use the private 1280 × 704 PNG sequences. Run the [profile](../tools/ashfall/impact_profile.py) alongside landmarks.py. The area of the hot tip can agree while the jet arrives too far behind the stone in screen space.

~~~powershell
python tools/ashfall/impact_profile.py $frames $captures > "$review/approach.json"
~~~

At frames 120–180, locate the bright tip independently in each image, then divide the distance between centroids by the apparent stone diameter from the original flight measurements. This reports the position of the luminous gas. The projected stone size is approximate. The test fails for a missing tip or a mean offset of at least 8% of that diameter. A reference self-comparison gave zero error. Relative to 179c063, the mean fell from 18.83% to 6.072%. The largest error is 47.33% at 159. The threshold applies to the mean. Inspect the turnover near the crest and the final five exposures in motion.

The glass probe counts green-channel values above 148 at the original cue, including warm debris. At 181 it counted 50 pixels against 51 in the guide. At 182 it found 90 against 96. Both meet the 24-pixel threshold and the first two-frame flash starts at 181. The return is shorter than in the guide. At 183 the probe found zero against 89. At 198 it counted zero against 27. The landing shot has already moved the sill above the measurement box. Keep the ten angular ricochets separate from the liquid sheet.

In the wake, preserve the young plume near the throat and smooth the older sweep with additional passes after six frames of travel. Shear its shaded and illuminated flanks with different phases. Tune the flame spread after any change to the shell thickness or shutter. The current wake uses a separate decay envelope on each parcel. After five frames of dense exhaust, a seeded emission-time phase varies the remaining lifetime from 7 to 17 frames. Older billows rise and curl sideways. Seeking samples the same age and phase directly.

To isolate this layer, compare the cinematic view at 1280 × 704 against the same frame with only the ink parcel push in worldTrail disabled. Count pixels with an absolute change above 6/255 in any RGB channel. The initial bloom covers 18,835 pixels at 181 and expands to 21,324 at 185. It thins to 5,427 at 189 and 9 at 194. At 198 the images match exactly. Summit and contact smoke remain independent.

### Visibility of both deposits

Run the [landing check](../tools/ashfall/check_landings.py) in the same Chrome configuration as the film capture. It projects the actual mesh vertices using a 0.48 radian downward orbit. The film stays on the window and the worker. At each exposure it first renders the normal view, then removes the large and small deposits separately while leaving their lights and the rest of the scene in place.

~~~powershell
python tools/ashfall/check_landings.py --site $site --output "$review/landings.json"
~~~

At 1280 × 704 both deposits stayed fully inside the picture at all 28 exposures from 205 through 232. The check rejects any cropped bounds or any deposit whose removal produces no change greater than one code value in any RGB channel inside its projected box, expanded by two pixels. The numbers include filtering and may include smoke. Check the appearance in motion as well.

| Frame | Large centre in pixels | Large changed pixels above 1 | Small centre in pixels | Small changed pixels above 1 |
|---|---:|---:|---:|---:|
| 208 | 428.9, 503.1 | 3,060 | 173.1, 210.1 | 1,985 |
| 223 | 444.3, 544.2 | 6,519 | 275.5, 570.5 | 1,175 |
| 232 | 444.3, 544.2 | 6,330 | 281.6, 581.6 | 1,895 |

## Regression checks

Run from the Pages checkout with Node 24.16.0. Follow the [capture and encoding steps](ashfall-tripo.md#rebuild) for paired intact images, alternate cameras, playback modes and video. Keep the supplied reference and overlays private.

~~~powershell
node tools/ashfall/solve-launch.mjs --check
node tools/ashfall/seat-spall.mjs
node tools/ashfall/check-flight.mjs
node tools/ashfall/seat-runoff.mjs --check
node tools/ashfall/check-melt.mjs
node tools/ashfall/orbit-clearance.mjs
~~~

- Maximum path discrepancy against the independent integration was below 0.000001 m across 1,680 pre-impact samples. The contact test found only one strike in 969 samples. The paired render first changed at 181.
- The flight check rotates both the centre and the corners through yaw and pitch. Minimum clearance for the core with its 10% allowance and the leading shard was 31.45 pixels. The separate raster check with --verify-shell includes the molten layer, shutter and surface displacement. Minimum clearance was 13 pixels at 182 in the 1280 × 704 shot.
- Check that the projected centre of the largest shard drops from 181 through 187 as the splatter separates. Once the lens follows the landing the piece can rise in the frame while it continues to fall in the lab.
- The maximum gap magnitude at landing was 0.664 mm. Across the skids, signed surface gaps ranged from −1.333 to +3.651 mm. The lead shard never rose during its skid.
- The mesh peaked at 10,830 of 15,360 vertices including 2,862 solid vertices at frame 184. All 361 buffer signatures repeated in reverse. From 211 onward exactly two liquid bodies remain, with 408 vertices each. At first contact both centres agree with the sampled sphere support to within 0.001 mm. This test checks first contact, not every point of the spreading surface.
- On the test workstation, 66 times from 0 to 334 at authored yaw and a 0.6 radian offset matched exactly on reverse playback. Recheck both angles and cold starts after shader edits. Full-frame image error and physical device testing remain separate acceptance criteria.


## Checking the rock and glass together

Run `python tools/ashfall/flight_overlay.py REFERENCE CAPTURE OUTPUT` with both sequences at 1280 × 704, numbered 000.png through 360.png. Keep the reference and output off the public site. The first two columns of flight.png show matching crops from the reference and renderer. The third blends them without recentering. The glass triplets show the same two views followed by the opening masks. White is overlap, blue is reference only and green is render only.

The hot pocket uses 24 Hz radius keys. For each new render, flight.csv gives the measured area ratio raised to 0.35 as a suggested radius multiplier, limited to 0.70–1.38. For the current tuning, bound the cumulative change from the previous release to that same range. Measure again after each change and retain the closest area per exposure over three passes. Review the composite separately for displacement and discontinuities. The later descent has the largest offset, reaching 88.63 px on frame 179. Avoid shifting the physical contact point to compensate for framing.

For the approach, recover the front crust depth from the changing distance scale before accumulating ash light. Compare 130, 143, 148, 153 and 159. The fissures should remain distinct as the rock leaves the distant plume. Check orbit views for darkening beyond the silhouette. On the pane, the same asymmetric displacement applies to each broken layer and its matching edge faces. The gasket remains fixed.

### Impact wake and actor visibility

Track each smoke sample through the baked ash field from its emission time. The falling fragment stops emitting on landing. The wall and floor retain their own cooling schedules. The renderer can smooth the ring positions without writing back to the tracks. The suit shades airborne powder using the animated head and torso positions.

Run `node tools/ashfall/check-impact-smoke.mjs` to test reverse seeks, repeat construction, clearance and step bounds. The 361-frame take used 86,868 bytes of track data and checked 4,913 samples. Inspect frame 214 from the film camera for a vertical streak through the helmet, then orbit to check the remaining smoke along the wall. The original glove mask and release timing still disagree with the later installation direction. Full-frame mean RGB error measured 9.545 percent against the original, above the 8 percent target.
