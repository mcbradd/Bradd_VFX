# Pressure • BoilerBoom shot specification

[Play the study](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=smoke) · [Watch the silent capture](../studies/lab/smoke.mp4) · [Inspect the rig](../studies/lab/boiler.js) · [Inspect the shaders](../studies/lab/boiler-fx.js)

![Rendered relief jets and firebox](../studies/lab/smoke-stage.webp)

## Reading the reference

The supplied BoilerBoom clip contains 361 progressive frames at 24 fps, 1888 × 1072, BT.709, and stereo AAC at 32 kHz. The final frame begins at 15.000 s. Use frame zero as the origin and loop at 361/24. Review samples every half second, then every eighth second during the final two seconds. Timing below is approximate. The reference remains private. No frames, textures or audio from it are distributed.

| Source time | Visible cue | Direction for the realtime take |
|---|---|---|
| 0–1.5 s | Three ivory gauges recede into the room. The left one dominates. Needles swing clockwise and the warning region becomes conspicuous. | Keep printed limits stationary. Give each needle a separate pivot, delay its rise by 0.31 s per gauge and add small vibration. |
| 1.5–3.5 s | A white stream enters from the right. A warm reflection runs along the gauge rims. | Move right and back past the brass manifold. Uncover the lateral outlet before the firebox dominates. |
| 3.5–6 s | Open furnace appears under the pale stream. Short orange puffs travel almost horizontally. | Delay the darker exhaust until the grate is readable. Light the inside of the open hatch and let the initial momentum carry the smoke forward. |
| 6–8 s | Low three-quarter view exposes bands around a long shell, upper vents and ceiling pipework. | Keep the two white axes separate, then cut their supply. Hold the red wheel as a scale reference. |
| 8–10.5 s | The horizontal jet dwindles. Dark smoke curls upward and pools overhead. | Let soot outlive the pressure discharge. The realtime take dissipates it sooner to keep the machinery legible while orbiting. |
| 10.5–13.8 s | A narrow orange seam appears along the side. The far wall warms. Gauge bank remains at left. | Extend the fissure from the middle out. Lower the viewpoint, hold the horizon slightly canted and reserve headroom for the flash. |
| 13.8–14.2 s | A very fast room-wide flash, multiple bright lobes, dark airborne fragments. | Trigger at 13.83 s, approximately frame 332. Separate the shell strips, lift the vessel and perturb the camera. |
| 14.2–15.04 s | Cooler outer clouds occlude the bright center. Large debris passes close to the lens. | Decay the light faster than the cloud. Preserve dark silhouettes against the warm interior. Hard cut back to the gauges. |

The audio envelope rises from roughly −29 dBFS RMS in the opening half-second to −13 dBFS in the last second, with earlier peaks around 4 and 7.5 s. These are mono downmix measurements. Use them as timing checks only. The lab follows its silent preview convention.

## Camera and optics

