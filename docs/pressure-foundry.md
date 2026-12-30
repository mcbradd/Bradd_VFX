# Pressure • Foundry construction

[Shot notes](pressure.md) · [Vessel](../studies/lab/boiler-vessel.js) · [Instruments](../studies/lab/boiler-dials.js) · [Room](../studies/lab/boiler-room.js) · [Metals](../studies/lab/boiler-metal.js)

The supplied clip guided proportions and timing. All geometry and print are constructed locally. The working unit is a metre. The jacket radius is 1.323 m and the rolled sections extend from z = −2.645 to +2.032. The front sheet, collar, heat shield and refractory lining share an arched opening about 0.75 m wide and 0.59 m high. The inset bed of coals and the inside of the hinged door remain visible when the fire is off. The steam ports have inner and outer surfaces.

The three instruments sit 0.45 m apart on a bent iron header. Each has a turned case and rolled rim, threaded stem, domed cover, gasket, screws, separate central pivot and counterweighted hand. The needle poses follow the initial climb, overtravel and return at eighth-second intervals. A polar mask advances across the printed enamel as the pressure rises. The 0–240 scale, lettering and serial are interpretive choices for legibility. The shallow covers reflect the environment with a transparent clearcoat material. They do not ray trace transmission.

The hot seam narrows and cools as it advances from the front flange toward the back. Before release the pressurized skin bows out. At 13.90 seconds six jacket sections peel back along their ribs, carrying the edges, valve and fasteners. After an initial 23 ms flash, the room bounce builds for a quarter of a second and falls with the bass impact. Two frames into the release the intact tube sheet gives way to a second casting with a torn aperture, folded lugs, exposed tube ends and an incandescent interior. The handwheel spins off with a piece of its seat. The 74 fragments include curled strips of torn metal and chunks of slag. They follow seeded trajectories under gravity, with four near-camera crossings and an analytic floor impact, rebound and horizontal deceleration. The fragment contact height is approximate. There is no pressure or collision solver. The camera can orbit inside and outside the room. Near walls cut away when crossed, while neighboring bays continue beyond the corners.

The six movable panels use local vertex positions and normals saved before failure. A quadratic displacement grows from zero at the rib to a maximum at the cut, with longitudinal buckling. Every merged fitting follows the same field. The inverse transpose of its Jacobian turns the normals, keeping reflections on the changing curvature. Rewinding restores the original vertex streams. See [GPU Gems, Deformers](https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-42-deformers) for the differential method.

## Surface recipe

Run `python tools/pressure-iron.py` from the repository root with NumPy, SciPy, Pillow and locally installed Arial Narrow Bold. The [recipe](../tools/pressure-iron.py) uses seed 4397 and periodic fields of mill marks, oxide, chips and pits. It writes four 1024² WebPs. The lettering is rasterized into the instrument face. No font file or source footage is distributed.

| Map | Sampling and use |
| --- | --- |
| `boiler-dial.webp` | sRGB enamel, scale, edge stains and screw shadows |
| `boiler-casting.webp` | sRGB base color, tinted by alloy |
| `boiler-tooling.webp` | Linear tangent-space normal from the height gradient |
| `boiler-oxide.webp` | Linear occlusion, roughness and metallic response in R, G and B |

On the jacket, one mask follows the rolled seams and discolored patches. Oxide suppresses the metallic response and broadens highlights. Condensation streaks below the fittings smooth the surface. The floor uses roughness variation and a localized glint from the firebox, approximating a rough reflection. The material choices follow the [Filament material model](https://google.github.io/filament/main/materials.html). The rolled plate retains the earlier Local Atelier enamel normal map. Concrete, rust and the workshop HDR are CC0 assets from [Poly Haven](../studies/lab/credits.md). Nearby floor contacts use a soft world-space mask in addition to the key shadow. Repeated fasteners and coal share geometry, stationary fittings merge by finish, and independent hands and tearing sheets retain their own transforms.

The implementation follows the Three.js references for [turning a profile](https://threejs.org/docs/pages/LatheGeometry.html), [metal and roughness maps](https://threejs.org/docs/pages/MeshStandardMaterial.html) and [instancing repeated geometry](https://threejs.org/docs/pages/InstancedMesh.html).
