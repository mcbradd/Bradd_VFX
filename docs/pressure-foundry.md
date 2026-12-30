# Pressure • Foundry construction

[Shot notes](pressure.md) · [Vessel](../studies/lab/boiler-vessel.js) · [Motion](../studies/lab/boiler-motion.js) · [Instruments](../studies/lab/boiler-dials.js) · [Room](../studies/lab/boiler-room.js) · [Metals](../studies/lab/boiler-metal.js)

The supplied clip guided proportions and timing. All geometry and print are constructed locally. The working unit is a metre. The jacket radius is 1.323 m and the rolled sections extend from z = −2.645 to +2.032. The front sheet, collar, heat shield and refractory lining share an arched opening about 0.67 m wide and 0.47 m high. The inset bed of coals and the inside of the hinged door remain visible when the fire is off. The steam ports have inner and outer surfaces.

The three instruments stand on a continuous iron header with one bolted union. Their centre spacing is 0.56 m on the left and 0.50 m on the right. The header, elbows and shoes share the same scale. Each handwheel turns on the axis of its straight shaft and gland. Each has a turned case and rolled rim, threaded stem, domed cover, gasket, screws, separate central pivot and counterweighted hand. The near hand follows measurements from each of the first 56 frames, including the rebound. A soft moving shadow registers the blade and counterweight against the enamel. A polar mask advances across the printed enamel as the pressure rises. The 0–280 scale, lettering and serial are interpretive choices for legibility. The shallow covers reflect the environment with a transparent clearcoat material. Transmission is approximate. Clay and Mesh hide the clear windows to expose the hands and pins.

The joint rises 0.40 m along its shallow helical path. The hot seam narrows and cools as it advances from the front flange toward the back. The pre-release rocking is fitted to four wheels and both edges of the flue, measured relative to two stationary lamps. At 13.90 seconds six jacket sections peel back along their ribs, carrying the edges, valve and fasteners. A separate transform lifts the whole barrel on a time-scaled arc. Its center rises 1.025 m at the apex. The curved cradle, bolts and loose clinker stay planted. The stack, retained flange, hearth light and attached gas sources follow the drum. An orbit beyond the walls or above the roof beams cuts away the nearest obstruction.

Two frames into the release the intact tube sheet gives way to a second casting with a torn aperture, folded lugs, exposed tube ends and an incandescent interior. The handwheel spins off with a piece of its seat. Four large pieces follow trajectories fitted to near-camera crossings. The other 70 pieces include curled strips of torn metal and chunks of slag. Gravity, two diminishing bounces, wall deflection and horizontal deceleration are evaluated from the elapsed time since each release. A final contact correction keeps the lowest transformed vertex above the floor. The wheel uses a sampled rim and base profile. Impact times use an approximate support height. Debris can overlap other debris or fittings. The shot does not simulate structural failure or solve pressure.

The six movable panels use local vertex positions and normals saved before failure. A quadratic displacement grows from zero at the rib to a maximum at the cut, with longitudinal buckling. Every merged fitting follows the same field. The inverse transpose of its Jacobian turns the normals, keeping reflections on the changing curvature. Rewinding restores the original positions and normals by resetting the two weights. See [GPU Gems, Deformers](https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-42-deformers) for the differential method.

## Surface recipe

Run `python tools/pressure-iron.py` from the repository root with NumPy, SciPy, Pillow and locally installed Arial Narrow Bold. The [recipe](../tools/pressure-iron.py) uses seed 4397 and periodic fields of mill marks, oxide, chips and pits. It writes four 1024² WebPs. The lettering is rasterized into the instrument face. No font file or source footage is distributed.

| Map | Sampling and use |
| --- | --- |
| `boiler-dial.webp` | sRGB enamel, scale, edge stains and screw shadows |
| `boiler-casting.webp` | sRGB base color, tinted by alloy |
| `boiler-tooling.webp` | Linear tangent-space normal from the height gradient |
| `boiler-oxide.webp` | Linear occlusion, roughness and metallic response in R, G and B |

