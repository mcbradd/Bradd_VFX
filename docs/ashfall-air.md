# Ashfall | Airborne ash

[Interactive shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) · [Shot measurements](ashfall-tripo.md#comparison) · [Renderer](../studies/ashfall/air.js)

At frame 8 the airflow follows the suit and slides along the laboratory. Watch the boots lift dust as the astronaut steps back. At 176 the approaching stone pulls flakes along behind it. At 181 the pressure impulse scatters dust across the window. At 203 the largest shard hits the ground and lifts a fan of ash as it skids to a stop. The cloud continues drifting while the astronaut stares at the damage.

## Phone playback

The [shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) starts loading the WebGL stage on entry. A silent 720 × 396 loading preview covers compilation on handhelds. The same scene clock, audio and controls continue through the switch. The first WebGL frame removes the video element and releases its source. Reduced motion opens on a paused 3D frame without the preview. Replay, Final, orbit and every comparison pass stay in WebGL.

The directed view uses a stable 640 by 352 drawing buffer on phones and 820 by 451 on larger touch screens. CSS fits it to the available space when the screen rotates. The handheld renderer draws individual grains from the two wind fields. A [GPU visibility query](../studies/ashfall/particles.js) tests whole gusts after their last release. For this test alone, project every surviving grain to the centre with depth testing and colour writes disabled. This includes grains outside the camera and behind the astronaut. Check every seed at maximum intensity. Only a negative result retires the gust from that exposure onwards. Poll without blocking, restore earlier releases when scrubbing back and discard the result if the wind changes. No previous position or image feeds the next exposure.

Run `python tools/ashfall/mobile.py $privateOutput --site $site` to check automatic handoff, live draws, early scrubbing, reduced motion and a failed preview. The phone and tablet profiles of player.py and cadence.py exercise WebGL in desktop Chrome touch emulation. They cannot measure an iPhone GPU.

## Continuous fine ash

At frames 22–55, watch the fine grains turn off the helmet and fold back through the gap between the forearms and the window. The [drift pass](../studies/ashfall/drift.js) has two populations that continue between gusts.

- Start 1,400,000 grains throughout and upstream of the valley. Integrate the broad flow at 18-frame intervals, sampling velocity at the predicted midpoint and applying drag and settling. The field extends far enough upwind to supply the shot without recycling grains.
- Release 594,432 finer grains in groups of 192 at staggered times near the windward shoulder, reveal and gloves. Here the integration step is two frames. The pressure field drives the flow. Small rotating currents move with the helmet and chest, while a pair beside the frame turns the flow along the glass. These added vortices approximate detail below the wind grid resolution. Slide particles off the moving collision shapes and the exterior wall.

For the continuous layer, store the projected displacement over a 1/48-second shutter and the warm grey reflectance alongside binary hits. Filter nine samples in the local direction of travel. This preserves the different directions on either side of the helmet and avoids a uniform streak across the shot. Depth limits which grains can be seen. There is no distance multiplier on grain opacity.

The [drift probe](../tools/ashfall/ash/drift.py) isolated this layer in all 361 frames. Mean coverage per frame ranged from 2.91% to 7.13% at 1280 × 704. The diagnostic film uses a square root for display so that sparse motion remains legible. The probe reverses that transform before measuring coverage.

With the local particles excluded, the probe grouped rays from 12 frames by distance to the opaque scenery. Longer paths encounter more grains. The following values are mean valley grain coverage, excluding storm extinction.

| Camera depth | Desktop | Emulated touch |
|---|---:|---:|
| 0–4 m | 0.247% | 0.009% |
| 4–8 m | 0.565% | 0.049% |
| 8–12 m | 1.006% | 0.118% |
| 12–18 m | 1.880% | 0.186% |
| Beyond 18 m | 2.446% | 0.260% |

## Wind-driven streams

Watch the foreground gust cross the astronaut’s chest at frame 81. The next stream crosses the lava at 125, then clears the pane by the strike at 181. The last two low streams pass through the recovery and bow.

Ten [upstream releases](../studies/ashfall/squalls.js) feed a plane at X = 4.8 m. Each specifies a time window, cross section, incoming speed and population. Seven neighbouring lanes feed each gust at different heights and times. Shear rolls the lanes over one another and breaks up the leading edge. Each grain has a fixed seed and size. Reconstruct its path from the release point, sampling the local and valley velocity fields along the way. Add the inlet current, transverse eddies and settling. Integrate drag analytically within each 2.5-frame step, then resolve contact against the pressure wall and the moving suit. The current and release timings are art directed. Wind, inertia and contact determine the arrival and dispersion.

[All three grain passes](../studies/ashfall/air.js) disable blending and write depth. A sample either misses or receives one solid grain. A nearer hit hides a farther one. The [camera resolve](../studies/ashfall.js) averages hits and empty samples to approximate subpixel coverage and motion blur. It uses a longer footprint along the projected wind for fast grains and a shorter one for the falling flakes. Local coverage also shades the interior of a stream. No time or age curve changes grain opacity.

The [stream probe](../tools/ashfall/ash/squalls.py) reports the share of the 1280 × 704 image where fast grains cover at least 90% of the camera samples. The measurement excludes haze, smoke, continuous fine ash and slow flakes.

| Frame | Action | Fine pointer | Emulated touch |
|---|---|---:|---:|
| 37 | Latch release | 0% | 0% |
| 81 | Retreat | 5.44% | 5.27% |
| 125 | Eruption | 5.96% | 5.59% |
| 181 | Glass break | 0% | 0% |
| 193 | Sleeve strike | 0% | 0% |
| 287 | Lowered hands | 7.44% | 7.68% |
| 352 | Bow | 6.36% | 6.27% |

At frame 125 the probe reads all three depth-tested targets before filtering. Every alpha sample was either 0 or 255 on both layouts. With the fourth release isolated, 5.434% of the image met the 90% threshold on desktop. Widening its inlet by 2.5× with the same grains reduced that area to 0.182%. A quarter of the population at the original width gave 0%. Replacing both wind textures with a uniform background changed coverage by over ten percentage points across 22.70% of the frame.

The centre of coverage moved left by 369 pixels during frames 75–85, 334 pixels during 111–125 and 441 pixels during 209–222. These distances include camera motion.

## Why bake the wind

A viewer can jump from the landing to the repair without playing the intervening seconds. Store velocity and the magnitude of its curl over the 15-second take. A GPU seed identifies one grain. For each exposure, replay the path from its release through the two stored fields. The clock, seed and emitter motion determine position, orientation and age. No previous image, CPU particle list or running fluid solver is needed. This trades bounded vertex work for predictable reverse playback.

| Region | Authored field | Playback samples | Packed bytes |
|---|---|---|---:|
| Astronaut, lab and strike | 40 × 30 × 44, 112.5 mm spacing at 24 Hz | 20 × 15 × 22 at 12 Hz, 181 times | 1,854,793 |
| Valley and approach | 24 × 13 × 30, 600 mm spacing | 6 Hz, 91 times | 1,014,387 |

The local [boundary sampler](../tools/ashfall/ash/boundaries.mjs) follows 32 spheres on the animated suit and the 163 mm flight sphere. Over the first four frames after the strike the sphere shrinks to a 98 mm proxy for the largest shard. The [solver](../tools/ashfall/ash/bake.py) uses lab metres with positive Y down, a planar floor and an oriented laboratory boundary. Warm up for 48 steps. Sample the two [runoff centres](../studies/ashfall/runoff.js) and their remaining heat on each tick. Follow each load off the jamb onto the apron. The head boundary also follows the flinch and rising gaze. Advect staggered velocities, apply forces, impose solid face motion and project the fluid velocities with 88 red-black relaxation sweeps. This follows the moving boundary and pressure projection principles in [Crane, Llamas and Tariq, GPU Gems 3, chapter 30](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids).

Rebuild the valley field whenever channelProfile changes, including edits to bank width. A successful pack check alone only confirms that the compressed data matches the raw file. Run weather.mjs --check to verify the current beds. With the revised fork the maximum divergence before encoding was 9.26 × 10⁻¹⁶ per second or less. Peak wind speed was 4.842 m/s.

The [impact probe](../tools/ashfall/impact_profile.py) counts bright features in the upper sky. The count includes sparks and backlit grains, so check the plume silhouette separately.

The [valley field](../tools/ashfall/ash/weather.mjs) follows both eruptions, the two molten channels and the recent flight path. Take the discrete curl of a vector potential before adding the background drift. This permits broad rolling motion without spurious sinks, following [Bridson, Hourihan and Nordenstam, Curl-Noise for Procedural Fluid Flow](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf). Two ghost layers support the centred stencils. All implementations here are local to this project.

## Runtime and limits

- The first 32 bytes of each raw cache give little-endian uint32 X, Y, Z and time counts followed by float32 corner XYZ and spacing. X varies fastest. Encode velocity as three signed square-root channels about 128, with a fourth linear curl channel. Separate channel deltas over time and gzip them. [Decode](../studies/ashfall/wind-codec.js) once on load. Both compressed files total 2,869,180 bytes. The fallback raw files total 8,185,504 bytes.
- Each snapshot occupies a brick in a WebGL2 volume. Clamp to cell centres within the brick, trilinearly sample adjacent snapshots and blend in time. Fourteen short emitter and collision tracks support subcell contacts.
- The ten releases specify 3,374,000 grains across the complete shot before intensity scaling. Draw each release only after its first possible birth. Slow fallout has 85,240 candidate seeds on fine pointers and 7,850 on handhelds. The handheld renderer uses 7.5% of the gust seeds, 36,000 valley grains and 21,600 near-field tracers. It doubles the time step for the last two populations and integrates a wider camera footprint for the coarser gust samples. Each particle follows one path until it deposits or leaves the set. The loop bound of 168 steps covers the gust and fallout paths including pre-roll. The continuous local grains allow 224 steps.
- Rasterize grains at up to twice the viewport dimensions, capped at 3584 pixels on the long side for fine pointers and at native buffer resolution up to 1024 pixels for touch inspection. The particle buffers share a depth attachment and compare against the scene depth.
- The distant weather, ground haze and smoke remain separate. Integrate the atmosphere along the view ray up to opaque depth, with 19 samples on fine pointers and 11 on coarse pointers. Cap the optical buffer at 652 pixels wide and filter against depth during composition. The atmospheric model draws on [Wronski, Volumetric Fog, SIGGRAPH 2014](https://advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf).
- These volumes cover the playable set. Distant haze extends the apparent scale. The suit, wall, vents and rock drive the air. Flakes exert no reaction force on the rock or astronaut. Boot and impact bursts are timed impulses. There is no global planetary solve, granular pile simulation or individually simulated wake for every shard. Orbit changes the view. Manual launch retimes the same sequence. Editing the motions or boundaries requires a new bake.

## Visible flow

Groups of 36 flecks share a release region along the upstream suit, reveal or oncoming gust. The wind cache and surface velocities drive the motion. Subcell swirls grow with sampled curl. The shader projects residual pressure-wall crossings back onto the exterior and removes inward velocity. Seeking replays the same paths to the selected exposure.

The river pass traces seven candidate heat sources below the refracted pixel. Depth excludes the foreground and tests both ends of the offset. Two rising noise scales break up the shimmer at the banks. This is a screen-space approximation and needs the source to be in view.

## Powder, visibility and charge

The wind carries ash toward negative X and negative Z. The [terrain](ashfall-ground.md) stores wind shelter from upstream relief. The lab, sill and suit shade powder separately at ledges, seams and bosses. Gusts expose the dark core underneath and the strike shakes a short burst off the sill. The surface load is an approximation. The airborne seeds do not conserve the mass of the receiving layer.

Foreground grains occlude the atmosphere wherever they hit. The storm march takes smaller steps near the viewer and resolves the cloud base and deeper bank across the cone. The surface alpha channel estimates how much opaque background remains behind smoke and hot gas. This avoids fogging the leading wake at sky depth. Two branching discharges travel across the charged cells near frames 65 and 261. Their paths, illumination and timing are deterministic.

Light the powder separately from its density. The slope beneath the vent screens the low sun. Approximate its shadow with the height of the radial shoulder projected along the light direction. Use the same tuft noise as the drifting dust to feather the shadow edge. This changes the incident light and the local glow without changing the baked wind or the extinction coefficient. The near layer sits in the shadow of the ridge. The edges facing the vent catch the light while deeper folds absorb it. Screen the hot exhaust with the leading face of the stone using the distance along the camera ray. The [gas columns](../studies/ashfall/plumes.js) carry separate estimates for the length of the foreground path. Recheck the applied values whenever the coverage or lighting of the plumes changes.

The [west saddle](ashfall-horizon.md) is a local break in the storm. Height above the tilted gap controls the air density. Backlight falls on the lower bank, and the drifting tuft field breaks up its upper edge. The valley and boot-scale wind grids stay unchanged.

At frame 203 the hard shard ejects loose grains from the floor. Each starts with an outward impulse, turns with the carrier and settles according to its mass. Check the spread against both lava pools at 208, 223 and 228.

The [visibility probe](../tools/ashfall/ash/visibility.py) captures 14 frames at 1280 × 704. It reads the median fractional loss of the underlying image due to the atmosphere, fast grains and continuous fine ash, before highlights and slow flakes. The applied column includes the correction for translucent plumes. These values describe the rendered image.

| Camera depth | Previous 05b9b76 | Storm, streams and fine ash | Applied | Storm, streams and fine ash with touch layout | Applied with touch layout |
|---|---:|---:|---:|---:|---:|
| 0–4 m | 3.14% | 24.31% | 24.31% | 22.35% | 22.35% |
| 4–8 m | 20.00% | 50.98% | 50.98% | 50.20% | 50.20% |
| 8–12 m | 18.04% | 61.57% | 61.18% | 59.61% | 59.22% |
| 12–18 m | 17.65% | 85.49% | 80.39% | 84.71% | 79.22% |
| Beyond 18 m | 19.61% | 99.61% | 66.67% | 99.61% | 64.71% |

The lower camera changes the set of visible rays during the landing. Read these medians as a summary of the current framing.

Run these captures with the same site root as the gallery. Touch emulation still uses the workstation GPU.

~~~powershell
python tools/ashfall/ash/seek.py $seekTouch --site $site --touch
python tools/ashfall/ash/drift.py $drift --site $site --full
python tools/ashfall/ash/drift.py $driftTouch --site $site --touch
python tools/ashfall/ash/visibility.py $optical --site $site
python tools/ashfall/ash/visibility.py $opticalTouch --site $site --touch
python tools/ashfall/ash/squalls.py $streams --site $site --check
python tools/ashfall/ash/squalls.py $streamsTouch --site $site --touch --check
~~~

## Reproduce and test

Use the [current take](ashfall-tripo.md#rebuild), Python 3.12.13 with NumPy 2.5.5 and Numba 0.68.1, and Node 24.16.0. Run from the Pages root. Keep review output outside the checkout. Use Chrome with Playwright, Pillow and NumPy for the image tests. Set `$site` to the served project root and `$review` to an empty output directory. When publishing changed fields, update the versioned cache URLs and gallery version together.

~~~powershell
python tools/ashfall/ash/bake.py
node tools/ashfall/ash/weather.mjs
node tools/ashfall/ash/pack.mjs
python tools/ashfall/ash/bake.py --check
node tools/ashfall/ash/weather.mjs --check
node tools/ashfall/ash/pack.mjs --check
node tools/ashfall/ash/check.mjs
python tools/ashfall/ash/seek.py $review --site $site
~~~

The first three commands write checkpoints. The next three rebuilt them byte for byte. The [field checks](../tools/ashfall/ash/check.mjs) use the decoded data in lab coordinates. The [browser checks](../tools/ashfall/ash/seek.py) compare the production shader to clear-air and suspension-only controls.

| Check | Result for this take |
|---|---|
| Projection | Mean frame RMS divergence fell from 0.20410 to 0.00142 per second at solver resolution. After spatial reduction and quantization the centred stencil reads 0.1279 per second locally and 0.0115 in the valley. The solver projection reduced divergence by 99.31% before downsampling. |
| Reverse-order sampling | All 256 interpolated samples per field agreed exactly. |
| Slipstream | Half a metre behind the stone, mean along-track air speed was 4.43 m/s locally over 9 samples and 1.20 m/s in the valley over 69. The same positions a second earlier and later averaged 0.25 and 0.41 m/s. Mean curl also increased in both fields. |
| Local contacts | Near each boot, curl rose from the preceding apex to contact at frames 54, 71, 88 and 103. Signed flow at the pane changed from −0.198 m/s at 176 to +0.389 at 182. |
| GPU repeatability | Across 22 jump, orbit, resize and launch returns, each pair matched pixel for pixel on the test workstation. Fail above 1/255 channel error or above 0.1% changed pixels. |
| Pass isolation | Air changed all eighteen sampled final images. Removing all three particle layers changed all four sampled views. Three clay and three wire pairs were identical with and without air. |

See [shot validation](ashfall-tripo.md#validation) for timing, camera coverage and remaining visual differences. Pointer emulation measures the correct rendering branch on the host GPU. A thermal and frame pacing test on physical mobile hardware is still needed.
