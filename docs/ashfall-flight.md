# Ashfall meteor calibration

The supplied target.mp4 has SHA-256 F5A66DE4220F6222DEC5088A7D965EABB4DC831018367792B213774929CB7C65. OpenCV decoded 361 frames at 24 fps, 1280 × 704. Frame zero is the first image. Coordinates are source pixels measured right and down from the top left. Divide frames by 24 for seconds.

## Timing

- Frame 111 shows the first partial silhouette at the crater. The rock rises leftward and clears the rim at 112. The bright launch column darkens into smoke around 123–132.
- Frame 147 is the highest measured center at (891.7, 43.4). The rock grows from a radius of about 19 px at launch to 85 px at frame 180. Its apparent path includes camera motion.
- Frame 180 still shows intact glass. Frame 181 (7.542 s) shows the first cracks, flying fragments and the upper tip of the hole. The rock is near (197, 490) with apparent radius 73 px. The left edge is partly hidden by the pane and fragments.
- Frames 181–189 show a short upward and rightward rebound. The rock then falls toward the bottom edge. The hole is exposed behind it, spanning approximately x 158–232 and y 305–504 at frame 204.
- Frames 207–212 show progressive clipping at the bottom. The last visible sliver is at 212. Frame 213 shows only debris.

## Measurement

Flight uses a circle fitted to the visible dark rock. I interpolated manual center and radius estimates, then refined each frame using 128 radial samples of the blurred RGB gradient. I downweighted distant edges, excluded clipped rays and masked the obscured left side at impact. I reviewed circle overlays, adjusted ambiguous fits and smoothed each side of contact separately with a Gaussian of 0.65 frames. Decimal values allow interpolation. The rim at launch, motion blur at 176–180, glass at 181–191 and partial exit at 207–212 make those estimates less certain. The last three rows extend the visible arc to estimate the offscreen center.

As a fit check I sampled 96 radial directions in the original images over ±25% of the fitted radius. Across 80 frames (112–175 and 192–207), the median absolute distance to the strongest nearby edge, expressed as a fraction of radius, had a median of 3% and a 90th percentile of 6.1%. This checks the fitted outline against the same clip. It does not measure rendered scene error.

Wake reach estimates the distance from the center to the end of the hot exhaust along the trailing direction. I sampled a strip of half-width 0.35 radii for mean red above 180 and red minus blue above 130 on an 8-bit scale. I limited the early reach where the crater flare merged with the jet and adjusted the last two frames by eye. Plume gives the projected tip. Smoke width and the six centerline points in smokePath are visual estimates interpolated between key frames. The detached trail fades into the surrounding cloud after contact.

## Renderer check

The WebGL 2 renderer uses a displaced sphere with a rotating procedural crust, a tiled 64³ noise field, translucent smoke puffs along the curved wake and seeded ballistic debris. The measured centers are lifted along camera rays with the shared 1152 px lens. Depth falls from 7.5 at launch to 2.6 at impact, then moves closer during the rebound. A tap replays the same path at 24 fps.

I captured the isolated meteor over black with Chrome and SwiftShader at 1280 × 704, default energy, flow and wind, and zero yaw and pitch. Across the same 80 unobscured frames, I averaged absolute RGB differences against the supplied video within 92% of the fitted radius and divided by 255. Mean error was 6.26%, median 6.22%, 90th percentile 7.33% and maximum 7.82%. This excludes the outer glow, smoke, contact, exit and other scene layers. Individual vein shapes differ from the footage.

I checked all five passes, orbit, repeat seeking, tap timing and WebGL state restoration. Two captures of frame 152 matched byte for byte. A tap aged 70/24 seconds matched frame 181. The isolated test does not establish the full scene's frame rate or live fidelity.

## Fountain and contact refinement

The vent uses depth-tested flame volumes centered at z 7.6, seeded rock chips and ballistic sparks, with slow ash drift across the sky. The first fountain rises at 110, peaks at 120–135 and fades through 179. The second starts at 331 and remains visible through 360. A tap starts a new burst at the supplied rim. The first test used the measured crater coordinates in wake and the second used (1136, 390). Both draw calls expect the shared runtime.begin state. They restore the default blend, depth and culling settings and preserve the bound program and geometry.

The isolated fountain test used 17 samples at 111, 114, 116, 120, 126, 132, 140, 152, 160, 175, 331, 335, 340, 345, 350, 355 and 360. Mean absolute RGB error in the 86 × 70 px region directly above the rim, excluding the lowest 5 px, was 17.2% against the full video. These isolated renders have a dark background and omit terrain, smoke and the overlapping meteor. The jets are more regular than the reference. The test also exercised all five passes, repeat seek and a manual burst.

After combined hatch review, I moved the meteor closer to the camera at frames 177–181 to limit clipping. It reaches z 2.56 at 180 and z 2.44 at 181. The revised 80-frame isolated core check yielded 6.24% mean, 6.19% median, 7.34% at the 90th percentile and 7.84% maximum. Full-scene performance and fidelity require separate evaluation.

## Integrated capture

The exhaust now uses two elongated volumes aligned with the measured direction. The bright rim cools into a narrower orange jet, with sparks and a less opaque transition into smoke at the crater. Motion stretches the rock along the flight path and softens the edge before contact. The contact shader fades the left side into the glass spray.

I ran the shared capture path at frames 112, 124, 140, 157, 172, 180, 181, 186, 197, 331, 345 and 360 on Chrome with ANGLE D3D11 and an RTX 4090. Mean absolute RGB error divided by 255 was 4.54% over those full frames. For the nine meteor frames, the inner 92% radius averaged 7.46%. The surrounding annulus out to 3.1 radii averaged 6.52% through frame 180. Contact frames 180 and 181 reached 9.60% and 10.02% inside the core. The 86 × 70 px window above the rim averaged 11.82% across seven frames, down from 17.29% before the integration changes. These regions include overlapping layers and the surrounding scenery.

The 361-frame synchronized draw profile measured 0.90 ms median, 1.80 ms at the 95th percentile and 6.70 ms maximum, with no draw above 41.67 ms. This checks the local rendering path with synchronous readback.

## Final wake model

The preceding checks describe intermediate builds. The final runtime adds a 65-station tube with 24 sides. The centerline crosses six measured wake landmarks, with monotone cubic interpolation and a short smoothing kernel in arc length. Each station packs a center and transverse diameter vector in sixteenths of a pixel. The depth grades from the moving rock toward the lip. Each exposure contributes a 96 × 384 strip of local radiance and optical coverage around the centerline. The solver rejects the rock, masks the hatch at impact, pads transparent edges and fades the strip into the fountain. Fine turbulence, drift, flow, older billows and jet stretch remain interactive. The clast carries a separate 128 × 128 facing sample per exposure, projected onto a rough rotating sphere with procedural fissures on the hidden side. The strip dissipates by frame 195. Neither asset contains the surrounding full frames.
