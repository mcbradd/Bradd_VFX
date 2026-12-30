# Salt Circuit rover body

The tracking and pursuit cameras share the same vehicle. The hood, doors, frame, glazing, drivetrain and wheels are modeled in metres around a positive Z nose. The pursuit camera sees the rear of the moving vehicle. The original pursuit insert appears to show a different front view. That difference is visible in the rear silhouette, lamps and shadows.

## Construction

- The tracking cut supplies the main dimensions. The wheelbase is 3.4974 m and track width is 2.2858 m. The front and rear rolling radii are 0.643 and 0.677 m. Center heights are 0.656 and 0.702 m before terrain adjustment. These values leave 0.013 and 0.025 m of clearance above the local origin at nominal tread radius.
- `body.js` constructs the front arch and hood from sixteen longitudinal stations. The outer crown, rounded shoulder, wheelhouse and returned edge share sampled boundaries. The lamps have a formed pocket, reflector, bezel and lens. The lower skid turns back into the liner around the suspension.
- `cabin.js` builds both hinged doors from the jamb profile. The door shells have inner surfaces, folded edges, handles, hinge hardware, glazing seals and mirror stalks. Window and windshield surrounds use inset contours. A formed roof and C-pillars meet the rear buttress. The interior contains two seats, rails, harnesses, a rollover hoop, a dashboard and a steering wheel.
- The rear engine deck carries a vent pack, triangular supports and a cambered wing with end plates. The tail assembly has segmented red lamps, a central plate recess, exhaust outlets and vertical diffuser fins. The axle carrier is visible through the frame. The brake housings and driveline include CV boots, a differential flange and bolted inspection covers.
- `vehicle.js` maintains four wheel pivots, with steering at the two front uprights. The dampers point between their chassis and hub attachments at each pose. The wheel geometry uses a revolved carcass, individual shoulder blocks, six-hole pressed rims, ventilated brake discs and a bolted lock ring. `workshop.js` provides surface strips with shared normals, rounded fittings and smooth pipe sweeps.
- `mechanics.js` connects the uprights to the fixed frame using upper and lower wishbones, toe links, a steering rack and half shafts. Each link has a chassis pickup and a wheel-side endpoint. Their transforms update with steering and body heave. The links are batched by finish to limit draw calls. The brake carriers and calipers move with the uprights. The discs rotate with the tire.
- `engine.js` encloses a powertrain beneath the rear deck. Valve covers, intake and exhaust runners, an oil reservoir, a cooling pack and two fans fit inside the tubular frame. Open deck slats expose the fans. The exhaust pipes terminate at two separate outlets and the center carries a recovery shackle.
- `cockpit.js` adds a helmeted driver with hands on the wheel, shoulder harnesses, controls, gauges, pedals and a windscreen mirror. The windscreen has a gentle compound curve and two wipers. Glass, rubbers, body returns and door apertures have distinct surfaces. The driver's face is obscured by a visor, consistent with the limited silhouette visible through the tinted window.

## Material and inspection notes

The shell uses the existing physical material names and the weathered lacquer maps supplied by the rally loader. New tail optics use its red emissive finish. The procedural vehicle is constructed from real meshes and can be inspected from either side, above or below.

The surface workflow follows the automotive practice of pulling panel splits from a common surface, then returning the edge into the opening. The surface strips use indexed vertices to share normals across the smooth regions. These are production design references for the construction method.

- [Autodesk Alias panel gaps](https://help.autodesk.com/cloudhelp/2024/ENU/Alias-Tool-Palette-Reference/files/Surfaces-palette/GUID-BDB7551E-A500-41DF-8A81-19A1DA71FFAA.html)
- [Autodesk Alias surface continuity](https://help.autodesk.com/view/ALIAS/2026/ENU/?guid=GUID-64611955-D2CC-44F2-98F0-D4F1FE931D8B)
- [Three.js rounded box geometry](https://threejs.org/docs/pages/RoundedBoxGeometry.html)
- [SAE International, double-wishbone off-road suspension](https://saemobilus.sae.org/papers/design-a-double-wishbone-baja-sae-suspension-system-2024-01-2074)
- [SKF constant-velocity joints and boots](https://cdn.skfmediahub.skf.com/api/public/0901d19680603a49/pdf_preview_medium/0901d19680603a49_pdf_preview_medium.pdf#page=1)

The rear deck and hidden cabin details are inferred from the tracking view. The current model uses a fixed-radius rolling approximation. A turntable review included front, head-on, side, rear quarter, tail, roof, underside and an open-door pose. The body checks found no zero-area or nonfinite triangles in the sampled fixed shell. At steering angles of −0.055, 0 and +0.055 radians, with 0.012 m of body lift, sampled shell vertices cleared the cylindrical tire envelopes. This is a sampled clearance check. It does not certify every moving joint or all triangle pairs.

## Comparison

The local 1280 × 720 player was captured in Chrome for every rally frame from 253 through 446. The comparison averages absolute RGB channel differences and divides by 255. These figures include scene lighting, terrain, weather and the lens.

| Shot | Frames | Mean | Peak |
| --- | ---: | ---: | ---: |
| Rover | 86 | 7.203% | 7.929% |
| Pursuit | 108 | 5.221% | 6.459% |
| Both | 194 | 6.100% | 7.929% |

All 194 frames were below 8%. Frame 336 had the highest difference. The local review included seven angles with the doors closed and one open-door view. The count includes the end fade. The two shots use the same vehicle, so the source's frontal pursuit silhouette differs from the reconstructed rear view. Publication and live verification remain separate steps.
