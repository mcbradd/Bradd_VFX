# Character surfacing and real-time delivery

[Modeling and movement](human-performance.md) · [Post index](character-posts.md) · [Portrait measurements](salt-portrait.md)

Use a moving, fitted assembly for the first material test. Pair one hard edge with one flexible surface. Include a seam, a joint at full bend, a grazing highlight and a distant view. This exposes the costs of geometry, shading and texture sampling before a full-body bake.

## Choose what carries each detail

| Question | Where the detail belongs | Failure to look for |
|---|---|---|
| Does it change the outline, separate in profile, occlude a neighbor or catch a cast shadow? | Physical geometry with the correct thickness, bevel, overlap and moving frame | A painted lip vanishes at grazing angles |
| Does it form or disappear as the pose changes? | Deforming rows and a pose correction for the main fold. Add a driven wrinkle normal only if supported. | A crease stays carved into a straight arm |
| Is the relief small and attached to a surface? | Sculpt and bake stitching, shallow embossing, fine creases and wear into that part's tangent space | Stitching bends across a gap, or dents turn into bumps |
| Is it finer than a pixel at distance? | Filtered weave, pores or roughness variation. Fade or prefilter detail through mips. | Sparkle, crawling, or broadening highlights during a slow pan |

[Mechanical profiles](https://x.com/N1n3VASthR33H/status/2137566948993212591) · [Sculpt diagnostics](https://x.com/06wj/status/2135712263835357438) · [Fiber scale](https://x.com/i/status/2138217979875864989)

## Bake one matched part at a time

1. Keep the editable cage, detailed sculpt, triangulated delivery copy and projection cage under one part ID. Derive the high and low shapes from the same fitted forms. A dense generated surface can guide a sculpt. Inspect winding, fused layers and invented recesses before transferring any detail.
2. Size UV islands by the closest projected area. Give unique markings, wear and asymmetric hand surfaces unique coverage. Separate hard shading breaks in UV space. Preserve smooth normals across ordinary texture splits. Inspect a checker on the moving elbow and the back of the hand. Test border padding at the smallest used mip.
3. Freeze the delivery triangulation, vertex normals, UV orientation and tangent convention before baking. Preserve tangent handedness across mirrored islands. Match the destination shader, including its bitangent sign. Keep the editable source intact. [Blender glTF export](https://docs.blender.org/manual/en/5.3/addons/scene_gltf2.html)
4. Isolate the matching high mesh. Adjust the [projection cage](https://docs.blender.org/manual/en/latest/render/cycles/baking.html) locally so rays reach the intended surface without passing through nearby folds. Check a hit-ID view, misses and projection distance at fingers, cuff returns, undercuts and thin lips. Correct wrong hits even where coverage reads 100%. Bake only self-occlusion that remains plausible in motion. Supply changing contact shadows in the scene.
5. Inspect base color, tangent normals, roughness, metalness and occlusion individually before packing. Use sRGB for color and linear data for the other channels. For a shared ORM texture read red as occlusion, green as roughness and blue as metalness. Verify the authored values with known swatches after decoding in the actual shader. Check the [glTF material and texture conventions](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#materials).
6. Move a white key over the high and low versions from both sides at identical exposure, then rotate only the camera. Compare native crops at rest and bent. Fix shadowing painted into color, mirrored normal seams, sliding detail and baked-in reflections before adding shot lighting. Recheck the compressed export at the same frames.

[Relighting recovered color](https://x.com/k8ark/status/2136258466981560613) · [WebGL lighting study](https://x.com/williamzxng/status/2136133430761214103) · [Coating and substrate](https://x.com/i/status/2137603773811904673)

## Match the material to the construction

**Suit.** Give woven cloth, elastomer seals, painted armor, exposed metal and the visor explicit material regions. Keep intact paint dielectric, reveal metal only at worn-through areas and control the reflected lobe with roughness. Inspect a chipped edge beside intact paint. Follow the cut of each panel with the weave. Add ash where the action deposits it. Check that it stays attached after motion.

**Helmet.** Use separate shell, rim, gasket, lens and liner. Check silhouette and aperture from below and behind. Move the environment against a held pose and watch the highlight follow the curvature. A smoked opaque lens needs a coherent reflection and thickness at its seat. For a visible face, compare the face with the visor off and on. Verify the combination of eye and visor highlights at a grazing angle.

**Visible faces.** Fit skull, jaw hinge and orbital depth before fitting the helmet. Keep the globe, corneal surface, lid margin, tear line, teeth and lips separately inspectable. Route concentric loops around lids and mouth through their closing arcs. Aim both eyes at one point. Test a blink across gaze changes, lip seal, smile and jaw opening in profile. Follow each expression through export. Keep the glint light-dependent. [Eye reconstruction](https://studios.disneyresearch.com/2014/11/19/high-quality-capture-of-eyes/) · [Moving eye and skin study](https://x.com/BK_7195/status/2136830435145752696)

For skin, test a small patch with pigment, surface relief and oiliness varied independently. Keep the specular response sharp while testing diffuse scattering at physical scale. Mask diffusion at eye, lip, hair and equipment boundaries. Inspect shadow edges, both sides of the nose and temporal stability at the target distance. Reduce or remove the scattering pass if its improvement disappears at that distance. [Skin patch study](https://x.com/handsomehuang01/status/2136930727887585737) · [Relighting across frames](https://x.com/_vztu/status/2135835354079129958)

## Spend the frame budget where it shows

* **Count the delivered asset.** Record transferred bytes, decode and upload time, vertices after UV and normal splits, triangles, draw calls per pass, joint count, active morphs and texture residency including mipmaps. Three 2048² RGBA8 maps with a full mip chain occupy about 64 MiB before driver overhead. JPEG transfer size cannot estimate that allocation.
* **Separate authoring from batching.** Preserve the part-to-index mapping. Batch only compatible materials, skeletons and passes. Reject a missing primitive, unbound material or lost correction. Compare source and player normals under the same light before changing exposure.
* **Reduce one variable per trial.** First remove hidden surfaces proven invisible throughout the motion. Then reduce small bevels and distant geometry, filter expensive maps or try supported GPU compression. Protect contact contours, fold rows, sockets and visor curvature. Recheck the worst pose and silhouette at equal resolution. Switch levels by projected size with hysteresis and test both directions.
* **Time the whole shot.** Measure the difference with and without the actor at a fixed camera, then test the full scene on each device class. Report CPU and GPU times where measurable, median and p95 frame intervals, missed exposures, first-load stalls and memory. Separate cold start, continuous play, orbit, seeking and diagnostic wire mode. Distinguish real hardware from resized desktop windows.

Keep the same timestamps, lighting, seed and image transform for the source, uncompressed export and shipped version. Review the worst local error alongside the overall frame. If a reduction damages the silhouette or contact, restore that region first. [Matched passes](https://x.com/hol_0x_/status/2134258684486156424) · [Inspect the delivered mesh](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/field-craft.md#post-24) · [Near and far geometry study](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/field-craft.md#post-29)
