# Asset preparation and character motion

Nagi groups sprite production, mesh reduction and character animation into separate authoring workflows. The article reports hands-on use of CurioMesh alone. These decisions use the linked repositories at the revisions below and the Pages checkout at `bdfdf71`. Each license label describes the upstream project. [Post](https://x.com/nagi_aiwatch/status/2134587321706274983) · [Article](https://x.com/i/article/2134576069676064768)

## N01 Pixelorama

Rejected. Pixelorama can animate a small crown emblem and export a PNG sequence or sprite sheet. The Overlords & Outlaws page preloads the illustrated chamber and mounts card textures through a dedicated module. A pixel animation would add a separate visual treatment and playback path to a card interface whose artwork already establishes the setting. [Game entry](../../game/index.html)

MIT. [README at 9328f96ee219](https://github.com/Orama-Interactive/Pixelorama/blob/9328f96ee21933e63c618895de2e958a11025ba8/README.md) · [License](https://github.com/Orama-Interactive/Pixelorama/blob/9328f96ee21933e63c618895de2e958a11025ba8/LICENSE)

## N02 LibreSprite

Rejected. This independently maintained Aseprite fork supports tiled drawing. A repeating pixel border could frame the cards, but its visible seams and fixed pixel scale would compete with the existing card artwork across screen sizes. Pixelorama offers a clearer bulk export path for a future frame sequence. [Card entry](../../game/index.html)

GPL-2.0. [README at a5a7ca86279f](https://github.com/LibreSprite/LibreSprite/blob/a5a7ca86279fdeb45dd6aa1c71bdc56d8491abf0/README.md) · [License](https://github.com/LibreSprite/LibreSprite/blob/a5a7ca86279fdeb45dd6aa1c71bdc56d8491abf0/LICENSE.txt)

## N03 Free Texture Packer

Rejected. The packer can trim frames, rotate rectangles and export coordinates. A crown animation would need a matching atlas reader and a stable pivot across trimmed frames. The game currently loads a chamber WebP and a card texture module. Packing those separate resources would require a new coordinate contract without a demonstrated sequence of small requests to consolidate. [Game entry](../../game/index.html)

MIT. [README at ce72fe90c5bd](https://github.com/odrick/free-tex-packer/blob/ce72fe90c5bd16400ab7da75d17c4894e2f86d6a/README.md) · [License](https://github.com/odrick/free-tex-packer/blob/ce72fe90c5bd16400ab7da75d17c4894e2f86d6a/LICENSE.md)

## N04 Laigter

Rejected. The command-line normal export can give a flat painted sprite directional relief. Ashfall’s arm already carries a tangent normal map baked from modeled surface relief. Generating another from the color image would turn painted markings into apparent ridges and misrepresent the cuff. [Arm bake](../ashfall-arm.md)

GPL-3.0. [README at d651eedbd562](https://github.com/azagaya/laigter/blob/d651eedbd56238fa6d347beb3ee8c0fbd53526ed/README.md) · [License](https://github.com/azagaya/laigter/blob/d651eedbd56238fa6d347beb3ee8c0fbd53526ed/LICENSE)

## N05 Blockbench

Rejected. A low-poly canopy or fence could be built and painted in Blockbench. The terrain catalog already lists three levels for the fence at 1,504, 951 and 399 triangles. Rebuilding it for pixel textures would require new thumbnails, asset metadata and silhouette checks across all three levels. [Terrain catalog](../../terrain/library/catalog.html)

GPL-3.0. [README at a9603c8f144d](https://github.com/JannisX11/blockbench/blob/a9603c8f144de07ef2fad03102fe0ef648ff014e/README.md) · [License](https://github.com/JannisX11/blockbench/blob/a9603c8f144de07ef2fad03102fe0ef648ff014e/LICENSE.MD)

## N06 CurioMesh

Rejected. Test a dense scan in Blender by simplifying a copy and baking color and relief onto the result. The two published scatter rock GLBs are each 884 bytes or smaller. The 402-piece Ashfall arm depends on individual rigid owners and weighted sections. Merging those parts to run a single-mesh pass would compromise the rig study. [Terrain rock](../../terrain/data/anza_borrego_01/scatter_rock.glb) · [Arm assembly](../ashfall-arm.md)

GPL-3.0-or-later. [README at df51b5f12208](https://github.com/CurioCrafter/CurioMesh/blob/df51b5f122080b57056e78a22e90fc850383a1b3/README.md) · [License](https://github.com/CurioCrafter/CurioMesh/blob/df51b5f122080b57056e78a22e90fc850383a1b3/LICENSE)

Nagi reports CurioMesh 1.0.1 on a Mac mini M6 with Blender 5.3. The upstream compatibility badge lists Blender 3.6–5.2. The author reports reducing a 109,114-face Poly Haven rock to 55,269 quads at 6% tolerance and 4,088 at 30%. The reported 6.9-second remesh took 22 seconds with 2048-pixel color and relief baking and saving. Peak memory was 2.8 GB. The 609-part crane retained 154 of 155 problem areas after eight minutes of repair. The supplied script reportedly failed on a multi-mesh glTF until the meshes were combined. The attached video shows the rock turning with a wireframe overlay. These are the author’s measurements. The article supplies the repository link and the follow-up points to a reply. [Benchmark](https://x.com/nagi_aiwatch/status/2132305215584190521) · [Video](https://x.com/nagi_aiwatch/status/2132305215584190521/video/1)

## N07 glTF Transform

Proposed offline trial. Run `dedup` on a copy of `studies/ashfall/arm.glb` and compare the result with a second copy processed with `prune`. The 9,618,948-byte file has 82 buffer views and 12 repeated payloads by byte hash. The three JPEGs account for 4,665,100 bytes. Repeated data can be intentional, so inspect the actual reduction. Preserve all 50 joints, named nodes, the 70 animation channels, texture roles and the 59,668 triangles. Compare the curl at frame 18 and the forearm at frame 148 in the same camera. Reject negligible savings or any change in pose or detail. Keep the authored Blender source available. Avoid blanket optimization of the Salt Circuit head, which carries custom `_SHALLOW` and `_DEEP` attributes and WebP textures. [Arm download](../../studies/ashfall/arm.html) · [Pilot shading](../salt-portrait.md)

MIT. [README at 18cd42c548ff](https://github.com/donmccurdy/glTF-Transform/blob/18cd42c548ffce8b7697fada34bd334816a86c33/README.md) · [License](https://github.com/donmccurdy/glTF-Transform/blob/18cd42c548ffce8b7697fada34bd334816a86c33/LICENSE.md)

## N08 Mesh2Motion

Rejected. The browser editor accepts glTF or GLB and exports selected animations. A walking clip could exercise an unrigged humanoid, but the Ashfall suit already has a 152-channel performance and the Salt Circuit portrait is a seated bust. Replacing the suit skeleton would require fitting the rigid plates and retiming contact with the glass. [Suit](../../studies/ashfall/suit.html) · [Pilot](../salt-portrait.md) · [Asset sources](https://github.com/Mesh2Motion/mesh2motion-assets)

MIT code and CC0 art according to the project README. [README at d639e788f008](https://github.com/Mesh2Motion/mesh2motion-app/blob/d639e788f008256f37dd8f44e8c1b636accf9731/README.md)

## N09 UniRig

Rejected. The research implementation predicts a skeleton and per-vertex weights in two stages and specifies CUDA with at least 8 GB VRAM for generation. A new operator would benefit from a first-pass rig. The existing arm has 391 rigid parts and 11 weighted pieces. A new prediction would need to reproduce every rigid assignment and forearm twist helper before it could support the inspection controls. [Arm construction](../ashfall-arm.md)

MIT code. [README at 6793c6640ff0](https://github.com/VAST-AI-Research/UniRig/blob/6793c6640ff01c8fb389f3993434124bb43d2933/README.md) · [License](https://github.com/VAST-AI-Research/UniRig/blob/6793c6640ff01c8fb389f3993434124bb43d2933/LICENSE)

## N10 Handcraft

Rejected for the current shot. The 64 bilateral motions at 60 fps include joint masks and contact events. A finger-only layer could animate a grasp, but the Ashfall curl test measures the opening of a specific glove around a fixed cylinder. Adapting a reference grip would require matching the thumb saddle and insulated finger clearances at frames 15–22. [Rig study](../ashfall-arm.md)

MIT with third-party notices. [README at af2c578e6489](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/README.md) · [License](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/LICENSE) · [Notices](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/NOTICE)

## N11 Kawaii Physics

Rejected. The Unreal Engine animation node could drive a chain for the Salt Circuit scarf. The existing portrait updates 798 scarf vertices and times the ripple to the shot. A baked Unreal simulation would require an additional transfer step and a check against the collar at the same frame. The browser has no Unreal animation graph. [Garment](../salt-portrait.md)

MIT. [README at 000ce226dbb8](https://github.com/pafuhana1213/KawaiiPhysics/blob/000ce226dbb8fcc02ab224641a48f4075d422178/README.md) · [License](https://github.com/pafuhana1213/KawaiiPhysics/blob/000ce226dbb8fcc02ab224641a48f4075d422178/LICENSE)

## N12 UniVRM

Rejected. The Unity importer and exporter can transfer VRM avatar expressions and glTF materials. The Salt Circuit pilot uses a custom eyelid shader, cached poses, separate collar motion and custom normals. Converting the bust to an avatar would require recreating those controls for a format absent from the current delivery. [Portrait](../salt-portrait.md)

MIT. [README at 0c9d3359e661](https://github.com/vrm-c/UniVRM/blob/0c9d3359e661af860938ec250eec79a0ac92df46/README.md) · [License](https://github.com/vrm-c/UniVRM/blob/0c9d3359e661af860938ec250eec79a0ac92df46/LICENSE.txt)
