# Salt Circuit rally reconstruction

[Rover body](salt-body.md) covers the shared vehicle and forward departure. Both shots now use the same full-resolution rig.

## Wheel contact and salt breakup

See [the four wheel guards](salt-fenders.md) for panel construction and the steering clearance test. Each tire has 18 pairs of swept ribs with a drainage gap, a bevel and a shoulder block. The shared section table in `rally/tread.js` drives the wheel, the surface imprints and the release angles. The front rolling radius is 0.643 and the rear is 0.677 in vehicle coordinates. A full turn advances by the circumference. Dividing by 18 gives longitudinal spacings of 0.224 and 0.236 respectively. The ground shader samples both axle paths and filters the tooth edges at distance.

The contact patch leaves a track only after each axle reaches it. The receding view reverses the world travel axis. Keep the road coordinate forward-positive before comparing it with the wheel angle. At the shoulder, solve for the earlier time at which each rib lifted. Integrate the larger broken pieces, chips and fine grit from that instant, with gravity and a brief surface skid. Keep seed selection tied to that event so seeking back reproduces the same fragments. In the rear shot a second layer groups fragments into outward jets with a dense, grounded base. The volume layer carries the lighter suspended powder.

Check frames 300, 331�338 and 380 from the directed camera, then orbit to a grazing side view. Inspect the tire silhouette separately from the imprint with effects at zero. A full-frame error can stay low even if the wake loses definition. Compare the track region separately and watch the motion across the cut. Both cuts use the same vehicle moving forward. The reference shows a different vehicle facing the camera in the second cut, which limits direct correspondence there.

## Original reconstruction and measurements before the model revision

The original reel uses 1280 × 720 display RGB at 24 fps. The rover enters on frame 253 and the pursuit enters on 339. The directed edit ends on frame 446. The two cuts have different truck silhouettes and wheel proportions. Treat each as an independently observed vehicle.

## Source and assets

- The original edit is `site/media/reel.mp4` in the local Atelier production checkout. The production notes describe the two takes in `docs/production.md`. The calibration scripts in `scripts/reconstruct/rally` recover the original camera anchors, road motion, wheel spacing, material coefficients and the two pursuit emission histories.
- `vehicle.js` builds the cab, hood, fender liners, rolled flange, undertray, wing, engine bay, lights, windshield wiper, dashboard, seats and tubular cage. The outer arch uses eleven landmarks, a separate inner return and a dark inner shell. The shoulder rises toward the center of the hood. The underbody has a narrower skid plate and raised crossmembers.
- `wheel.js` builds the tires, perforated rims, bead locks, hub caps, fasteners and raised tread blocks. The tracking shot has a 0.677 m rear rolling radius and 0.643 m front rolling radius. The four suspension links track chassis bounce independently of wheel roll. Each damper is scaled and aimed between the sprung mount and its lower pivot.
- `workshop.js` defines the material palette. `finish.js` combines the calibrated pigment and hemisphere visibility volumes with object-space grain, shadow depth and roughness. `grain.js` generates a periodic 256 × 256 RGBA texture from deterministic noise. Red and green encode height gradients, blue controls roughness variation, and alpha stores relief. The mip chain limits distant sparkle. The shader blends three projections and transforms slopes through the moving part's basis. This keeps rubber grain fixed to the tire while it rotates.
- `dust.js` releases grains and dust in world space from wheel history. `volume.js` integrates the density with light attenuation, turbulence and a depth stop at the nearest opaque surface. The low near-side plume carries more ferric pigment. The higher veil carries pale salt. The pursuit uses its own measured lateral offsets and strength curves.

## Lighting and motion decisions

The original pursuit shows the lamps and front suspension. The chassis nose faces local positive Z, toward the camera. The track recedes along negative Z, so the signed wheel angle follows negative travel. This is an interpretation of the motion visible in the source. The source does not provide a separate vehicle heading or physical slip measurement.

For the tracking shot, the rear mount and wheel are higher than the front. Contact height depends on displaced salt crust. The wheel travel model uses a fixed effective radius and the chassis bob is an authored approximation. The fitted road coordinates, spring attachments, hidden body construction and surface wear are inferred from visible evidence. Inspect them in orbit and with the diagnostic passes.

The depth pass remains available for the near final image at zero effects intensity. The lens uses the wheel transforms and the solid geometry depth texture. Dust still respects the effects control. Orbit and light changes must rebuild their dependent depth or shadow passes.

## Research

- Layered clearcoat is appropriate for automotive paint. Broad highlights on the hood and pillar require a rougher reflective layer than polished trim. Surface roughness and metalness remain separate parameters. [Three.js MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) and [Filament material model](https://google.github.io/filament/main/materials.html)
- Mip-filtered grain and normal perturbation affect illumination. The raised lugs, bead locks and flange still need geometry for silhouette and parallax. [Three.js MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html)
- A freely rolling wheel obeys the relation between angular speed, radius and center velocity. Deriving the angle from signed displacement keeps direct seeking and reverse playback deterministic. [UC San Diego Vehicle Dynamics, longitudinal slip](https://cseweb.ucsd.edu/classes/sp19/cse291-d/Files/CSE291_14_VehicleDynamics.pdf#page=31)
- A ray through the dust accumulates color in proportion to the remaining transmission. The exponential attenuation accounts for the sample interval and bounds the contribution from later samples. [GPU Gems, Volume Rendering Techniques](https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-39-volume-rendering-techniques)

## Local comparison

Use Chrome at native canvas size with the player in directed final mode, light angle zero and effects intensity one. Compare decoded reel frames to captures by averaging the absolute per-channel display RGB difference and dividing by 255. The result below is a percentage. A lower score at the end of the pursuit reflects the fade.

| Cut | Frames tested | Lowest | Highest |
| --- | --- | ---: | ---: |
| Rover | 253, 296, 313, 321, 330, 333, 336, 338 | 6.826% | 7.908% |
| Pursuit before fade | 339, 366, 393, 420 | 5.657% | 5.891% |
| Pursuit fade | 444, 446 | 0.000% | 0.480% |

These are local sample results with the integrated terrain and lens. The 336 sample has the smallest margin. The full sequence, live publication, contact checks and per-feature review require independent evidence. The full-frame RGB metric alone cannot establish the fidelity of an occluded part.
