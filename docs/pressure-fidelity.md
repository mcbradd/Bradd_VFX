# Pressure | Comparing the shot to the film

[Shot specification](pressure.md) · [Vessel and sets](pressure-foundry.md) · [Smoke and fire](pressure-effects.md) · [Camera rail](pressure-optics.md)

## Review contract

Use the private 1888 × 1072, 24 fps BoilerBoom take and the default Sequence camera at unit intensity. Compare frames 0 through 360 in presentation order, without cropping, retiming, exposure matching, optical-flow alignment or an image layer from the film. Keep the video, contact sheets, intermediate captures and per-frame traces out of the public tree. The chapter samples below are calibration observations. They do not constitute a blind test.

Start with a visible failure, record the physical or optical cause, find a method, implement one change, capture the same frames, and retain the change only after checking its effect on the rest of the take. Inspect the reverse angle and reset after each geometry or flow change. Treat a missing event as a failure even if its region is small.

| Priority | Observations on the previous take | Change and check |
| --- | --- | --- |
| 1 | In frames 228–333 a pale wisp takes the place of a dense dark exhaust column. The ceiling never fills. | Separate the chimney from the relief jets. Pulse the column, turn it under the roof, and carry residual mass sideways. Check opacity, shape and occlusion against the stack and beams. |
| 2 | The hot joint moves while the chassis stays put. The drum should shift before release, rise through the cloud and fall again. | Move all attached components about the supports, keep the saddle fixed and track the lip and seams in Clay. Bind fresh gas and glow to the moving fittings. Check lift, bend, contact, secondary motion and rewind. |
| 3 | At 334 the fire starts too high. At 340 only about 29% of the picture exceeds luma 192 versus about 42% in the film. Floor light lacks a reflection. | Lead with low lateral lobes, keep the iron and fragments silhouetted and spill the flash onto the wet slab. Check the onset, crest, area, roll-off, and the opening between the cooling lobes. |
| 4 | At 145 the player sees too much of the white jet and too little of the side of the drum. At 320 there is a wide strip of empty floor. | Fit the rail, front valve, grate, flanges, gauges and side framing together. Inspect the focus handoff, wall returns and lamp occlusion, then orbit. |
| 5 | The first gauge starts at full exposure. The side looks uniformly gray, the grate speckled, the seam broad and the background sharp. | Bring up exposure over the first half second. Keep enamel and chrome distinct. Shape roughness by runoff and stress. Use depth-aware lens diffusion, hot-source glare and a cooler shadow response. Inspect individual regions through the move. |

## Lighting and render budget

The original capture has a second problem besides overall brightness. At frame 320 its mean luma is within one code value of the film, but the low fifth percentile is around 16 rather than 8. Preserve local separation in the side bands, front plate and pillars. A single exposure multiplier cannot supply both ends of this range.

