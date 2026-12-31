# Ashfall ground and inspection views

The ground uses the actor's floor as its origin. It covers a radius of 22 m with a radial mesh, a closed center and a rising outer bank. Its height flattens at both boot positions and at the lab foundation. The uneven basalt, ash and hot channel use the same spatial noise field as the valley. The new ground samples stone from the existing basalt material, without a second texture download.

A fixed seed places clinker fragments around the site. The fragments shrink within the boot clearance zone and near the lens to avoid cutting through soles or blocking low viewpoints. Directional shading and contact darkening follow both boot positions. The foundation consists of two stepped solids beneath the lab footprint, aligned with the hatch's right and forward axes.

## Stacked flows and sheltered ash

The tilted layers visible at the outside of the bend at frame 106 come from successive eruptions. At startup, [ground.js](../studies/ashfall/ground.js) builds 46 overlapping lobes in a 19.2 m square around the landing. Each has its own bearing, width, curved nose and inflated lip. Five older drainage cuts cross these layers. The current hot channels then incise both banks. Small folds follow the curved fronts. On the cut faces, displaced bands, dark joints, discontinuous highlights and scorched seams expose the older rock.

The field has 768 × 768 samples at 25 mm intervals. Its channels carry displacement in 1/128 m increments, the folded crust, shelter and local shadow. Only displacement moves the mesh. The other channels guide surface shading. The denser half of the radial grid faces the river. The opposite side retains the earlier impact apron spacing near the lab so the baked shard contacts still match. Bank rocks interpolate the three supporting mesh vertices, preventing them from hanging above a narrow cut.

The prevailing horizontal wind in [bake.py](../tools/ashfall/ash/bake.py) points toward negative X and negative Z. The terrain samples uphill in the opposite direction at four distances. Each sizeable rock also leaves a tapered wake that narrows away from its base. The strongest shelter at each sample controls a powder drift of up to about 36 mm before quantization and contact masking. Powder also catches on upper rock faces and along the foundation. The exposed edge varies with the shot clock and wind control while the protected core stays in place. Hot channels reject deposits. This is an authored accumulation and scour effect. It does not track the mass of individual falling grains.

## One landscape for the shot and orbit

The tracked camera, free camera and diagnostic views draw one continuous set. The horizon is an angular ridge mesh inside a spherical procedural sky. A separate radial mesh carries the broken rim and runnels of the volcano. A sundown layer catches light through the moving ash. Ray integration through the vent volumes supplies the near smoke. A rising column rolls around smaller lobes before joining the high cloud. The shorter summit release swells and cools independently. The viewport receives no movie frames or captured backgrounds.

[Terrain generation](../studies/ashfall/ground.js) stores two channel centers and half widths along the valley axis in metres. Cubic interpolation runs once at startup and produces a 16 KiB table. Vertex and fragment stages manually interpolate adjacent samples. This avoids requiring float texture filtering. The [clearance sweep](../tools/ashfall/orbit-clearance.mjs) interpolates the same table and reproduces the bed elevation and the saddle in front of the volcano.

Molten material flows past islands of crust using two time offsets. Each offset reaches zero weight at its reset. Evaluate the two branch distances separately near the fork, then blend the emitted light. Mixing the two signed distances first creates a false bright line between the channels. The side channel narrows beside the first bend, wraps around a basalt island and rejoins the trunk at the saddle. Its upper reach cools between frames 87 and 163 while the lower fork retains a trickle. These are authored cooling cues, without a fluid solver. The inferred bed curves cannot align with every exposure in the film.

The east bank uses 622 instances of one closed 80-triangle rock. The blocks share a draw call and have individually rotated, uneven crowns. Their positions follow the two beds. The sweep bounds all 622 using the full range of the vertex displacement. These fixed ridges stay outside the boot contact region.

The rear orbit revealed a glowing line across the hillside. It occurred where the unsigned distance to the encircling stream blended into a negative distance to a channel. The shader now evaluates the ring independently, then blends the two light contributions over the transition. Inspect a reverse view at yaw 1.6 and pitch 0.23 radians on frames 0 and 280 after changing the beds.

## Bank heights and molten seams

The closer fork turns west sooner at stations 2.62 to 3.46 m. Lower the blocks within a radius plus 60 mm of either channel, keeping their feet buried. This exposes hot seams in the narrowing gap between the banks. Reflected skylight catches the upward-facing bevels of the dark rock. Breakouts follow the distance to the primary channel and the same noise field as the glassy crust. They stay attached to the bank in an orbit.

