# Ashfall | Airborne ash

[Interactive shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Film](https://mcbradd.github.io/Bradd_VFX/studies/ashfall/ashfall.mp4) · [Shot measurements](ashfall-tripo.md#comparison) · [Renderer](../studies/ashfall/air.js)

Watch the near shoulder during the step back. The first gust splits around the suit, strikes the frame at 3.38 s and sprays up the metal. The trough between fronts exposes the bomb. Its impact at 7.54 s lifts ash off the sill. At 11.08 s a thinner current passes behind the pack and across the open glove, hitting the jamb at 11.50 s. The heavier surge follows at belt height, rebounds at 13.13 s and settles low enough to reveal the bow.

[Light through ash](../studies/breakdown/media/ashfall-haze.mp4) isolates the scattered light at double gain. It stretches frames 242–295 over four seconds. The [full composite](../studies/ashfall/ashfall.mp4) plays at 24 fps.

In the live Final or Effects view, tap a bank to part it. Pause first to let the air move while the rest of the exposure holds. Drag to inspect the curl from the side. In free view, tapping still launches the bomb.

## Phone playback

The [shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) starts loading the WebGL stage on entry. A silent 720 × 396 loading preview covers compilation on handhelds. The same scene clock, audio and controls continue through the switch. The first WebGL frame removes the video element and releases its source. Reduced motion opens on a paused 3D frame without the preview. Replay, Final, orbit and every comparison pass stay in WebGL.

The directed view uses a stable 640 by 352 drawing buffer on phones and 820 by 451 on larger touch screens. CSS fits it to the available space when the screen rotates. The same two density fronts and wind fields run on both paths. The phone profile submits 50,345 ash points in a quiet exposure and 53,857 during a close gust at the default intensity and uses a smaller ray integration grid. Changing the intensity changes both the air density and spray population.

Run `python tools/ashfall/mobile.py $privateOutput --site $site` to check automatic handoff, live draws, early scrubbing, reduced motion and a failed preview. The phone and tablet profiles of player.py and cadence.py exercise WebGL in desktop Chrome touch emulation. They cannot measure an iPhone GPU.

## The breaking front

The [front shader](../studies/ashfall/front.js) measures distance along and across an oblique current from the hot basin. The default speed is 2.04 m/s, with 9.84 seconds between crests. Roll the sampling coordinates under the leading lip and shear them along the crest. A [96³ periodic density tile](../tools/ashfall/ash/erosion.py) combines warped cell walls and four scales of noise. Its 884,736 bytes describe material structure independent of time or view. The [ground contact pass](ashfall-contact.md) routes the low current around the moving feet and shelter. Pressure and wake fields bend the upper front. A second tongue of irregular density follows the tall front close to the ground.

March from the camera to the nearest solid surface. Use at most 58 strata on desktop or 32 on touch. Within each 2 × 2 group of rays, take one sample per quarter of the stratum. Repeat the same phases on every exposure. The upper cloud rolls in lab space so each ridge in the ground map only displaces the shallow current. Stop early below 1.5% transmittance. A short light probe draws out ridges on the vent side. The optical buffer carries extinction, warm scatter, a depth guide and cooler scattered light. Sixteen depth-weighted taps reconstruct the result across narrow set details. Bright lava and the airborne clast have separate highlight responses. These are art-directed approximations. The march does not solve multiple scattering or a full pyroclastic flow.

## Flow around the suit and jamb

The [close gusts](../studies/ashfall/breakers.js) use the current chest transform and the fixed glazing plane. Two paths bend around the chest at different heights. The volume samples their moving cross sections, and the [grit pass](../studies/ashfall/cinders.js) projects a short shutter along the same curves. The denser powder rolls up and down the wall. The coarse fraction breaks free in a faster fan with drag and gravity. These paths are art-directed and reversible. They supplement the broad simulated wind and leave the fracture, actor and camera tracks alone.

The [seek test](../tools/ashfall/ash/seek.py) repeats the shot with only the close gust clocks disabled. At frame 266 the gust changed 76.10% of the glove crop by more than eight color levels on desktop and 74.73% with the touch shaders. At frame 276 the jamb crop changed by 86.96% and 86.55%. At 181 the isolated gusts had no effect. The check measures contribution to these regions. Inspect the direction of motion in adjacent frames and in orbit.

## Touching the ash

The second attachment records the first substantial run of ash along each ray. A thin patch can still respond if no heavier bank obscures it. [Picking](../studies/ashfall/scour.js) copies a single texel on the GPU. Its depth bounds and the original camera transform locate a compact disturbance in the set. The shader rolls existing material into an uneven lip, exposes the surface behind it and refills the gap. A second tap can overlap the first. There is no readback or particle burst created by a tap.

The local gesture lasts 1.5 seconds. A paused shot draws the disturbance at 24 Hz, renders the original frame and sleeps again. Scrubbing, replay or leaving the shot clears it. The gesture leaves the audio transport alone.

## Particles and timing

[Fine grains](../studies/ashfall/drift.js) and irregular chips sample the baked wind. The continuous population includes 210,000 valley seeds and 87,000 near-field seeds on desktop, 24,900 and 14,800 on touch. The shader stores projected displacement over a 1/48-second shutter in the fine layer. [Cinders](../studies/ashfall/cinders.js) use their own projected velocities for short streaks at the crests and window strike. Ash on the wall and the moving limbs shares the set's depth buffer. The two particle targets share a separate depth attachment.

The [optical probe](../tools/ashfall/ash/visibility.py) samples 14 directed exposures at 1280 × 704. It includes fine-grain coverage and the correction for foreground gas, before the independent chips and highlight response. Median extinction depends on which surfaces occupy each depth band.

| Camera depth | Desktop | Touch profile |
|---|---:|---:|
| 0–4 m | 9.41% | 9.41% |
| 4–8 m | 61.96% | 61.57% |
| 8–12 m | 71.37% | 70.98% |
| 12–18 m | 85.88% | 85.49% |
| Beyond 18 m | 85.88% | 85.49% |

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
- Each snapshot occupies a brick in a WebGL2 volume. Clamp to cell centres within the brick, trilinearly sample adjacent snapshots and blend in time. Twenty short emitter and collision tracks support subcell contacts.
- These volumes cover the playable set. Distant haze extends the apparent scale. The suit, wall, vents and rock drive the air. Flakes exert no reaction force on the rock or astronaut. Boot and impact bursts are timed impulses. There is no global planetary solve, granular pile simulation or individually simulated wake for every shard. Orbit changes the view. Manual launch retimes the same sequence. Editing the motions or boundaries requires a new bake.

## Visible flow

Groups of 36 flecks share a release region along the upstream suit, reveal or oncoming gust. The wind cache and surface velocities drive the motion. Subcell swirls grow with sampled curl. The shader projects residual pressure-wall crossings back onto the exterior and removes inward velocity. Seeking replays the same paths to the selected exposure.

The river pass traces seven candidate heat sources below the refracted pixel. Depth excludes the foreground and tests both ends of the offset. Two rising noise scales break up the shimmer at the banks. This is a screen-space approximation and needs the source to be in view.

## Review controls

The [interaction check](../tools/ashfall/ash/squalls.py) disables every particle draw. At 79, 287 and 333, compare the original plate, a tap at 0.4 s, a side view, a return and the settled exposure. Confirm that a fold moves in the volume itself. The [fine-grain check](../tools/ashfall/ash/drift.py) isolates the valley and near suit and measures shutter direction. The [touch check](../tools/ashfall/mobile.py) uses actual browser input and checks that the paused shot returns to rest.

Run these captures with the same site root as the gallery. Touch emulation still uses the workstation GPU.

~~~powershell
python tools/ashfall/ash/erosion.py --check
python tools/ashfall/ash/seek.py $seekTouch --site $site --touch
python tools/ashfall/ash/drift.py $drift --site $site --full
python tools/ashfall/ash/drift.py $driftTouch --site $site --touch --full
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
| GPU repeatability | 26 desktop and 34 touch jump, orbit, resize, control and launch comparisons passed on the test workstation. Fail above 1/255 channel error or above 0.1% changed pixels. |
| Pass isolation | Air changed all twenty-two sampled final images. Removing all three particle layers changed all four sampled views. Three clay and three wire pairs were identical with and without air. |

See [shot validation](ashfall-tripo.md#validation) for timing, camera coverage and remaining visual differences. Pointer emulation measures the correct rendering branch on the host GPU. A thermal and frame pacing test on physical mobile hardware is still needed.