A single moving perspective camera explains the changing overlap of the gauges and boiler. Lens metadata and absolute scale are unavailable. These are working choices derived from framing. Use metres, +Y up and +Z out of the boiler face. Keep near and far at 0.05 and 120 m in both camera and depth reconstruction. At the source aspect, a 36 mm wide gate gives a 20.44 mm image height. With vertical angle θ, focal length is 20.44 / (2 tan(θ/2)). The opening 35° corresponds to about 32 mm and the final 41° to 27 mm. [Three.js perspective camera](https://threejs.org/docs/pages/PerspectiveCamera.html)

| Channel | Start | End | Easing interval |
|---|---|---|---|
| Camera position | (−1.15, 1.73, 5.63) | (5.54, 0.97, 8.73) | Initial pull 1–4.6 s, then lower and track 3–13.74 s |
| Aim | (−1.81, 1.67, 4.56) | (0.07, 1.83, 0.68) | 1.15–6.35 s with a 0.25 m lateral arc, then a 0.14 m rise |
| Roll | 0° | −1.89° | Wide move plus a 1.26° decaying impulse at rupture |
| Focus | Manifold | Vessel | Camera-to-aim distance after orbit and zoom |

Use cubic smoothstep for each channel. Apply user orbit around the animated aim after evaluating the path. Adapt the field of view below 1.65 aspect to preserve context. The lab frame follows the available panel, so edge cropping varies. The preview is captured in the lab panel.

Approximate defocus by sampling a 12-point spiral with radius min(6, 9 × abs(1/z − 1/focus)) pixels. This is a perceptual focus cue. A physical aperture cannot be recovered from the clip. Thin silhouettes may bleed. For a higher-cost pass, separate foreground and background circles of confusion and use an occlusion-aware gather. For offline comparisons only, target a 180° shutter by integrating subframes across 1/48 s. The interactive version has no shutter accumulation. [Depth of field techniques](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-23-depth-field-survey-techniques)

## Construction and surface response

Build in layers so the clay pass explains the machine. Start with a 2.64 m diameter, 4.02 m long rolled vessel on two cradles. Place five bands and a 40-fastener front flange. Separate the brass seal, blackened recess, grate, hinge pins, open door, handle, steam headers, inspection wheels, flue and relief tubes. Model both sides of the tube wall. The last annulus has a 94 mm inner radius. Inspect along the bore with Firebox selected. Keep the interior recessed and dark.

The gauge bank has a transverse header, turned fittings, glass, separate hands and a canvas dial with 100 tick intervals. The dial lettering, warning sector and face wear share one texture. Use rough concrete, reinforced panels, a drain, overhead mains, lighter copper service tubes and hanging lamps to establish depth. Keep lamps clear of the reflective mains.

Use the Local Atelier enamel recipe and retain the three maps in assets/boiler-*.webp. Tint the enamel down to a dark oxidized finish. Decode the base color as sRGB. Sample tangent normals and packed roughness in linear space. Use the green channel for roughness and a scalar metalness of 0.46 for the worn shell. Set machined trim to 0.90 metalness and 0.29 roughness, brass to 0.83 and 0.42. Rough surfaces scatter highlights while the gauge rims keep a tight reflection. [Material model](https://threejs.org/docs/pages/MeshStandardMaterial.html) · [Asset credits](../studies/lab/credits.md)

## Lighting and compositing order

1. Rotate the foundry HDR by 1.2 radians and use 0.24 environment intensity. Add cool hemisphere fill at 0.55 and a directional key from (3, 7, −3) at 2.35 with a 1536² PCF shadow. Use squared exponential fog at 0.061. These are renderer settings, not measured photometry.
2. Place warm practical lights at the wall bays and one raking light near the instruments. Drive the grate emission and its 6 m point light with the same two-frequency fluctuation. Raise a second light near the seam, peak at 430 scene units and decay with exp(−1.93 × age). Avoid automatic exposure that neutralizes the flash.
3. Render opaque geometry, debris and glass to a linear target with readable depth. Use half float where available. The unsigned-byte fallback clips highlights and reduces glow. Sample short depth differences for contact shading. This small screen-space approximation misses offscreen occluders. [Ambient occlusion background](https://developer.nvidia.com/rendering-technologies/horizon-based-ambient-occlusion-plus)
4. Render the cloud instances into a transparent buffer. Compare linear view depth to the opaque sample and soften intersections across the parcel radius. Mix with premultiplied coverage. Keep the cloud target clear alpha at zero. [Off-screen particles and depth intersections](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles)
5. Gather defocus and warm highlight spill from opaque color mip levels 4 and 5. Composite the cloud buffer over it, apply mild edge falloff, ACES filmic tone mapping and output conversion once. [Real-time glow](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-21-real-time-glow)

## Moving media and shell failure

Bake eight 192 × 192 parcels from 72 slices each using seed 152. Perturb a radial density envelope with five spatial frequencies of interpolated random values. Integrate vertical attenuation and view transmittance separately. Store thickness in red and weighted top light in green. The bake is repeatable with [pressure-media.py](../tools/pressure-media.py) and uses NumPy, SciPy and Pillow. Pass the Atelier enamel directory to also rebuild the three 1024² maps. [Optical integration](https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-39-volume-rendering-techniques)

Sort world-space centers back to front. Evaluate opacity as 1 − exp(−thickness × density), then attenuate at intersections and near the camera. Evaluate every age from absolute time. Stable seeds and tile IDs must survive seeks and zero-opacity intervals.

* **Condensate.** Emit 95 parcels per outlet. The front source sits at (−0.37, 2.27, 2.76), the crown at (0, 3.42, 0.73). The axes are +Z and +Y. Leave 20 mm of clearance. Widen over 3.55 m and fade quadratically. The white signal represents suspended droplets. Keep it cool even above the orange grate.
* **Exhaust.** Emit 86 slower parcels. Begin with forward momentum proportional to the square root of normalized age. Increase rise quadratically. Let the orange component decay as exp(−6u). Vary the reach so puffs separate. Retain dark smoke after 9.5 s.
* **Flame.** Layer 50 short-lived emissive parcels over the bright grate. Contract the core with height and shift from yellow toward red. Disable the warm source and the exhaust together in Steam.
* **Failure.** Expand 172 delayed parcels into two lobes with 1 − exp(−4t). Give each an independent cooling rate. Rotate two skin strips away from the seam. Use 56 seeded, spinning solid fragments with vertical displacement vy × t − 4.905 × t² and a floor clamp. No fracture solver, secondary impacts or pressure simulation are implied.

The fixed lighting baked into each camera-facing parcel limits extreme reverse views. For continuous ceiling accumulation, a follow-up would advect a low-resolution density grid in the top metre of the room, store checkpoints for reverse seeking and integrate against the opaque depth. Profile that pass separately before enabling it.

## Performance and verification

Target a 16.7 ms desktop frame and 33.3 ms on mobile. Treat both as budgets. Start with at most 780,000 shaded pixels, cap pixel ratio at 1.7 and lower the linear scale after sustained frames over 39 ms. Recover gradually after 200 fast frames. Batch repeated bolts and collars by geometry and material. Keep needles and flying plates out of static batches. Draw the parcels in one instanced submission. The two color targets plus depth require roughly 18 MB at the cap with half floats and opaque mipmaps, excluding the canvas, textures and shadow. [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html)

Run [the lab checks](effects-lab.md) and capture the entire loop with render-lab.py using the smoke ID. Compare the pre-rendered and interactive states at 0, 2.45, 4.45, 6.50, 11.80, 14.05 and 14.80 seconds. At 6.50 the narrow white jet should have a traceable source separate from the orange grate. At 11.80 the seam should be visible through the haze. Step backward across 13.83 to confirm complete recovery. Check all five passes, split drag, intensity, camera reset and reduced motion. A desktop browser with a mobile viewport verifies layout and controls only. Record hardware and frame times before claiming mobile throughput.
