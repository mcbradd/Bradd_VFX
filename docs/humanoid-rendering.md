# Realistic human heads in interactive films

The project note on real-time scene realism covers general lighting, material variation and subsurface scattering. The Salt Circuit pilot notes in the Pages repository give the shot-specific camera and fitting history. The guidance below applies to portrait reconstruction and inspection in a real-time player. Treat the proposed checks as production tests. The linked research establishes the underlying techniques.

See [Human performance](human-performance.md) for the modeling sequence, bind-pose tests, skinning, blink and gaze controls, material proofs and current research. The [project inventory](character-projects.md) lists tools by intended use.

## 1. Establish scale and identity

Start with a neutral head in consistent physical units. Preserve a copy before fitting the helmet. Use the pupil centers, inner and outer eye corners, brow ridge, nasal bridge and tip, nostrils, mouth corners, chin and jaw as separate landmarks. Fit their projected positions at the authored focal length, then inspect the silhouette from the front, three-quarter view and both profiles. Use the same scale for the eyeballs, adhesive seals, head padding and diffusion radius.

A single camera view leaves the far side and depth ambiguous. Hold the lens fixed while adjusting anatomy. Check the cheek projection, nasal profile, upper lip and chin from a second angle before accepting the shape. A plausible reconstruction of an occluded feature is an artistic choice. Record it as such.

