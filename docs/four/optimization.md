# Model optimization for the portfolio

The ten illustrated notes give starting points for asset production. Their charts show examples without a benchmark scene, hardware, capture settings or timing data. The tools named in the images are examples. The post supplies no repository links. The proposed check uses one existing skinned asset to test the parts of the workflow that transfer to the site. [Original post](https://x.com/leolee_log/status/2138876623994716462) · [N07 glTF Transform](art.md#n07-gltf-transform)

## L01 Decimate First

Reject a blanket triangle target. The image suggests 30,000 triangles for a hero, 3,000 for a prop and 500 for background geometry, with silhouette and UV inspection after each pass. Meshy, Tripo and Blender appear as examples. The Ashfall arm already combines a flexible sleeve, articulated joints and rigid guards in one 59,668-triangle primitive. Cutting it to 30,000 could remove the finger profiles that the curl study exists to show. In N07 record triangle count and compare the wireframe, cuff silhouette and UV seams at the same zoom. Reject any reduction that changes the inspection geometry. [Arm construction](../ashfall-arm.md) · [Viewer](../../studies/ashfall/arm.html) · [Image 1](https://pbs.twimg.com/media/Ha4-sFfawAAFyFw.jpg?name=orig)

## L02 Retopology

Reject automatic retopology of the arm. The image describes quads around moving regions, loops at joints and facial features, and triangles on rigid regions. Its 25,000-quad example and references to Tripo T3 and ZBrush give no guarantee against pinching. The sleeve has 40 vertices per ring and 4,680 quads. Compare Edge loops and Triangles in the sleeve at frames 54 and 106, then inspect the wrist at 148. The viewer reads one edge flag per triangle, so matching triangle counts alone could conceal a broken cage. [Arm study](../ashfall-arm.md) · [Edge rendering](../../studies/ashfall/arm.js) · [Image 2](https://pbs.twimg.com/media/Ha4-sFeawAAQZom.jpg?name=orig)

## L03 LOD Chain

Reject fixed distance thresholds across the portfolio. The Unity, Unreal and Godot example uses 100%, 50% and 15% detail with transitions at 10 and 30 meters and a billboard after 100 meters. The terrain library already reports per-asset triangle counts and screen error. The shade canopy has 2,582, 1,490 and 399 triangles. Its two reduced levels report unavailable error measurements. Use the actual camera and projected silhouette to judge switches, since a close orbit around the library model exposes details hidden in the map. A billboard would also fail the free rotation test. [Entity catalog](../../terrain/library/catalog.html) · [Terrain workbench](../../terrain/) · [Image 3](https://pbs.twimg.com/media/Ha4-sFbbMAAeslL.jpg?name=orig)

## L04 Bake Normals

Reject a new bake for the current arm. The image proposes projecting a two-million-triangle sculpt onto a 10,000-triangle mesh with normals, ambient occlusion and curvature in Substance or Blender. For a future high-to-low bake, inspect ray misses at the finger guards and cage intersections at the cuff before checking seams under moving light. The image's 2K minimum depends on projected texel density. The existing arm already uses a normal texture and packed occlusion and roughness. A second bake cannot replace the raised geometry visible from the side. [Exporter](../../tools/ashfall/arm/export_arm.py) · [Blender baking](https://docs.blender.org/manual/en/latest/render/cycles/baking.html?highlight=bake) · [Image 4](https://pbs.twimg.com/media/Ha4-sFhaMAAr7Cx.jpg?name=orig)

## L05 Atlas Textures

Reject a new atlas. The TexturePacker and Unity example suggests a shared material, a 2K sheet and eight pixels of padding. Padding needs to survive mipmap sampling. A single sheet can still produce multiple draws when objects or render passes differ. The arm already batches 402 parts into one primitive with one material. Its three JPEGs carry base color, normal and packed surface data. During N07 verify each texture binding and check the red markings and sleeve seams under relighting. Combining those channels as ordinary color pixels would change shading. [Material export](../../tools/ashfall/arm/export_arm.py) · [Arm loader](../../studies/ashfall/arm.js) · [Image 5](https://pbs.twimg.com/media/Ha4-sFda4AAr3Zj.jpg?name=orig)

## L06 Instancing

Retain the existing implementation. The Three.js and Unity example groups repeated trees, varies their transforms and color, and culls distant instances. Long grass already draws 56,000 blades with one instanced geometry and a shared wind deformation. Its shadow pass uses a separate depth material. A single draw for the visible grass does not account for shadows or the rest of the scene. Reject additional batching without evidence of a submission bottleneck. The study needs consistent silhouettes across Final, Clay, Mesh and Split. [Long grass](../../studies/lab/?study=meadow) · [Wind and depth pass](../../studies/lab/meadow.js) · [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html) · [Image 6](https://pbs.twimg.com/media/Ha4-sFda0AAL-cw.jpg?name=orig)

## L07 Occlusion Culling

Reject global occlusion baking. The Unity and Godot examples suggest static visibility data, indoor portals and overdraw inspection. Frustum tests exclude geometry outside the camera. Occlusion tests consider geometry hidden behind other surfaces within that view. Room to Wonder has a single classroom with changing viewpoints and light. A portal system needs distinct spaces to exclude. Ashfall deliberately disables frustum culling on the skinned arm. A rest-pose bound could clip a hand during flexion or a close pan. Check the full hand at the edge of the frame before changing any bounds. [Classroom](../../classroom/) · [Arm viewer](../../studies/ashfall/arm.js) · [Image 7](https://pbs.twimg.com/media/Ha4-sFgaAAAc94q.jpg?name=orig)

## L08 Bone Count

Reject a fixed joint cap. The Mixamo and Blender examples propose 75 joints for a hero, 40 for background characters and baking secondary motion. The illustration gives no measured cost for its 300-joint example. The arm contains 50 joints and 70 animation channels. Its three articulated joints per digit and four forearm twist helpers are essential to the study. During N07 compare the ordered joint names, inverse bind matrices, animation targets and times. Watch frames 15–22 against the cylinder and the opposite twists at 130 and 148. [Arm motion](../ashfall-arm.md) · [Export](../../tools/ashfall/arm/export_arm.py) · [Image 8](https://pbs.twimg.com/media/Ha4-sFgaAAE4E31.jpg?name=orig)

## L09 Compression

Test the existing N07 lossless candidates first. The image names glTF Transform and Three.js with KTX2/Basis textures and meshopt geometry compression. Its 70% saving and 5 MB initial load are illustrative. The existing 9,618,948-byte GLB has 4,665,100 bytes of JPEG data. The viewer uses a plain GLTFLoader. Required compressed extensions would need decoder setup and a measured transfer budget including those decoders. Reject the default meshopt pipeline for this asset because it can reorder vertices and indices. The viewer uses custom ranges and a triangle mask to reconstruct parts and edge loops. [Loader](../../studies/ashfall/arm.js) · [Decoder requirements](../../studies/lab/vendor/GLTFLoader.js) · [meshopt operations](https://gltf-transform.dev/modules/functions/functions/meshopt) · [Image 9](https://pbs.twimg.com/media/Ha4-sFdbEAAoGzC.jpg?name=orig)

## L10 Profile First

Use the N07 trial to test the profiling advice. The image suggests a development overlay, a profiler or RenderDoc, and one change per measurement. At 60 Hz one display interval is about 16.67 ms. Draw calls, triangles and shader work require separate evidence. A smaller GLB can reduce transfer time without changing the rendered frame cost. Reject a permanent overlay on the arm viewer. [Scene performance](../perf-2027/index.html) · [Arm viewer](../../studies/ashfall/arm.html) · [Image 10](https://pbs.twimg.com/media/Ha4-sFhaoAAdpOd.jpg?name=orig)

### Combined verification with N07

1. Compare the original, a deduplicated copy and a separately pruned copy. Record file bytes, the change in bytes and the percentage saved. Compare decoded accessor values by semantic role, including index order, weights, animation and material bindings. Buffer offsets may differ.
2. Check the 402 part records, 59,668 decoded edge flags and 6,696 fitted-hand coordinates. Verify that the liner range still selects the intended vertices. Check all 50 bones and 70 channels against the source. Reject any changed range, pose or topology.
3. Use the same browser, viewport, camera and lighting. Compare the curl at frame 18, sleeve at 106 and twist at 148. Toggle Edge loops, Triangles, Glove liner and Fitted hand. Record a cold load to the first usable pose and a short warmed playback sample for each candidate. Report the sample size and any frame timing variation.
4. Accept only a useful reduction with intact inspection modes. Keep the original for negligible savings or visible regressions. Report file savings separately from playback results. [Source asset](../../studies/ashfall/arm.glb) · [Arm inspection](../ashfall-arm.md) · [N07](art.md#n07-gltf-transform)
