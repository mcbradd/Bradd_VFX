# Redline rain in the WebGL 2 renderer

[Inspect the shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=redline)

## Diagnosis

The glass shader used vertical lanes based on height and a fixed fraction of depth. On side glass and curved fenders that coordinate can stretch or even point across a slope. The longer streams, illuminated rainfall and road waves were gated to the parked view. Playback used separate random ground targets, so splash and reflection could disagree.

## Surface motion

[Kaneda and colleagues on curved surfaces](https://home.hiroshima-u.ac.jp/kin/publications/PG96/droplet.html) motivate evaluating motion against the surface. [The earlier glass study](https://home.hiroshima-u.ac.jp/kin/publications/CA93/wdroplet.html) describes irregular paths and residual water. Redline approximates these effects within a seekable fragment shader.

* Keep small beads fixed in car coordinates. Use two overlapping one-second populations for released drops. Offset their births by half a second and vary the fade by cell.
* In redline-car.js, accumulate horizontal acceleration at 60 Hz from redlineDynamics. Subtract chassis acceleration and an approximate speed-dependent air drag. Include angular acceleration and outward yaw terms relative to the mass center, 0.21 m forward of the pivot. Subtract the accumulated value at birth for deterministic seeks.
* Combine that impulse with downward gravity, rotate into the sprung frame, then remove its normal component with **J − N dot(N,J)** for unit normal N. Scale by an empirical mobility time of 0.009 s. A level parked panel should retain beads while a vertical panel drains. During braking, runoff tends toward the nose. A turn biases it toward the outside.
* Sample a warped 3D field upstream and leave an elongated highlight behind the moving head. Filter by the pixel footprint. Perturb reflection normals and vary the reflected intensity over the paint. The cool lower-body fill approximates light from the wet street.
* In redline-fx.js and redline.js use the same groundStrike event for the incoming streak, airborne splash and reflected ripple. Let headlight beams brighten nearby water. Keep the existing mesh contacts for body impacts.

## Review and limits

Compare frames 0, 46 and 180 at the same exposure. Inspect the opening canopy and front arches, then the lit rain and drift against the dark wall. Orbit to check attachment, scrub backward and compare with a forward seek. At zero Runoff check for residual moving beads. Check clay and wire views independently.

This is a short local tangent approximation. It does not track individual drops across panel seams, conserve water, merge beads, or solve aerodynamic pressure. High curvature can stretch a moving highlight. For sustained rivulets crossing sharp edges, integrate on adjacent mesh triangles and cache checkpoints for seeking. The light return is artistic fill. No measured IES, global illumination or new light probes are implied.
