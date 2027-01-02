# Lyra and character production

The repost highlights seven tools. The underlying list contains twelve repositories, with MPFB named only in the repost. Its video runs 61.5 seconds at 30 fps. Four sampled frames show Lyra moving from an upright pose into inverted and tucked positions in Blender. The footage supplies no export manifest or browser playback comparison. The author recommends starting with X01–X03. The existing Ashfall workflow already provides a direct way to inspect its finished motion. [Repost](https://x.com/xuliuxyz/status/2138956148321493140) · [Original list and video](https://x.com/alucardiox/status/2138309945195970583)

The source links pin the inspected revisions. The decisions cover current portfolio work. The code review used repository files and public footage. [Existing character research](../character-projects.md)

## X01 MCP for Blender

Rejected. The add-on runs a socket server inside Blender. Its MCP bridge can execute Python in the open project. An operator could inspect the Ashfall elbow at a selected exposure and query the hand bones. The local session already exposes Blender Lab and the arm has a reproducible file-based clearance check. A second bridge would grant another process write access to the open file for the same inspection. [Arm clearance](../../tools/ashfall/arm/clearance.py)

GPL v3 or later since 2.4.0. Earlier releases through 2.3.4 used MIT. [README](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/README.md) · [License](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/LICENSE) · [Interface](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/src/blender_mcp/server.py) · [Additional terms](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/LICENSE-MIT)

## X02 Blender Skills

Rejected. The rigging skill distinguishes rest poses, controls and deform bones. It recommends checking pivots in orthogonal views after fitting a metarig. The export checker can compare animated vertex positions against a saved Blender file. Ashfall uses custom sleeve rings, separate twist helpers and a fitted liner. A generic Rigify fit would require transferring the original joint relationships and repeating finger clearance checks. [Arm construction](../ashfall-arm.md) · [Export](../../tools/ashfall/arm/export_arm.py)

MIT. [README](https://github.com/EL4CTEO/blender-skills/blob/b41afe28b202d88502666979493aaf093e3fccef/README.md) · [License](https://github.com/EL4CTEO/blender-skills/blob/b41afe28b202d88502666979493aaf093e3fccef/LICENSE) · [Interface](https://github.com/EL4CTEO/blender-skills/blob/b41afe28b202d88502666979493aaf093e3fccef/skills/blender-character-rigging/SKILL.md)

## X03 Procedural Animation

Rejected. The hands and contacts skill starts with the support surface, visible fingers and the action each finger performs. On Ashfall, use the cylinder to check the closing grip, then inspect the distinct window brace. The existing bench records zero tangential slide across five pads and the heel during frames 0–15. The release is already isolated at frames 15–22. Reauthoring the gesture would risk breaking measured contact. [Curl test](../ashfall-arm.md) · [Window performance](../ashfall-take.md)

MIT. [README](https://github.com/remi-kailli/blender-procedural-animation-skill/blob/66dc2e977c1fe51909d8094ee3bf30cf3f02d93e/README.md) · [License](https://github.com/remi-kailli/blender-procedural-animation-skill/blob/66dc2e977c1fe51909d8094ee3bf30cf3f02d93e/LICENSE) · [Interface](https://github.com/remi-kailli/blender-procedural-animation-skill/blob/66dc2e977c1fe51909d8094ee3bf30cf3f02d93e/skills/three-d-hands-contacts/SKILL.md)

## X04 GameRig

Rejected. This Rigify feature set organizes deform bones for export to a game engine. A new astronaut asset could use the generator and a round trip through the browser to check the bone hierarchy. The arm viewer looks up the named hand bone and reads custom fitting data from the GLB. Changing the hierarchy would require remapping both the animation and the fitting data. Rigify version changes also affect compatibility. [Viewer](../../studies/ashfall/arm.js)

GPL v2 license file. [README](https://github.com/Arminando/GameRig/blob/f5529583aae75c304f70cc258a341fa1e51cea6b/README.md) · [License](https://github.com/Arminando/GameRig/blob/f5529583aae75c304f70cc258a341fa1e51cea6b/LICENSE.txt) · [Interface](https://github.com/Arminando/GameRig/blob/f5529583aae75c304f70cc258a341fa1e51cea6b/base_rig.py)

## X05 Kimodo

Rejected. The CLI and interactive timeline support text, full-body keyframes, end-effector constraints and paths. A new Ashfall take could use a constrained reach to establish the approach to the pane. The existing take already specifies window contact and repair timing. Mapping a generated human skeleton to the astronaut requires separate glove and suit work. Surveyor uses six articulated legs with tripod support, outside the listed human and humanoid skeletons. [Repair](../ashfall-take.md) · [Surveyor](../surveyor.md)

Apache 2.0 code. The README lists separate NVIDIA Open Model terms for SOMA and G1 weights and R&D terms for SMPL-X weights. [README](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/README.md) · [License](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/LICENSE) · [Interface](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/setup.py) · [Additional terms](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/ATTRIBUTIONS.MD)

## X06 Handcraft

Rejected. The library provides 64 motions for either hand at 60 fps. A rope catch offers a reference for finger order in a grip. The Ashfall liner must match the specific hand and stationary cylinder, and the glass brace needs a different contact pattern. A preset would require retargeting and new clearance measurements. This is the same repository and decision as N10. [Handcraft audit](art.md#n10-handcraft) · [Fit](../ashfall-arm.md)

MIT with third-party notices. [README](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/README.md) · [License](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/LICENSE) · [Interface](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/package.json) · [Additional terms](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/NOTICE)

## X07 Humanoit

Rejected. The browser editor supports face sculpting, hair grooming and garment fitting. Exports include a posed GLB, a neutral rig with selected clips and a posed OBJ. A new pilot could start with a neutral head and use the posed export for a helmet fit check. Salt Circuit already has a fitted skull, moving eyelids and a separate curved visor. A replacement would require matching cheek clearance, gaze and blink at frame 125. [Portrait](../salt-portrait.md)

MIT for original code, documentation and three specified texture maps. Other assets have separate terms. [README](https://github.com/azakhary/humanoit/blob/959065747c8c8a414a30b73dd648870ffa357086/README.md) · [License](https://github.com/azakhary/humanoit/blob/959065747c8c8a414a30b73dd648870ffa357086/LICENSE) · [Interface](https://github.com/azakhary/humanoit/blob/959065747c8c8a414a30b73dd648870ffa357086/editor.html) · [Additional terms](https://github.com/azakhary/humanoit/blob/959065747c8c8a414a30b73dd648870ffa357086/LICENSES.md)

## X08 img2threejs

Rejected. The workflow turns a reference into a TypeScript factory for a Three.js group with part pivots, geometry and materials. The supplied installer targets macOS and Linux. One photo of the Contour ring could seed the emerald and band, with additional angles needed to check the underside and prongs. The interactive scene already lets visitors rotate the hand and inspect that geometry. Rebuilding the ring from a single view would add uncertainty at the exact angles viewers can inspect. [Contour](../../studies/contour/index.html)

Apache 2.0. [README](https://github.com/img2threejs/img2threejs/blob/f2a5f3d62133f590eb364402680401e79d8c44b0/README.md) · [License](https://github.com/img2threejs/img2threejs/blob/f2a5f3d62133f590eb364402680401e79d8c44b0/LICENSE) · [Interface](https://github.com/img2threejs/img2threejs/blob/f2a5f3d62133f590eb364402680401e79d8c44b0/SKILL.md)

## X09 Three.js Awesome Graphics Agent Skills

Rejected. The lighting utility assigns finite point lights and circular spotlights to a spatial grid. It could flag areas with many overlapping lights in the classroom. The classroom offers three lighting states. A finite-light grid alone cannot evaluate the window shadows or exposure that distinguish them. A comparison from the same seat across the three states would address those visual questions directly. [Classroom](../../classroom/index.html)

MIT. [README](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills/blob/9cea4b6e810e08edff0d89968aa9a26b53f175da/README.md) · [License](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills/blob/9cea4b6e810e08edff0d89968aa9a26b53f175da/LICENSE) · [Interface](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills/blob/9cea4b6e810e08edff0d89968aa9a26b53f175da/skills/threejs-lighting-and-gi/scripts/light-grid.mjs)

## X10 Three.js DevTools MCP

Rejected. The Node server launches a browser with an injected bridge and exposes scene inspection, live edits and exports. It could isolate a Salt Circuit light and compare the visor before and after a change. The film already offers a relight control and a reset action. A temporary browser edit would still need a matching source change and a replay check. The existing player covers the proposed visitor interaction. [Film controls](../../studies/salt-circuit/index.html)

MIT. [README](https://github.com/DmitriyGolub/threejs-devtools-mcp/blob/8151443ce29226096edac93d251ceff481111de0/README.md) · [License](https://github.com/DmitriyGolub/threejs-devtools-mcp/blob/8151443ce29226096edac93d251ceff481111de0/LICENSE) · [Interface](https://github.com/DmitriyGolub/threejs-devtools-mcp/blob/8151443ce29226096edac93d251ceff481111de0/manifest.json)

## X11 Photorealistic Materials

Rejected. The skill builds Principled BSDF presets and patches glTF factors lost in export. A useful check would compare a metal panel under matching softboxes in Blender and Three.js. Redline’s paint relies on a custom shader with a wet surface normal, changing roughness and resolution-dependent detail. Static factors cannot reproduce those transitions. The current material checks cover the moving reflection and the cheaper mirror draw separately. [Redline materials](../redline-realism.md)

MIT. [README](https://github.com/cbevss/claude-photorealistic-materials/blob/935bf150f2d9b828ac2d522899a725c74a989363/README.md) · [License](https://github.com/cbevss/claude-photorealistic-materials/blob/935bf150f2d9b828ac2d522899a725c74a989363/LICENSE) · [Interface](https://github.com/cbevss/claude-photorealistic-materials/blob/935bf150f2d9b828ac2d522899a725c74a989363/SKILL.md)

## X12 Realistic

Rejected. Its independent review uses a fresh image-capable reviewer who sees renders without the prompt or build history. Apply that criterion when comparing the Undertow ceiling at the same camera and time. The existing capture workflow can supply the two images directly. Visual preference alone cannot establish whether the highlight flickers less across frames. The K01 trial already specifies a matched comparison. [Undertow trial](light.md#k01-threejs)

MIT with separate notices. [README](https://github.com/Haoming9527/realistic/blob/206c4848b63b5349892ec2335856edd216382630/README.md) · [License](https://github.com/Haoming9527/realistic/blob/206c4848b63b5349892ec2335856edd216382630/LICENSE) · [Interface](https://github.com/Haoming9527/realistic/blob/206c4848b63b5349892ec2335856edd216382630/skills/realistic/SKILL.md) · [Additional terms](https://github.com/Haoming9527/realistic/blob/206c4848b63b5349892ec2335856edd216382630/NOTICES.md)

## X13 MPFB

Existing use. The repost mentions body proportions, while the quote provides no MPFB link. The project identifies MPFB2 as the actual source. Its hand importer checks the source blobs at revision 894957c40086d0751655c05fd75554014d186503. The fitted hand and insulated liner share 1,638 quads and the same weights. Select the fitting layer in the arm viewer to compare the two surfaces. Reject a new import or full-body replacement because the present fitting reference already serves that check. [Pinned importer](../../tools/ashfall/arm/import_hand.py) · [Fitting view](../../studies/ashfall/arm.html#fit)

GPL v3 code and CC0 1.0 bundled assets. [README](https://github.com/makehumancommunity/mpfb2/blob/3527e72fdb70c4f2669ba8456e906bcc01eea982/README.md) · [License](https://github.com/makehumancommunity/mpfb2/blob/3527e72fdb70c4f2669ba8456e906bcc01eea982/LICENSE.md) · [Interface](https://github.com/makehumancommunity/mpfb2/blob/3527e72fdb70c4f2669ba8456e906bcc01eea982/LICENSE.ASSETS.md) · [Additional terms](https://github.com/makehumancommunity/mpfb2/blob/3527e72fdb70c4f2669ba8456e906bcc01eea982/LICENSE.CODE.md)
