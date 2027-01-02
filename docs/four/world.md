# Environment and effects tools

Nagi pairs rule-based tile placement with a 2D art pipeline and brush-built levels with Godot. The portfolio uses measured terrain, scripted films and an orbitable lab. The pinned repositories below cover the tools. Bundled artwork and sounds have separate credits. [Nagi’s article](https://x.com/i/article/2134576069676064768)

## N13 · LDtk

[Upstream README](https://github.com/deepnight/ldtk/blob/2b7b5512f2f88fa281cb6492debbb26ead7838d4/README.md) · [MIT](https://github.com/deepnight/ldtk/blob/2b7b5512f2f88fa281cb6492debbb26ead7838d4/LICENSE)

**Reject tile rules for terrain authoring.** LDtk is a 2D editor with rule-driven tile placement. A designer could mark streams in an integer grid and generate bank tiles along their edges. Anza-Borrego and Mount St Helens already carry height, stream and track layers in their tile manifests. The renderer samples height directly to keep contours stable as the camera moves. A second grid would quantize the banks and introduce a synchronization step for both maps and their reports. [Anza-Borrego manifest](../../terrain/data/anza_borrego_01/tile.json) · [Terrain renderer](../../terrain/app.js)

## N14 · Tiled

[Upstream README](https://github.com/mapeditor/tiled/blob/16425af0e532cfdc64b067a6e05ffbcbe035cd45/README.md) · [GPL and BSD](https://github.com/mapeditor/tiled/blob/16425af0e532cfdc64b067a6e05ffbcbe035cd45/COPYING)

**Reject a second map format.** Tiled supports layered maps, objects and custom properties. A designer could attach a name and route ID to each camp in TMX. This would require converting each location to tile space, sampling elevation and reconciling coordinates with the entity library. A separate map would introduce a second source of positions for the same objects. Tiled's editor and plugins use GPL. The C++ and Java libraries use BSD 2-Clause. The linked file also distinguishes the BSD 3-Clause property browser. [Tiled licensing breakdown](https://github.com/mapeditor/tiled/blob/master/COPYING) · [Entity library](../../terrain/library/index.html)

## N15 · TrenchBroom

[Upstream README](https://github.com/TrenchBroom/TrenchBroom/blob/cd200129139f01f8c1a82c48e09a16394f1d1b44/README.md) · [GPL-3.0](https://github.com/TrenchBroom/TrenchBroom/blob/cd200129139f01f8c1a82c48e09a16394f1d1b44/LICENSE.txt)

**Reject brush blocking for the shipped films.** A Quake-style brush editor can block a dock, door openings and a camera corridor. In Last Orders the useful check would be whether the lens clears foreground objects during the shot. Exporting a second brush model would require duplicating the set and matching the animated lens. The browser scene already provides the actual silhouette and occlusion at each frame. [Last Orders](../../studies/last-orders/index.html)

## N16 · FuncGodot

[Upstream README](https://github.com/func-godot/func_godot_plugin/blob/4c26945a1f9de6e6d72c9b9b83770c589a187865/README.md) · [MIT](https://github.com/func-godot/func_godot_plugin/blob/4c26945a1f9de6e6d72c9b9b83770c589a187865/LICENSE)

**Reject the map conversion stage.** FuncGodot reads Quake MAP and Valve VMF into Godot 4 with brush meshes, materials, UVs, entities and collision shapes. Nagi’s TrenchBroom pairing suits a playable Godot level. A Forest Delivery blockout would need a further export and a translation of entity behavior into the browser film. Its weather already runs against the film scene. No map import step serves that playback path. [Forest Delivery](../../studies/realtime/scenes/forest-delivery.js)

## N17 · Terrain3D

[Upstream README](https://github.com/TokisanGames/Terrain3D/blob/d56225952df170936abaa91f0227c38280ef39d9/README.md) · [MIT](https://github.com/TokisanGames/Terrain3D/blob/d56225952df170936abaa91f0227c38280ef39d9/LICENSE.txt)

**Reject terrain replacement.** The Godot 4 GDExtension supports editable regions, terrain detail levels, wetness and texture painting. One could import the St Helens height grid and paint damp soil. The published viewer and its reports need the same elevations and layer registration. Sculpting the imported terrain would break that correspondence. Surveyor generates a fresh terrain seed and solves contacts against its own surface, so a static export would lose that interaction. [St Helens tile](../../terrain/data/st_helens_01/tile.json) · [Surveyor](../surveyor.md)

## N18 · Effekseer

[Upstream README](https://github.com/effekseer/Effekseer/blob/b5700082b49bc5f919610880dafddc90211a9a4e/README.md) · [MIT](https://github.com/effekseer/Effekseer/blob/b5700082b49bc5f919610880dafddc90211a9a4e/LICENSE)

**Reject a second particle runtime for Redline.** Effekseer offers a dedicated authoring editor, WebGL playback and engine integrations. Its development branch directs production users to releases. The wheel spray could use a local emitter with lifetime curves driven by the wheel transform. Redline derives birth times from absolute time and ties emission to wheel losses. A replacement must recover the same spray after a seek, a loop and a change of view, with the existing postprocessing and depth. A bridge for those inputs would duplicate the existing effect. [Redline particles](../../studies/redline-fx.js)

## N19 · TsubuNova

[Upstream README](https://github.com/HarukiExplorer/TsubuNova/blob/734af236eab2a00272dfeb6c2b29a7c9bfcf2cb8/README.md) · [MIT](https://github.com/HarukiExplorer/TsubuNova/blob/734af236eab2a00272dfeb6c2b29a7c9bfcf2cb8/LICENSE)

**Trial an offline dust texture for Surveyor.** The browser editor combines particle and shader layers. It offers optional local MCP and a fixed-view RGBA flipbook with JSON timing. The reviewed Godot exporter targets Godot 4.8 .NET with the .NET 10 SDK. The PixiJS 3D target is described as unreleased on the reviewed branch. A fixed camera export suits a translucent puff on a camera-facing quad. It would lose view-dependent depth on a full three-dimensional effect. [Export guide](https://github.com/HarukiExplorer/TsubuNova/blob/734af236eab2a00272dfeb6c2b29a7c9bfcf2cb8/docs/guide.md#export) · [MCP reference](https://github.com/HarukiExplorer/TsubuNova/blob/734af236eab2a00272dfeb6c2b29a7c9bfcf2cb8/mcp/README.md)

Create one original smoke puff with an expanding edge and a fading center. Export a transparent, non-looping range and use the atlas timing to pick a frame from the existing dust age. Keep the seeded contacts and bouncing grains. Test the atlas on the haze quads in the walker lab. Compare one landing at a fixed seed and time, orbit to a second angle and seek back to the same landing. Accept if the silhouette gains visible detail without a hard square edge, frame popping or a detached puff. Record the atlas size and reject if the added download buys no visible improvement. [Walker lab](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=walker) · [Dust shader](../../studies/lab/surveyor-dust.js)

## N20 · Material Maker

[Upstream README](https://github.com/RodZill4/material-maker/blob/bc8ed144edba4229d50913ad485664b7bc40b6af/README.md) · [MIT](https://github.com/RodZill4/material-maker/blob/bc8ed144edba4229d50913ad485664b7bc40b6af/LICENSE.md)

**Reject a new surface bake for Undertow.** A node graph could generate a repeating roughness and normal pair for the habitat. The tool also supports direct 3D painting. The shader derives local gradients and changes roughness across ropes, rims and scales. A single repeating bake would lose those distinctions. Separate maps would add texture fetches and require matching the existing procedural coordinates. [Habitat maps](../../studies/undertow/habitat-maps.js)

## N21 · ArmorPaint

[Upstream README](https://github.com/armory3d/armory/blob/fb47519c0ee6a51547fef886b8deb7031092da2d/readme.md) · [zlib/libpng](https://github.com/armory3d/armory/blob/fb47519c0ee6a51547fef886b8deb7031092da2d/license.md)

**Reject repainting Pixal’s turntable.** The article links the Armory repository. Its paint/ tree contains the texture painter. The official download offers version 1.1 desktop builds for $19 and links the source at Armory’s own Git host. The repository carries a zlib/libpng license. [Download](https://armorpaint.org/download) · [Source host](https://git.armory3d.com/) · [Painter tree](https://github.com/armory3d/armory/tree/fb47519c0ee6a51547fef886b8deb7031092da2d/paint)

A paint pass could add edge wear to the robot’s claws and pack roughness and metallic values into green and blue. The studio reads exactly two embedded maps, with sRGB base color and linear material channels. The reference pose, raised shoe and controlled light support a close comparison with the original reel. Invented wear would change that comparison. A new material channel would also require adapting the custom loader. [Studio source](../../studies/realtime/scenes/salt/studio.js) · [Reference and material specification](../salt-studio.md)
