* [autumn_field](https://polyhaven.com/a/autumn_field)
* [Barrel_02](https://polyhaven.com/a/Barrel_02)
* [barrel_03](https://polyhaven.com/a/barrel_03)
* [burnt_warehouse](https://polyhaven.com/a/burnt_warehouse)
* [coastal_rocks](https://polyhaven.com/a/coastal_rocks) — 1K HDR lighting prefiltered with tools/bake-coastal-light.py and 2K, 4K and 8K horizons. The WebP uses rows 1024–2559 of the 8K HDR, divided by six in linear light before sRGB encoding.
* [industrial_workshop_foundry](https://polyhaven.com/a/industrial_workshop_foundry)
* [modular_industrial_pipes_01](https://polyhaven.com/a/modular_industrial_pipes_01)
* [rock_07](https://polyhaven.com/a/rock_07)
* [rock_09](https://polyhaven.com/a/rock_09)
* [damaged_concrete_floor](https://polyhaven.com/a/damaged_concrete_floor)
* [rusty_metal_02](https://polyhaven.com/a/rusty_metal_02)

Poly Haven CC0 assets. HDR environment maps and glTF meshes use the 1k releases. The original studies use Three.js r188 (MIT). The bundled loaders and utilities preserve the upstream license in vendor/LICENSE and resolve imports locally.

## Pressure

The gauge bank, foundry, vessel, fracture pieces and dial graphics are original procedural work. [pressure-iron.py](../../tools/pressure-iron.py) generates the casting colour, tooling normal, packed oxide map and printed dial. The lettering uses a local installation of Arial Narrow Bold. The rolled plate also uses `boiler-normal.webp` from the Local Atelier enamel preset. The foundry HDR, damaged concrete floor and rusty metal come from Poly Haven, credited above.

[pressure-media.py](../../tools/pressure-media.py) generates the 64³ turbulence texture used for steam, soot and fire. The older cloud atlas (`boiler-cloud.png`) and enamel colour and packed maps (`boiler-color.webp` and `boiler-orm.webp`) remain in the archive. The current shot does not load them. The movie, poster and menu thumbnail are captures of the [realtime study](../../docs/pressure.md). The original stereo AAC track comes from the supplied BoilerBoom clip. The preview and interactive player share that recording. Only the original audio and two derived intensity curves are used from the clip. Its video and cover art remain private.

## Tide Pools

The blade, shelf and shingle are simplified and reprojected derivatives of the Poly Haven CC0 Rock 07 and Rock 09 assets. The [mineral grain and slope tile](../../tools/bake-tide-grain.py), sand textures, flow fields, overturning fronts and suspended material are generated locally. See [wet stone shading](../../docs/tide-stone.md) and the [bake and geometry audit](../../docs/tide-volume.md).


Surveyor uses the coastal_rocks HDR for reflections. The chassis, articulated limbs, wear maps, sky and terrain are generated locally. The [regolith bake](../../tools/bake-surveyor-ground.py) produces the color and tangent normal maps from the same seeded height field.
