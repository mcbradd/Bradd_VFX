# Surveyor on continuous terrain

[Walk the route](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=walker) · [Field guide, trial 24](https://mcbradd.github.io/Bradd_VFX/studies/lab/guide.html#post-24)

Pause with one tripod in the air. Switch to Effects to see the two support groups, increase elevation and frequency, then compare the joint angles in Crouch and Wide stance. Split compares the same solved pose in clay and final lighting. The time slider revisits the current 18-second interval. Playback advances to the next interval without resetting travel. New terrain selects a fresh seed.

## Instruments and surface detail

The receiver turns once every 14 seconds. Its red beacon and the three antenna lamps use independent pulse periods. The eye scans down the route and samples terrain height along its sight line. Near ground closes the eight shader blades under the glass. Distant ground opens them. Orbiting the viewer leaves that measurement unchanged.

At each half cycle, [the surface simulation](../studies/lab/surveyor-dust.js) reconstructs the landing tripod from the gait clock. Each pad scatters ten grains under 1.62 m/s² gravity. Fixed 30 Hz paths record slope impacts and rolling distance for replay. A rough powder layer catches light on upward-facing surfaces. Soft, textured dust swells follow the lifting ankle and fade as the foot moves away. The curls are an artistic approximation of suspended dust in low gravity.

## From tread cycle to ground contact

The [joint deformation trial](field-craft.md#post-18) motivates separate rigid links. The [motion audit](field-craft.md#post-24) leaves an important question open. Does a planted foot keep its world coordinate while the camera follows the vehicle?

The [solver](../studies/lab/surveyor-legs.js) uses six fixed chassis mounts and two groups half a cycle apart. Each stance lasts 59% of a cycle, so there is an interval with both groups down. For speed v and period T, the local fore-aft displacement during stance is vT times (0.295 minus phase). Its derivative cancels chassis speed. During swing a cubic step restores one full stride and a squared sine clears the surface. Each pose can be evaluated directly after a seek. Gait buttons keep accumulated distance but switch the pose immediately.

A height query interpolates the actual three vertices of the triangle beneath the sole centre. Four additional samples estimate a normal across the shoe. Offset the ankle 18 cm along that normal. Support weights drive chassis height and tilt. For link lengths a and b and hip-to-ankle distance d, the knee projects (a² − b² + d²)/(2d) along the leg axis. The perpendicular component is the remaining side of the right triangle. Rotate the bend direction around that axis to give the knee clearance. The pin-to-pin stroke determines the knee angle. The body height is constrained by the vertical reach available after accounting for horizontal extension and ram clearance.

## Terrain, payload and traction

Read the [research and sources](surveyor-research.md) for the terrain observations, contact mechanics and limits of the approximation. Hold the seed, gait and time fixed for comparisons.

- Rocks and Craters change independent density thresholds in world cells. Rock facets, crater floors and raised rims displace the same vertices used for collision. Elevation scales this field before soft saturation. Frequency changes the horizontal spacing of the underlying noise while preserving feature locations. Relief sets broad undulations and Roughness sets fine detail.
- The [contact planner](../studies/lab/surveyor-support.js) ranks nine footholds by distance, slope, unevenness, grip and reach across stance. Seven intermediate samples check the swing path. The highest residual across the tilted pad probes and the center sets the minimum sole height. This is sampled clearance. Sharp features between probes can still clip.
- In Effects the white sphere shows the modeled center of mass. Shift it laterally to change the barycentric reactions at planted feet. The chassis partly counterbalances that shift and recenters if needed. Both tripods share the weight during handoff. Load bars grow with vertical reaction. The peak readout reports the largest individual reaction in newtons.
- Mass ranges from 420 to 1,680 kg under lunar gravity of 1.62 m/s². Each loaded leg compresses by its vertical force divided by an illustrative 6,900 N/m stiffness. Weighted heights drive chassis pitch and roll. Grip is a friction coefficient. Red bars indicate the requested vertical support exceeds the local friction limit. The foot slides downhill under the estimated excess acceleration on the touchdown slope, capped at 14 cm per stance.
- This is a quasi-static animation controller with commanded forward speed. A slipping foot can no longer supply the full requested force. Reported loads remain support demands. The model omits momentum, falls, soil deformation and hydraulic pressure. Mass, stiffness and slip travel are artistic settings.

The plane fixture in the browser check uses a grade of 0.35. At 0.14 seconds in Walk, increasing mass from 420 to 1,680 kg lowered the chassis by 11.0 cm. Reducing grip from 0.6 to 0.1 moved the first foot 5.6 cm downhill. The test also checks the force sum and both moments after a 45 cm payload shift.

| Preset | Speed (m/s) | Period (s) | Lift (m) |
|---|---:|---:|---:|
| Walk | 0.64 | 1.26 | 0.28 |
| Scurry | 1.25 | 0.74 | 0.34 |
| Crouch | 0.36 | 1.65 | 0.16 |
| Wide stance | 0.48 | 1.45 | 0.22 |

## Inspect the knee drive

[Follow the near piston pair](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=walker&view=pistons) and scrub from a raised foot into stance. The readout gives the distance between pin centres. Switch to Effects to see the moving hardware against the two colour-coded tripods.

Two [hydraulic cylinders](../studies/lab/surveyor-drive.js) straddle each knee at ±232 mm. Each pair shares a hinge plane and a commanded length. With upper and lower link lengths a and b and requested reach d, compute the included angle cosine (a² + b² − d²) / (2ab). The cylinder mounts lie 0.72 m and 0.82 m from the knee along those links. Apply the same cosine rule to those lever arms to find the pin spacing. Recover the bend from that spacing, orient the two links, and align each barrel with the resulting pins. This is a kinematic model. It does not simulate hydraulic pressure or actuator force.

The barrel, sliding sleeve and inner rod keep fixed dimensions. Each sliding stage takes half of the travel. The end caps and rod eyes rotate without scaling. A flexible feed line follows the shoulder and barrel fittings. The leg panels have chamfered openings over recessed spars, and the lower rails and toe hinges remain separate from the moving cylinders.

The regression compares reconstructed pin centres to independent points on the solved links. It also checks that both stages retain overlap and the rod shoulders clear the glands. Across 64,800 leg poses the smallest visible clearance was about 27 mm and minimum engagement was 58 mm. These are sampled axial clearances. The test does not cover every possible collision between hoses and armour.

## Steering and climbing

Select [Route view](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=walker&view=route) and Scurry. The cyan dots show the chassis path. Turn Rocks down to zero and the path straightens. Increase it again and watch the vehicle approach a shelf, turn at the large formation and descend the next face. Reset camera returns to the low tracking view.

Each 24 m sector has a seeded site for a tall block. For a generated block taller than 0.72 m, the route solver adds 3.34 m to its radius for leg sweep and chooses the nearer bypass. A cosine curve leaves the original track 9 m before the rock and rejoins it 9 m later. The distance clock measures forward progress along the sector axis. Actual path length grows through a turn. The turning frame is sampled separately at each planned stance. Low ledges and smaller exposed rocks remain underfoot. Broad hills and shelves cap their vertical multiplier at 1.15 to preserve leg travel. Smaller terrain features retain the full slider range.

On seed 42 in Scurry, the browser test samples 48 m every 5 cm. It found opposite turns, a peak heading of 29.8 degrees, 1.57 m of chassis height variation and 55 loaded foot samples on shelves. The nearest pad cleared the large block's bounding square by 20 cm after allowing 33 cm for the foot. Multiple samples may describe one step. This test bounds the feet only. It does not certify all armour clearances or all seeds.

## Streaming the ground

The [surface](../studies/lab/surveyor-ground.js) streams twenty 4 m strips. Each strip owns the full cross-section, with 12.5 cm spacing through the walking lane and wider spacing across the flanks. Vertices, shading, texture coordinates and stone transforms stay attached to their world locations. Only the strip translation changes during travel. Recycle the trailing strip at the far end of the course. Use the same centred difference for normals on both sides of each join. Beyond the strips, a separate mountain silhouette stays fixed along the travel axis.

**Crawling terrain regression.** Blending heights and normals between two camera-relative grids made ridges ripple beneath a world-mapped texture. To detect that failure, track the same five world positions through forward travel, a strip crossing and a reverse seek, then repeat 100 km from the origin. The [browser check](../tools/check-surveyor.py) compares ray-hit heights, normals, texture phase modulo whole repeats and vertex colours. A still frame alone cannot detect this motion.

Rock clusters use shared instanced geometry. The larger decorative instances stay outside the walking corridor. Inside the lane, exposed blocks are built directly into the height field. Small stones are decorative and can intersect a shoe.

## Metal, light and optics

The [chassis](../studies/lab/surveyor-body.js) merges lathed fittings by finish. A seeded wear mask breaks up paint, roughness and exposed metal together. The lens housing uses concentric baffles and coated glass with simulated internal detail. The [ground bake](../tools/bake-surveyor-ground.py) derives relief and cavity color from one seamless height field. Color textures use sRGB. Normal and material channels remain linear. A warm directional light casts the moving shadow. A prefiltered coastal HDR supplies reflection variation at different strengths on metal and soil. The sky is procedural. This is an art-directed vacuum landscape with terrestrial fill lighting.

The [camera](../studies/lab/surveyor.js) uses a 36 mm horizontal gate and a 45 mm lens at the reference aspect. Focus follows the forward glass in camera space. As in [Pressure](pressure-optics.md), the blur radius in pixels is

    width × f² × abs(1 − focus / depth) / (2 × fNumber × (focus − f) × gateWidth)

Use metres throughout. The twelve-tap gather caps the radius at five pixels and downweights sharp samples behind a defocused boundary. The aperture changes depth of field with exposure compensated. Paired depth taps approximate contact darkening. A vignette, grain and tone curve finish the image. A device without floating point render targets falls back to the direct scene without this optical pass. The vehicle optic and the taking lens are separate simulations.

For the projection and blur model see the [Three.js camera specification](https://threejs.org/docs/pages/PerspectiveCamera.html) and the [GPU Gems depth-of-field chapter](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-28-practical-post-process-depth-field). The [standard material reference](https://threejs.org/docs/pages/MeshStandardMaterial.html) explains metalness, roughness and environment filtering.

## Repeat the checks

Run these commands from the Pages checkout against a server mounted at the project path. Use Chrome, Python Playwright, NumPy, SciPy, Pillow, Markdown and FFmpeg.

    python tools/bake-surveyor-ground.py
    python tools/build-field.py
    python tools/render-lab.py http://127.0.0.1:8294/Bradd_VFX walker
    python tools/check-surveyor.py http://127.0.0.1:8294/Bradd_VFX
    python tools/check-lab.py http://127.0.0.1:8294/Bradd_VFX

The [Surveyor check](../tools/check-surveyor.py) takes the paused 2.4-second opening on seed 42 at 1440 × 697. It compares the mean of each sRGB channel and the pooled standard deviation against the supplied still over the full frame and five regions. The 8% threshold applies separately to each of those 24 values. These regional statistics cannot certify a pixel match, mechanical identity, perceived realism or gait fidelity. The source still supplies no measured camera, physical dimensions or motion sequence.

The second test evaluates 64,800 leg samples across four modes and three seeds at maximum relief and roughness starting 100 km from the origin. It measures drift during sticking contact, link lengths and sole penetration, requires at least three supports and compares 600 terrain ray hits with solver heights near strip boundaries. Another 18,000 leg poses combine maximum frequency, elevation, crater density and mass with zero grip and a 50 cm lateral shift. The browser check also exercises the terrain controls, aperture and clock wrap. The frame cadence sample reflects that browser and machine only.
