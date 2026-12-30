# Salt Circuit tire, track and salt effects

The close rover shot runs from frame 253 through 338. The departing vehicle runs from frame 339 through 446. Both views use the same vehicle geometry. The source shows a broad tire with deep diagonal grooves and a series of bright, isolated edge blocks. The 18 ribs per revolution are an authored fit to visible spacing. Blur and occlusion leave the exact total uncertain.

## Wheel construction

The shared profile in `tread.js` defines lateral offset, radius, sweep and angular half-width at each section. `wheel.js` carries that profile around the carcass in 20-degree steps. Each half rib returns over the shoulder, with separate bevel and crown normals and a short outer wear block. A narrow center slot separates the two halves. The rubber shader in `finish.js` darkens recesses, brightens the upper shoulders and adds worn speckling around the sidewall.

Front and rear rolling radii are 0.643 and 0.677 metres. The wheel rotation is forward travel divided by the corresponding radius. The pursuit camera sees the back of the vehicle. Its local forward direction is world negative Z.

## Contact and spray

`impressions.js` samples the approach centerline at each axle. A texture stores lateral position and yaw against forward distance. The ground shader forms a tread stamp with the same angular profile as the mesh. Only the section behind each wheel receives that axle's mark. The visible track combines these shaded stamps with geometric furrows and deposited sediment. The approximation uses longitudinal wheel travel and a small yaw correction. It does not solve lateral slip or deform the entire road.

`spray.js` releases a group of fragments once the shoulder rotates 0.29 radians beyond the contact point. The close shot inverts the sampled road motion to recover release time. The pursuit uses constant forward speed. Each release has three branches with different lateral speeds, heights and spread. The angular slabs and smaller grains follow gravity until landing and then settle in a short roll. Stable event indices allow the same pose to be rebuilt after a seek.

The density field carries fines and airborne material around the heavier fragments. The pursuit adds a second crust layer from `crust.js`. Both emissions respond to effects intensity. The terrain tracks remain visible at zero intensity.

## Verification

Use the directed final view at native resolution. Check the side profile at frames 253, 300 and 335, then inspect the wake at 380. Orbit above the chassis to check the alignment of the shoulder blocks, salt jets and marks. Seek forward and back to confirm a stable release history. The comparison uses the original reel with BT.709 limited-range decoding and full-frame mean absolute RGB error normalized to 255.

The local Chrome player check covered every frame in both shots. The rover averaged 7.357% with a peak of 7.987% at frame 331. Pursuit averaged 5.350% and peaked at 6.512% at frame 413. Both reverse seeks returned identical pixels at the tested angles. The player crossed from the rover to pursuit during continuous playback. The full-frame scores include the surrounding sky and ground. Individual tire and wake details remain approximate.
