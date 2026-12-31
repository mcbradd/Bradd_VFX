# Character tools and production references

For Ashfall use the [source audit](character-source-audit.md), [current research register](character-search-audit.md) and [replay workflow](realtime-character/SKILL.md). They supersede older priority labels for this character.

The initial review covered 44 GitHub repository pages. The addendum includes further projects, demonstrations and implementation guides from the [post review](character-posts.md). Techniques reflect upstream descriptions and README excerpts. Priorities are proposed research uses. Current means useful for immediate character tests. Later means useful for a dependent workflow. Unrelated means outside the human study. The two browser demonstrations below received a separate live inspection. We did not install the listed software for this review.

| Project | Priority | Technique and proposed use |
| --- | --- | --- |
| [ruibin666/Ahuangs-skills](https://github.com/ruibin666/Ahuangs-skills) | Current | Blender skin texture and material breakdown alongside a staged character workflow. Compare map roles. The project index lists skin and animation work. Two linked subfolders failed to open during review, so individual node settings remain unverified. |
| [Bndrwe/bob](https://github.com/Bndrwe/bob) | Later | Scripted modeling and lighting with checks returned to the agent. Consider for repeatable scene tests. |
| [azakhary/humanoit](https://github.com/azakhary/humanoit) | Current | Browser body and face sculpting, strand grooming and animation. Compare silhouette and hair controls. |
| [directed-games/charbaby](https://github.com/directed-games/charbaby) | Current | Local photo fitting produces a textured rigged character for Blender or Three.js. Evaluate facial fidelity at profile. |
| [makehumancommunity/mpfb2](https://github.com/makehumancommunity/mpfb2) | Current | The pinned [hand import](../tools/ashfall/arm/import_hand.py) extracts adult male geometry and weights. The add-on is unnecessary for replay. |
| [vibegameengine/mesh-2-hair](https://github.com/vibegameengine/mesh-2-hair) | Current | WebGPU converts a color-keyed GLB bust into a reconstructed head and zoned strand groom. Test hairline separation. |
| [maria-korosteleva/GarmentCode](https://github.com/maria-korosteleva/GarmentCode) | Later | Parametric sewing patterns built from modular garment components. Consider for fitted wardrobe. |
| [Arminando/GameRig](https://github.com/Arminando/GameRig) | Current | Rigify extensions add game rigs and metarigs. Check joint deformation on export. |
| [kevintngo/handcraft](https://github.com/kevintngo/handcraft) | Current | Both hands have 64 animations sampled at 60 fps. Evaluate finger poses and grip contact. |
| [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills) | Later | Blender task guides cover modeling, UVs and checks. Consult when standardizing asset preparation. |
| [xirtus/Mapsynth](https://github.com/xirtus/Mapsynth) | Unrelated | Simulates surface formation for bark, leaves and rock. Environmental texture reference. |
| [gokayfem/conceptual-smooth-rigging](https://github.com/gokayfem/conceptual-smooth-rigging) | Current | Blender rig repair and contact checks across a complete action. Inspect joint volume through motion. |
| [0xCodez/Astra-3D-chrome](https://github.com/0xCodez/Astra-3D-chrome) | Current | Procedural Blender chrome portraits with tracked glints. Compare matched portrait, clay and wire frames to isolate shape. |
| [Tencent-Hunyuan/Hunyuan3D-2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) | Later | Image-to-mesh generation with PBR materials. Consider for accessories. |
| [majidmanzarpour/blender-game-skills](https://github.com/majidmanzarpour/blender-game-skills) | Later | Game character preparation from concept art through rigging. Consult for export workflows. |
| [dimforge/rapier](https://github.com/dimforge/rapier) | Later | Rust 2D and 3D physics engines. Consider for character collisions. |
| [RodZill4/material-maker](https://github.com/RodZill4/material-maker) | Current | Node graphs define procedural textures and painting brushes. Prototype regional roughness masks. |
| [patriciogonzalezvivo/lygia](https://github.com/patriciogonzalezvivo/lygia) | Current | Portable shader functions across GLSL and WGSL. Compare filtering and noise for surface detail. |
| [FarazzShaikh/THREE-CustomShaderMaterial](https://github.com/FarazzShaikh/THREE-CustomShaderMaterial) | Current | Custom vertex and fragment code extends Three.js materials. Prototype normal and roughness changes within existing lighting. |
| [Moh4696/open-3d-skills](https://github.com/Moh4696/open-3d-skills) | Later | Three.js scenes, scroll films and animated web presentations. Consider for portfolio delivery. |
| [gkjohnson/three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | Current | Three.js path tracing via mesh BVH. Use fixed-camera reference frames for lighting comparisons. |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) | Current | Fullscreen effects and passes for Three.js. Evaluate grading and bloom separately from skin shading. |
| [google/model-viewer](https://github.com/google/model-viewer) | Later | Interactive web model viewer. Consider for standalone asset inspection. |
| [YuliangXiu/ECON](https://github.com/YuliangXiu/ECON) | Later | Clothed human reconstruction via normal integration. Evaluate garment silhouettes from photographs. |
| [eth-ait/GaussianHaircut](https://github.com/eth-ait/GaussianHaircut) | Later | Monocular video hair reconstruction using strand-aligned Gaussians. Consider for captured hairstyles. |
| [yfeng95/DECA](https://github.com/yfeng95/DECA) | Current | Face reconstruction estimates head pose, geometry and lighting. Compare expression-dependent detail. |
| [VAST-AI-Research/UniRig](https://github.com/VAST-AI-Research/UniRig) | Current | Skeleton prediction followed by skinning. Test joint placement and weight quality on a neutral mesh. |
| [geopavlakos/hamer](https://github.com/geopavlakos/hamer) | Later | Transformer-based hand reconstruction. Consider for matching a photographed grip. |
| [yohanshin/WHAM](https://github.com/yohanshin/WHAM) | Later | World-grounded human motion recovery. Compare root trajectories against footage. |
| [nkeeline/Keemap-Blender-Rig-ReTargeting-Addon](https://github.com/nkeeline/Keemap-Blender-Rig-ReTargeting-Addon) | Current | Blender source-to-target rig mapping. Verify pose alignment before retargeting. |
| [wgsxm/PartCrafter](https://github.com/wgsxm/PartCrafter) | Later | Compositional diffusion generates structured mesh parts. Consider for segmented accessories. |
| [gokayfem/image-to-sculpt](https://github.com/gokayfem/image-to-sculpt) | Current | Image-based sculpt fitting with camera, depth and normal estimates. Check visible contours against the reference. |
| [wrong-nebula/sculta](https://github.com/wrong-nebula/sculta) | Unrelated | Rust boundary-representation modeling for CAD parts. Mechanical fabrication reference. |
| [HoldMyBeer-gg/blenderwright](https://github.com/HoldMyBeer-gg/blenderwright) | Later | Blender MCP tooling for scene setup and rendering. Consider for repeatable previews. |
| [digitalkeed/blender-agent-skills](https://github.com/digitalkeed/blender-agent-skills) | Current | Modular Blender guides cover proportions, materials, lighting and composition. Use for portrait review. |
| [gregzaal/Gaffer](https://github.com/gregzaal/Gaffer) | Current | Blender light management. Compare controlled light setups across material revisions. |
| [img2threejs/img2threejs](https://github.com/img2threejs/img2threejs) | Later | Procedural Three.js reconstruction from a single photo. Consider for editable props. |
| [achimala/dream-loop](https://github.com/achimala/dream-loop) | Later | Blender and generated imagery with critique iterations. Adapt for visual review. |
| [amirmushichge/blender-cinematic-loops](https://github.com/amirmushichge/blender-cinematic-loops) | Later | Camera choreography and delivery checks for cinematic Blender loops. Use for turntable timing. |
| [Fragid/face-shapekey-rig](https://github.com/Fragid/face-shapekey-rig) | Current | Shape-key sliders and pads with facial capture support. Test combined expressions and eyelid closure. |
| [mbotsch/GarmentMeasurements](https://github.com/mbotsch/GarmentMeasurements) | Later | Body shape sampling and measurements for made-to-measure garments. Consider for wardrobe sizing. |
| [artyredd/blender-seams-to-sewing-pattern](https://github.com/artyredd/blender-seams-to-sewing-pattern) | Later | Converts 3D seams into flat sewing patterns for cloth simulation or fabrication. Consider for costume construction. |
| [zju3dv/GVHMR](https://github.com/zju3dv/GVHMR) | Later | Gravity-view coordinates for world-grounded motion recovery. Compare static and moving camera takes. |
| [Rokoko/rokoko-studio-live-blender](https://github.com/Rokoko/rokoko-studio-live-blender) | Later | Live motion capture streaming into Blender. Consider for performance recording. |

## Addendum

Three additional repositories were available. The original table already covers humanoit, Ahuangs-skills and Astra-3D-chrome. These notes distinguish the published descriptions from controls we inspected directly in the two browser demonstrations.

| Project | Priority | Technique and proposed use |
| --- | --- | --- |
| [GF007/character-modeling-skill](https://github.com/GF007/character-modeling-skill) | Current | Use matched poses, multiple views and independent reimport checks. No reuse license was found. The opaque helmet hides the face. See the [audit](character-source-audit.md). |
| [ruibin666/im-figure-importer](https://github.com/ruibin666/im-figure-importer) | Later | Blender 5.3+ imports licensed local Genesis 8, 8.1 and 9 archives. Blend DUF presets independently for head and body. The README flags possible Genesis 9 lash and tear-line misalignment during blinks. Test eyelid closure. The optional MCP service remains unassessed for permissions and data handling. |
| [dextune/mov2rig](https://github.com/dextune/mov2rig/blob/main/README.md) | Later | Compare source footage with retargeted motion at native speed. Review contact, crossing and gesture intervals by performer and frame. Internal checks still require visual approval. Facial capture accuracy remains unverified. |
| [Astra character rig demo](https://astra-character-rig.pages.dev/) | Current | Verified the live viewer at LOD2, LOD1 and LOD0. Its dynamic bone inspector groups hair, fabric and accessories. The model inspector exposes UV layout, textures, clay, normals and wireframe. See the [measured tiers and tests](human-performance.md#secondary-motion-and-levels-of-detail). |
| [Sleepy Character Orbit](https://github.com/sleepy-zone/sleepy-character-lab/blob/main/skills/sleepy-character-orbit/SKILL.md) | Current | Review opposite rotation directions, matching back views, landmark drift and loop closure. Generated frames serve as design references. |
| [Astra 3D Studio](https://github.com/0xCodez/astra-3d-studio) | Later | Review the test and color-management references for the chosen study before borrowing its comparison method. |
| [Rigify production workflow](https://github.com/codepawl/creator-generalist/blob/main/plugins/3d-generalist/skills/rig-characters/SKILL.md) | Current | Match pivots and pole targets, then bake a test clip through glTF. Compare the arm at maximum reach in the receiving engine. |
| [Runtime character rig](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/character-rig/SKILL.md) | Current | Isolate unit, inverse bind and skeleton sharing failures by starting with rest poses and one-joint tests. |
| [Hosted rigging workflow](https://github.com/nirholas/three.ws/blob/main/.agents/skills/rig-a-model/SKILL.md) | Later | This route involves sending the model to a service. Keep private portrait assets local. |
| [Interactive lighting demonstration](https://x.com/williamzxng/status/2136133430761214103) | Current | In [Lumen](https://lumen-studio-lighting.williamzxng.chatgpt.site/) we isolated the key and restored the three-light mix. Use source size, power, distance, height and camera angle to record comparable setups. |

## Camera timing and delivery

The [six-shot breakdown](https://x.com/0xClodex/status/2136230314443706387) points to ten repositories. We reviewed each project page. The author describes their use in a separate film. The linked study provides ideas for this workflow without adding dependencies to the player.

| Production step | Sources and use |
| --- | --- |
| Shot planning | [Studio examples](https://github.com/DipperPol/3D-Studio-Astra-6.3) and [Codex](https://github.com/openai/codex). Keep an editable shot list with frame ranges, the instant of contact and which passes to inspect. |
| Geometry and runtime | [Blender](https://github.com/blender/blender) and [Three.js](https://github.com/mrdoob/three.js). Verify units, material slots, joints and normals at export. |
| Procedural variation | [Simplex noise](https://github.com/jwagner/simplex-noise.js) and [NumPy](https://github.com/numpy/numpy). Preserve seeds and evaluate variation in object space so details remain attached. |
| Movement and overlays | [Tween.js](https://github.com/tweenjs/tween.js) and [Inter](https://github.com/rsms/inter). Drive camera easing from film time and keep diagnostic labels outside the comparison image. |
| Delivery | [Playwright](https://github.com/microsoft/playwright) and [FFmpeg](https://github.com/FFmpeg/FFmpeg). Capture the native canvas at each scheduled frame. Check color range, duration and audio alignment on the encoded result. |
