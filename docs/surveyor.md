# Surveyor on continuous terrain

[Walk the route](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=walker) · [Field guide, trial 24](https://mcbradd.github.io/Bradd_VFX/studies/lab/guide.html#post-24)

Pause with one tripod in the air. Switch to Effects to see the two support groups, drag the relief slider, then compare the joint angles in Crouch and Wide stance. Split compares the same solved pose in clay and final lighting. The time slider revisits the current 18-second interval. Playback advances to the next interval without resetting travel. New terrain selects a fresh seed.

## From tread cycle to ground contact

The [joint deformation trial](field-craft.md#post-18) motivates separate rigid links. The [motion audit](field-craft.md#post-24) leaves an important question open. Does a planted foot keep its world coordinate while the camera follows the vehicle?

The [solver](../studies/lab/surveyor-legs.js) uses six fixed chassis mounts and two groups half a cycle apart. Each stance lasts 59% of a cycle, so there is an interval with both groups down. For speed v and period T, the local fore-aft displacement during stance is vT times (0.295 minus phase). Its derivative cancels chassis speed. During swing a cubic step restores one full stride and a squared sine clears the surface. Each pose can be evaluated directly after a seek. Gait buttons keep accumulated distance but switch the pose immediately.

A height query interpolates the actual three vertices of the triangle beneath the sole centre. Four additional samples estimate a normal across the shoe. Offset the ankle 18 cm along that normal. Support weights drive chassis height and tilt. For link lengths a and b and hip-to-ankle distance d, the knee projects (a² − b² + d²)/(2d) along the leg axis. The perpendicular component is the remaining side of the right triangle. Rotate the bend direction around that axis to give the knee clearance. The pin-to-pin stroke determines the knee angle. The solver assumes reachable terrain. It does not simulate torque, slip, collision between toes or weight transfer through deformable soil.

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

The regression compares reconstructed pin centres to independent points on the solved links. It also checks that both stages retain overlap and the rod shoulders clear the glands. Across 64,800 leg poses the smallest visible clearance was about 21 mm and minimum engagement was 111 mm. These are sampled axial clearances. The test does not cover every possible collision between hoses and armour.

## Streaming the ground

The [surface](../studies/lab/surveyor-ground.js) reuses six 4 m strips. Sample noise in world coordinates, store vertices near the local origin and remove whole texture repeats before uploading UVs. Estimate both sides of a seam with the same centred difference. A larger expanding grid blends two adjacent ridge samples over the next strip. Reuse the second sample after crossing the boundary. This avoids replacing the entire skyline at once. Rock clusters use shared instanced geometry. Large blocks stay outside the walking corridor. Small stones are decorative and can intersect a shoe.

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

The second test evaluates 64,800 leg samples across four modes and three seeds at maximum relief and roughness starting 100 km from the origin. It measures changes in planted position, link lengths and sole penetration, requires at least three supports and compares 600 terrain ray hits with solver heights near strip boundaries. The browser check also exercises the terrain controls, aperture and clock wrap. The frame cadence sample reflects that browser and machine only.
