# Field notes | Impact in a volcanic valley

[Production register](ashfall.md) · [Measurement notes](ashfall-flight.md)

### A. Space and exposure

Start with [Field craft, beat matching](field-craft.md#post-10) and the [gallery timing work](perf-gallery.md). Shoot in the existing WebGL2 context. Route the same time, depth convention, pose and camera through diagnostic and shaded passes. One 24 Hz exposure can be presented more than once on a faster panel. At a seek do not integrate forward from the last rendered frame. Quantize at the same source instant for every department. Decode the source matrix explicitly and sample color once in display space. Keep masks, depth and density linear. Avoid applying the gallery's generic film curve a second time to exposed materials.

### B. Moving hard surfaces from a single view

[Human performance](human-performance.md) covers mounting, deformation and ocular occlusion. The gap here is the combination of a monocular performance and a moving lens. [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) supports local relative depth with the Small model under Apache 2.0. Run that model offline. Use rank and local discontinuities to isolate the astronaut and foreground case. The values are not meters. An isolated helmet radius gives a useful relative scale for the skeleton. Do not use the global min and max, which change with the visible near rail. Check both wrists separately during occlusion.

The [Max Planck free-viewpoint actor renderer](https://people.mpi-inf.mpg.de/~theobalt/FreeViewpointVideo/rendering.html) couples a posed body to projected material samples and addresses visibility at edges. With only one view available, fit closed rounded solids to tracked axes, give armor and cloth different cross sections, and separate rigid seals at the wrist, elbow, helmet and pack. Store only segmented appearance. On the inspection path use a solid bind-space mesh, blend skin weights smoothly at the shoulder, knee, elbow and midriff, and keep the casing, helmet and pack rigid. Map fine fabric and enamel detail in bind space. Limit measured albedo to the film lens and its immediate neighborhood. Retain every surface when the mask ends. Check the actual glove vertices against the mounted pane triangles. See the [rig and inspection tests](ashfall-rig.md). Back views remain estimates. Never flatten depth just to improve a projection error. Lightweight local measurement avoids transferring unpublished footage to a mesh generation service.

### C. Broken glazing

[Real-time fracturing in video games](https://link.springer.com/article/10.1007/s11042-022-13049-x) distinguishes prefracture from subdivision at impact. Here the contact is known. Bake an irregular contour once in local pane space, preserve a fixed perimeter, and animate the released subset on deterministic ballistic arcs. Use actual depth at the breach and draw the recess behind it. Thin radial scratches catch the sky. Give the heaviest chips a second face and independent spin. Keep the white spray short so the viewer can see the rebound. Check frame 180 to 181, repeated reverse seeks and the post-impact edge with overhead light. Pair the geometry checks with [temporal repair](temporal-repair.md) for occluded surface samples.

### D. Hot terrain and vent

Use the existing [moving bed](tide-volume.md) separation between displaced solid, slower transport and faster emitted particles. The [NPS description of lava surface features](https://home.nps.gov/articles/000/lava-flow-surface-features.htm) motivates a cooling crust interrupted by narrow hotter openings. Keep the channel fixed to relief. Advect fine bands down-channel with two staggered phases so the texture can reset without the river moving laterally. Retain low red levels under the clinker and reserve pale yellow for fast interior streaks. Test active area and centroid as well as a still.

The [USGS eruption guide](https://pubs.usgs.gov/gip/hawaii/page40.html) describes crusted and stretched volcanic ejecta. Separate a coarse cracked clast from fine spatter and fallout. A hot rim should stay readable against both the orange sky and the nearly black column. Scatter spatter from the moving lip, never from the entire skyline. Bind source, wake, particle launch, local light and cooling to one cue.

### E. Density, source motion and cost

[Pressure effects](pressure-effects.md) covers bounded volume integration and curl noise. [Physically Based Rendering](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance) gives the optical-depth relation. Clip against the first opaque hit. Accumulate in front-to-back order with per-segment opacity 1 − exp(−density × distance). Keep sampling steps independent of object scale. Use the firing path as the center of the dense core only at release. Wind and lift act on older matter after the rock has moved on. Thin out the flame first. Let oxidized smoke coast above the impact. Use finite bounds, early exit and small repeated geometry instead of a new fullscreen simulation. Isolate the hero, the plume, the far convection and the glass burst when profiling.

### F. Synchronized sound

The [Redline production notes](redline-realism.md) and existing gallery controls establish the delivery convention. Use the supplied sound with its original cue relationships. Remove encoder padding past the presentation duration. Cache by shot, stop and disconnect on a change, and invalidate in-flight requests. A blocked resume must leave a visible way to start sound. Pause when hidden. Test actual samples and audible output separately. See the [audio report](ashfall-audio.md).
