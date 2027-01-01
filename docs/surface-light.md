# Surface and lighting inventory

These are finish calls from Chrome renders of Pages cb977db. I inspected silhouettes, joins, wear, shadows and highlights before mapping the surfaces to code. The names describe the intended appearance. Exact alloys, textiles and coatings are art direction. A daylight panel, a reflection of that panel and a white decal need three different responses even on the same mesh.

## Gallery

The eight studies share a WebGL 2 context, a lazy shader compiler and, except for Flux, a seeded volume. They own their cameras, exposure and compositing. I compared 1 s, 7 s and 12.15 s, using the directed middle view where available and an off-axis final view.

| Scene and renderer | Visible objects and intended surfaces | Lighting test |
| --- | --- | --- |
| Ashfall · mesh raster, volumetric ash, molten terrain, fractured pane | White and red ceramic-coated suit plates, abraded metal edges, woven pressure liner, rubber finger pads and bellows, hard backpack housing, metal fasteners, gold-coated curved visor. Enamel hatch, graphite grip, black seals, transparent laminated window and raw fracture edges. Basalt, loose powder, molten fissures, cooling projectile crust, hot cinders and suspended ash. | Separate warm vent bounce from cool sky return. Keep the visor reflective through a head turn, grip dark against window, dust diffuse. |
| Undertow · animated meshes, water fields, caustics and depth composite | Pearly dermis, translucent wing margins, ribbed gills, soft feelers, dark iris under wet cornea and luminous cells. Diver skin, lips, brows, eyelids and wet eyes inside a gasketed glass mask. Matte neoprene, woven vest, webbing, plastic buckles, rubber fins, seals and hose, brushed tank, hard valves, gauge, lamp bezel and lens. Kelp, fish scales, suspended particles, bubbles, ocean surface. | Sun shafts and lamp should reveal different lobe widths. Dim submerged interfaces and keep the eye legible in silhouette. |
| Flux · depth-tested strand geometry and additive light | Curved glass light guides, internally emitting cores, thin escaping sparks, no opaque knot. | A traveling pulse brightens neighboring glass. The edge reflection follows orientation even behind a crossing. |
| Redline · car mesh, night environment, planar wet reflection, rain, tire spray, optical resolve | Lacquer over red pigment, printed numbers and sponsor film, tinted canopy, light covers and LED strips, carbon splitter, vents and wing, dark alloy wheels, machined discs, painted calipers, rubber tires, road mud. Concrete, asphalt aggregate, stripe paint, shallow water, droplets, neon fixtures, smoke. | Cool strip reflection over a warm red body. Keep white decal contrast, a softer rubber shoulder, dark tire contact and neon in the road. |
| Monolith · procedural landscape, portal geometry, reflected lake | Broken basalt and mountain rock, inset gold wire and luminous rim, luminous opening onto foliage, falls and mist. Woven cloak and scarf, dark boots, scattered chips, rain, shallow ripples and deep lake. | Warm localized return on stone and cloth with cool overcast fill, stronger sky reflection along the horizon. |
| Eclipse · bent rays through an emissive disc | An absorbing central silhouette, hot inner plasma, cooler dusty bands, thin far-side returns, distant gas and stars. No solid illuminated sphere. | Preserve the dark center. Successive layers should transmit progressively less background light. |
| Bloom · animated parametric surfaces, particle field | Pigmented thin petals with satin ribs and veins, waxy sepals and leaves, filament stalks, powdery yellow pollen, clear dew beads, airborne motes. | Sun behind the petals should reveal thickness. Dew reflects sharper light than the cuticle. |
| Orrery · machined instrument, procedural observatory and solar corona | Engraved brass rings, bevels, pins, darkened recesses, stand, pivots, blue mineral and smaller planetary globes, incandescent sun, hot arcs. Glazed window, stone columns and floor, polished wooden cabinet with brass pulls. | Window highlights on outward faces, warm solar reflections inward. Keep the blue globe shaded as it crosses the sun. |