To reproduce the adjustment, compare the terrain map to the guide at several distances before increasing the heat. A hot guide pixel on a solid block suggests checking the bank profile first. A hot pixel over an exposed bed may need a brighter liquid lip. Compare against the previous release with the same ash settings. A broad boost lit the protected pool and raised the lava-field RGB error from 8.39% to 8.81% on the 20 development frames. We rejected it. The [current measurements](ashfall-tripo.md#comparison) include the rebaked wind and all 361 frames.

After changing the beds, rerun orbit-clearance.mjs, seat-spall.mjs and check-melt.mjs from tools/ashfall. Rebuild both valley wind files as described in the [ash notes](ashfall-air.md).

## River and crust

At frame 8 follow the spill behind the pack. The secondary channel passes about 1.55 m east of the valley axis at station 5.82 m. The old alignment was 2.51 m east. At frames 103 and 275 the nearer fork opens toward the viewer, leaving a darker island between the branches. Both paths cut into the same radial mesh. Twelve taller outcrops break up the far bend. The current lighting picks out their upper faces through the ash while the banks cast darker bands along the edges of the flow.

The two moving noise fields shear the edges of the crust. Narrow bright strands follow the flow inside each channel, with a warmer exposed center and fractured edges around the darker rafts. At shallow angles the shader fades fine seams toward their mean intensity to reduce shimmer. On the rocks, the warm splits follow each block's local coordinates. The highlights change with the eye position.

### Checking heat along the river

The early pulse recedes first near the head of the spill. At the saddle, the secondary channel shines through the cracked surface before the main branch takes over. The shader shifts heat along the bed using the shot clock and distance downstream. It advects narrow fractures with the flow control. The channels, pressure ridges and contact heights remain fixed. This is an authored flow with no volume conservation.

Use a new folder for the diagnostic map. Run against the same checkout, lens, resolution and shot times as the normal capture. Use the private reference and estimated depth only in the offline step.

~~~powershell
$sample = 0..45 | ForEach-Object { $_ * 8 }
python tools/ashfall/capture.py $maps --site $site --river-map --frames $sample
python tools/ashfall/river.py $maps $native $frames $depth > $sections
~~~

The [capture](../tools/ashfall/capture.py) isolates the valley at the original camera. It writes X and Z in 25 and 50 mm increments and identifies the ground and bank meshes. [river.py](../tools/ashfall/river.py) groups visible pixels by distance along the valley. It uses the lava mask east of column 370 and the same hot-pixel definition as compare.py. Check each section's count and centre across consecutive frames before adjusting a bend. Missing centres mean no hot pixels in that section. Since the two scenes have different occluders and the source depth is estimated, these figures do not recover physical dimensions from the film.

Low faces along the river now pick up light from a moving wetting line. The main flow darkens at the ledges as the upstream skin cools. A narrow gap through the lower crust opens as the camera returns to the window. The effect samples the same fields in world space and uses the surface normal for reflected light.

Across 46 exposures, 218 visible sections contained 5,921,761 samples. Over frames 0 through 40 at eight-frame intervals, the reach from 6.4 to 8.8 m contained 12,708 hot samples against 15,651 in the guide. The reach from 1.5 to 3.2 m contained 12,654 against 11,942. From 232 through 360 the reach from 3.2 to 4.6 m went from 29,247 to 51,001. That happens to equal the guide total, but individual frames still differ. At 232 the render had 1,989 against 2,971 and at 248 it had 3,510 against 3,061.

### Earlier isolated comparison

The two 1280 × 704 WebGL captures used identical snapshots of the other scene modules, swapping only the ground. The [comparison masks](../tools/ashfall/compare.py) come from the supplied film. **Hot RGB error** is mean absolute RGB error at the film's hot pixels, in percent of full scale. This mask also includes other hot objects. **Bright coverage** is the percentage of the wider lava field with Rec. 709 luma above 0.75. The field includes the surrounding landscape. The figures below describe this isolated comparison.

| Frame | Hot RGB error before | After | Bright coverage before | After | Film |
|---|---:|---:|---:|---:|---:|
| 8 | 29.52 | 26.89 | 0.56% | 1.13% | 1.84% |
| 103 | 19.01 | 17.41 | 0.08% | 0.33% | 0.23% |
| 275 | 20.46 | 19.67 | 0.00% | 0.30% | 0.25% |
| 350 | 17.10 | 16.57 | 0.00% | 0.28% | 0.25% |
| 25 held-out frames | 22.30 | 21.51 | 0.14% | 0.45% | 0.49% |

The wider lava-field RGB error fell from 9.56 to 8.84 across the four selected frames. The opening accounts for that gain. The field error rose by 0.10, 0.31 and 0.11 points at 103, 275 and 350. The film still shows finer crust and a broader bright opening bend. On the held-out frames the field error fell from 9.16 to 8.87 and mean luma moved from 16.04 to 15.47 against 15.71 in the film. Each frame has equal weight.

The held-out frame numbers were 6, 13, 19, 34, 51, 60, 73, 86, 98, 111, 124, 138, 150, 167, 179, 195, 211, 236, 252, 264, 287, 299, 317, 338 and 357.

## Checks

A local WebGL terrain check sampled frames 8, 52, 106, 157, 181, 203, 245 and 300 at 1280 × 704 in Chrome. Eight additional camera and inspection settings at 106 included a low view, steep views, clay and mesh. Returning to the tracked view at 106 reproduced every pixel. The camera center sweep sampled 3,317,229 positions across all 361 frames. Minimum clearances measured 0.072 m to terrain, 0.148 m to the lab proxy and 0.266 m to the pressure ridge bounds. It excludes small dressing, loose clinker and the corners of the near clip plane. The boot shadows approximate foot contact. See [the WIP measurements](ashfall-take.md#evidence-and-open-issues) for timings and remaining visual errors.
