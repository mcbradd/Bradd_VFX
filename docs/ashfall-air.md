# Ashfall | Airborne ash

[Interactive shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) · [Shot measurements](ashfall-tripo.md#comparison) · [Renderer](../studies/ashfall/air.js)

At frame 8 the airflow follows the suit and slides along the laboratory. Watch the boots lift dust as the astronaut steps back. At 176 the approaching stone pulls flakes along behind it. At 181 the pressure impulse scatters dust across the window. At 203 the largest shard hits the ground and lifts a fan of ash as it skids to a stop. The cloud continues drifting while the astronaut stares at the damage.

## Wind-driven streams

Ten [gusts](../studies/ashfall/squalls.js) carry fine powder across the shot from right to left. Watch it curl under the visor at 3.38 seconds and cross the lava at 5.21. The high drift clears by frame 172. The last ten frames through the glass break at 181 match the previous release (8d74cd0) pixel for pixel in the 1280 × 704 and 2560 × 1408 captures. A heavier stream crosses the suit at 11.96 seconds as the astronaut lowers his hands.

Each cue places an expanding volume in the set. Its centre travels downwind, with a separate lift rate. The baked air bends the powder into smaller currents. Wind shear pulls the edges into strands and groups of flakes follow the rolling front. The Wind control changes travel speed, while Intensity changes optical density and flake visibility. Gust timing follows the shot clock in both orbit and playback.

For each ray, intersect up to two gusts, clip the intervals at the scene depth and integrate the dust over each interval. Use 16 samples per interval on fine pointers or 10 on coarse pointers. A second colour attachment carries premultiplied light and opacity. It shares the depth guide with the valley haze so a dense gust can screen even the brightest lava. Lighting approximates self-shadow and warm backlight. The gust tracks are art-directed and their density does not feed back into the velocity solve.

The [stream probe](../tools/ashfall/ash/squalls.py) isolates this opacity after upsampling, before the flakes. Each percentage below gives the share of the whole frame where the gust blocks at least 90% of the underlying image. Both profiles use the same 1280 × 704 lens on desktop Chrome.

| Frame | Action | Fine pointer | Emulated touch |
|---|---|---:|---:|
| 37 | Latch release | 0% | 0% |
| 81 | Retreat | 8.46% | 8.43% |
| 125 | Eruption | 11.76% | 11.99% |
| 181 | Glass break | 0% | 0% |
| 193 | Sleeve strike | 0% | 0% |
| 287 | Lowered hands | 17.28% | 17.62% |
| 352 | Bow | 10.97% | 11.13% |

The opacity-weighted centre moved left by 235 pixels during frames 75–85, 394 pixels during 111–125 and 357 pixels during 209–222. These are screen distances with the moving film camera.

## Why bake the wind

A viewer can jump from the landing to the repair without playing the intervening seconds. Store velocity and the magnitude of its curl over the 15-second take. A GPU seed identifies a sequence of finite-lived flakes. For each exposure, recover the active birth and integrate only its short life through the two stored fields. The clock, seed and emitter motion determine position, orientation and age. No previous image, CPU particle list or running fluid solver is needed. This trades bounded vertex work for predictable reverse playback.

| Region | Authored field | Playback samples | Packed bytes |
|---|---|---|---:|
| Astronaut, lab and strike | 40 × 30 × 44, 112.5 mm spacing at 24 Hz | 20 × 15 × 22 at 12 Hz, 181 times | 1,854,128 |
| Valley and approach | 24 × 13 × 30, 600 mm spacing | 6 Hz, 91 times | 1,014,387 |

The local [boundary sampler](../tools/ashfall/ash/boundaries.mjs) follows 32 spheres on the animated suit and the 163 mm flight sphere. Over the first four frames after the strike the sphere shrinks to a 98 mm proxy for the largest shard. The [solver](../tools/ashfall/ash/bake.py) uses lab metres with positive Y down, a planar floor and an oriented laboratory boundary. Warm up for 48 steps. Sample the two [runoff centres](../studies/ashfall/runoff.js) and their remaining heat on each tick. Follow each load off the jamb onto the apron. The head boundary also follows the flinch and rising gaze. Advect staggered velocities, apply forces, impose solid face motion and project the fluid velocities with 88 red-black relaxation sweeps. This follows the moving boundary and pressure projection principles in [Crane, Llamas and Tariq, GPU Gems 3, chapter 30](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids).

Rebuild the valley field whenever channelProfile changes, including edits to bank width. A successful pack check alone only confirms that the compressed data matches the raw file. Run weather.mjs --check to verify the current beds. With the revised fork the maximum divergence before encoding was 9.26 × 10⁻¹⁶ per second or less. Peak wind speed was 4.842 m/s.

Pale flakes lose direct light in the rising cloud. Hot particles and backlit powder retain their emission. In a 350 × 170 patch of upper sky at 181, the [impact probe](../tools/ashfall/impact_profile.py) counted 39 compact bright features. At 187 it counted 27. The guide has zero at both times. This residual is partly intentional because the brief calls for pervasive falling ash. The probe also picks up small sparks.

The [valley field](../tools/ashfall/ash/weather.mjs) follows both eruptions, the two molten channels and the recent flight path. Take the discrete curl of a vector potential before adding the background drift. This permits broad rolling motion without spurious sinks, following [Bridson, Hourihan and Nordenstam, Curl-Noise for Procedural Fluid Flow](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf). Two ghost layers support the centred stencils. All implementations here are local to this project.

## Runtime and limits

- The first 32 bytes of each raw cache give little-endian uint32 X, Y, Z and time counts followed by float32 corner XYZ and spacing. X varies fastest. Encode velocity as three signed square-root channels about 128, with a fourth linear curl channel. Separate channel deltas over time and gzip them. [Decode](../studies/ashfall/wind-codec.js) once on load. Both compressed files total 2,867,636 bytes. The fallback raw files total 8,185,504 bytes.
- Each snapshot occupies a brick in a WebGL2 volume. Clamp to cell centres within the brick, trilinearly sample adjacent snapshots and blend in time. Fourteen short emitter and collision tracks support subcell contacts. Drag, settling and rotation vary by seed. A particle lives at most 73 frames and takes at most 22 integration steps per draw. The stage submits 93,640 candidate seeds on fine pointers or 48,728 on coarse pointers, including 8,400 or 4,200 stream seeds. Age, clipping and occlusion reduce the visible count.
- Depth-test flakes at scene resolution. Integrate suspended dust along the view ray up to the closest opaque depth, with 19 samples on fine pointers and 11 on coarse pointers. Cap the optical buffer at 652 pixels wide. Filter against depth during composition so near edges survive the upsample. The path-length and transmission approach draws on [Wronski, Volumetric Fog, SIGGRAPH 2014](https://advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf). Light leaking through hot dust is art-directed.
- These volumes cover the playable set. Distant haze extends the apparent scale. The suit, wall, vents and rock drive the air. Flakes exert no reaction force on the rock or astronaut. Boot and impact bursts are timed impulses. There is no global planetary solve, granular pile simulation or individually simulated wake for every shard. Orbit changes the view. Manual launch retimes the same sequence. Editing the motions or boundaries requires a new bake.

## Visible flow

Groups of 36 flecks share a short release interval and source region along the upstream suit, reveal or oncoming gust. Motion comes from the wind cache and surface velocities. Subcell swirls grow with sampled curl. The shader projects residual pressure-wall crossings back onto the exterior and removes inward velocity. Depth-tested streaks follow the projected velocity. The grain pass, mist and texture lookups use exposure time, so seeking reconstructs the same flow.

The river pass traces seven candidate heat sources below the refracted pixel. Depth excludes the foreground and tests both ends of the offset. Two rising noise scales break up the shimmer at the banks. This is a screen-space approximation and needs the source to be in view.

## Powder, visibility and charge

The wind carries ash toward negative X and negative Z. The [terrain](ashfall-ground.md) stores wind shelter from upstream relief. The lab, sill and suit shade powder separately at ledges, seams and bosses. Gusts expose the dark core underneath and the strike shakes a short burst off the sill. The surface load is an approximation. The airborne seeds do not conserve the mass of the receiving layer.

Draw the flakes after the atmosphere and compare each fragment with opaque depth. A flake passing in front of the helmet now keeps its own attenuation as it crosses the distant skyline. The storm march takes smaller steps near the viewer. It follows turbulent sheets near the floor, the low cloud base and the deeper bank across the cone. The surface alpha channel estimates how much of the opaque background remains behind smoke and hot gas. This avoids fogging the leading wake at sky depth. Two branching discharges travel across the charged cells near frames 65 and 261. Their paths, illumination and timing are deterministic.

Light the powder separately from its density. The slope beneath the vent screens the low sun. Approximate its shadow with the height of the radial shoulder projected along the light direction. Use the same tuft noise as the drifting dust to feather the shadow edge. This changes the incident light and the local glow without changing the baked wind or the extinction coefficient. The near layer sits in the shadow of the ridge. The edges facing the vent catch the light while deeper folds absorb it. Screen the hot exhaust with the leading face of the stone using the distance along the camera ray. The [gas columns](../studies/ashfall/plumes.js) carry separate estimates for the length of the foreground path. Recheck the applied values whenever the coverage or lighting of the plumes changes.

The [west saddle](ashfall-horizon.md) is a local break in the storm. Height above the tilted gap controls the air density. Backlight falls on the lower bank, and the drifting tuft field breaks up its upper edge. The valley and boot-scale wind grids stay unchanged.

At frame 203 the hard shard throws a finite amount of dust off the floor. The puffs gain radius as the air carries them downwind. Multiply their optical weight by the square of the ratio of initial to current radius. This compensates for the increase in projected area. The initial weight and launch velocities are art directed. Watch the passing veil against both lava pools at 208, 223 and 228.

The [visibility probe](../tools/ashfall/ash/visibility.py) captures 14 frames at 1280 × 704. It reads the median fractional loss of the underlying image along the view ray, before highlights and additional foreground flakes. The applied column includes the adjustment for translucent plumes. Different depths cross different parts of the storm. These are authored optical values, not measurements of actual volcanic dust.

| Camera depth | Previous 05b9b76 | Storm and streams | Applied | Storm and streams with touch layout | Applied with touch layout |
|---|---:|---:|---:|---:|---:|
| 0–4 m | 3.14% | 23.14% | 23.14% | 23.14% | 23.14% |
| 4–8 m | 20.00% | 57.65% | 57.25% | 57.65% | 57.25% |
| 8–12 m | 18.04% | 55.69% | 55.69% | 55.69% | 55.29% |
| 12–18 m | 17.65% | 79.22% | 74.51% | 78.82% | 74.90% |
| Beyond 18 m | 19.61% | 99.22% | 65.49% | 99.22% | 65.49% |

The lower camera changes the set of visible rays during the landing. Read these medians as a summary of the current framing.

Run these captures with the same site root as the gallery. Touch emulation still uses the workstation GPU.

~~~powershell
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
| Projection | Mean frame RMS divergence fell from 0.20410 to 0.00142 per second at solver resolution. After spatial reduction and quantization the centred stencil reads 0.1279 per second locally and 0.0115 in the valley. Only the native projection reduced divergence by 99.26%. |
| Reverse-order sampling | All 256 interpolated samples per field agreed exactly. |
| Slipstream | Half a metre behind the stone, mean along-track air speed was 4.43 m/s locally over 9 samples and 1.20 m/s in the valley over 69. The same positions a second earlier and later averaged 0.25 and 0.41 m/s. Mean curl also increased in both fields. |
| Local contacts | Boot curl rose at 48, 64, 81 and 96 compared with 12 frames earlier. Signed flow at the pane changed from −0.204 m/s at 176 to +0.389 at 182. |
| GPU repeatability | Across 22 jump, orbit, resize and launch returns, each pair matched pixel for pixel on the test workstation. Fail above 1/255 channel error or above 0.1% changed pixels. |
| Pass isolation | Air changed all eighteen sampled final images. Removing flakes alone changed all four sampled views. Three clay and three wire pairs were identical with and without air. |

See [shot validation](ashfall-tripo.md#validation) for timing, camera coverage and remaining visual differences. Pointer emulation measures the correct rendering branch on the host GPU. A thermal and frame pacing test on physical mobile hardware is still needed.