## Effects Lab

Three.js r188 WebGLRenderer uses PCF shadows and ACES filmic output for standard draws. HDR environments supply filtered incident light. Tide pools and Pressure have custom render targets and resolves. I inspected each at 2.4, 6.5 and 13.7 s and changed variant and camera at 1.4, 9 and 10.98 s. The common studio has a continuous matte mineral floor and cyclorama.

| Scene and renderer | Visible objects and intended surfaces | Lighting test |
| --- | --- | --- |
| Tide pools · scanned rocks, displaced water, refraction, caustics and foam | Brown and blue-gray fractured rock with chalk seams, porous dark wetted band, draining surface film, submerged cobbles and sand, clear green water, aerated breakers, spray and rain. | Separate wet rock highlights from foam, retain bottom visibility overhead and sky reflection at low angles. |
| Pressure · layered foundry meshes, shadowed light, volumes, film lens | Rolled blackened boiler plate, rivet heads, exposed split metal, scale, soot, cast iron wheels, old brass unions, pipes and steel beams. Gauge enamel and printed red zone, needle, glass and bezel. Masonry, concrete, coal, caged bulbs, furnace, steam, smoke and debris. | Keep the dial readable through glass. Rake the barrel and pick out the lip at rupture. |
| Flash point · ray-marched fire, point lights | Rusty steel drum with bare lip and reinforcing bands, black carbon, glowing fuel, painted storage barrels, metal tubing, warehouse glass and worn concrete. Embers, gas and smoke. | Match spill to flare, blue jet and smolder. Keep the cold side of the burner legible. |
| Surveyor · articulated meshes on displaced terrain | Chipped yellow safety enamel, dark powder-coated shell, brushed actuator tubes, chrome rods, flexible hoses, joint collars, tread pads, circular blue optical glass, antenna dish, LEDs, exposed bolts, gritty regolith and broken boulders. | A narrow glint travels on the rod, a wider one on paint. Keep foot shadows grounded. |
| Spool up · rotating blade stages | Satin titanium blades, polished edges, dark spinner, steel shaft and fasteners, blue painted nacelle, bright machined lips and bands, vents, yellow roller mounts and rubber feet. | Track the moving highlight from root to tip and separate the painted shell from its trim in Explode. |
| Deadbeat · coupled wheels | Gloss blue dial enamel, printed minute scale, brass and copper gear faces, steel teeth, gunmetal bridges, slotted screws, ruby bearings, gilt rim and feet. | Maintain separation at the shafts in front and side views. |
| Breakdown · discharge paths and synchronized lights | Glazed cobalt porcelain fins, black insulating feet, copper windings and rods, nickel caps, hot contact tips, ionized air. | Keep the copper warm under a violet pulse. Glaze should reflect the channel at grazing angles. |
| Long grass · instanced wind field | Thin green and dry blades, turf, earth, weathered timber posts, taut wire, weathered rocks, hazy hills. | Transmit sunlight through blade tips without lighting the roots equally. |
| Mantle · analytic drape | Dyed satin, blue silk, cream linen and violet fabric, woven hem, gold support, black stand, brass collars and burnished base. | Broad fiber sheen in folds, weaker on coarse linen. Preserve the occlusion under the hanging edge. |

## Style Exploration and plate comparison

The film player uses Three.js r188, a shared pass compositor and independent shot renderers. I checked frames 16, 99 and 181 of each short and frames 25, 99, 180, 223, 288 and 369 of Salt Circuit.