The [FLAME model](https://flame.is.tue.mpg.de/) separates identity, expression and articulated pose. Apply this separation even with a hand-authored or reconstructed head. Keep the skull and helmet rigid, rotate the jaw around its hinge, and animate the eyelids on their own controls. Reserve enough edge loops for the lid margins and lip closure. Test neutral, blink, gaze and jaw movements independently before combining them.

[Disney Research's facial performance capture](https://studios.disneyresearch.com/2015/07/27/real-time-high-fidelity-facial-performance-capture/) combines global facial motion with local shape changes. Use the same hierarchy for detailing. Resolve the skull and soft-tissue volumes first. Add folds that follow expression, then use filtered normals for pores. A wrinkle that stays equally deep through a blink and a relaxed gaze will read as a permanent groove.

## 2. Build the eye as an optical assembly

[Disney Research's eye reconstruction](https://studios.disneyresearch.com/2014/11/19/high-quality-capture-of-eyes/) treats the sclera, cornea and iris as related surfaces with distinct optical behavior. Its [parametric eye model](https://studios.disneyresearch.com/wp-content/uploads/2019/03/Lightweight-Eye-Capture-Using-a-Parametric-Model.pdf) provides a practical reference for fitting an individual eye.

1. Fit each globe under the orbital rim. Model the corneal bulge and place the iris behind it. Keep the pupil centered on the iris. Preserve a softly varying sclera with darker edges under the lids.
2. Place a narrow wet line along the lower lid. Let the upper lid wrap around the globe and meet the lower margin at closure. Inspect the inner and outer corners during the blink. Keep the lash roots attached to the lid and out of the cornea.
3. Aim both eyes at a shared point in space. Check convergence at near and far targets. Let the upper lid follow vertical gaze subtly. Inspect each eye from the side for exposed gaps or protrusion.
4. Evaluate the corneal highlight from the view direction, light direction and surface normal. A bright dot added to the iris color will travel with the pupil. Hold gaze fixed and rotate the key. Then hold the light fixed and move the gaze. The glint should follow the reflected source and disappear when the lid covers it.
5. Render without the helmet visor, then restore it. Keep the two reflective surfaces distinct. Check that the visor does not obscure the eye line throughout the shot. At steep angles, inspect refraction and the alignment of the opening, visor rim and seal.

The [Three.js physical material](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) exposes transmission, index of refraction, roughness and dielectric specular controls. Test the actual renderer with overlapping clear surfaces. If the transmission pass cannot show both layers reliably, use an opaque eye with a separate corneal specular response and a thin reflective visor. Check the result at grazing angles.

## 3. Separate color, surface relief and light

[USC's Digital Emily project](https://vgl.ict.usc.edu/Research/DigitalEmily/) and [Light Stage research](https://vgl.ict.usc.edu/LightStages/SIGGRAPHAsia-2012-Debevec-LightStages.pdf) describe acquisition of complementary facial reflectance and shape information. For a reconstructed portrait, inspect the color map under flat light. Remove baked highlights and directional shadows where possible. A light patch that stays on the cheek as the key moves gives away the capture lighting.

Use an sRGB base-color texture. Keep normals, roughness, metalness and occlusion in data space. Verify texture channel packing and the renderer's output transform with a known gray patch. The [Three.js color documentation](https://threejs.org/docs/pages/Color.html) describes the linear working space. The [texture documentation](https://threejs.org/docs/pages/Texture.html) covers texture color-space assignment.

For exposed skin, start with dielectric behavior and zero metalness. Vary roughness across the nose, cheeks, forehead, lips and eyelids. Preserve broad highlights and fine surface breakup. Keep pores subtle enough to survive a normal viewing distance. Inspect filtered texture levels for crawling and unexpected bright seams. A microfacet model changes the highlight with roughness, view and illumination. [Physically Based Rendering, roughness and microfacets](https://www.pbr-book.org/4ed/Reflection_Models/Roughness_Using_Microfacet_Theory)

## 4. Approximate skin scattering within the frame budget

[NVIDIA's Efficient Rendering of Human Skin](https://research.nvidia.com/publication/2007-06_efficient-rendering-human-skin) and [GPU Gems 3, chapter 14](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-14-advanced-techniques-realistic-real-time-skin) describe skin diffusion profiles, texture-space processing and a separate specular response. The chapter supplies a starting profile expressed as weighted Gaussians.

- Compute diffuse irradiance in linear space. Apply a physically scaled diffusion profile and retain a sharper surface reflection. Avoid blurring the finished picture.
- For a UV-space implementation, account for texel stretch and pad chart boundaries. For a screen-space approximation, scale the radius with camera distance and focal length. Reject samples across depth breaks and material boundaries. Keep eyelashes, eyes, teeth, hair, helmet and glass outside the diffusion mask.
- Compare three versions under the same key and exposure. Use a diffuse baseline, a scattering pass and the combined result. Inspect the nose, cheek, ear and lip edges. Reduce the radius if the nose loses its shape or the cheek bleeds into the visor.
- If the runtime budget permits only a local approximation, soften the diffuse terminator using a skin mask and curvature. Label this approximation in the shot notes. Measure GPU time at native resolution and check that the effect stays stable as the camera moves.

## 5. Verify the portrait in the actual player

Use the reference's presentation frame numbers, native dimensions and color conversion. Save the camera, lighting, pass, intensity and build revision with each capture. For Salt Circuit the pilot occupies frames 66–137. The original comparison method and eye bounds are in the Pages repository under `docs/salt-portrait.md`.

| Test | Inspect | Failure to investigate |
| --- | --- | --- |
| Neutral face and clay pass | Brow, cheek, nose, jaw and shoulder silhouette | A reference fit that collapses in profile |
| Front and three-quarter orbit | Gaze and the far eye's visibility | Divergent gaze, iris sliding or eyelid gaps |
| Highest and lowest orbit | Helmet opening, chin guard, neck, shoulder edges and pack | Exposed cut plane, floating strap or intersecting seal |
| Rotating key with a fixed pose | Cornea, skin and visor highlights | A highlight locked to the pupil or baked into the face |
| Blink in forward and reverse seek | Upper-lid path, lash line and eye coverage | Open sliver, crossing lid or different pose after seeking |
| Playback at authored speed | Head motion, eye line, pore stability and scarf contact | Jitter, texture crawl or a visible jump at the cut |

Record whole-frame RGB mean absolute error and separate errors for the eyes, face, helmet and shoulder. Divide absolute channel differences by 255 and report the percentage. Use fixed source-defined regions for comparable runs. Add landmark offsets in pixels for the eye corners, nose and mouth. Save the worst frame for each region. A full-frame score can hide a small, prominent error, particularly when the sky fills most of the image.

Test direct seek, reverse seek, orbit and reset on the same frame. Check whether the directed render returns to its original pixels after inspection. Finally, view the release build at playback speed. Record the device and browser, and distinguish paused capture results from continuous motion observations.