On the jacket, one mask follows the rolled seams and discolored patches. Oxide suppresses the metallic response and broadens highlights. Condensation streaks below the fittings smooth the surface. The floor combines roughness variation, the reflected firebox, the shaded footprint of the instrument bank and two scales of aggregate. The wall plates have their own surface relief, darkened seams and oxide in world units. The service wall moved 0.31 m inward, with its riser, lamp, floor contacts and debris boundary. Orbit to the opposite wall to see the ladder, inspection platforms and pipe runs. The material choices follow the [Filament material model](https://google.github.io/filament/main/materials.html). The thick end casting uses the earlier Local Atelier enamel normal map with reduced relief. Concrete, rust and the workshop HDR are CC0 assets from [Poly Haven](../studies/lab/credits.md). Nearby floor contacts use a soft world-space mask in addition to the key shadow. Repeated fasteners and coal share geometry, stationary fittings merge by finish, and independent hands and tearing sheets retain their own transforms.

The implementation follows the Three.js references for [turning a profile](https://threejs.org/docs/pages/LatheGeometry.html), [metal and roughness maps](https://threejs.org/docs/pages/MeshStandardMaterial.html) and [instancing repeated geometry](https://threejs.org/docs/pages/InstancedMesh.html).

## Motion study and acceptance criteria

Measurements use a 944 × 536 review gate, numbered from zero. Follow the two fixed wall lamps separately from the moving shell. At 333 the front end of the seam is near (489, 335), the flue lip near (486, 84) and the upper wheel near (401, 259). Across 330–333 the front fittings twitch a few pixels while the apparent displacement at the flue is larger. The lower sill stays planted. At 334 a bright wedge opens below the upper sheet. Around 344–350 the hot joint reaches y ≈ 240, the stack reaches y ≈ 8 and the rim survives against the bright gas. By 360 the joint is returning to y ≈ 330. The implied travel is about a metre at the assumed scale. The source does not constrain hidden mechanics or exact gravity.

- Compare centers, rim extent, flue silhouette and the near seam at 156, 300, 333, 344, 350 and 360. Aim for horizontal and vertical deviations below 5% of the image dimension and report exceptions. Inspect intermediate frames with the same camera. Occluded points do not count as matches.
- Keep the saddle and wall braces in the room. Animate the vessel and all still-connected fittings about the same axis. The pressure-driven bulge must vanish on a reverse seek. Separate the rolled lips along the existing seam, with less displacement at the ribs. Pass an inverse transform to the effects that originate on moving fittings.
- Use the four dark crossings at 344 as timing and scale checks. Centers at the review gate are approximately (348, 274), (409, 311), (581, 268), (624, 342). Check floor contact and wall confinement in free orbit. The view must still resolve three-dimensional bodies after jumping directly to a frame.

### Method notes

Between impacts, evaluate position directly from initial velocity and constant acceleration. This avoids integrating a variable time step when playback skips. [Fiedler’s worked integration example](https://gafferongames.com/post/integration_basics/) illustrates why explicit Euler drifts under gravity. Split the motion at contact, losing normal speed at impact and lateral speed through sliding. [Box2D’s simulation notes](https://box2d.org/documentation/md_simulation.html) distinguish restitution from friction and suppress small rebounds. These ideas guide the local scripted contacts. No external physics engine is loaded. [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html) keeps related pieces in shared draws while each piece gets an independent pose.

### Local construction check

A development capture in desktop Chrome used the directed camera and a 944 × 536 review image. At frame 333 the joint ran from about (507, 340) to (691, 365), against roughly (489, 335) to (718, 362) in the supplied clip. At frame 156 the rear practical projected near (844, 61), about 19 pixels below its target. The four principal fragment centers at 344 were within about 15 pixels per axis in the sampled take.

For the recoil, track nine neighboring points per landmark with pyramidal Lucas–Kanade optical flow from frame 333 back to 318. Use their median horizontal displacement, subtract the interpolated motion between the two lamp housings, then remove a linear trend per track to reduce residual camera parallax. These peak-to-peak estimates are in review pixels. The two stack edges were averaged. Smoke changes the apparent boundary, so the stack measurement has lower confidence than the handwheels.

| Moving feature | Reference | Development capture |
| --- | ---: | ---: |
| Front handwheel | 3.53 | 3.47 |
| Crown handwheel | 3.08 | 3.05 |
| Rear handwheel | 1.98 | 1.95 |
| Low side valve | 1.56 | 1.63 |
| Stack through smoke | 3.90 | 3.54 |

These figures describe one local capture during tuning. The four wheels are within 5% of their respective reference amplitudes. The stack through smoke differs by roughly 9% despite the small deflection at its collar. Later lighting, shading or camera changes can affect the tracks. In a separate 121-sample geometry check, the lowest moving fragment vertex reached y ≈ 0.002 m, above the floor at y = 0.001 m. Seeking to frame 156 after the blast restored the original image in the same browser.

### Foreground fragments

At frame 347 the nearest dark piece in the film has a long axis of about 58 review pixels and a short axis of 27, at roughly 82 degrees. The third test capture gave 52 by 43 at 19 degrees. Fit a flattened solid with independent spin axis and rate, then project its transformed vertices through the moving camera. The resulting projection was about 57 by 27 at 85 degrees before applying motion blur. The small lower piece loses most of its vertical speed on contact and skids past the bottom of the frame. Test both pieces at each end of the exposure and verify the other 70 fragments retain their seeded motion. Check world-space clearance at subframe intervals and reverse playback. An exact match of the projected axes would still leave the thickness uncertain.

### Keeping the moving jacket affordable

The last part of the move changes the positions and normals of each sheet, bolt and flange on every draw. Test a pair of [relative geometry targets](https://threejs.org/docs/pages/BufferGeometry.html#morphTargetsRelative) initialized on each [mesh](https://threejs.org/docs/pages/Mesh.html#updateMorphTargets) before rendering. For radial profile P, amplitude b and vertical slope l, the position offsets are bP and blP. These are two independent coefficients of the same profile. Apply the same two weights to the unnormalized normal. Multiplying the inverse-transpose result by the positive Jacobian determinant leaves a linear combination, which the material normalizes. [GPU Gems, Deformers](https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-42-deformers) describes the local transformation of the tangent frame.

Check displacement and unit normals through both reversals and the full hinge swing. The same move has to reach shadows, the Clay pass and the wireframe. Retain the change only after a timed comparison with the CPU path. Include startup and shader count in that comparison. A variant that only speeds up a vertex loop can still cost more overall.

Across 80 sampled poses, 25 affected meshes gave 1,386,560 vertex comparisons. Maximum component errors were below 0.000001 m in position and 0.000001 in unit normal. The camera, shadows, wireframe and inspection materials use the same geometry targets. A timed test of 246 seeks twice per version reduced mean draw and readback from about 4.44 to 4.08 ms with the two targets, consolidated small batches and a single-sample final canvas. In those runs the handoff took about 3.96 and 3.98 seconds. The separate test of the final canvas alone did not show a consistent saving. Retain multisampling for the direct Clay, Mesh and Split draws. Keep the multisampled capture target when supported.