| Film | Visible objects and intended surfaces | Lighting test |
| --- | --- | --- |
| Contour · faceted optics, studio and window lights | Engraved gold shank, prongs, translucent green beryl, porous volcanic stand, palm skin with folds, nails and finger creases, window glass and wood, polished tabletop, paper print and emulsion, dried flowers and stems, dust. | A sharp facet return should cross soft palm highlights. Preserve contact and reflected green on paper. |
| Forest Delivery · skinned painted meshes, weather and shadow lights | Moist speckled frog skin, glossy eyes, knit sweater, leather straps and satchel, strawberry skin and seeds, snail body and ridged shell, fern fronds, moss, rough bark, mushroom caps and stalks, rain and forest haze. | Keep the sweater soft and skin damp in daylight, blue rain and sunset. |
| Still Water · orthographic woodcut shaders | Absorbent cream fiber paper, dense black and red ink, scored hatching. Within the print, feather layers, bill and legs, branches, reeds, mountain rock, mist, timber boat, rower, reflected sun and expanding ripples. | Use light to vary ink coverage on volume and water while preserving paper whites, solid silhouettes and the red disc. |
| Last Orders · miniature meshes, shadow map and planar reflection | Painted hull, wooden deck, dock, crate, stool, walls, door and counter, tiled roof, fabric awning, paper lanterns, window, glazed pottery, food, leaves, stylized cat coats and eyes, fish, water, foam, steam and rain. | Separate rain-wet exterior timber from sheltered wood. Return the lantern light onto nearby surfaces. |
| Salt Circuit · six cuts with desert IBL, portrait, studio softboxes, plasma and rally volumes | Sun-bleached concrete towers, dish metal, brine, salt, sand, dust. Pilot skin, brows, hair, lashes, moist eyes, lips, visor, gasket and chipped helmet, fittings, cloth scarf, suit and breathing hose. Walker lacquer, dark sensor glass and bare joints. Electrical flash. Rally body paint, black plastic, tinted windows, lights, wheel rims, suspension, block rubber tread, powder plumes and tire ruts. | Contrast the soft face with the weathered shell. Keep the studio broad, the desert directional and the vehicle grounded through both rally angles. |
| Borrowing time · Canvas 2D donor comparison | Recorded pilot plate, the same helmet, face, fasteners, gasket and visor as above. | Source, donor and measured patch must remain comparable. The lighting is recorded in the pixels. There is no live surface or light to tune. Preserve the plate and scoring. |

## How the finishes respond

The same visual cue can have several causes. Redline's pale streak follows the road lights as the car turns. A printed number stays attached to the panel. On Surveyor, a bright cylinder slides into a dull seal. On the courier, the eye, skin, sweater and leather pack see the same light. These observations drove the boundaries below. Visible wear and existing coverage masks control transitions within one object.

| Surface family | Light response and implementation |
| --- | --- |
| Exposed steel, nickel, aluminum, titanium, copper, gold and brass | Tint the reflection, suppress the diffuse response and broaden the reflected source on turned, oxidized or brushed faces. For example, the workshop nickel uses roughness 0.245, brass 0.285 and darkened steel 0.38. |
| Painted metal, lacquer, enamel, glaze and plastic | The outer dielectric supplies the predominantly neutral highlight. Keep pigment below it. The nacelle carries a smoother coat over rough blue enamel. Surveyor uses the existing colored leg regions to separate paint, polished piston and flexible seal in one draw. |
| Rubber, porous masonry, basalt, salt, soot, timber and soil | Use broad returns with local relief. Reduce diffuse return and tighten the outer reflection where water covers pores. Keep dry aggregate, polished stone, wet bands and pooled water distinguishable. |
| Woven cloth, satin, linen, leather, hair and fur | Orient the textile response along the weave where tangents support it. Mantle uses anisotropy 0.68 on silk and 0.08 on linen. Use soft grazing sheen on knit and scarves. Keep painted hair and stylized animal coats readable at their actual pixel size. |
| Skin, eye, thin plant tissue and animal membrane | Keep a broad underlying response. Vary surface width locally at pores, lips, eyelids, cornea, cuticle and dew. Approximate transmission in blades, petals and fins with directional backlighting modulated by their shape and thickness. |
| Glass, water and gems | Distinguish what reflects from what is visible through the interface. Air to water reflects about 2% at normal incidence. A submerged polymer with a much closer index to water reflects much less. The diver uses approximately 0.4–0.7%. The outer film subtracts from the base on entry and exit. |
| Paper, print, photographic emulsion and ink | Hold the print to its substrate. In Still Water, light changes the coverage of the carved marks. Contour lets the window and ring put shadows and a colored return on the print. |
| Sparks, molten rock, burning fuel, lamps, luminous cells, plasma and dust | Separate emitted radiance, nearby spill and optical bloom. Use occlusion, light direction and path attenuation for the intervening medium. Preserve the emission timing and the visibility of cold objects around it. |

