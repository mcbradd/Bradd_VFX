# Products named in the optimization illustrations

These entries cover the additional examples in the ten images. The original illustrations give product names without documentation links. Blender, Three.js and glTF Transform have their own entries. [Image analysis](optimization.md) · [Blender](motion.md#q05-blender) · [Three.js](light.md#k01-threejs) · [glTF Transform](art.md#n07-gltf-transform)

## E01 Meshy

Reject regenerating the terrain props. Meshy turns text and images into textured models. A reference image of the shade canopy could guide a replacement, but its legs, contact footprint and measured scale would need new validation across all three levels of detail. The catalog already has an authored canopy with a recorded source hash. [Meshy](https://www.meshy.ai/) · [Entity catalog](../../terrain/library/catalog.html)

## E02 Tripo

Retain the existing Tripo source assets. Tripo offers reconstruction and retopology for a separate lower-density copy. The terrain catalog already preserves the original Studio exports at LOD0 and lists authored reductions. Reject replacing those masters or regenerating the reduced versions on a uniform ratio. Each asset has a distinct screen-error budget. [Tripo retopology](https://www.tripo3d.ai/features/ai-retopology) · [Terrain assets](../../terrain/library/catalog.html)

## E03 Tripo T3

Reject the slide's model attribution as a production dependency. The retopology illustration names Tripo T3. Tripo's own comparison identifies Meshy T3 Preview and Tripo P2.0. I could not confirm a Tripo T3 release. Neither the illustrated quad target nor the vendor's comparison of static props establishes suitability for Ashfall's bending sleeve. [Image analysis](optimization.md#l02-retopology) · [Tripo comparison](https://www.tripo3d.ai/blog/tripo-p2-vs-meshy-t3) · [Arm construction](../ashfall-arm.md)

## E04 ZBrush

Reject remeshing the Salt Circuit portrait with ZRemesher. Sculpting and retopology could refine the head silhouette, but a new surface would require rebuilding the cached eyelid poses and the two filtered normal fields that shape the cheeks. The portrait already exposes those details under moving light. [ZBrush](https://www.maxon.net/en/zbrush) · [Pilot portrait](../salt-portrait.md)

## E05 Unity

Reject introducing Unity to control the terrain levels of detail. Unity's LOD Group switches renderers using the object's projected height relative to the screen. That principle suits a change in camera distance, but the workbench already tracks per-asset error in pixels at the intended viewing distance. A Unity scene would need a separate export and validation path. [LOD Group](https://docs.unity3d.com/es/current/Manual/class-LODGroup.html) · [Terrain catalog](../../terrain/library/catalog.html)

## E06 Unreal Engine

Reject an Unreal conversion for the terrain viewer. Unreal can generate reduced static meshes and assign screen-size thresholds. The browser workbench needs its existing GLBs, map coordinates and links from selected objects to the evidence panels. An engine-specific LOD chain would duplicate that work. [Unreal LOD workflow](https://dev.epicgames.com/documentation/en-us/unreal-engine/creating-and-using-lods-in-unreal-engine) · [Workbench](../../terrain/) · [Evidence](../../terrain/report/)

## E07 Godot

Reject adding a Godot runtime for classroom visibility or terrain LOD. Godot can generate mesh LODs during import and use occluders to hide geometry. Room to Wonder centers on a single classroom with a movable camera. The terrain project already has per-entity LODs and browser controls. A port would require recreating both the classroom discoveries and terrain selection behavior. [Mesh LOD](https://docs.godotengine.org/en/stable/tutorials/3d/mesh_lod.html) · [Occlusion culling](https://docs.godotengine.org/en/stable/tutorials/3d/occlusion_culling.html) · [Classroom](../../classroom/) · [Terrain](../../terrain/)

## E08 Substance 3D Painter

The illustration names Substance without specifying an application. Painter's mesh-map baker fits its description of normal, ambient occlusion and curvature maps. Reject a new bake for Ashfall. The exported arm already has separate normal data and a packed surface map. Changing the UV layout would require rechecking the bracer seams, red markings and fitted glove under relighting. [Painter baking](https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/how-to-bake-mesh-maps) · [Arm exporter](../../tools/ashfall/arm/export_arm.py)

## E09 TexturePacker

Reject repacking Borrowing time into a single sprite sheet. TexturePacker can arrange frames and write their coordinates. The player currently loads the opening plate and subsequent atlases in stages. A single large sheet would delay the first usable frames and remove the existing partial playback path when a later atlas fails. [TexturePacker](https://www.codeandweb.com/texturepacker) · [Player](../../studies/field/pilot.js) · [Playback checks](../../tools/check-field.py)

## E10 Mixamo

Reject automatic rig replacement for Ashfall. Mixamo's humanoid workflow expects a full biped. The isolated arm relies on a fitted liner, paired elbow transforms and twist helpers. A stock animation would also lose the measured finger travel against the cylinder in the curl test. [Adobe Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) · [Arm study](../ashfall-arm.md)

## E11 KTX2

Reject a container conversion alone. KTX2 can store texture levels and compressed payloads. The arm viewer would need a compatible texture loader for a Basis-encoded GLB. Its existing JPEGs already supply base color, normals and packed material channels, so a container change alone gives no evidence of faster startup. [KTX specification](https://registry.khronos.org/KTX/specs/2.0/ktxspec.v2.html) · [GLTFLoader](../../studies/lab/vendor/GLTFLoader.js)

## E12 Basis Universal

Reject replacing the arm's texture set with a single compression preset. Basis Universal supports transcoding to GPU texture formats. The normal map and packed roughness and occlusion channels need different quality checks from the painted shell. The viewer would also need a transcoder and a supported output format. The reviewed codec uses Apache 2.0. [Codec and revision](https://github.com/BinomialLLC/basis_universal/tree/b63954fcf451dfb0222771cbba2e3865ccf1c176) · [Arm materials](../../tools/ashfall/arm/export_arm.py)

## E13 meshoptimizer

Reject automatic mesh reordering for the arm. The MIT-licensed library provides geometry optimization and compression. Its vertex and triangle optimizations can invalidate the viewer's part offsets, fitted-hand coordinates and per-triangle edge mask. A decoder would also be required for compressed geometry. The asset's inspection modes depend on the original ordering. [Library and revision](https://github.com/zeux/meshoptimizer/tree/f098fa617d9e063e47b1729a05bd15ba6e1db9e7) · [Arm viewer](../../studies/ashfall/arm.js)

## E14 Profiler

The image leaves the profiler unnamed. Unity Profiler illustrates the distinction between CPU and GPU work. Reject adding Unity instrumentation to the browser gallery. The performance reports already record browser and device context. Their results need matching workloads and camera poses to explain a change in frame cost. [Unity Profiler](https://docs.unity3d.com/Manual/Profiler.html) · [Scene performance](../perf-2027/index.html) · [Device measurements](../../terrain/report/measurements.html)

## E15 RenderDoc

Reject a production integration. RenderDoc is an MIT-licensed graphics debugger for inspecting captured draw calls, resources and pipeline state. It could explain a missing shadow pass in Long grass on a compatible graphics backend. A single capture would not establish playback smoothness or loading time, and the current grass study already defines its wind deformation for both visible blades and shadow depth. [RenderDoc and revision](https://github.com/baldurk/renderdoc/tree/0fbee98867bedfbbbd3d451ffce58f7d9547fc34) · [Grass renderer](../../studies/lab/meadow.js)
