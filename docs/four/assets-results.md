# N07 · Salt Circuit and terrain asset checks

**Rejected both transformations for these assets.** The 16 paths sum to 85,251,624 bytes across 15 distinct files. Default glTF Transform output saved 1,744 bytes in total, about 0.00205%. Separate vertex streams saved 272 bytes, about 0.00032%. The two PNG-based Pixal copies have identical SHA-256 hashes. Savings count both paths and describe files on disk. [Asset trial](art.md#n07-gltf-transform) · [Inspection script](../../tools/check-portfolio-assets.py)

## What changed

- **Salt Circuit.** The WebP Pixal is already 1,860,884 bytes smaller than the PNG fallback. Both have 41,998 triangles. The pilot head has 224,994 triangles, two WebP images and custom `_SHALLOW` and `_DEEP` attributes. Default output put its five vertex attributes into a 56-byte interleaved record. The portrait reader creates contiguous typed arrays from offsets and ignores stride. That would mix positions, UVs and normal fields. The separate-stream output has tightly packed attributes but increases the head by 36 bytes. [Portrait reader](../../studies/realtime/scenes/salt/portrait.js) · [Head shader](../../studies/realtime/scenes/salt/head.js) · [Pixal fallback](../../studies/realtime/scenes/salt/studio.js)
- **Terrain tiles.** All six samples contain positions and indices only. Both transformations increased each file by 44 or 48 bytes. The three canopy originals match the hashes recorded in the entity manifest. Rewriting them would invalidate those records. The LOD0 writer reported an unsupported optional `FB_ngon_encoding` extension and dropped its declaration. [Canopy manifest](../../terrain/data/entities/ent_canopy_shade_a/entity.json) · [Entity library](../../terrain/library/catalog.html)
- **Comparison scope.** No sample contained repeated buffer-view payloads. Both transformations gave identical size changes within each layout. Ordered geometry values, indices, custom attributes, image bytes and scene records matched for all samples. The checker flags JSON differences in texture and material records, which can include equivalent defaults or reordered bindings. This was an offline file inspection without browser timing or visual playback. [Inspection script](../../tools/check-portfolio-assets.py)

## Results by file

Positive numbers indicate bytes saved. Negative numbers indicate growth. Each column applies to both independent passes.

| Asset | Triangles | Original bytes | Default savings | Separate savings |
| --- | ---: | ---: | ---: | ---: |
| [Atelier Pixal](../../atelier/salt-circuit/media/pixal.glb) | 41,998 | 7,944,868 | 288 | 208 |
| [Atelier Survey](../../atelier/salt-circuit/media/survey.glb) | 55,000 | 8,426,124 | 288 | 208 |
| [Studies Pixal WebP](../../studies/realtime/data/salt-circuit/sim/pixal-webp.glb) | 41,998 | 6,083,984 | 140 | 56 |
| [Studies Pixal PNG](../../studies/realtime/data/salt-circuit/sim/pixal.glb) | 41,998 | 7,944,868 | 288 | 208 |
| [Pilot garment](../../studies/realtime/data/salt-circuit/station/pilot/garment.glb) | 110,099 | 4,945,812 | 136 | 56 |
| [Pilot head](../../studies/realtime/data/salt-circuit/station/pilot/head.glb) | 224,994 | 11,609,076 | 300 | -36 |
| [Pilot portrait](../../studies/realtime/data/salt-circuit/station/pilot/portrait.glb) | 179,996 | 8,234,076 | 144 | 60 |
| [Anza startup quadrant 0](../../terrain/data/anza_borrego_01/startup_quadrant_0.glb) | 13,677 | 190,744 | -48 | -48 |
| [Anza tile 0,0 LOD0](../../terrain/data/anza_borrego_01/terrain_c0_0_lod0.glb) | 14,259 | 178,384 | -44 | -44 |
| [Anza tile 0,0 LOD4](../../terrain/data/anza_borrego_01/terrain_c0_0_lod4.glb) | 3,741 | 52,168 | -44 | -44 |
| [St. Helens startup quadrant 0](../../terrain/data/st_helens_01/startup_quadrant_0.glb) | 9,800 | 143,336 | -44 | -44 |
| [St. Helens tile 0,0 LOD0](../../terrain/data/st_helens_01/terrain_c0_0_lod0.glb) | 9,047 | 115,540 | -44 | -44 |
| [St. Helens tile 0,0 LOD4](../../terrain/data/st_helens_01/terrain_c0_0_lod4.glb) | 3,015 | 43,156 | -44 | -44 |
| [Shade canopy LOD0](../../terrain/data/entities/ent_canopy_shade_a/ent_canopy_shade_a_LOD0.glb) | 2,582 | 14,528,924 | 296 | 132 |
| [Shade canopy LOD1](../../terrain/data/entities/ent_canopy_shade_a/ent_canopy_shade_a_LOD1.glb) | 1,490 | 14,518,436 | 68 | -176 |
| [Shade canopy LOD2](../../terrain/data/entities/ent_canopy_shade_a/ent_canopy_shade_a_LOD2.glb) | 399 | 292,128 | 64 | -176 |

## Reproduce

Run from the Pages checkout with Python 3.10 or later. The first command needs only the standard library. For the optional transformations, point `--transform-dir` to a separate Node project with `@gltf-transform/core`, `@gltf-transform/functions` and `@gltf-transform/extensions` at 4.5.1. Each operation starts from the original GLB and writes to a temporary directory. The tool verifies input hashes before returning one JSON record per file.

    python tools/check-portfolio-assets.py
    python tools/check-portfolio-assets.py --transform-dir PATH_TO_NODE_PROJECT
    python tools/check-portfolio-assets.py --transform-dir PATH_TO_NODE_PROJECT --separate

The checker covers these embedded, single-buffer GLBs. It reads packed and interleaved attributes. Sparse accessors and external buffers require a different reader. The `packing` flag marks any change in declared strides, including explicit strides that still match the element width.
