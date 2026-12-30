# Pressure • Foundry construction

[Shot notes](pressure.md) · [Vessel](../studies/lab/boiler-vessel.js) · [Instruments](../studies/lab/boiler-dials.js) · [Room](../studies/lab/boiler-room.js) · [Metals](../studies/lab/boiler-metal.js)

The supplied clip guided proportions and timing. All geometry and print are constructed locally. The working unit is a metre. The jacket radius is 1.323 m and the rolled sections extend from z = −2.645 to +2.032. The front sheet, collar, heat shield and refractory lining share an arched opening about 0.75 m wide and 0.59 m high. The inset bed of coals and the inside of the hinged door remain visible when the fire is off. The steam ports have inner and outer surfaces.

The three instruments sit 0.45 m apart on a bent iron header. Each has a turned case and rolled rim, threaded stem, domed cover, gasket, screws, separate central pivot and counterweighted hand. The needle poses follow the initial climb, overtravel and return at eighth-second intervals. A polar mask advances across the printed enamel as the pressure rises. The 0–240 scale, lettering and serial are interpretive choices for legibility. The shallow covers reflect the environment with a transparent clearcoat material. They do not ray trace transmission.

The hot seam narrows and cools as it advances from the front flange toward the back. At 13.83 seconds six jacket sections peel back on their ribs, each carrying its edge and fasteners. The flash rises for 52 ms and holds to 100 ms. Two frames into the release the intact tube sheet gives way to a second casting with a torn aperture, folded lugs, exposed tube ends and an incandescent interior. The handwheel spins off with a piece of its seat. The 74 airborne fragments follow seeded trajectories under gravity, including four deliberately placed near-camera crossings. These are seekable animation curves with a floor clamp. There is no pressure or collision solver. The camera can orbit inside and outside the room. Near walls cut away when crossed, while neighboring bays continue beyond the corners.

## Surface recipe

Run `python tools/pressure-iron.py` from the repository root with NumPy, SciPy, Pillow and locally installed Arial Narrow Bold. The [recipe](../tools/pressure-iron.py) uses seed 4397 and periodic fields of mill marks, oxide, chips and pits. It writes four 1024² WebPs. The lettering is rasterized into the instrument face. No font file or source footage is distributed.

| Map | Sampling and use |
| --- | --- |
| `boiler-dial.webp` | sRGB enamel, scale, edge stains and screw shadows |
| `boiler-casting.webp` | sRGB base color, tinted by alloy |
| `boiler-tooling.webp` | Linear tangent-space normal from the height gradient |
| `boiler-oxide.webp` | Linear occlusion, roughness and metallic response in R, G and B |

The rolled plate retains the earlier Local Atelier enamel normal map. Concrete, rust and the workshop HDR are CC0 assets from [Poly Haven](../studies/lab/credits.md). Nearby floor contacts use a soft world-space mask in addition to the key shadow. Repeated fasteners and coal share geometry, stationary fittings merge by finish, and independent hands and tearing sheets retain their own transforms.

The implementation follows the Three.js references for [turning a profile](https://threejs.org/docs/pages/LatheGeometry.html), [metal and roughness maps](https://threejs.org/docs/pages/MeshStandardMaterial.html) and [instancing repeated geometry](https://threejs.org/docs/pages/InstancedMesh.html).
