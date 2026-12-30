# Character tools and production references

The first review covered 44 GitHub repository pages. Three additional repositories and a demo are listed below. Techniques reflect upstream descriptions and README excerpts. Priorities are proposed research uses. Current means useful for immediate character tests. Later means useful for a dependent workflow. Unrelated means outside the human study. No runtime tests were performed.

| Project | Priority | Technique and proposed use |
| --- | --- | --- |
| [ruibin666/Ahuangs-skills](https://github.com/ruibin666/Ahuangs-skills) | Current | Blender skin texture and material breakdown alongside a staged character workflow. Compare map roles. The project index lists skin and animation work. Two linked subfolders failed to open during review, so individual node settings remain unverified. |
| [Bndrwe/bob](https://github.com/Bndrwe/bob) | Later | Scripted modeling and lighting with checks returned to the agent. Consider for repeatable scene tests. |
| [azakhary/humanoit](https://github.com/azakhary/humanoit) | Current | Browser body and face sculpting, strand grooming and animation. Compare silhouette and hair controls. |
| [directed-games/charbaby](https://github.com/directed-games/charbaby) | Current | Local photo fitting produces a textured rigged character for Blender or Three.js. Evaluate facial fidelity at profile. |
| [makehumancommunity/mpfb2](https://github.com/makehumancommunity/mpfb2) | Current | Blender human generator. Use as a baseline for proportions and neutral poses. |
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

Three additional repositories were available. The original table already covers humanoit, Ahuangs-skills and Astra-3D-chrome. These notes describe documented workflows. No scripts, extensions, servers or demonstrations were run.

| Project | Priority | Technique and proposed use |
| --- | --- | --- |
| [GF007/character-modeling-skill](https://github.com/GF007/character-modeling-skill) | Current | Align a neutral A-pose and multiple head views before modeling. Reproduce tooth exposure from below and neck creases during turns. Compare clay, wireframe and final renders before and after fixes at identical poses. |
| [ruibin666/im-figure-importer](https://github.com/ruibin666/im-figure-importer) | Later | Blender 5.3+ imports licensed local Genesis 8, 8.1 and 9 archives. Blend DUF presets independently for head and body. The README flags possible Genesis 9 lash and tear-line misalignment during blinks. Test eyelid closure. The optional MCP service remains unassessed for permissions and data handling. |
| [dextune/mov2rig](https://github.com/dextune/mov2rig/blob/main/README.md) | Later | Compare source footage with retargeted motion at native speed. Review contact, crossing and gesture intervals by performer and frame. Internal checks still require visual approval. Facial capture accuracy remains unverified. |
| [Astra character rig demo](https://astra-character-rig.pages.dev/) | Unavailable | The search service could not open the demo. GF007 describes a viewer with motion scrubbing, wind controls, texture and UV inspection, clay and wireframe views. These controls and the reported LOD0 counts remain unverified. |
| [Sleepy Character Orbit](https://github.com/sleepy-zone/sleepy-character-lab/blob/main/skills/sleepy-character-orbit/SKILL.md) | Current | Review opposite rotation directions, matching back views, landmark drift and loop closure. Generated frames serve as design references. |
| [Astra 3D Studio](https://github.com/0xCodez/astra-3d-studio) | Later | Review the test and color-management references for the chosen study before borrowing its comparison method. |