* The [Filament material model](https://google.github.io/filament/main/filament.html#materialsystem/standardmodel) separates roughness, dielectric response and conductor color. Keep cast-iron oxide diffuse. Vary the wet reflection width with floor grain. Use the reflected view ray to place the furnace and blast glints, including in orbit.
* [GPU Gems on glow](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-21-real-time-glow) motivates filtered downsampling. Use the existing linear pyramid for both broad scatter and shorter warm halation. Keep the cold metal between highlights dark. The film does not show a train of obvious lens ghosts.
* [FidelityFX depth of field](https://gpuopen.com/manuals/fidelityfx_sdk/techniques/depth-of-field/#tile-classification) classifies the support of the blur before gathering samples. In WebGL use the existing near-radius hierarchy and a cheaper path for a narrow shutter footprint. Full gathers remain available for near silhouettes and large circles of confusion.
* The [Three.js shadow controls](https://threejs.org/docs/pages/WebGLRenderer.html#shadowMap) allow an unchanged key-light map to be reused. Invalidate on moving casters, reverse seeks, cutaways and diagnostic passes. Avoid accumulating simulation or exposure history.

Record median and 95th percentile playback intervals after warm-up. For a second test, seek all 361 frame indices in a coprime stride through the player and synchronously read one pixel after each render. This includes JavaScript, driver, GPU and synchronization costs. Use the same browser, drawing buffer, viewport and machine on both builds. Keep capture quality independent of adaptive playback.

## Next pass on airborne metal

On the first revised blast, the four nearest pieces were still sharp while crossing the camera. [GPU Gems 3, section 27.4](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect) distinguishes a moving object's projected motion from camera reprojection. Evaluate each of those four ballistic paths at both ends of the 1/48 s exposure. Project them through the corresponding camera poses. Limit the extra blur to the fragment's depth and swept screen bounds. Skip it in orbit, inspect Clay for the underlying shape, and check frames 344, 348 and 352 again after rewinding. This approximates translation and leaves spin and the smaller debris to the normal lens pass.

## Next pass on reflected light

A first assembled take placed a hot reflection on the slab at the rear support and left the column beside it black during the flash. At frame 340 the right quarter averaged RGB 144, 101, 68 versus 186, 129, 78 in the film. At 320 the manifold side was 9–14 codes too bright. Increase roughness under the rear footing, mask the rear-wall return using the support footprint and add a short amber bounce from the advancing front on the column. Reduce the light reaching the service panel beyond the gauge bank and keep the neutral enamel bright. Compare the quadrants at 320, 340 and 344 and repeat the 27-frame area test to control clipping.

## Instrument check

A projected ellipse can fit the first rim while displacing the spindle. At frame 12 the gap was about nine pixels on the 472 pixel review gate. For each case fit its yaw, mounting position and scale to both the outer ellipse and spindle through frames 0–32. Use the projection described in the [camera notes](pressure-optics.md). Ensure the socket still meets the stem in orbit. Finish the neck below the upper hex nut and keep the arc completely hidden before the hand crosses it. Inspect the gauge backing for the shadow from the riser and the return from the opening furnace.

## Numerical review

Use a strict limit of less than 5% **per measurement**. Report outliers and all failures, even when the frame average passes. For a coarse appearance screen, decode both BT.709 videos identically to 472 × 268 RGB by area filtering. Check fixed regions over their visible frame ranges. Compare mean absolute pixel differences on the 255-code scale and per-frame color, contrast, edge and temporal changes. Preserve the location of differences. Compare flash timing and the bright area curve separately. Do not infer hidden geometry, physical pressure, depth, focus distance or temperature from image statistics. A single view cannot uniquely identify those quantities. Keep mechanical, smoke, particle, focus and parallax inspection separate from the image scores.

## First release comparison

Both masters use the original AAC. The baseline is the Pressure preview in `374a681`. Positive differences below are errors, in percent of the 8-bit range. The last two columns report the revised region's largest single-frame mean error and its frame. The full-frame mean fell by 12.3% relative to the old error. The drum and rear wall got slightly worse on this metric. Every region still misses the requested 5% limit.

| Region | Baseline mean | Revised mean | Worst | Frame |
| --- | ---: | ---: | ---: | ---: |
| Whole take | 9.70 | 8.51 | 14.47 | 335 |
| First gauge | 9.86 | 6.40 | 6.98 | 5 |
| Receding gauges | 8.96 | 6.92 | 7.78 | 38 |
| Focus pull | 11.07 | 9.04 | 10.84 | 74 |
| Relief stream | 12.72 | 10.40 | 12.13 | 113 |
| Furnace surges | 10.38 | 9.16 | 12.54 | 191 |
| Drum and fittings | 7.14 | 7.16 | 7.96 | 180 |
| Chimney plume | 12.62 | 9.02 | 11.63 | 315 |
| Ceiling bank | 9.31 | 7.74 | 8.88 | 273 |
| Rising exhaust | 11.42 | 9.80 | 11.55 | 263 |
| Jacket and seam | 9.48 | 8.92 | 11.86 | 333 |
| Lit rear wall | 7.34 | 7.56 | 8.22 | 321 |
| Base and floor | 9.07 | 7.38 | 8.30 | 333 |
| Flash and lobes | 14.70 | 12.22 | 15.40 | 335 |
| Airborne debris | 12.59 | 9.48 | 10.14 | 345 |
| Cooling rolls | 12.22 | 10.40 | 13.15 | 345 |

The first frame over 68 mean luma is 334 and the brightest frame is 340 in both takes. Across frames 334–360 the difference in the area over luma 192 fell from 6.30 to 1.61 percentage points RMS and from 13.30 to 4.05 at worst. The largest regional RMS errors for color, contrast, edge strength and temporal change are 3.62%, 2.98%, 1.58% and 1.33%. Those separate statistics can agree even when the lobes have the wrong shape or a valve is displaced.

On the encoded movie the front, crown, rear and low wheels tracked 3.64, 3.06, 1.95 and 1.66 review pixels against 3.53, 3.08, 1.98 and 1.56 in the reference. The stack tracked 3.44 against 3.90 through the smoke. The low valve and stack exceed the limit. These measurements use the [construction check](pressure-foundry.md) with the two lamp and six feature locations marked on the revised frame 333. A track through smoke is particularly sensitive to where it starts.

### Frame cost

Two Chrome runs per build on a desktop RTX 4090, with a 1172 × 666 drawing buffer and a 1360 × 930 viewport. Run the baseline, the revision twice, then the baseline. Pool 722 draws per build after warm-up. Time includes the one-pixel readback. A slider seek snaps to the nearest hundredth of a second. The capture path uses exact frame times.

| Frames | Baseline median / p95, ms | Revised median / p95, ms |
| --- | ---: | ---: |
| All | 6.00 / 11.79 | 5.20 / 9.00 |
| 0–83 | 5.60 / 7.47 | 4.15 / 6.83 |
| 84–192 | 6.30 / 8.72 | 4.80 / 7.02 |
| 193–333 | 5.65 / 8.29 | 6.30 / 9.60 |
| 334–360 | 11.70 / 14.63 | 8.30 / 10.10 |

The richer exhaust costs time in the wide shot. Smaller interactive gas targets, fewer submissions, shadow reuse and the sharp-focus branch reduce the total. During normal playback with audio, both builds presented 1,920 animation callbacks over two 16-second traces. Both had median / p95 intervals of 16.7 / 16.8 ms and no intervals over 41.67 ms. This measures the browser callbacks on this desktop. It does not establish a physical phone's frame rate.

Run [compare-pressure.py](../tools/compare-pressure.py) with the private reference as the first argument and the rendered MP4 as the second. Add `--strict` to fail on any region, flash or area miss. Run [benchmark-pressure.py](../tools/benchmark-pressure.py) with the served site root for the timing profile. Both tools accept `--json PATH`.

## Next gap at 335

The expanding gas first fills too much of the gap under the drum and then hides the floor. The four close pieces also have too little contrast against the rolls. [Treuille et al., Keyframe Control of Smoke Simulations](https://grail.cs.washington.edu/projects/smokeControl/) fit simulation controls to keyframes in overlapping intervals. For this analytic renderer, fit a small set of world-space positions, extents and extinction terms against the first two lobes, the advancing front and the cooling cloud. Use bounded perturbations with the same volume shader. No fluid solver or adjoint derivatives are required. Check intermediate frames, all 27 bright-area errors and the first and last flash frames after fitting. Keep the work in scene space so it survives an orbit. Do not ship reference pixels or depend on a previous draw.
