# Tide Pools | Real-time water specification

[Breaking water and bed](tide-volume.md) · [Stone after the wave](tide-stone.md) · [Open the inlet](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=water) · [Signed-in X trials](tide-trials.md) · [Shore dynamics](tide-surf.md) · [Light transport](tide-light.md) · [Rain and rock entry](tide-entry.md)

The shot should let a viewer follow one crest through the inlet, lose it behind a boulder and recognize it in the draining foam. The second test is quieter. Watch the stone after a wave leaves it. The film should catch a highlight while the wet band below stays dark. The foreground must show bottom relief as well as the reflection of the outcrop. These cues should survive pause, orbit, zoom and a change of lighting.

## Evidence and choice of method

Read the three linked research reports as parts of this specification. They distinguish proposals from the browser implementation below. The field guide's [foam trial](field-craft.md#35--separate-foam-coverage-bubbles-and-caustics), [scene trials](field-worlds.md), [wet surfaces](redline-realism.md), [shared rain contacts](redline-webgl-rain.md) and [lab checks](effects-lab.md) inform the layer boundaries. In particular, mean foam coverage, bubble detail and light focusing need separate controls. Reuse a single clock and a single location for geometry, spray and the surface response.

During the first pass, direct X search required sign-in. The [follow-up](tide-trials.md) reviewed posts and repositories directly. The research used accessible posts preserved by the field guide, public indexes, developer roundups and original code. The X leads in the three reports have varying levels of access. Two further comparisons inform renderer selection.