## Rendering decisions and sources

- The normal-incidence dielectric term is approximately ((n₁ − n₂) / (n₁ + n₂))². The medium matters. I used the interface, roughness and layered energy treatment in [Filament's physically based rendering guide](https://google.github.io/filament/main/filament.html) to guide wet surfaces, paint, jewelry and underwater materials. These are estimates for the depicted finishes. No measured reflectance data was available for the fictional objects.
- The Three.js scenes reuse [standard materials](https://threejs.org/docs/pages/MeshStandardMaterial.html) and their [prefiltered environment maps](https://threejs.org/docs/pages/PMREMGenerator.html) where possible. The additional lobes in [physical materials](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) cost pixel work. I used them selectively for visible coats, sheen, directional fabric and optical surfaces. The silk yarn color map now follows [Three.js color management](https://threejs.org/manual/en/color-management.html). Roughness and normals are data.
- For Eclipse and the tinted car finish, [PBRT on transmittance](https://pbr-book.org/4ed/Volume_Scattering/Transmittance) informed how increasing path length attenuates the underlying light. The dedicated gallery shaders keep their existing procedural geometry and compositing. The stylized rendering, skin scatter, sky reflections, volumetric transport and secondary light are real-time approximations.
- The main performance decision was to reuse existing draws, masks, HDR maps, shadow maps, reflection targets and shader variants. This follows the batching and render-target guidance in [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices). There is no additional full-screen material pass. The offline film resolves stay separate from interactive rendering.

## Rechecking the pass

Use a paused frame first. Change the camera without advancing time to separate highlights from painted marks. Check the same frame on replay, then run at normal speed to look for flicker, overexposed glints and light that trails its source. Compare Effects, Clay and Final with the camera held still where available. Check the film and thumbnail entry points separately since a cached preview can hide a valid shader change.

The initial visual inventory predates two concurrent motion changes. The release incorporates the updated Ashfall surge and the Undertow arm stroke. Both films and their previews were rendered again with those changes in place. The original donor comparison in Borrowing time remains fixed.

### Local evidence

The initial and revised runs used headless Chrome on an RTX 4090 through ANGLE / D3D11 at a 1280 × 920 CSS viewport. I sampled two 1.7 second playback windows per rendered scene after 0.8 seconds of warmup. The pooled animation callback intervals were as follows.

| Revision | Intervals | Median | 95th percentile | 99th percentile |
| --- | ---: | ---: | ---: | ---: |
| Initial inventory | 4,140 | 18.0 ms | 18.6 ms | 19.0 ms |
| Revised | 4,171 | 17.6 ms | 18.5 ms | 18.8 ms |

The sample shows similar browser pacing. It includes display scheduling, normal adaptive resolution and capped film clocks. Flux selected a different buffer size in the second run. This cannot establish a GPU speedup or predict phone performance. Touch checks used viewport and input emulation.

The 69 paired scene captures and one donor comparison showed changes in each of the 22 renders and identical pixels on the donor sample. A hardware replay diagnostic found a one-level color difference on 36 pixels of a desktop Tide pools frame. The Flash point reset matched on the diagnostic rerun. The repository's deterministic software backend passed exact replay and reset on the nine Lab scenes and all 19 Tide pools seek samples at both sizes.
