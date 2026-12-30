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

## Second pass

The next take uses the same acceptance test. First fit the two blast fronts, then adjust the earlier streams and the camera against the new geometry. Keep all model fits local and the reference private.

* Test the impact, expanding fronts and cooling smoke in overlapping windows. Vary the roll origins and radii, transition times, extinction and light return in small bounded steps. Score RGB error, brightness, and the area and position of bright pixels. Use the same radius for the advancing roll and its shadow. Leave light around a fast-moving fragment at the edge of its blur, preserving a darker center where its depth obscures the flash.
* Keep the opening rail fixed. Inspect the three glass rims, stems, handwheel axes and socket heights. The lamp should remain visible at the far end of the narrow steam cone. Fit the pressure-dependent direction and downstream density before adjusting the second pulse at the grate.
* The first pass shows too little floor near frame 333. Adjust the final rail against the position of the stack lip, rim, left gauge bank and both lamps. Retest the rolling smoke and flying metal after changing the angle.
* The wide shot costs more on the first pass. Bound the three side releases, crown mist and grate updraft before sampling the 3D field. Keep the moving shell and free gas in their respective coordinate spaces. Recheck both direction changes and orbit for clipped streams.

At frame 333 on the 944 pixel gate the rear valve was around (834, 340) instead of (790, 307). The lower rear pipe was about 45 pixels too low. Raise the pipe and handwheel together, keep the return fittings joined, and check the lamp and valve from the back. The saddle receives direct light through the cylinder from the simulated wall bounce. Darken the occluded castings while preserving reflections on the wet floor. Compare the rear wall, base, joint and debris again at the same times.


### Second capture

Both masters have 361 frames. The original stereo packet sequence and cue tracks match. The flash begins at 334 and peaks at 340. Bright-area error is 2.00 percentage points RMS, with a maximum of 4.19. The more localized flash improves image error at the expense of some area agreement.

| Region | Mean RGB error, % | Worst, % | Frame |
| --- | ---: | ---: | ---: |
| Whole take | 7.94 | 13.37 | 335 |
| First gauge | 5.14 | 5.86 | 4 |
| Receding gauges | 6.15 | 8.04 | 38 |
| Focus pull | 8.55 | 10.68 | 76 |
| Relief stream | 8.10 | 10.95 | 79 |
| Furnace surges | 7.93 | 10.24 | 188 |
| Drum and fittings | 7.01 | 7.66 | 182 |
| Chimney plume | 7.52 | 9.09 | 272 |
| Ceiling bank | 6.84 | 7.92 | 273 |
| Rising exhaust | 8.22 | 10.00 | 307 |
| Jacket and seam | 8.71 | 10.77 | 333 |
| Lit rear wall | 7.59 | 8.12 | 321 |
| Base and floor | 6.56 | 6.83 | 303 |
| Flash and lobes | 11.28 | 14.14 | 335 |
| Airborne debris | 8.90 | 9.66 | 346 |
| Cooling rolls | 10.01 | 11.76 | 347 |