* [Ryan Brucks' archived demonstration](https://halisavakis.com/technically-art-issue-69-25-09-2020/) describes combining far-field waves, a shallow solver and particle feedback. For this lens the near-field solver gets the budget. Retain cheap analytic waves outside the pool. A particle returning through a visible crest should eventually contribute a small secondary impulse.
* [Dan Greenheck's ocean demonstration](https://80.lv/articles/have-a-look-at-this-ocean-shader-with-dynamic-foam-realistic-reflections) suggests testing spectral waves if the camera later exposes open ocean. A spectrum alone does not resolve a narrow inlet. No commercial shader or external runtime was added.
* [Intertidal](https://github.com/jeantimex/Intertidal) supplies a high-detail reference for entrainment and whitewater. [Coastal simulation](https://github.com/iamtechartist/coastal-simulation) supplies a more direct reference for a fixed shore. A full volumetric solver introduces pressure iterations, free-surface extraction and warm starts on every seek. For this fixed layout, precompute the long waves and superpose short disturbances at runtime.

## Current implementation contract

All dimensions are metres, time is in seconds and Y points up. The default eye orbits 4.48 m from a target 8 cm above mean water. Preserve enough elevation to see the gravel and enough grazing water to read a reflection. Keep the warm key, cool sky and dark left outcrop in the same positions when matching versions. Review the ungraded motion before adjusting saturation. Avoid using camera shake to conceal a regular wave train.

| Interaction | Implementation in the lab | Failure to watch for |
|---|---|---|
| Incoming surge | Four oblique components share an 18 s period. Two warm-up cycles precede recording. An absorbing margin reduces rectangular echoes. | Repeated parallel crests or a visible seam at the edge of the grid |
| Rock obstruction | Rasterize indexed triangles from 11 transformed rock instances on a supersampled bed and block face flux where the scan protrudes. Use shallower effective depth above shelves. | A wave passes straight through an exposed face or a narrow channel closes |
| Run-up and return | Update face velocity from the surface gradient and surface elevation from the divergence of depth-weighted flux. The displaced mesh intersects the sloped scans. | A static white contour or equal wave heights on both sides |
| Aeration | Deposit coverage from local speed, steepness, convergence and shallow depth. Backtrace it in the flow and retain 92.2% per 1/12 s step. Transport bubble rims and filaments with staggered material maps. | White disks, crawling highlights or foam that sticks to the lens |
| Airborne spray | Detect local run-up maxima beside solid cells. Launch short gravity arcs with a budget of 160 or 340 droplets. Impact has a separate 384-instance pool. | Spray launches while water drains or particles hover |
| Wet stone | Keep ten seconds of local wave history and trace spray and rain onto the shore. A reflective water film drains while the porous grain dries more slowly. | An abrupt horizontal paint stripe |
| Reflection | Clip the mirrored camera near mean level. Refresh the reflected stone as it dries, even with a stationary camera. Perturb projected coordinates with the live water slope. | Double silhouettes, below-water rocks reflected above the surface or edge streaks |
| Refraction and scattering | Reconstruct the bed from opaque depth. Project a refracted probe, reject foreground or off-screen hits and attenuate by the receiver distance. Blend linearly with dielectric Fresnel before tone mapping. | Objects dragged through a foreground ridge, black gaps or cyan milk |
| Light focusing | Project sunlight through wave facets and accumulate overlapping ray footprints on a shallow receiver. | Light that swims with the camera or crosses deep shadows |
| Rain | Preserve Swell amplitude. Draw independent world positions and birth times under moving bands of rain. Couple incoming streaks and overlapping ripple packets. | Rows of centers, synchronized resets or still water between drops |
| Impact | Five distinct seeded tumbling scan instances contact at 2.28, 5.72, 8.16, 12.48 and 15.70. Couple the lowest rotated vertex to sampled swell, decelerate below the surface and settle at the bed. Add a directional cavity, torn crown, delayed droplets and two seconds of obstacle-aware response per entry. | A perfect expanding circle or a splash before contact |

The fixed grid spans 10 m at 128 × 128, with a 1/60 s step. The recorded height and coverage use two bytes per cell at 12 Hz. Each of five additional responses uses 25 signed height samples per cell. The browser interpolates them into one 128 × 128 RGBA upload with curvature and recent run-up. A fixed layout and deterministic events permit repeatable scrubbing. The separate rock history restores contacts on a seek. Changing the rocks requires a rebake. Intensity scales the displacement and spray, without recomputing the underlying flux.

## Remaining work for a photographic match

1. **Measure a real inlet.** Record matched wide and detail plates with known lens, a scale reference and locked exposure. Track crest transit between two markers, retreat time, foam coverage, reflected horizon, wet-band height and the optical contrast of a submerged gray stone. Reserve one unseen clip for review. Compare randomized matched crops at full speed and quarter speed. No blind equivalence test has been performed.
2. **Resolve the wet front.** Use the new supersampled triangle bed to couple moving wet and dry cells through the conservative reconstruction in the shore report and measure mass residual. A height field cannot overturn. Where a crest folds, attach a short-lived lip sheet, then transfer its momentum to droplets, submerged bubbles and aged foam. Include rivulets draining down scanned faces and a narrow meniscus at sheltered contacts.
3. **Separate direct and indirect light.** Calibrate the sun against the sky, extend shadow visibility to moving occluders and replace the fixed caustic receiver with actual bed intersections. Validate an energy-neutral flat surface before adjusting contrast. Add local occlusion beneath gravel, a shallow indirect return onto rock and a depth-dependent suspended-bubble term. Use measured absorption for the selected location. The present coefficients are artistic. Screen-space refraction cannot see hidden receivers.
4. **Close the impact loop.** Integrate displaced volume from the moving hull, update velocity with the immersed fraction and test returning spray against dynamic height. Track foam and entrained air through collapse. For close macro views add impact spray where wind-driven drops hit exposed rock.
5. **Review presentation.** Match shutter blur against the reference at the same cadence. Test motion vectors on spray separately from specular changes. Reject temporal history on disocclusion, foam births and scrubs. Keep Clay, Mesh, Effects, Split and Final frame matched. Preserve an unfiltered reference for comparisons.

## Device and release criteria

Target 16.7 ms on a capable desktop and 33.3 ms or better on phones and tablets. Test 10 minutes of sustained motion on physical devices, including repeated orbits and hot starts. Report p50 and p95 presented frame intervals, memory, dropped frames, orientation and thermal state. The automated callback sample is a regression signal only. The mobile layout uses a 720k pixel cap, a 174-segment grid, 36% linear mirror dimensions and 2,100 instanced pebbles. Desktop uses 1.35M pixels, 244 segments, 50% and 3,900 pebbles. On sustained slow frames the lab reduces resolution. Preserve strike timing, shadow contacts and the same coast on every tier.

Run from the Pages root with NumPy, SciPy, Pillow, OpenCV, Playwright, Chrome and FFmpeg. Serve the checkout under the Pages path to resolve shared styles. Repeat the URL-based checks against the public site after publication. For exact image comparisons on hardware with variable multisample rounding, pass --software to check-lab.py.

    python tools/bake-reef.py
    python tools/bake-tide-grain.py
    python tools/render-lab.py BASE water
    python tools/render-scene-loops.py
    python tools/pack-gallery.py
    python tools/pack-gallery.py --check
    python tools/check-field.py BASE
    python tools/check-lab.py BASE
    python tools/check-tide.py BASE
    python tools/check-tide-seek.py BASE
    python tools/check-tide-stone.py BASE
    python tools/check-tide-volume.py BASE
    python tools/check-tide-wrap.py BASE

The preview starts at 2.40 s, loops after 450 frames at 25 fps and wraps its handoff modulo 18. The small-screen preview is 512 pixels wide. Verify the correct preview is fetched and the first interactive frame retains time. Inspect Impact at 2.10, 2.28, 2.46 and 2.90 s, then reverse the scrub. Check that all rocks disappear on leaving Impact. At equal times in Rain and Swell the same large wave should cross the same rock.
