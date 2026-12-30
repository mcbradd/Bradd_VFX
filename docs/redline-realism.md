# Redline realism review for WebGL 2

[Interactive shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=redline) · [Water motion](redline-webgl-rain.md)

The following decisions correspond to the 14 recommendations in *How to Get More Realism from Generated Real-Time Scenes*. Scene distances are in metres. The camera can orbit and seek, so material detail is anchored to the mesh or the world.

## Lighting and shadows

1. **Dynamic indirect light.** The apronBounce function in redline-car.js estimates one diffuse return from the wet road. It samples pavement variation, bay distance, headlamp power and brake spill under the moving chassis. The existing planar reflection carries the car back into the road. Other geometry does not participate in a general global illumination solve.
2. **HDR environment.** Run `python tools/bake-night.py path/to/night.exr` with the Blender 5.2 studio environment, NumPy and OpenCV. The bake masks the panorama below the local skyline to keep its lamps from shining through the garage. It integrates six solid-angle-weighted GGX reflection slices and one cosine diffuse slice at 64 × 32 each. The shared linear RGBA16F atlas uses world-space directions in both camera passes. Local strip lights, traffic, precipitation and projected road reflections supplement the sky.
3. **Photometry.** The service fixtures sample [BEGA 50975.6K3 data](https://github.com/mrdoob/three.js/blob/dev/examples/ies/007cfb11e343e2f42e3b476be4ab684e.ies) every five degrees with interpolation and inverse-square attenuation. The IES source is preliminary and has no test identifier. Only the beam shape is used. Neither absolute exposure nor the fictional fixtures are laboratory calibrated.
4. **Contact and occlusion.** Retain steered tire patches and the undertray shadow. Four opposing depth pairs estimate local occlusion inside body recesses. Apply it before smoke and spray. Applying depth darkening to the final composite exposed outlines through the plume at frame 180.

## Materials

5. **Roughness.** Small irregularities and lower-body grime broaden strip highlights and soften environment reflections. Water beads change the surface normal and roughness together.
6. **Color and normals.** There are no sampled albedo or tangent normal maps on this car. Shader pigments and HDR lighting use linear inputs. Packed object normals have lengths of 0.999977 to 1.000025 before normalization. Water perturbs their tangent plane directly. A green-channel flip would be inappropriate. The shared mirror uses the inverse display curve before lighting the road.
7. **Contact decals.** World-space procedural masks add a waterline, vertical stains, joint shadow and wheel spray residue. They require no extra decal textures.
8. **Subsurface scattering.** No character, leaf, wax or comparable translucent organic surface is present. Smoked glass uses surface reflection and the mist uses separate scattering. No skin-style diffusion was added.

## Geometry

9. **Bevels.** An analytic curb at the garage base joins a 115 mm face and a 140 mm ledge with a 12 mm radius. Its changing normal reflects the same rail as the paint. The car mesh is unchanged.
10. **Scale.** Measured the indexed Rosso mesh at 4.7918 m long, 2.236 m wide and 1.2331 m high. Wheelbase is 2.67 m and tire radius 0.4 m. These are model dimensions for a fictional prototype.
11. **Grounded detail.** Sparse 6 to 21 mm radius stones sit partially embedded along the drainage joint. Ray intersections and contact darkening provide relief outside the driving line. Fade small detail at distance.

## Camera and atmosphere

12. **Tone mapping.** Retain the existing ACES-style fitted curve and paired inverse for the 8-bit mirror. This is a curve approximation, not a full ACES color management pipeline.
13. **Localized haze.** Integrate exponential density with a 1.34 m height scale along background rays. Limit the path to 48 m and avoid a second fog contribution in the mirror.
14. **Lens response.** Keep existing highlight bloom. Use the car depth mask for slight background softening, protect silhouette edges and add restrained corner falloff and fine grain. This two-layer focus treatment does not simulate a physical aperture.

## Checks

Compare opening frame 0, headlight frame 46 and drift frame 180. Orbit above the flank and seek backward. Inspect the rear diffuser through the spray. Run studies/tests/redline-construction.cjs against the gallery to check paint highlights, rain response, tire visibility and sampled split pixels. Run studies/tests/redline-exposure.mjs for shutter budgets. The static fallback images and startup film are separate from the live WebGL rendering.

## Wet-coat revision and reproduction

The revised shader uses a GGX lobe with Smith masking and a Schlick approximation for the service lighting. The body layer adds low-frequency stamping variation and a finer orange-peel gradient. A screen footprint damps high-frequency flake, weave and molded-rubber detail. In buffer widths below 900 pixels and in mirror draws, the cheaper path skips the moving film gradient, fine stamping noise, secondary panel lookup and explicit service lobes. The existing frame pacer controls actual resolution.

The water-air interface uses 1.333 for the index of refraction. The surface normal combines a pinned droplet slope with the body-space gradient of the two time-shifted runoff fields. A second ray refracts into water, reflects at the panel, and exits through the cap. The transmitted lookup uses a local environment approximation. The canopy has an opaque black backing and reflects the environment through the exterior water film. Bloom uses the same water index to shift the visible veins under a dew cap.

To refresh a served checkout run the following from the Pages root. The preview script overwrites the landing poster, both silent 360-frame loops and responsive fallback images. Pass `--still` to leave the clips intact.

    python tools/render-redline.py http://127.0.0.1:8247
    python tools/render-scene-loops.py
    python tools/pack-gallery.py
    python tools/pack-gallery.py --check

Review the real draw at frames 46, 136 and 265, plus the homepage handoff. Compare dry and wet surfaces at fixed time. The construction test checks paint and calibration. The fidelity test below isolates each finish before mist, rain streaks and the lens pass.

The direct link initially loaded an 1800 px image at a 396 CSS pixel camera width on the tested mobile configuration. The 864 px intermediate poster and route-specific preload reduced measured largest contentful paint from 4.8 s to 1.2 s in two subsequent Lighthouse runs on the public link. These are lab observations on one connection. Test the direct shot and homepage independently. A startup score cannot establish sustained playback speed or human perception.

## Split-spoke wheels and brakes

Run `python tools/build-wheels.py` with NumPy and the original mesh commit available to rebuild both streams and the verification digest. The builder preserves the tire and chassis, generating the five forked arms, stepped barrel, vented rotor, fixed bridge and opposed pads in millimeters. Drill recesses use a filtered shader pattern. The [Ford GT wheel photograph](https://autopapo.com.br/curta/ford-gt-venda-6km/) informed the rim proportions.

Per-wheel opposing torque drives pad closure. The 240 Hz motion table accumulates braking power with speed-dependent cooling. Heat is a normalized visual cue, not a temperature measurement. Effects shows clamp load in yellow and stored heat in orange. The post pass excludes the fixed jaws from wheel spin using a local depth and arc mask. Run the motion, clearance, exposure and construction tests after a rebuild, then refresh the preview media and gallery as above.

## Powder coat and brake materials

The wheel finish uses a rough dielectric over black pigment, with tighter wet reflections. The hex fasteners use conductor reflectance. The carbon-ceramic friction face has a polished annulus, grain and filtered scoring. The caliper uses a smoother dielectric over yellow pigment. Barrel aperture, fender coverage and soft projected fork shadows approximate visibility without ray tracing. The exposed discs and the backing hardware share that occlusion. Thermal emission in Final only appears toward the top of the visual heat range.

Track residue uses fixed coordinates on the body and on each rotating wheel. The wheel openings, leading surfaces, seams and undertray determine where grime collects. Mineral deposits roughen reflections and disturb the surface normal. Grease retains a sharper reflection. Rain locally thins the dirt over paint and graphics. The spatters and scuffs represent wear already on the car at the start of the shot, so they repeat across loops without a simulation history. Oil films, broken lane markings, cracks and wall runoff use stationary world coordinates.

The fictional Voltara No. 27 livery uses a mipmapped coverage atlas projected in vehicle coordinates. The shield and model badges use metal reflectance and enamel with relief from the mask gradient. The ivory roundels, pinstripes and sponsor graphics use a rougher satin surface that retains a broad highlight when wet. The construction test compares both flanks with the atlas enabled and disabled.

The night lighting functions in `redline-light.js` evaluate the environment BRDF, diffuse irradiance and direct GGX response. The sky also contributes to the street, wet apron, markings, spray and rain. Additive source glow, optical effects and diagnostic modes remain separate from material lighting. The construction test compares the same camera and exposure with the sky probe present and blacked out, checking the response of the car paint, glass, tires, calipers, rims and discs.

## Mud and tire contact

Two runoff channels leave a thin layer of silt across the wet apron. The instanced geometry in `studies/redline-mud.js` follows the same channels. Seven cross sections form each streak, with irregular shoulders and a broken crest below 9 mm. The ridges write depth before the car and airborne effects. The old circular ruts are part of the pavement.

Each of the four wheels sweeps a rounded contact patch along the axle path at 240 Hz. The two front wheels use their individual steering angles. A 1024 × 1024 single-channel texture stores the highest pressure at each point on a 14 m square. The road shader uses it to expose the reflective asphalt. The mud layer lowers the vertices and cuts away the remaining triangles and contact shadows inside each track. This approximates removal at the tread without simulating where the displaced soil lands.

Forward playback adds only the new contacts. Pausing and orbiting preserve the surface. Seeking back or restarting rebuilds it from the opening to the requested time. The tracks last until the shot restarts, independently of the fading rubber marks. Both sides of Split and every shutter sample use the same tire history.

Run `node studies/tests/redline-mud.cjs` with `SITE` set to the served `studies/` URL. It checks the four tire paths, untouched ground, reverse seeks, reset, Clay and Mesh coverage, and the Split boundary. An isolated draw measures the height and screen displacement of the same vertices. Compare frames 0 and 360 from a low orbit for a clear view of the exposed pavement. Refresh the landing preview with `tools/render-redline.py` and the scene picker with `python tools/render-scene-loops.py`. The opening of the preview matches the 1.5 s offset in `home.js`.

## Traffic and camera

Motorway cars, lamp reflections and guardrail illumination share a 210 m repeat at 14 m/s. The only traffic lane runs between the outer guardrail and the solid line at lateral station −9.34 m. A 40 cm concrete divider separates the lane from the apron. Cars pass the camera before wrapping.

The elevated train uses perpendicular ray intersections for the carriage sides and ends. The trailing end has red marker lights and a central exit door. Check the passing traffic around 6.2 and 9.7 seconds and the rear of the train around 11.25 seconds.

The force solver retains the original tire angles. For display and shutter sampling, each wheel's angular travel scales to the nearest complete revolution over 15 seconds. This keeps the parked frames still and the asymmetric wheel details aligned across the cut. Run `node studies/tests/redline-motion.mjs` to check both ends of the loop.

The final lens pass uses the car depth mask to keep bodywork out of the out-of-focus background. It intersects camera rays with the pavement in axle coordinates to keep nearby tire marks sharp during the drift. The blur radius grows with distance from the footprint and the focal plane. Bright sources are isolated before downsampling and spread along two unequal diagonal axes. These optics apply to the finished image and its side of Split. The shutter solve and diagnostic passes stay separate.

## Redline rendering audit

The water shader in `9135546` treated paint and glass. Later wheel and aero revisions added finishes with separate roughness rules. Several carbon panels still fell back to the default material. LED emission replaced the surface lighting, and the decal and dirt passes could obscure the water above them. The night probe added in `5625012` was still bound. The diffuse and specular convolutions now light the exposed finishes, with ground bounce below the probe's dark horizon. The coat lies above the graphics. Steering, wheel rotation, fender shelter and brake heat affect water on the running gear. The apron stays damp at zero runoff. Rain changes the material response of the road, raised mud and trackside geometry.

The lens mask from `f47b520` protects the car and its contact patch. Revision `793d836` closed the aperture at an orbit offset of 1/6 radian. The new orbit response eases to 52% aperture, retaining background separation. Bright colored sources contribute to the two oblique streaks and the horizontal lens reflection. The directed camera uses absolute shot time, slip and proximity to drive vibration. Reduced motion keeps the fitted camera. Clay and Mesh remain inspection views. Effects shows water and brake activity, while Final and the lit side of Split use the lens resolve.

The compact path uses one scene draw, a shorter reprojected shutter and fewer disc and streak samples. Narrow screens keep moving runoff. Serial drivers wait for a GPU fence before querying program status, leaving time for the player to process input. Float render targets allow the road and street shaders to compile separately. The homepage chooses one 24 fps clip for the preview and recovery. The 1152 × 576 version is for large fine-pointer displays on unconstrained connections. Other layouts use 768 × 384.

Set `SITE` to the served `studies/` URL. Run the following checks in addition to construction, clearance, lighting and mud checks.

    node studies/tests/redline-fidelity.cjs
    node studies/tests/redline-motion.mjs
    node studies/tests/redline-exposure.mjs
    node studies/tests/redline-startup.cjs
    node studies/tests/redline-playback.cjs

The fidelity check reads the same subpixel sample before and after the opaque car draw. It changes runoff alone, replaces the night probe with black, then disables each lens contribution independently. It checks portrait and landscape touch layouts as well as desktop. The startup test compares four frames across parallel, serial tiled and serial full-frame rendering. For local playback checks serve the portfolio at `/Bradd_VFX/` so the shared navigation and header styles load.
