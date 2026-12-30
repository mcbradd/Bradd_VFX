# Tide Pools water optics and wet stone

The biggest visual gain should come from seeing the same rock twice. Its reflected silhouette should break up across a passing crest while its submerged base shifts through the water. Light on the base should concentrate in moving bands that disappear in shadow. As the crest recedes, the exposed dark stone should retain a narrow, uneven gleam.

## Current scene

The original `studies/lab/water.js` captures the opaque scene at full drawing-buffer resolution. It reflects only the HDR sky, uses an arbitrary longitude offset, distorts the bed with a screen-space normal offset and multiplies all bed radiance by a scrolling cell pattern. The same view-depth gap drives absorption and foam. This makes a deep pool look cloudy and can turn a vertical rock edge into a white outline. The static rock materials lack contact history. The following targets are proposed approximations for the gallery.

## Match illumination across passes

- Use one sun direction from the directional light position minus its target. Align it with the dominant sky highlight or suppress the duplicate sky disk. Keep the opaque capture, reflection and water blend in linear radiance. Apply the existing ACES and output conversion once. For sky fallback use `equirectUv(backgroundRotation * r)` and scene background intensity. The vendored Three.js background uses the transposed Euler rotation matrix. Check a flat mirror against the sky at three orbit angles.
- Use a clipped mirror camera across mean sea level. Reflect camera position, look target and up vector, exclude water recursively, and project the displaced surface with the mirror view-projection matrix. Perturb its lookup by the same filtered slope that drives refraction. Fade to sky outside the capture. Retain the nearby rocks on every tier. Mean-plane reflection misses some steep crest occlusion, so test the rock contact at grazing angles. [Three.js Reflector](https://threejs.org/docs/pages/Reflector.html)
- Use air-to-water IOR 1.333 as a starting value. Normal reflectance is about 0.0204. Blend with `F = F0 + (1-F0) * pow(1-clamp(dot(N,V),0,1),5)`. Use the same normal convention for reflection and transmission. Add a shadowed, roughness-filtered sun lobe only when the sky contribution lacks the corresponding direct sun. Increase roughness with unresolved slope variance to keep glints stable during zoom. [PBRT dielectric interfaces](https://www.pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission)

## Refraction and transport

Reconstruct the opaque hit from depth using inverse projection and camera world matrices. The original linear depth constant matches the current 0.05–120 m camera. Use projection-derived parameters to survive camera changes. Trace `refract(-V,N,1.0/1.333)` from the displaced point against the opaque depth buffer. Start with four bounded steps and two refinements on desktop. On mobile, project an estimated hit using the undistorted depth and recheck once. Reject foreground, invalid and off-screen samples. Fade to the undistorted sample at disocclusion boundaries. A screen-space ray cannot recover hidden geometry. [GPU Gems refraction and masking](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-19-generic-refraction-simulation)

Estimate underwater distance L from the accepted receiver to the surface. Use `T = exp(-sigmaT * L)` and `transmitted = T * receiver + (1-T) * scatterColor`. The second term approximates in-scattering. Calibrate coefficients in inverse metres against a submerged neutral rock at 0.1, 0.4 and 0.8 m. Preserve clear shallow detail and let reds fall off first. Separate sediment churn from clear water using advected turbulence. Test equal path lengths under several camera angles.

## Caustics on rock and sand

Project a coarse lattice of surface points along the refracted sun direction onto a receiver plane or bathymetric height field. Compare each projected triangle area with its flat-water footprint. Accumulate the inverse area ratio in a small light map, with bounded gain and a soft footprint to limit flicker. Sample in receiver world coordinates. Use two depth slices on desktop and one representative depth on mobile. Keep the light pattern stationary on a stationary surface even while orbiting. [GPU Gems water caustics](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-2-rendering-water-caustics) [Evan Wallace WebGL water implementation](https://github.com/evanw/webgl-water)

Apply this gain to the direct underwater diffuse term before view attenuation. Include light-path attenuation, shadow visibility, surface transmission, receiver orientation and foam coverage. A flat surface should give a neutral gain and a shaded crevice should stay dark. If only a combined radiance buffer is available, add a bounded positive contribution weighted by receiver visibility. Test a submerged vertical face for projection stretching.

For a reference frame, compare a small crop against bidirectional path tracing with caustics. NVIDIA reports roughly 50 ms per frame across its 2025 test scenes, beyond the whole interactive budget here. MuTracer documents WebGPU light tracing and photon mapping controls for offline comparisons. [ReSTIR BDPT](https://research.nvidia.com/labs/rtr/publication/hedstrom2025restir/) [MuTracer caustics](https://github.com/pissang/mutracer/blob/main/docs/caustics.md)

## Wetting and drainage

Store recent coverage in a rock surface atlas or approximate it with a world-space maximum run-up field plus a drying timer. Stamp contact when the simulated surface crosses the stone, and stamp spray impacts separately. Let water collect in hollows and drain down steep faces. Start with 1–3 s for exposed film and 10–30 s for porous darkening. These are tuning values. Keep the dry rock texture visible through the wet layer, reduce diffuse response where saturated, and add a low-roughness dielectric coat on smooth flooded facets. Preserve broken highlights on porous grains. Avoid a uniform cutoff at mean sea level. Compare the same face before surge, during coverage and after retreat. [Jensen, Legakis and Dorsey, Rendering of Wet Materials](https://graphics.stanford.edu/~henrik/papers/egwr99/)

## Device checks

Start with a 256 px caustic map and half-width and half-height reflection capture. Reduce reflection to one-third dimensions on phones, keeping aspect ratio. A half-linear target has one-quarter the pixels. Render the opaque pass once and reuse its depth. Limit reflected geometry to visible shoreline and nearby stones. Reuse targets, cap drawing-buffer resolution, and check half-float renderability on each device. Use a bounded linear fallback if HDR is unavailable. Measure sustained frame times on a phone, tablet and desktop, including an orbit through the brightest glints and a burst of spray. Lower capture cost first when sustained frame time exceeds 33.3 ms on mobile or 16.7 ms on desktop. [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

## X coverage

Public indexed X searches covered water shader refraction, WebGL and WebGPU caustics, planar reflections, Three.js water, wet stone shaders and ocean rendering, including date-filtered searches from 2024 onward. Results consisted of unrelated trends, profile indexes and empty searches. No individual technical post could be verified from those results. The recommendations above draw on the cited primary publications and implementations.
