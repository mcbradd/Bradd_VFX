# Drawing, 3D production and motion

The first ten entries in the animation list span planning, production, review and playback. The source links pin each repository to the inspected commit. The decisions use the Pages checkout at `bdfdf71`. Existing production tools are identified separately from proposed additions. [Original post](https://x.com/0xqinshi/status/2139039165924659206)

## Q01 Excalidraw

Rejected. The React canvas accepts initial scene data and reports edits through `onChange`. A director could place the hatch, rock trajectory and reaction in three editable panels, then use the panel order to review continuity. The Ashfall treatment already pairs each beat with a still, a written direction and a seek button at frame 0, 68 or 213. Adding a whiteboard would duplicate that sequence and require keeping it synchronized with the cut. [Treatment](../../studies/ashfall/treatment.html)

[README](https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/README.md) · [Implementation](https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/packages/excalidraw/index.tsx) · [MIT](https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/LICENSE)

## Q02 OpenToonz

Rejected. The filmstrip connects onion-skin changes to the drawing view. An animator could trace the emerald silhouette on adjacent Contour exposures to check the hand closing around the ring. The existing breakdown supplies first frames, raw takes and motion graphs, and the interactive film exposes the hand from multiple angles. A traced layer would support one view and could obscure a change in depth. Keep the existing 80-frame cut from each 81-frame take. The BSD terms distinguish third-party code, brushes and adapted Tahoma2D material. [Shots](../../atelier/contour/) · [Interactive hand](../../studies/contour/)

[README](https://github.com/opentoonz/opentoonz/blob/2ea5a69a879728f6884fde11b146208fd3fed017/README.md) · [Implementation](https://github.com/opentoonz/opentoonz/blob/2ea5a69a879728f6884fde11b146208fd3fed017/toonz/sources/toonz/filmstrip.cpp) · [BSD 3-Clause](https://github.com/opentoonz/opentoonz/blob/2ea5a69a879728f6884fde11b146208fd3fed017/LICENSE.txt)

## Q03 Taste Skill

Rejected. The skill asks reviewers to test the middle and reversal of an interaction, preserve focus and provide an immediate outcome for reduced motion. Its local button preview could compare the five project labels at phone widths. The portfolio needs the actual Redline player, directory and browser bars in the same viewport to judge fit. A detached preview cannot show whether all five headings survive the transition to short landscape. Apply the existing type hierarchy and inspect the rendered page directly. [Design system](../../DESIGN.md) · [Homepage](../../index.html)

[README](https://github.com/Leonxlnx/taste-skill/blob/033b4aa63209158a6a8dd90c8a20bc2e782efbca/README.md) · [Implementation](https://github.com/Leonxlnx/taste-skill/blob/033b4aa63209158a6a8dd90c8a20bc2e782efbca/skills/taste-skill/SKILL.md) · [MIT](https://github.com/Leonxlnx/taste-skill/blob/033b4aa63209158a6a8dd90c8a20bc2e782efbca/LICENSE)

## Q04 Impeccable

Rejected as an additional integration. The Codex skill reads project context, then routes critique and accessibility checks through separate playbooks. The portfolio already specifies the five headings, single BM home link and keyboard return to the collection. A useful review would open a scene by keyboard, dismiss the picker and verify that focus returns to the initiating row. The shared navigation code handles the active dialog and fullscreen layer. The navigation test checks that focus returns to the directory. Adding another hook would duplicate project guidance and would still require the browser check. [Product](../../PRODUCT.md) · [Design](../../DESIGN.md) · [Navigation](../../navigation.js) · [Focus test](../../tools/check-navigation.py)

[README](https://github.com/pbakaus/impeccable/blob/b6ac55db8e4d880695f2a5f03dc39e9facf0e839/README.md) · [Implementation](https://github.com/pbakaus/impeccable/blob/b6ac55db8e4d880695f2a5f03dc39e9facf0e839/.agents/skills/impeccable/SKILL.md) · [Apache 2.0](https://github.com/pbakaus/impeccable/blob/b6ac55db8e4d880695f2a5f03dc39e9facf0e839/LICENSE)

## Q05 Blender

Existing production tool. Reject a new authoring pass. Blender’s armature modifier accumulates weighted pose transforms. The Ashfall source uses eleven weighted pieces and 391 rigid owners. Check the elbow cup and pressure sleeve at frames 130 and 148 under opposite forearm twists. The existing blend, GLB and viewer already expose this comparison. A new export risks changing the named part ranges used by the material and mesh views. The upstream README identifies GPLv3 for the application as a whole. The deformation file carries its own GPL-2.0-or-later identifier. [Arm construction](../ashfall-arm.md) · [Source scene](../../studies/ashfall/arm.blend) · [Viewer](../../studies/ashfall/arm.html)

[README](https://github.com/blender/blender/blob/c35d17966fd05539ba55575f70ab0ab8902bbff1/README.md) · [Implementation](https://github.com/blender/blender/blob/c35d17966fd05539ba55575f70ab0ab8902bbff1/source/blender/blenkernel/intern/armature_deform.cc) · [COPYING](https://github.com/blender/blender/blob/c35d17966fd05539ba55575f70ab0ab8902bbff1/COPYING)

## Q06 Blender MCP

Rejected. The community add-on can execute Python in a running Blender scene. A scripted inspection could list glove owners and compare joint positions against the standalone curl cylinder at frames 15–22. The viewer already provides the cylinder and the background clearance script checks intersections between arm parts across the sweep. The cylinder is a visual reference in the viewer. A second bridge would expose the active scene to Python execution. The contact measurement would still need a separate geometric test. This project differs from Blender Lab. The README assigns GPLv3 or later to releases from 2.4.0 and retains MIT for versions through 2.3.4. [Clearance script](../../tools/ashfall/arm/clearance.py) · [Arm exporter](../../tools/ashfall/arm/export_arm.py)

[README](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/README.md) · [Implementation](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/addon.py) · [GPL-3.0 or later](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/LICENSE)

## Q07 TRELLIS.2

Existing production tool. Reject regenerating the crab. The upstream example loads the 4B image model on CUDA, renders a turntable and exports a textured GLB with a one-million-face target. The project’s published recipe sets a target of 55,000 faces and seed 42. Inspect the inferred back and the space between claws before authoring a lower detail level. The 24 GB requirement matches the documented workstation capacity. The upstream tests name A100 and H100 hardware, so their timings cannot establish local performance. The model and code use MIT terms with separate dependency notices. [Local reconstruction recipe](../../atelier/#recipe-3) · [Salt Circuit](../../atelier/salt-circuit/)

[README](https://github.com/microsoft/TRELLIS.2/blob/75fbf0183001ed9876c8dbb35de6b68552ee08bd/README.md) · [Implementation](https://github.com/microsoft/TRELLIS.2/blob/75fbf0183001ed9876c8dbb35de6b68552ee08bd/example.py) · [MIT](https://github.com/microsoft/TRELLIS.2/blob/75fbf0183001ed9876c8dbb35de6b68552ee08bd/LICENSE)

## Q08 Three.js

Existing renderer. Use the same Undertow trial as K01. The 0.188.0 renderer handles WebGL draw calls and output conversion. The scene already uses a double-sided ShaderMaterial for water reflections. Filter the narrow glint in the existing shader and inspect matched camera frames before considering another pass. The portfolio uses a shared render path, so a second renderer or a general version change would increase the scope of the test. [K01 specification](light.md#k01-threejs) · [Reflection shader](../../studies/undertow/reflection.js) · [Gallery](../../studies/)

[README](https://github.com/mrdoob/three.js/blob/1872dc4af7aaf861eb3018593f325e525f7bcb8b/README.md) · [Implementation](https://github.com/mrdoob/three.js/blob/1872dc4af7aaf861eb3018593f325e525f7bcb8b/src/renderers/WebGLRenderer.js) · [MIT](https://github.com/mrdoob/three.js/blob/1872dc4af7aaf861eb3018593f325e525f7bcb8b/LICENSE)

## Q09 GSAP

Rejected. GSAP 3.15.1 provides timelines, media-query contexts and restoration through `revert`. A context could stagger directory entrances and restore the initial state when the viewport changes. Delaying the titles would hide content visitors need on arrival. The existing CSS limits small transitions to users who allow motion, while the Redline player tracks its own playback and loading state. The package points to the standard no-charge license. [License terms](https://gsap.com/standard-license) · [Directory styles](../../folio.css) · [Preview](../../home.js)

[README](https://github.com/greensock/GSAP/blob/5e6c35ff8eedea12d4f229129def635277d8b0f2/README.md) · [Implementation](https://github.com/greensock/GSAP/blob/5e6c35ff8eedea12d4f229129def635277d8b0f2/src/gsap-core.js) · [Package terms](https://github.com/greensock/GSAP/blob/5e6c35ff8eedea12d4f229129def635277d8b0f2/package.json)

## Q10 Anime.js

Rejected. Anime.js can seek a child timer and control whether callbacks fire. A timeline could animate the BM mark as the visitor switches between a film and the gallery. The mark is the persistent home link and moves into the active top layer when a dialog opens. A separate transform would complicate hit testing and focus visibility during that move. Keep the static mark and the existing focus treatment. [Home link behavior](../../navigation.js) · [Focus styles](../../studio.css) · [Mark](../../bm.svg)

[README](https://github.com/juliangarnier/anime/blob/271ec6787976305647d63cb4d406a8b3ca4fe447/README.md) · [Implementation](https://github.com/juliangarnier/anime/blob/271ec6787976305647d63cb4d406a8b3ca4fe447/src/timeline/timeline.js) · [MIT](https://github.com/juliangarnier/anime/blob/271ec6787976305647d63cb4d406a8b3ca4fe447/LICENSE.md)
