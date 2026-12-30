# Field notes | Impact in a volcanic valley

[Production register](ashfall.md) · [Measurement notes](ashfall-flight.md)

### Current production findings

* The opening action is a window installation. Separate what moves from what carries load. The far fingers follow the pane into the fixed surround while the near fingers press the raised seal. [Check all eight fingertip pads](../tools/ashfall/operator/fit.py) against the appropriate triangles at each held exposure. Measure the thumb, heel and palm too. A low minimum for a whole glove can conceal a floating finger. Test the thumb web for self-intersection after changing opposition.
* [The pressure suit](ashfall-take.md) shares the animation palette with the window shading. Use distance to a segment across each contact area to soften the shadow as the fingers lift. Check side, overhead and low angles through the release. Compare the first clear exposure separately from overall silhouette overlap.
* Compare the front edge of each shoulder against both the frontal view and a true profile. A steeper diagonal with a narrower angular span can preserve the mounting point and outside width. Inspect clearance to the strap during the release and check the UV bake for overlap after any contour change.

* [Suit and test evidence](ashfall-take.md) covers the arm panels, the folded pressure hood and the chest carrier. Test the lower breastplate against the upper pockets and the upper pockets against the hip bags over the whole clip. In this pass the rest fit missed 61 exposures with chest contact and 77 with overlapping bags. Shifting the bend to the hip joints and keeping the two belt rows aligned cleared the measured pairs without scaling rigid parts. Preserve the wrist targets and solve the legs again after adjusting pelvic support.
* [The valley](ashfall-ground.md) uses two channel curves shared across the terrain, surface emission and camera test. Inspect the shallow saddle from a rear orbit as well as the film camera. Verify that the camera can clear the ridge before adding clinker fragments.
* [Projectile](../studies/ashfall/meteor.js) and [eruption](../studies/ashfall/vent.js) checks use the native frame clock. Check the area and center of the hot tip separately from the projectile window. A small average color difference can still accompany a displaced tip at the pane.
* Check the [sill](ashfall-hatch.md#geometry-and-finish) with the hand clear of the frame. Assign the same spatial transform to every face of a solid even if its trim has a different material. In this shot, an end cap used the vertical scale of the telescoping supports. The mismatch left an apparent free end below the window.
* Inspect emissive junctions from the far side. An interpolated signed offset can pass through zero far from either stream. Evaluate each bed and the surrounding flow separately and crossfade the emitted radiance. [The ground notes](ashfall-ground.md) include the view that exposed this artifact.

### A. Space and exposure

Start with [Field craft, beat matching](field-craft.md#post-10) and the [gallery timing work](perf-gallery.md). Shoot in the existing WebGL2 context. Route the same time, depth convention, pose and camera through diagnostic and shaded passes. One 24 Hz exposure can be presented more than once on a faster panel. At a seek do not integrate forward from the last rendered frame. Quantize at the same source instant for every department. Decode the source matrix explicitly and sample color once in display space. Keep masks, depth and density linear. Avoid applying the gallery's generic film curve a second time to exposed materials.

### B. An articulated operator in a moving camera

Follow the [astronaut rebuild plan](ashfall-operator.md). Use the film for the silhouette, scale relationships, timing and contact targets. Keep a second camera on the inside of the elbow and the palm during the window installation. Calibrate the pane and jamb separately. Monocular depth can suggest occlusion order but cannot provide a metric distance through a hidden wrist or a reliable back surface.

Build a body and test the shoulder, sleeve, solid plates, cuff and glove together before detailing the full suit. Use [organized deformation loops and separate mount frames](human-performance.md). Apply [part-specific bakes](humanoid-rendering.md) in object UVs. The actor has the same geometry and material assignments at every viewing angle. Use the reflective pane to show the environment without revealing the lab interior. Keep the supplied film offline.

### C. Broken glazing

[Real-time fracturing in video games](https://link.springer.com/article/10.1007/s11042-022-13049-x) distinguishes prefracture from subdivision at impact. Here the contact is known. Bake an irregular contour once in local pane space, preserve a fixed perimeter, and animate the released subset on deterministic ballistic arcs. Use actual depth at the breach and draw the recess behind it. Thin radial scratches catch the sky. Give the heaviest chips a second face and independent spin. Keep the white spray short so the viewer can see the rebound. Check frame 180 to 181, repeated reverse seeks and the post-impact edge with overhead light. Pair the geometry checks with [temporal repair](temporal-repair.md) for occluded surface samples.

### D. Hot terrain and vent

Use the existing [moving bed](tide-volume.md) separation between displaced solid, slower transport and faster emitted particles. The [NPS description of lava surface features](https://home.nps.gov/articles/000/lava-flow-surface-features.htm) motivates a cooling crust interrupted by narrow hotter openings. Keep the channel fixed to relief. Advect fine bands down-channel with two staggered phases so the texture can reset without the river moving laterally. Retain low red levels under the clinker and reserve pale yellow for fast interior streaks. Test active area and centroid as well as a still.

The [USGS eruption guide](https://pubs.usgs.gov/gip/hawaii/page40.html) describes crusted and stretched volcanic ejecta. Separate a coarse cracked clast from fine spatter and fallout. A hot rim should stay readable against both the orange sky and the nearly black column. Scatter spatter from the moving lip, never from the entire skyline. Bind source, wake, particle launch, local light and cooling to one cue.

### E. Density, source motion and cost

[Pressure effects](pressure-effects.md) covers bounded volume integration and curl noise. [Physically Based Rendering](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance) gives the optical-depth relation. Clip against the first opaque hit. Accumulate in front-to-back order with per-segment opacity 1 − exp(−density × distance). Keep sampling steps independent of object scale. Use the firing path as the center of the dense core only at release. Wind and lift act on older matter after the rock has moved on. Thin out the flame first. Let oxidized smoke coast above the impact. Use finite bounds, early exit and small repeated geometry instead of a new fullscreen simulation. Isolate the hero, the plume, the far convection and the glass burst when profiling.

### F. Synchronized sound

The [Redline production notes](redline-realism.md) and existing gallery controls establish the delivery convention. Use the supplied sound with its original cue relationships. Remove encoder padding past the presentation duration. Cache by shot, stop and disconnect on a change, and invalidate in-flight requests. A blocked resume must leave a visible way to start sound. Pause when hidden. Test actual samples and audible output separately. See the [audio report](ashfall-audio.md).