Use `--recoil --strict` on the two masters to include the rocking check. The tracker uses [OpenCV pyramidal Lucas–Kanade optical flow](https://docs.opencv.org/4.x/d4/dee/tutorial_optical_flow.html). It takes the median horizontal displacement of a 3 × 3 set of tracks per landmark, removes displacement interpolated between the two lamps, and detrends the residual. It averages the flue's two edges before measuring peak-to-peak movement. The marks are specific to frame 333 of the revised camera and the film. Pick them again for other viewpoints. Smoke, low contrast, changing reflections and compression can move a tracked patch independently of the steel. This check estimates visible motion, with no claim of millimetre precision.

| Moving part | Film, px | Render, px | Difference, % |
| --- | ---: | ---: | ---: |
| Front wheel | 3.527 | 3.432 | 2.68 |
| Crown wheel | 3.084 | 2.926 | 5.10 |
| Flue | 3.898 | 4.143 | 6.29 |
| Low wheel | 1.564 | 1.617 | 3.40 |
| Rear wheel | 1.983 | 1.528 | 22.92 |

The second capture misses the 5% target in every region and at three of the five moving features. The rendered rear wall is still worse than the original take. The opening gauge averaged 4.86% in a browser diagnostic and 5.14% on the distributed movie. Use the encoded measurement for acceptance. Do not infer the accuracy of hidden surfaces from a single view.

## Next checks

1. At 335 the first tongues read as separate round sources of light. The film has a luminous crescent below the front rim, distinct dark centres in the growing rolls and a floor reflection extending toward the camera. Test a fast skirt of hot gas joined to the main flow and a view-dependent scattering term on the shell of soot. Let the radiation from the hot cavity fall off through the rolls. Verify that the rear wall and risers still occlude the volume, the peak stays at 340 and the bright area does not overshoot.
2. At 350–360 the rolls close across the middle too soon. The silhouette of a peeled section should remain visible behind a moving channel of gas. Keep the free space tied to the lifting metal and inspect both the opening and the backs of the sections.
3. Refit the five measured strokes by adjusting the translation and rotation of the whole vessel and the flex of the stack. Check the front, rear and low wheel together on the encoded movie. Verify that the lowest detached piece stays above the slab.
4. Check the first valve bank at full and half resolution, keep the far wall visible during the focus transfer and remeasure the dark frames. Check that the upper steam at 333 retains distinct billows behind the flue and in front of the side vents.

## Third pass

The reel still loses the shadow inside each moving head after the first two frames of the rupture. At frame 338 the reference has a low-luma ridge occupying about 23% of the left roll crop and 20% of the right. In the third capture the figures are about 1% each. The test counts pixels where a 3-pixel Gaussian is more than 16 luma levels below the same image with a 20-pixel Gaussian, at 472 × 268. It estimates a local shadow in a moving cloud and also responds to hard edges.

Project the centres of both rolls in the shader's actual coordinate system. At 340, the edge of the ground sheet trims the left centre by about 28% and the right by about 36%. At 343 it removes both completely, while the light samples still encounter the uncut mass. Apply the near-floor limit to the gas along the view ray and the samples toward the flame. Let the rising head pass over that slower sheet. Compare frames 335–345 for the two dark bands, the changing silhouette and the bright floor reflection, then inspect 348 and 360 for a lingering band of light on the slab. Reject changes that merely move the error to the following frames.

## Fourth capture and playback

Both gas samples now follow the low moving sheet. The curled heads retain cooler cores, the early spill travels farther across the wet floor and the returning light fades as the near cloud thickens. The two currents behind the chimney feed an overhead layer. The camera clears the gauge cluster earlier. An offset pivot and the changing lean of the flue distribute the recoil between the upper and lower fittings. Two deformation targets carry the moving jacket and its normals on the GPU. Check all five motions again after a camera or exhaust change.

Run `python tools/compare-pressure.py REF MOVIE --recoil --strict` for the export or replace `MOVIE` with `--site SITE` for the interactive scene. SITE ends at the project root. Use `--width 375` for a narrow viewport. The browser run removes slider rounding during the test to sample the same 361 times. It reads RGB pixels from the default WebGL canvas with no export settings. Here the viewport was 1360 by 930 and the drawing buffer 1172 by 666. The canvas is area filtered and the movie decoded with BT.709. Differences near thin parts and inside dark gradients can affect both the colour comparison and optical tracking.

Normalized pixel differences in percent, with zero-based frame numbers for the worst export sample. The baseline is the distributed take at `374a681`.

| Region | Original mean | Movie mean | Movie worst | Frame | Player mean | Player worst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole take | 9.70 | 7.64 | 12.67 | 335 | 7.45 | 12.39 |
| First gauge | 9.86 | 4.85 | 5.26 | 34 | 4.51 | 4.97 |
| Receding gauges | 8.96 | 5.73 | 8.11 | 38 | 5.47 | 8.01 |
| Focus pull | 11.07 | 8.50 | 10.52 | 76 | 8.48 | 10.59 |
| Relief stream | 12.72 | 7.90 | 10.30 | 79 | 7.60 | 10.15 |
| Furnace surges | 10.38 | 7.54 | 11.13 | 106 | 7.46 | 11.07 |
| Drum and fittings | 7.14 | 6.35 | 6.50 | 172 | 5.97 | 6.24 |
| Chimney plume | 12.62 | 4.89 | 6.02 | 333 | 4.84 | 5.76 |
| Ceiling bank | 9.31 | 5.75 | 6.64 | 257 | 5.60 | 6.60 |
| Rising exhaust | 11.42 | 8.26 | 10.06 | 307 | 8.15 | 9.76 |
| Jacket and seam | 9.48 | 8.56 | 10.22 | 333 | 8.26 | 10.00 |
| Lit rear wall | 7.34 | 7.59 | 8.12 | 321 | 7.37 | 7.97 |
| Base and floor | 9.07 | 6.56 | 6.85 | 333 | 6.32 | 6.78 |
| Flash and lobes | 14.70 | 10.48 | 13.13 | 335 | 10.24 | 12.69 |
| Airborne debris | 12.59 | 8.38 | 9.11 | 344 | 8.16 | 8.74 |
| Cooling rolls | 12.22 | 8.86 | 11.21 | 345 | 8.76 | 10.98 |

The flash begins at 334 and peaks at 340 on both paths. The worst error in the fraction above luma 192 is 3.44 percentage points on the movie and 4.20 on the player. The four regional summary statistics are each under 5% on both paths. The worst-frame pixel test still fails in all 16 movie regions and 15 player regions. The rear wall is farther from the film than the baseline. The first expansion at 335 remains the largest error.

| Moving part | Film, px | Movie, px | Movie error, % | Player, px | Player error, % |
| --- | ---: | ---: | ---: | ---: | ---: |
| Front wheel | 3.527 | 3.446 | 2.28 | 3.386 | 3.98 |
| Crown wheel | 3.084 | 3.127 | 1.40 | 3.005 | 2.53 |
| Flue | 3.898 | 3.919 | 0.54 | 4.008 | 2.83 |
| Low wheel | 1.564 | 1.569 | 0.32 | 1.619 | 3.48 |
| Rear wheel | 1.983 | 1.920 | 3.17 | 1.771 | 10.70 |

### Frame cost

Two runs per version in original, revised, revised, original order on an RTX 4090 with Chrome and ANGLE. Each run sought to all 361 frames in shuffled order and read one pixel to synchronize the GPU. Numbers include the readback. Each version also ran two 16-second playback tests with sound. The last two exposure coefficients were adjusted after this timing run.

| Frames | Original median / p95, ms | Revised median / p95, ms |
| --- | ---: | ---: |
| 0-83 | 4.50 / 7.97 | 3.70 / 7.23 |
| 84-192 | 5.00 / 7.72 | 4.30 / 7.32 |
| 193-333 | 4.65 / 7.79 | 4.40 / 7.70 |
| 334-360 | 10.30 / 14.32 | 5.95 / 8.53 |
| All | 4.80 / 9.90 | 4.30 / 7.59 |

Both versions returned a median animation callback interval of 16.7 ms and a p95 of 16.8 ms. No interval exceeded one 24 fps film frame. Time to interaction while the preview plays increased from 3.25 to 4.17 seconds. Profile shader compilation separately from asset preparation. Repeat the five-point check on the normal player when addressing the rear wheel. Keep the same exposure and tracking method when comparing revisions.

## Fifth pass specification

Keep the complete fourth capture as the baseline. Inspect the largest spatial errors in the first two frames of expansion, then inspect the later rolls, the furnace bursts and the pan. Do not use the private reference as a texture, a projected plate or an input to the player.

1. At 334–342 compare the bright-region intersection divided by its union, the luma below the centre of the vessel, beside the hatch and around the outer right roll, and the area occupied by the two shadows. Improve the bright overlap at 335 while retaining the onset at 334, the peak at 340 and the 5-point bound on bright area. Test a separate discharge at the lower lip, a delay in the central sheet and attenuation inside the two rising heads. Keep the reflection broken up by the damp floor.
2. At 255–333 move the visible seam down to the row of rivets and drive the steam and incandescent edge from the same height. Preserve the valve attachment and the joint of the six plates. Inspect the small triangular opening between the lifted door ring and the first sheet at 342. Try an actual folded iron return in the gap. Verify the outside and the reverse angle and repeat both optical tracking tests.
3. At 106 the first jet runs 12–16 pixels low across the first 64 pixels from the door. The second is too white at the aperture and too dim just above it. Test the outward velocity and temperature independently, then check whether the iron catches the light as the jet curls back.
4. Check the bank foreshortening in the pan, the two lamp locations and the right post in the blast. Adjust only continuous camera motion or real three-dimensional parts. Check that all frames still render after arbitrary seeks.
5. Measure time spent on setup and the very first draw separately. Keep the preview responsive during preparation. Repeat the frame and audio checks after choosing the final path. Test the full film and the ordinary player, including a small touch viewport, before drawing conclusions from a reduced calibration capture.

### Geometry and lens check

A good average can hide the wrong object. Check paired frames with no resizing of either side relative to the other. At 0 and 34 inspect the dial diameter, width and depth of the rolled rim, pin axis, scale, hand, gasket, exposed thread and wall clearance. At 55, 76, 106 and 146 compare the three apparent diameters, spaces between adjacent rims, wheel centres, the first appearance of the firebox and separation of the two valves in front of the wall. At 214, 294 and 330 compare the floor line, verticals, fixture positions, drum overlap with its pipes and plume diameter relative to the stack.

Fit the opening and pan with projected circles as well as point tracks. Test a tighter lens, moving the eye and adjusting aim to keep the furnace and the nearer bank on their own marks. Hold the model dimensions fixed through the shot. Make the shallow retaining ring, glass, hand and fasteners separate parts. Check hand clearance and shadow, two elevations of the valve header, upper pipe returns, firebox casting, saddle contacts and rear connections before dressing the surfaces. Separate the roughness and normals of scale, steel, soiled enamel and worn edges. Inspect off-axis, in clay, and with all effects enabled. Recheck individual regions, recoil, bright frames, preview, sound and real frame cost after integrating.

## Fifth capture

This comparison uses the same film, 361 presentation times, 472 × 268 comparison gate, fixed regions and absolute RGB difference as the fourth capture. The previous column is the movie served from revision `10c64f9`. Each value is a percent of the full channel range. A name in this table identifies a rectangle of the picture and can include objects that pass in front of it.

| Region | Previous mean | Current mean | Previous worst | Current worst | Current worst frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole take | 7.64 | 7.15 | 12.67 | 12.13 | 338 |
| First gauge | 4.85 | 4.48 | 5.26 | 4.94 | 16 |
| Receding gauges | 5.73 | 4.74 | 8.11 | 6.91 | 38 |
| Focus pull | 8.50 | 7.39 | 10.52 | 9.11 | 78 |
| Relief stream | 7.90 | 7.44 | 10.30 | 8.66 | 86 |
| Furnace surges | 7.54 | 6.96 | 11.13 | 9.59 | 101 |
| Drum and fittings | 6.35 | 5.74 | 6.50 | 6.21 | 184 |
| Chimney plume | 4.89 | 5.33 | 6.02 | 6.49 | 332 |
| Ceiling bank | 5.75 | 6.33 | 6.64 | 7.06 | 332 |
| Rising exhaust | 8.26 | 7.17 | 10.06 | 8.42 | 310 |
| Jacket and seam | 8.56 | 7.24 | 10.22 | 8.01 | 333 |
| Lit rear wall | 7.59 | 7.40 | 8.12 | 7.92 | 287 |
| Base and floor | 6.56 | 5.66 | 6.85 | 6.09 | 308 |
| Flash and lobes | 10.48 | 10.58 | 13.13 | 12.42 | 335 |
| Airborne debris | 8.38 | 8.25 | 9.11 | 8.92 | 348 |
| Cooling rolls | 8.86 | 9.07 | 11.21 | 11.22 | 345 |

The first instrument now passes the image test across its complete interval, frames 0 through 34. The 15 other regions still exceed the 5% limit on at least one frame. The largest full-frame miss occurs at 338. At 335 the bright fronts still separate differently under the shell. The tighter framing also worsens the average error around the chimney, ceiling, initial explosion and cooling gas. Evaluate these with the updated lens. Both films first flash at 334 and peak at 340. The largest gap in bright area is 4.96 percentage points.

For the 944 × 536 recoil test, reproject the new lamp and wheel centres and the flue edges onto frame 333. The [comparison script](../tools/compare-pressure.py) preserves all original film marks, windows, detrending and thresholds. Inspect the points on the actual image before measuring. A point from the previous camera can now land in a plume.

| Part | Film motion, px | Export motion, px | Error, % |
| --- | ---: | ---: | ---: |
| Front wheel | 3.527 | 3.620 | 2.64 |
| Crown wheel | 3.084 | 3.094 | 0.33 |
| Flue | 3.898 | 3.847 | 1.31 |
| Low wheel | 1.564 | 1.566 | 0.14 |
| Rear wheel | 1.983 | 2.038 | 2.76 |

### Performance of the model revision

Timed on the same RTX 4090 with Chrome using ANGLE, D3D11 and a 1172 × 666 drawing buffer. The comparison build is the original `374a681`. Run the original, the new build twice, then the original again. The table pools 722 shuffled draws per build and includes the cost of waiting for a single-pixel readback.

| Frames | Original median / p95, ms | Model revision median / p95, ms |
| --- | ---: | ---: |
| 0–83 | 4.20 / 6.50 | 3.00 / 5.16 |
| 84–192 | 4.80 / 7.32 | 3.80 / 6.26 |
| 193–333 | 4.50 / 6.90 | 3.90 / 6.69 |
| 334–360 | 11.25 / 12.88 | 6.95 / 9.39 |
| All | 4.60 / 10.50 | 3.80 / 7.40 |

Interaction became available in 2.48 and 2.91 seconds, down from 3.21 and 3.24. In two additional 16-second playback runs per build with audio, both had a 16.7 ms median and 16.8 ms p95 callback interval. The longest interval rose from 17.4 to 33.4 ms. Neither exceeded one 24 fps frame. These values describe this workstation. They do not establish mobile hardware performance.

The desktop player at the measured buffer size averages 7.02% full-frame error, peaking at 11.42% at frame 338. The first gauge peaks at 4.46%. The five motion errors range from 0.65% to 2.14%. The flash onset and peak match, and the largest bright-area difference is 3.38 percentage points. The same 15 regions still exceed the 5% image limit.

At a 375 px viewport on the same desktop GPU, the 468 by 266 buffer averages 6.90% full-frame error. The first gauge peaks at 4.41%. At that resolution the fixed 944 by 536 motion test must enlarge the frame. It misses three marks, with 6.34% error on the front wheel, 26.74% on the crown wheel and 14.09% on the flue. Preserve the measurements and check small-feature visibility before adjusting the shared motion.

The renderer prepares the optics and the volume programs concurrently with the surface shaders. The early steam and late rupture programs overlap during release. Repeated fittings share geometry, and static parts merge by finish. The smallest scattered pieces have fewer faces. The burst ribbons and the stoking coals use separate batches. The fragment pass integrates coverage across the shutter before combining it with the bright gas.

## Sixth pass specification

Start with the published fifth capture, `5f44036`. Retain the film windows, absolute error threshold, fixed lamp and recoil coordinates. Verify the full 361 frames of the export and both player widths. Each local trial uses a newly rendered candidate. The source film remains on the workstation.

1. At frame 335, the flash region has a 12.42% error. Across the picture, red trails the film by 18.8 code values, green by 9.1 and blue by 2.8. The deck on the right is 47 to 65 levels too dark in five horizontal bins while the pool just left of centre is already too bright. Let the two openings illuminate separate regions of the wet slab and roll into the denser gas. Check the bright area, onset, peak, shadow between the two fronts and silhouettes from behind the boiler.
2. Between 345 and 360, the moving heads have too little overlap with the foreground uprights. Let the gas entrain ash on the outer shoulder. Check the opening between rolls, the colour of the exposed rim and the visibility of the four fragments. Keep the existing march and turbulence sample counts.
3. At the furnace, compare the width of the hot column near the grate with the width of the faster outward jet. At 120, the red band about 90 pixels from the grate is approximately 84 pixels deep versus 53 in the film at the 472-pixel gate. Give the hot tongue and the recirculating sheet different velocities. Preserve the hinge silhouette during the return.
4. Track the hubs and gauge ellipses from 55 through 333 with a single rigid bank. Preserve common axes through the valve seats, shafts, wheels and cap nuts. Keep the starting camera and the low recoil shot stable. The reference wheel projections disagree with a single fixed centre under the fifth rail. Test changes to the intermediate camera poses against the boiler, lamp housings and near wheels together.
5. The dark chimney and ceiling bank both missed at 332. Follow fresh soot into a ceiling jet and let the return collect in the recess at the left. Split the light hitting the wet steam on the forward ring from the opposing dark column. Retain a clear path to the flue and measure both edges through the final kick.
6. Check the small viewport separately. Thin metal and the flue occupy very few pixels at 468 by 266. Test subpixel motion with different drawing buffers, including after orbit and reset. Keep adaptive sizing under load. Measure the extra cost and keep it separate from the desktop comparison.

## Sixth capture

The film and both players use the same geometry, pressure curve and physical shutter times. The new manifold sits 16 mm lower in its own coordinates. The right and left reaches are 439 and 488 mm before the common bank scale. Both shaft axes have zero vertical component. Before batching, the distance from either hub centre to its shaft axis was below 1e-15 m. The rolled handwheels retain their three spokes and rotate with the valve stand when inspected.

`tools/check-pressure.py` checks the two valve seats and hub transforms in the assembled scene. At both viewport sizes, verify horizontal axes, the same hub height, positive reach and wheel normals parallel to the spindle. At frame 95, more of the near rim is visible than in the film. The cast union below the second dial is too small. Correct the sleeve and seating geometry in the next fit without tilting the valves.

The mid-shot camera adjustment runs from the key at 4 seconds to 8.5 seconds. The opening and recoil poses are unchanged. Across six hand-marked frames from 76 to 145, the vertical RMS discrepancy of the projected right rim centre dropped from 24.1 to 15.5 pixels on the 472-pixel gate. The left dropped from 21.6 to 16.3. The right hub is still about 26 pixels too low in the final wide view and most of the left wheel falls outside the frame. Bringing the stand forward enough to correct that mark puts it in front of the furnace during the earlier move. Keep that compromise visible in the comparison.

The following figures are percentages of the full RGB range. Each mean covers the whole sample window, and each peak is the largest frame error in the window. Desktop and compact refer to 1360 and 375 CSS pixels in Chrome on the workstation.

| Region | Fifth film mean | Sixth film mean | Sixth film peak | Peak frame | Desktop peak | Compact peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole take | 7.15 | 6.74 | 11.76 | 335 | 11.30 | 11.30 |
| First gauge | 4.48 | 4.48 | 4.94 | 16 | 4.46 | 4.46 |
| Receding gauges | 4.74 | 4.74 | 6.91 | 38 | 6.89 | 6.90 |
| Focus pull | 7.39 | 7.39 | 9.04 | 78 | 9.02 | 9.02 |
| Relief stream | 7.44 | 7.33 | 8.66 | 80 | 8.41 | 8.41 |
| Furnace surges | 6.96 | 6.65 | 9.49 | 106 | 9.28 | 9.28 |
| Drum and fittings | 5.74 | 5.47 | 5.93 | 180 | 5.63 | 5.63 |
| Chimney plume | 5.33 | 3.98 | 4.69 | 248 | 4.70 | 4.70 |
| Ceiling bank | 6.33 | 4.12 | 4.87 | 333 | 4.84 | 4.84 |
| Rising exhaust | 7.17 | 6.84 | 8.11 | 309 | 7.66 | 7.66 |
| Jacket and seam | 7.24 | 6.49 | 7.40 | 303 | 7.11 | 7.11 |
| Lit rear wall | 7.40 | 6.89 | 7.28 | 303 | 7.02 | 7.02 |
| Base and floor | 5.66 | 5.44 | 5.71 | 308 | 5.54 | 5.53 |
| Flash and lobes | 10.58 | 9.91 | 12.16 | 335 | 11.46 | 11.46 |
| Airborne debris | 8.25 | 7.76 | 8.41 | 348 | 8.29 | 8.29 |
| Cooling rolls | 9.07 | 7.39 | 9.69 | 345 | 9.33 | 9.33 |

The ceiling flow includes the two time-delayed steam wakes and the expanding pulse at the break. The first combination displaced too much soot near the forward edge. At the 472-pixel gate its ceiling error reached 5.23%. Let the wet flow lift the lighter edge, reduce the lateral sweep in the core of the bank and test the whole 102-frame window.

The first gauge, chimney and ceiling are within the strict limit throughout the exported film. Thirteen regions still miss at least once. The fastest expansion remains the largest discrepancy. At 335, the dark channel between the front jets is too broad while the far side reaches the jamb too soon. The cooler heads still overlap the service valves differently at 345.

### Release and recoil

The rear wheel was nearly lost against the high return pipe. Lowering the horizontal run and broadening the steel highlight separated its motion from the wall. Refit the small six-axis movement and component flex against the same five marks, without moving the tracking windows. Check both the steeper camera motion at 332 and the reversal before it. The next table gives absolute percentage error in peak-to-peak travel relative to the two fixed lamps.

| Part | Film | Desktop | Compact |
| --- | ---: | ---: | ---: |
| Front wheel | 0.61 | 0.14 | 0.19 |
| Crown wheel | 0.36 | 0.09 | 0.09 |
| Flue | 2.99 | 0.72 | 0.78 |
| Low wheel | 1.10 | 0.78 | 2.56 |
| Rear wheel | 4.30 | 0.87 | 1.71 |

All three first flash at 334 and peak at 340. The maximum difference in bright coverage was 3.33 percentage points on the export, 2.43 on desktop and 2.42 on the compact player. The players averaged 6.58% and 6.57% full-frame error.

### Rendering cost

The following comparison covers the instrument and performance pass immediately before the additional steam wakes from `409157c`. It excludes the cost of those wakes. Against the original `374a681`, two complete, interleaved runs per build at 1172 × 666 on the same RTX 4090 gave the following draw plus single-pixel readback times. Repeating the initial build at the end helps expose timing drift. The original build's two individual p95s were 10.2 and 7.3 ms. The table pools frames across both runs.

| Frames | Original median / p95, ms | Pre-integration median / p95, ms |
| --- | ---: | ---: |
| 0–83 | 4.00 / 6.80 | 2.60 / 5.69 |
| 84–192 | 4.50 / 7.31 | 3.10 / 6.32 |
| 193–333 | 4.10 / 7.00 | 3.40 / 6.29 |
| 334–360 | 9.10 / 12.47 | 5.65 / 10.21 |
| All | 4.30 / 9.10 | 3.20 / 7.00 |

The film handed off to WebGL at 3.30 and 3.47 seconds versus 4.42 and 3.21 seconds for the original. With audio running, the median and p95 callback intervals were 16.7 and 16.8 ms on both builds. The longest interval increased from 17.5 to 33.3 ms. Neither build exceeded one frame at 24 fps.

At 375 CSS pixels, the earlier 468 × 266 surface produced unstable rim and stack measurements. The directed camera now requests 1172 × 666 with an upper bound on the pixel ratio and adaptive reduction under load. The change costs more on a small surface. In the isolated sampling test the median pre-release draw rose from 2.9 to 5.4 ms and the burst from 3.4 to 6.7 ms. The 0.4 scale floor on narrow screens lets the renderer fall back to about 469 pixels of width when slow. No physical phone was timed.

## Seventh pass specification

Use the published capture `8434759` as the baseline. The largest miss is still the first expansion. The opening handwheels now have level spindles, but the relationship between the cast header, the wheel seats and the three sockets still differs in the close-up. Inspect the two problems independently, then render the whole shot together.

1. Separate the indirect light on the service wall from the two hot reflections on the slab. At frame 335 on the 472 by 268 gate, the upper rear wall is about 40 luma levels too dark, the flue area about 15 too light and the right side of the floor about 31 too dark. At 341 that same part of the floor is 17 too light. Test the rear light, the gas and the combined pass independently through 342 and inspect the cool-down through 360.
2. Trace the dark gaps, bright rims and visible floor through the entire burst. Include ground contact, the bloom that surrounds the release and the later fragment silhouettes. Hold release timing, stereo cues and the 180-degree shutter fixed. Check a side view for clipping and measure the projected stroke against the existing lamps.
3. Narrow the firebox opening, reshape the lower hose and check the front plate and pipe valve at 76, 95, 106, 120, 145, 180, 255, 320 and 333. Preserve contact at the hinge pins, the centre of the jet and the appearance of the room during the orbit.
4. Raise the centre of the instrument casting and blend the sockets into it. Keep both wheel axes horizontal, keep the registration of the needles and cover glass, and compare the trailing rim during the pan. Record any loss in the wide framing. Check a side orbit and the geometry test for both widths.
5. Compare the warm and cool parts of the foundry separately during the pressure build. Check the diameter and position of each wall fitting, the return on the rolled jacket, the contact shadow below the drum, the standing seam, and how the depth of field changes as the camera leaves the gauges.
6. Use the original frame ranges and thresholds for the film and the player at both widths. Test seeking, reset, effect controls, audio and the 3D handoff. Benchmark the final geometry and optics at the same resolution on the same GPU, including an audio loop. Preserve the previous build for comparison.

## Seventh capture

The first expansion and the hot reflection on the floor had the largest disagreement in the previous export. The front jet, rear tear and ground flash now have separate positions and durations. Low rolls of smoke screen the floor reflection. The inner parts of the two rising lobes roll back toward the furnace as the debris comes through. The source still shows more of the lower iron through the light at 335. The dark lobes separate at different heights during cooling.

### Shape and camera

The near and far handwheel spindles are horizontal. The forged header centre is at −0.702 m and the two bearing axes at −0.801 m in the local gauge assembly. Spindle reaches are 0.463 and 0.436 m before the common scale of 1.08205. A radiused tee joins the centre socket to the header. Each stem has a seat, thread and two locknuts. The union now has two raised flanges, retaining beads and through bolts. Inspect both rims at frame 95 in Clay by orbiting a little to the left. The bank stays fixed while the camera moves. The left rim still leaves the wide view earlier than it does in the film. A second, rotated mounting recovered a little of that rim at the cost of alignment during the earlier pan.

The furnace opening measures 556 by 508 mm at the lip. The arched casting, brick return, cover and hinge knuckles share a common datum. A loop of hose drops from the underside of the open cover. A second row of fasteners catches light on the return face of the stanchion. The stop valve sits on a pair of brackets, the riser meets the wall through a longer elbow and the pipe clamps follow the stepped joint. The saddle carries folded edge strips, vertical straps and a separate surface finish. A layer of low exhaust and scattered fragments break up the straight line where it meets the deck.

Keep the 180-degree shutter. Focus travels from the instrument glass to the outlet and up to the crown. The iris opens from f/2.25 to f/0.86 during the pull and closes to f/1.42 on the wider view. The calibrated horizontal field of view at frame 333 narrows from 63.6 degrees to 62.9 degrees. This is a fit to visible geometry. The film does not establish the original sensor or lens specifications.

### Measurements

All percentages below use the original comparison windows and thresholds. The film runs for 361 frames at 24 fps. Both interactive tests used the normal 1172 by 666 drawing buffer at viewport widths of 1360 and 375 CSS pixels. Values in the three peak columns have three decimal places because the interactive drum measurements fall just below 5%. The smaller viewport used mobile browser emulation on the same machine.

| Region | Prior film mean | Film mean | Film peak | Peak frame | Desktop peak | Compact peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole take | 6.74 | 6.14 | 11.106 | 343 | 10.526 | 10.529 |
| First gauge | 4.48 | 4.31 | 4.593 | 34 | 4.444 | 4.426 |
| Receding gauges | 4.74 | 4.43 | 5.888 | 38 | 5.732 | 5.738 |
| Focus pull | 7.39 | 6.42 | 7.642 | 76 | 7.400 | 7.401 |
| Relief stream | 7.33 | 6.91 | 7.927 | 86 | 7.368 | 7.373 |
| Furnace surges | 6.65 | 5.86 | 7.905 | 108 | 7.791 | 7.792 |
| Drum and fittings | 5.47 | 4.99 | 5.377 | 174 | 4.996 | 4.997 |
| Chimney plume | 3.98 | 3.80 | 4.562 | 250 | 4.260 | 4.261 |
| Ceiling bank | 4.12 | 3.74 | 4.772 | 332 | 4.469 | 4.469 |
| Rising exhaust | 6.84 | 6.65 | 7.635 | 310 | 6.997 | 6.999 |
| Jacket and seam | 6.49 | 6.02 | 6.663 | 305 | 6.487 | 6.487 |
| Lit rear wall | 6.89 | 6.00 | 6.459 | 292 | 6.419 | 6.416 |
| Base and floor | 5.44 | 4.07 | 4.419 | 333 | 4.237 | 4.236 |
| Flash and lobes | 9.91 | 8.71 | 10.214 | 335 | 9.616 | 9.619 |
| Airborne debris | 7.76 | 7.61 | 8.533 | 348 | 8.083 | 8.087 |
| Cooling rolls | 7.39 | 7.36 | 9.339 | 345 | 8.842 | 8.844 |

The film, desktop and compact player pass 4, 5 and 5 of the 16 peak image checks, respectively. The overall 5% goal remains open. The desktop and compact full-frame means are 5.87% and 5.87%. The onset and peak occur at frames 334 and 340 in all three versions. The largest bright-area discrepancies are 3.36, 2.14 and 2.15 percentage points.

### Recoil and flex

The position of the two lamp housings provides the reference for horizontal movement. The rail adjustment affected the projected strokes, especially at the bottom drain. Repeat the original five measurements at each size. The following values are absolute percentage errors in peak-to-peak travel.

| Part | Film | Desktop | Compact |
| --- | ---: | ---: | ---: |
| Front wheel | 0.66 | 1.02 | 1.25 |
| Crown wheel | 1.47 | 3.61 | 3.98 |
| Flue | 1.01 | 0.29 | 0.11 |
| Low wheel | 0.14 | 3.34 | 3.59 |
| Rear wheel | 0.70 | 2.39 | 2.96 |

### Cost on the review GPU

A ray that cannot meet either jet now skips all jet samples. The new bounds retain the stagger between the upper outlets. Chords that can contribute keep their original sample positions and weights. Once the pressure has dropped, the support of the short buoyant plume ends before 0.90 m. Skip the higher frequency noise beyond that point while preserving the separate low eddy. Skip zero-strength light pools and impacts.

The comparison used Chrome on the same RTX 4090 with a 1172 by 666 WebGL drawing buffer. Match the same 361 shot times on the original build at `374a681` and the updated build, alternating which page draws first on each pair. Time the render callback plus a one-pixel readback, in milliseconds. These measurements include synchronization with the GPU. They do not measure pure GPU time.

| Frames | Original median | Revised median | Original p95 | Revised p95 |
| --- | ---: | ---: | ---: | ---: |
| 0–360 | 3.20 | 3.10 | 6.20 | 4.90 |
| 0–83 | 3.00 | 2.65 | 4.07 | 3.50 |
| 84–192 | 3.30 | 3.10 | 4.90 | 4.26 |
| 193–333 | 3.10 | 3.10 | 4.50 | 4.60 |
| 334–360 | 6.40 | 5.00 | 7.96 | 5.87 |

The paired means were 3.50 and 3.23 ms. In the long pressure build the revised mean was slightly slower, 3.28 versus 3.20 ms. A separate pair of complete audio runs on each build measured playback. The order was original, revised, revised, original. With changing load on the machine, both builds produced four callback intervals above 41.67 ms in their two 16-second runs combined. The longest original interval was 50.3 ms. The revised maximum was 66.6 ms. The original handoffs took 3.46 and 5.17 seconds and the revised handoffs took 4.46 and 5.81 seconds. The fragment preview and player fixes in the shared site also changed between builds. Repeat playback tests when the GPU is idle before attributing those differences to the renderer alone.

### Remaining discrepancies

Frame 343 has the largest full-frame error. Inspect the bright opening above the collapsing central sheet and the ash at the right wall before increasing any lobe's size. Mean error for the debris window improved, but the worst frame increased from 8.41% to 8.53%. The second and third gauges still reach their worst error at frame 38. For the next pass, preserve the straight shafts and measure the silhouette of each bezel separately from the backing plate and its light return.

## Eighth pass specification

Use the published `0001aed` master, both players and the original comparison program. Keep the supplied film private. The following observations use the 472 by 268 comparison gate.

1. At 343 the greatest full-frame error is 11.11%. A 53 by 49 sample centred at (163, 25) is about 64 luma levels too dark. At (444, 155) it is about 50 levels too dark. The far wall, posts and instrument lighting disagree even where the cloud covers the correct area. Fit the room response to the spreading flame. Keep the soot and iron between the two main hot volumes visible. Measure bright area, lobe shape, the motion of the airborne fragments and the cooled edge from 334 through 360.
2. Inspect the opening directly against the film. The receding gauges miss only at 35–38. The trim and instrument illumination disagree during the pan. At 333 the near wheel is cropped and the far spindle sits low. Fit the instrument finishes, then measure a change to the final approach that brings more of the near bank into view. Preserve level spindles, casing contact, the five recoil marks and the quality of the moving shot.
3. Measure steam at 76–175. The opening pressure cone has too little variation in width and density. Check the transition to the twin outlets over the drum near frame 174. Preserve the clear space under the ceiling when the upper valves close.
4. Separate changes in illumination, gas motion and camera perspective. Recheck the original full windows after combining the candidates. Keep the pressure and lighting controls meaningful when the viewer looks from the opposite side of the room. Recheck audio, seeking, multiple viewports and cost against an unchanged copy of this release.

## Eighth capture

### Handwheels and camera

The near and far spindles now turn with their complete valve bodies about the vertical axis by 0.645 and 0.351 radians. The spacer lengths give 466 and 411 mm from the local bearing origin to the corresponding wheel plane, before the scale of the assembly. Both hub centres sit at 1.243 m above the deck. The spindles go through the centres. A separate rolled metal bead catches a narrow line of light on the two recessed gauge cases. The pointers rebound a fraction of a frame apart. A geometry probe checks both ends of each spindle before the static geometry is merged. The player test checks the surviving seat and hub transforms.

The late horizontal field of view narrows from 62.9 to 62.5 degrees at frame 333. This is a projection fit. A single film cannot establish a unique set of real lens and sensor measurements. Moving the entire bank up 192 mm and back 286 mm recovered the near wheel in the final view. It also made the forward steam obscure the gauges and pushed sampled peak error over 14% during the approach. Even a move of 72 and 176 mm raised the relief peak to 9.67%. Both trials were rejected. The near rim remains too far out of frame in the wide shot.

### Hot metal and air

The two outlets sit just behind the high isolation valve with their lower tubes inside the crown. The cone opens out from each bore and the remaining moisture coasts after the seat closes. The last forward burst sends loose wisps back along its upper edge. A long highlight now follows the reflected direction on the wet upper sheet as the camera moves. The cold condensate drops lower along the curved iron before the joint heats through. The return from the opening lights the exhaust as it bends up over the door.

At the rupture the leading shoulder bends around the displaced sheet. The lower flow curls underneath it. The dark opening in front of the torn plate becomes visible earlier. The first flash lights the suspended dust up to the depth of the walls. The light tracks the hot volumes in the room. For the 53 by 49 sample centred at (163, 25) at frame 343, mean luma moves from 101.77 to 164.03 against 166.11. At the right post (444, 155) it goes from 92.73 to 90.27 against 142.76. The post still needs substantially more return from the side.

The exposure pass now binds both light terms before drawing the plate. A seek from frame 342 back to frame 216 had left the previous light in place for a single draw in the first test build. The corrected sequence returns the same gauge and pre-rupture frames on the first draw after the jump. The two release samples vary by up to one RGB code in the reduced comparison image.

### Measurements

All percentages below use the original comparison windows and thresholds. The film runs for 361 frames at 24 fps. Both interactive tests used the normal 1172 by 666 drawing buffer at viewport widths of 1360 and 375 CSS pixels. The smaller viewport used mobile browser emulation on the same machine.

| Region | Prior film mean | Film mean | Film peak | Peak frame | Desktop peak | Compact peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole take | 6.14 | 5.87 | 9.840 | 336 | 9.50 | 9.50 |
| First gauge | 4.31 | 4.35 | 4.689 | 34 | 4.43 | 4.41 |
| Receding gauges | 4.43 | 4.59 | 5.223 | 38 | 4.98 | 4.98 |
| Focus pull | 6.42 | 6.30 | 7.622 | 78 | 7.34 | 7.35 |
| Relief stream | 6.91 | 5.92 | 7.017 | 82 | 6.63 | 6.64 |
| Furnace surges | 5.86 | 5.72 | 8.275 | 108 | 8.02 | 8.03 |
| Drum and fittings | 4.99 | 4.41 | 4.619 | 173 | 4.45 | 4.45 |
| Chimney plume | 3.80 | 3.75 | 4.546 | 333 | 4.24 | 4.24 |
| Ceiling bank | 3.74 | 3.66 | 4.857 | 333 | 4.59 | 4.59 |
| Rising exhaust | 6.65 | 6.54 | 7.654 | 309 | 7.12 | 7.12 |
| Jacket and seam | 6.02 | 6.03 | 6.706 | 305 | 6.43 | 6.43 |
| Lit rear wall | 6.00 | 5.90 | 6.290 | 292 | 6.28 | 6.27 |
| Base and floor | 4.07 | 4.06 | 4.243 | 333 | 4.27 | 4.27 |
| Flash and lobes | 8.71 | 8.25 | 9.830 | 335 | 9.35 | 9.35 |
| Airborne debris | 7.61 | 7.05 | 7.972 | 348 | 7.65 | 7.65 |
| Cooling rolls | 7.36 | 6.96 | 8.477 | 345 | 8.09 | 8.09 |

The film, desktop and compact player pass 5, 6 and 6 of the 16 peak image checks, respectively. The overall 5% goal remains open. The desktop and compact full-frame means are 5.66% and 5.66%. The onset and peak occur at frames 334 and 340 in all three versions. The largest bright-area discrepancies are 2.59, 1.93 and 1.93 percentage points.

### Recoil and flex

The position of the two lamp housings provides the reference for horizontal movement. The rail adjustment affected the projected strokes, especially at the bottom drain. The same five points were measured at each size. The following values are absolute percentage errors in peak-to-peak travel.

| Part | Film | Desktop | Compact |
| --- | ---: | ---: | ---: |
| Front wheel | 0.98 | 0.35 | 0.63 |
| Crown wheel | 2.90 | 0.81 | 0.24 |
| Flue | 0.02 | 0.70 | 1.18 |
| Low wheel | 4.52 | 1.90 | 2.95 |
| Rear wheel | 0.12 | 0.49 | 1.81 |

The next comparison should begin with the dark central wedge and the separation between floor jets at frames 335 and 336. Then inspect the partly open door and the brighter lower face of the furnace at 101 to 108. The mean surge error fell but the peak in the master rose from 7.91% to 8.28%. At frame 38 the receding gauge cases are just inside the limit interactively, with the encoded master still 0.22 percentage points above it.

### Frame cost and playback

The jet shader tests the active length and width before marching. The slower condensate tests the ray in both vessel and room space. The spill from the two rising volumes uses depth and the contact normal from the existing exposure pass. It does not allocate another full-size target. The preview file shrank from 9,378,337 to 9,312,177 bytes. It still uses 31 video segments and a separate audio segment.

Chrome on the local RTX 4090 rendered both builds at 1172 by 666. The first test alternated which of the two pages went first at every shot time. Numbers include a one-pixel synchronous readback. The reference renderer uses the modules from `0001aed`.

| Draw and readback | Previous | Revised |
| --- | ---: | ---: |
| Median | 3.50 ms | 3.70 ms |
| Mean | 4.11 ms | 4.33 ms |
| 95th percentile | 7.90 ms | 7.80 ms |
| Release median | 5.40 ms | 5.60 ms |
| Release 95th percentile | 11.50 ms | 15.07 ms |

Four separate 16-second playback samples used the order previous, revised, revised, previous. The first series returned a false audio flag in the last instant on both versions. A repeat with the media clock logged throughout the test confirmed unmuted audio in all four runs, over 15.74 seconds of clock advance and a loop in each. Both versions gave 16.7 ms median and 16.8 ms 95th percentile frame intervals. One of 1,915 intervals exceeded 41.67 ms on the prior version. Three of 1,896 did on the revision. Other browser checks shared this machine for part of the repeat. The measurements do not establish an overall speedup. Profile the extra shading at the flash separately from the cost of the handoff.

## Ninth pass specification

Start at 334 to 337, the largest discrepancy in the released master. Match the hooked edge of the moving jacket, separate the two bright fronts and reopen the dark passage between them. Keep the first flash at 334, the peak at 340 and the peak area error below five percentage points. Check the right post, the service wall, the lower edges of the gauges and the reflected pool independently. Use the moving shell and the stationary room as separate coordinate systems. Verify that jumping backwards clears all transient light.

Then inspect the door and the initial discharge at 83, 101 and 108. Fit the position of the hot lip and the direction of its vapour. Inspect the first cases, the reflected slit on the backing plate and the second gauge at 38 in both the small player and encoded film. Keep the shafts horizontal and the bearing centres coaxial. Check lens and fixture changes across the pan and at the far end of the dolly before keeping them.

Profile each draw group and try to reduce the most expensive work with the existing resolution and comparison procedure. Require a paired benchmark and a check of continuous playback. Publish through the standard portfolio, verify the media and 3D handoff, and report every original window and motion mark even when it exceeds the limit.

## Ninth capture

The new cases have individual enamel shading and separate rolled highlights. The hand stops and the horizontal bearing axes stay attached to the castings. The focal length rises by up to 2.05 pixels on the 354-pixel calibration gate during the pan. Small rail corrections bring the second case into focus. The two lamp arms, service riser and girder foot are fitted to multiple views. The nearer wheel still leaves the frame early in the wide shot.

The first discharge now has a hotter lip, a cooler shoulder and a second path past the sill. The moving edge of the jacket separates the two hot fronts. A short return catches the side of the girder and broken facets of the wet floor. The outer roll and loose fragments diverge most clearly at frame 343. The centre of the reference is more obscured by smoke as the fire subsides.

The player retains the vendored Three.js r188 WebGL renderer, the existing loaders and the same postprocessing chain. Its opaque depth order now puts the wall and floor finishes behind the machinery. Standard materials skip direct shading for lights that cannot contribute. The pressure front clips rays against its moving extent. The interactive march uses up to 47 samples, with 76 retained for capture. On the 27 release frames the mean change from the denser player march was 0.192 of 255 per channel at the comparison size. Defocus and shutter quality are unchanged.

The full-range browser JPEG is converted through RGB before the BT.709 export. On a 53-frame opening test the peak for the two smaller gauges fell from 5.06% to 4.92%. The final master uses the slower x264 preset at CRF 18. On the same rendered frames the slow preset gave a 6.23% crown displacement error. The chosen encode gave 3.77%. The original motion regions and five measurement points are unchanged. Measuring the export again against the actual lamp centres gave a maximum displacement error of 4.53%. The 31 video fragments plus the separate audio fragment carry the original audio samples. The master grew from 9,312,177 to 9,501,610 bytes.

### Measurements

All percentages below use the original comparison windows and thresholds. The film runs for 361 frames at 24 fps. Both interactive tests used the normal 1172 by 666 drawing buffer at viewport widths of 1360 and 375 CSS pixels. The smaller viewport used mobile browser emulation on the same machine.

| Region | Prior film mean | Film mean | Film peak | Peak frame | Desktop peak | Compact peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole take | 5.87 | 5.75 | 9.693 | 343 | 9.42 | 9.42 |
| First gauge | 4.35 | 4.44 | 4.661 | 34 | 4.50 | 4.49 |
| Receding gauges | 4.59 | 4.52 | 4.914 | 38 | 4.72 | 4.72 |
| Focus pull | 6.30 | 6.12 | 7.351 | 78 | 7.19 | 7.20 |
| Relief stream | 5.92 | 5.77 | 6.864 | 79 | 6.58 | 6.59 |
| Furnace surges | 5.72 | 5.38 | 7.476 | 95 | 7.29 | 7.29 |
| Drum and fittings | 4.41 | 4.29 | 4.577 | 173 | 4.57 | 4.57 |
| Chimney plume | 3.75 | 3.66 | 4.477 | 333 | 4.24 | 4.24 |
| Ceiling bank | 3.66 | 3.63 | 4.822 | 333 | 4.59 | 4.59 |
| Rising exhaust | 6.54 | 6.40 | 7.439 | 310 | 7.04 | 7.05 |
| Jacket and seam | 6.03 | 5.96 | 6.608 | 305 | 6.41 | 6.41 |
| Lit rear wall | 5.90 | 5.80 | 6.203 | 294 | 6.18 | 6.18 |
| Base and floor | 4.06 | 4.07 | 4.215 | 333 | 4.26 | 4.26 |
| Flash and lobes | 8.25 | 7.95 | 8.602 | 335 | 8.36 | 8.36 |
| Airborne debris | 7.05 | 6.93 | 7.866 | 348 | 7.66 | 7.66 |
| Cooling rolls | 6.96 | 6.88 | 8.445 | 345 | 8.16 | 8.16 |

All three versions pass six of the 16 peak image checks. The remaining ten exceed 5%. Both interactive full-frame means are 5.65%. The onset and peak occur at frames 334 and 340 in all three versions. The largest bright-area discrepancies are 1.83, 1.94 and 1.93 percentage points.

### Recoil and flex

The two lamp housings provide the reference for horizontal movement at each size. The following values are absolute percentage errors in peak-to-peak travel.

| Part | Film | Desktop | Compact |
| --- | ---: | ---: | ---: |
| Front wheel | 0.26 | 1.94 | 2.41 |
| Crown wheel | 3.77 | 3.27 | 2.59 |
| Flue | 1.50 | 1.52 | 1.65 |
| Low wheel | 0.41 | 1.37 | 1.04 |
| Rear wheel | 0.99 | 1.75 | 1.83 |

### Rendering time

One paired Chrome test on an RTX 4090 at 1172 by 666 alternated the draw order between the two builds at each of 361 shot times. It includes one synchronous pixel readback per draw. Results are in milliseconds. These measurements describe this machine and browser session.

| Paused draw and readback | Previous | Revised |
| --- | ---: | ---: |
| Median | 3.30 | 3.20 |
| Mean | 3.69 | 3.64 |
| 95th percentile | 6.20 | 6.00 |
| Release median | 5.70 | 5.20 |
| Release 95th percentile | 7.78 | 7.33 |
| Opening mean | 2.85 | 3.07 |

The opening was slightly slower on average. The largest measured improvement was during the release. Compare continuous playback separately because a forced readback stalls the normal rendering pipeline.
