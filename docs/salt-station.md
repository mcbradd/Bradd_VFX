# Salt Circuit opening shots

[Walker](salt-walker.md) and [portrait](salt-portrait.md) cover the replacement models.

## Original reconstruction and measurements before the model revision

The original reel in `ComfUI_Codex/site/media/reel.mp4` is 1280 × 720 at 24 fps. The station covers frames 0–65 and the pilot covers 66–137. The original reconstruction notes and generator live in `ComfUI_Codex/scripts/reconstruct/station`. The Pages runtime extends the generated meshes in `studies/realtime/scenes/salt`.

## Station

The array pedestal bottoms and the terrain under them occupy different elevations. The west and near footings meet their platforms at 1.69 and 2.49 world units and continue into the bank. Both have a raised coping. The low salt bank now preserves the surveyed dunes and exposes more of the basin. A signed distance from the sampled shore drives damp sediment and the light crust along the lip. Seeded clasts follow that same contour. The reflecting camera can see the lip and the walker from below the water plane.

The red figure includes a back panel, zipper, pocket and waist band. Its joints retain the tracked wrist and ankle positions. The projected height follows the observed outline. The boot position uses a two-pixel correction at the lower bound. Alternate views rely on the inferred gait.

## Pilot

The lower edge of the donor shell meets a raked neck plane. A recessed plate closes the underside around the flexible seal. The seal and the retaining ring overlap the end of the pressure suit. The chin inlet has concentric mechanical parts and six studs. The two hose runs have independent routes, raised ribs and crimped fittings. The yoke, knot, loose scarf end and hose fittings follow the same garment transform.

The shell shader uses the existing color atlas to infer exposed substrate from the relative green and red channels. A continuous mask drives roughness and metalness in the enamel shader. The mask is a material estimate from the visible paint. The clearcoat approximates the outer finish. Canvas weave is attenuated with screen derivatives to reduce shimmer. The rim and glass follow the same visor aperture.

## References

- The Three.js physical material supports a distinct clearcoat and substrate. The renderer uses linear reflectance values after color texture decoding. [Three.js MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- The planar reflector computes a reflected camera and clips visible geometry against its surface. The water material uses the reflected texture, so geometry beneath the original camera and close to the surface needs direct inspection. [Three.js Reflector](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/objects/Reflector.js)
- The supplied helmet and facial reconstruction follow the station generator. The hidden neck, hose routing and reverse views use inferred geometry. [MediaPipe canonical face topology](https://github.com/google-ai-edge/mediapipe/blob/a908d668c730da128dfa8d9f6bd25d519d006692/mediapipe/modules/face_geometry/data/canonical_face_model.obj)

## Checks

The local native-resolution browser diagnostic used final pass, intensity 1, neutral light and the authored camera. Error is mean absolute RGB difference divided by 255 and expressed as a percentage. The fixed regions come from `scripts/reconstruct/station/measure.py`. These samples were available for tuning. The player includes additional compositing, so its canvas can differ slightly from the standalone pass.

| Shot | Sample frames | Median | Maximum | Highest feature error |
| --- | --- | ---: | ---: | --- |
| Station | 8, 16, 33, 49, 63, 65 | 4.06% | 4.18% | Walker 12.07% |
| Pilot | 66, 75, 84, 102, 120, 135, 137 | 4.39% | 4.50% | Suit 10.42% |

The pilot was also inspected at frame 100 from the authored view and at yaw offsets of −55°, +55° and +135° with 17°, 17° and 5° elevation respectively. The underside now has a closed neck connection. Remaining differences include folds at the scarf junction, the shoulder harness, fine surface wear, walker proportions and the station dust envelope. These measurements describe visible image differences for the sampled shots. The full-film evaluation has its own reference and acceptance criteria.

## Station shoreline and movement revision

The opening uses the measured camera track. Thin cloud bands follow the view ray. Receiver shadows follow light rotation across the sand. The western ridges have additional relief, and the tidal bar carries a broken salt lip, mineral deposits and dark clasts. The reflection camera now uses lower reflectance and a moving ripple pattern. The dust volume moves downwind and darkens closer to the sand.

The surveyor shifts weight between measured foot positions, with separate hip, torso and head movement. The change in stance is strongest around frame 31. The suit retains its skinned geometry and roughness map. Its gloves, boots and helmet read darker against the sand.
