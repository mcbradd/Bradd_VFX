# Tide Pools | Stone after the wave

[Open Tide Pools](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=water) and choose **Impact**. The second stone enters at 5.72 s on the first pass. Look at the left slab before the strike, at 6.72 s, then at 9.10 and 16 s. The free film catches light briefly. The same patches stay dark longer among the mineral grains. In **Breakers**, the smaller ledge in the lower right gets wet again between 9.10 and 11.40 s.

## Why the previous material looked polished

Both projected rock scans carry a nearly constant roughness. The middle 90% of green-channel samples span 74–78 out of 255 on the blade and 127–131 on the shelf. The old shader further reduced those values near a short-lived high-water mark. On the blade, even the dry surface reflected a narrow band of sky. The shader gave the same response to every instance of a scan and had no place to keep an isolated splash.

## Material choice

[Jensen, Legakis and Dorsey](https://www-graphics.stanford.edu/~henrik/papers/egwr99/) distinguish light reflected from a liquid surface from light scattered within a wet material. [Lagarde's wet-surface study](https://seblagarde.wordpress.com/2013/03/19/water-drop-3a-physically-based-wet-surfaces/) explains why rough porous stone darkens and why roughness alone cannot describe absorption. For this browser scene I approximate the two effects with independent amounts of free water and absorbed moisture. The latter controls diffuse darkening. This omits transport inside the pore network.

The bundled Three.js r188 already provides [rough diffuse and a separate clearcoat](https://threejs.org/docs/pages/MeshPhysicalMaterial.html). Its rough diffuse term uses [Portsmouth, Kutz and Hill's energy-preserving Oren–Nayar model](https://jcgt.org/published/0014/01/06/). This keeps both reflection lobes under the scene's sun and prefiltered environment, with the same shadows and camera perspective as the rest of the inlet.

* **Dry.** Keep the scanned tangent normals, occlusion and color variation. Choose mineral warmth, value, porosity and grain size separately for each shore placement. Combine two scales of a periodic mineral texture projected along three axes. Light seams and pitted regions affect color, slope and roughness together. The substrate stays nonmetallic. Dry perceptual roughness is bounded to 0.53–0.97.
* **Damp.** Darken the diffuse return according to local saturation. Water in the texture reduces the refractive-index contrast at the grain boundary. Reduce the substrate's normal-incidence reflection from about 3.6% toward 0.4%.
* **Fresh film.** A second GGX lobe uses a smoother version of the grain normal. Its normal-incidence reflectance is 0.0204, from the air–water Fresnel equation with index 1.333. The lobe drains first on steep surfaces. Remove it below the free surface, where the water renderer already handles the air–water boundary. The reflected camera redraws the material even with a stationary eye.
* **Submerged gravel.** Keep the instanced, individually colored shingle. Reduce its specular response at the water–mineral boundary. Falling stones carry grain in their own rotating coordinates and meet the instantaneous surface as they enter.

## Contact and replay

The [material](../studies/lab/stone.js) samples the exact instantaneous water function. The [history](../studies/lab/wetness.js) retains ten seconds of levels at 12 Hz, including superposed entry pulses and fine waves. Four samples share a texture layer. The shader tests each surface point at its own height, reducing older contributions with age. A weak new contact cannot erase a stronger recent one. Distant rocks use the open-water components outside the solver grid.

At 24 Hz, sweep short segments of the crest, breaker and impact spray against the placed shore triangles. Trace rain against the same faces at 12 Hz. A 192 × 192 × 32 two-channel volume stores local marks across the central eight metres. A brief downward extension approximates runoff. Random-access playback rebuilds the missing samples from the same deterministic emission laws. Pausing freezes evaporation. Scrubbing backwards or changing intensity reconstructs the corresponding take.

The 12 Hz recording can miss very brief contacts. The spatial resolution of spray marks is about 4.2 cm. Parcels use short ballistic segments and the breaker launch height is held fixed over each segment. The deposits do not feed momentum back into the water solver. The nominal film lifetime of about 1–2.4 s and pore response of about 6–10 s are compressed for the shot. They are artistic choices without a measured evaporation rate or a matched physical rock sample.

## Reproduction

Run `python tools/bake-tide-grain.py` with NumPy, SciPy and Pillow to recreate the lossless linear mineral tile. Red holds mineral value. Green and blue hold signed slopes. The two original rock scans and the bed geometry are unchanged.

Run `python tools/check-tide-stone.py BASE` in addition to the [water release checks](tide-pools.md#device-and-release-criteria). The test substitutes a diagnostic output in its own browser tab. It follows exposed pixels selected only by dry and splash frames, measures their recovery, checks a reverse seek and tests the right ledge for renewed contact. The diagnostic channels are normalized shader weights, independent of exposure or tone mapping. Check the beauty pass in motion as well.

## First-take measurements

In Chrome at 1440 × 1000 on the RTX 4090, the local and published builds selected the same 1,537 pixels of the left slab. Mean shader weights below use the 0–255 diagnostic scale. At 9.10 s the surface film has almost disappeared while the underlying stone retains most of its wet darkening.

| Impact time | Pore darkening | Surface film |
|---|---:|---:|
| 5.40 s | 0.3 | 0.0 |
| 6.72 s | 215.4 | 200.1 |
| 7.65 s | 203.0 | 92.9 |
| 9.10 s | 179.9 | 0.6 |
| 12.00 s | 119.9 | 0.0 |
| 16.00 s | 9.3 | 0.0 |
