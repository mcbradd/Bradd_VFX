# Pressure · steam, smoke and fire

[Inspect the volume renderer](../studies/lab/boiler-fx.js) · [Inspect the cinder paths](../studies/lab/boiler-cinders.js) · [Rebuild the turbulence field](../tools/pressure-media.py)

## Reading the shot

At 2.5 seconds, the front jet is visible beyond the gauges. The stream narrows after the first rush and its range increases as the camera swings around the instrument bank. The first furnace pulse runs from roughly 4 to 7 seconds and the second from 7.7 to 9.4. Follow the hot exhaust where it crosses the cool jet in projection. After the valves close, the gas above the firebox rises. A separate eddy collects under the lip as the longitudinal seam heats up.

The flash starts along the upper edge of the tear at 13.90 seconds. Gas from the grate, rear of the vessel and underside joins the advancing rolls. Their leading edges lift off the floor at different rates. Sparks escape below them. An oblique clearing between the rolls keeps the damaged boiler visible in the final frames. Orbit the paused shot to see the separation between the hot interior and the advancing smoke.

## Separating water, soot and heat

A short transparent region at each valve gives way to condensed droplets. Greater distance brings a wider, less dense mixing layer. Closing a valve travels through the flow with the emitted gas. The model assumes a dry supply at the seat, following [TLV’s demonstration of visible condensate](https://www.tlv.com/en-au/steam-info/steam-theory/steam-basics/types-of-steam). The actual condensation distance depends on conditions that are unknown for this shot.

The scattering lobe for the droplets and dusty lamp housings uses a [Henyey–Greenstein phase function](https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions) relative to isotropic scattering. Its asymmetry is art-directed. Clip each lamp’s illuminated volume to the visible surface. The viewer sees more of the suspended dust looking toward a light than looking away. A single chord approximates each pool. The shader does not trace occlusion back to every light.

A heated sheet curls above the coals and fades at the arched lintel. Newly emitted gas rises while the old exhaust continues along the direction of the furnace pulse. Darker, slower soot gathers in the rafters. A nonlinear emission ramp gives hotter regions both higher radiance and less saturated color. [Nguyen, Fedkiw and Jensen](https://graphics.stanford.edu/papers/fire-sg02/) describe a physical combustion and emission model. [Fedkiw, Stam and Jensen](https://graphics.stanford.edu/papers/smoke/) explain rolling smoke detail. This shot uses procedural advection and an approximate color ramp. It does not solve combustion, temperature or the fluid equations.

## Reproducing the field

Run `python tools/pressure-media.py` with NumPy, SciPy and Pillow. With no arguments it rebuilds only `studies/lab/assets/boiler-flow.rgba`. An optional directory argument also rebuilds the three legacy enamel maps from color, normal and ORM PNGs.

The 1 MiB file contains 64³ voxels in RGBA8 order, x changing fastest. Four periodic Gaussian bands, seeded with 152, supply vector potentials. Central differences yield curl vectors in RGB. Alpha holds an independent scalar. This use of a curl field follows [Bridson, Hourihan and Nordenstam](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf). Quantization and the animated deformation introduce approximation. The field drives an authored effect and does not predict flow, temperatures or vessel failure.

## Per-frame integration

1. Reconstruct a world ray and clip its interval to each emission region and the nearest opaque surface. Use a fixed screen-space offset for sampling. The same frame can be revisited without rebuilding history.
2. Advect through the periodic field. Apply further samples at smaller scales to roughen the boundary. Rotate coordinates around each moving roll so its surface turns as it advances. This combination of modeled volumes and finer procedural structure draws on [Guerrilla's Nubis research](https://www.guerrilla-games.com/read/nubis-cubed).
3. For each step, accumulate linear radiance with weight equal to the remaining transmittance times one minus the exponential of negative optical thickness. In the blast, estimate scattering from the flash with distance, local density and two samples along the chord toward the source. The samples use the moving roll coordinates and a coarser density estimate. See [Physically Based Rendering, section 11.2](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance) for the derivation of beam transmittance.
4. Store an opacity-weighted depth per layer. Where two layers overlap, fade between the two possible front-to-back orders over a 1.22 m interval centred on their mean-depth crossing. Both orders give the same transmittance. Supply the resulting color, opacity and depth to the lens pass. A single focus depth cannot resolve every overlapping transparent layer.
5. At the grate, 68 instanced streaks follow short rising paths. During the rupture another 3,132 follow drag-damped trajectories with gravity and a damped floor rebound. The shader projects both endpoints of each short exposure. The gas pass attenuates those streaks and the independently moving solid debris.

## Cost and checks

The CPU updates the plate weights, lighting uniforms and active streak count. The GPU bends the jacket and its normals, integrates the gas and evaluates the spark trajectories. The interactive gas target uses 66% of the scene's linear resolution up to approximately 336,000 pixels and follows the player's adaptive resolution. Offline capture allows approximately 1.58 million gas pixels. Empty intervals return early. The renderer bounds the firebox by the active pressure interval, skips unoccupied portions of the rays and stops at near-total opacity. Short intervals use fewer samples. Most of the earlier plumes fade over the first 0.42 seconds of the blast. The roof layer persists.

| Ray interval | Interactive step limit | Capture step limit |
| --- | ---: | ---: |
| Each valve | 28 | 42 |
| Firebox | 45 | 68 |
| Drifting steam and exhaust | 30 | 48 |
| Stack and ceiling | 23 | 38 |
| Rupture | 55 | 76 |

To check performance, include the room, gas, post-processing and presentation in the timing window. Verify the selected renderer, viewport, pixel ratio, and whether sound is enabled. A desktop touch layout cannot establish mobile GPU performance.

For a seek check, compare pixels at 6.50 seconds, advance to 14.55, then return to 6.50. Compare Steam, Firebox, Rupture, all five passes and both intensity endpoints. Inspect the floor and shell silhouette again at 14.90 and 15.00 seconds with and without gas to distinguish detached plating from a volume boundary.

## Reference gaps and implementation targets

### Stack and ceiling

Frames 228, 260, 280 and 333 show a dark, continuous trunk widening above the flue, with softer, lighter rolls underneath the roof. The earlier field mixed the trunk with the relief cloud and spread a nearly transparent layer throughout the bay. A rising plume turns outward into a thin, turbulent layer when it reaches the ceiling. [NIST’s ceiling jet report, page 12](https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nbsir84-2856.pdf#page=12) describes that turn. This gives us a direction of travel, with speed and spread estimated visually.

Start a narrow, optically thick column at the 0.287 m inner lip. Carry each pulse upward, splay it at the roof, then advect the leading edge radially. Compress the top of the eddies at the ceiling plane. Keep the dark centre continuous through the low part of each pulse. Let entrained air and the overhead light brighten the turbulent rim. Clip to opaque depth and move only fresh smoke with the stack. Check the column against the projected stack width and the bank against the upper frame corners. Seek back from failure and inspect the same volume from above the door.

### Checking overlapping streams

At 280 and 333 the widened ceiling bank can obscure the dark trunk even if its centre is fully opaque. The optical depths along a ray add, so the pale gas in front of a black column can dominate the view. [PBRT §11.2](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance) gives the transmittance relation. Thin the ceiling bank where the stack displaces it. Let the front bleed rise from the curved shell separately from the slow grate exhaust and cut the vertical relief flow once its pressure drops. Compare the flue silhouette from its lip to the roof and check that the end plate remains visible between streams.

For the lateral stream compare the width at the seat, the lamp and the far wall before increasing extinction across the entire volume. For the final rolls, vary the light that escapes through the advancing material with its local thickness, then recheck the bright area between 334 and 360.

### Relief, furnace and failure

The lateral stream at 112 and 156 has a translucent, tapered shoulder. Keep the lamp visible through it. The furnace pulse below has a broad, bright base, a long rolling tail and a dimmer underside. Once it stops, leave a short orange updraft. Keep the three side leaks separate over the jacket bands, with a warmer near leak as the seam opens. Check their spacing at 280 and 333.

The first flash at 334 comes from **both** ends of the lower jacket. At 336 the floor layer connects the outflows. By 344 the hot interior still lights a pair of broad, cooler rolls, with dark fragments passing between them. At 360 the rolls have overtaken the sides of the frame and a channel of light reveals the centre of the shell. [Feldman, O’Brien and Arikan](https://graphics.berkeley.edu/papers/Feldman-ASP-2003-08/Feldman-ASP-2003-08.pdf) distinguish the visible motion of soot and hot gases from the pressure wave. Use that separation to stage a fast flare, slower expansion of the opaque material and a delayed buoyant rise. Check the spread, bright area and debris silhouettes independently of average exposure.


### Reading the inside of a roll

Inspect frames 334–337 and 348–360 in Final, Effects and from behind the cylinder. The curve below the front plate is the leading edge of the first discharge. Give that edge a thin, expanding radial profile around the base of the barrel. Let a low flattened lobe carry it out along the deck. The two fronts share the same extinction field so the intersection stays continuous. Window the extra density to the first quarter second of the burst.

At each step in the rolls, estimate how much material lies between the sample and the flash. Evaluate the view direction in the same rotated frame as the light direction. A weak [Henyey–Greenstein lobe](https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions) makes the scattered contribution depend on the angle to the source. The hot gas still emits light on its own. Darken the dense head before the thin sheet and check the area and centre of each bright region separately. Hold a channel of lower optical thickness between the two cooling rolls so the metal is visible from the front. The centreline and width of that channel are world-space estimates from the film. They approximate the wake, without resolving fluid pressure against the moving sheet.

Use the dynamic range of the saved film to check the result. At frame 335 the hot roots and cold foreground steam need to coexist. At 360 the top edges should pick up a cooler room light, while the cavity still glows. Check the four moving fragments for loss of contrast when changing the glow pyramid.

### Ceiling light

At frame 280 the chimney crop had an average luma of about 39 and standard deviation of 13, against 53 and 27 in the reference. The soot needs to stay dark while the outside edge of the roll lights up. As described in [PBRT on the transfer equation](https://www.pbr-book.org/4ed/Light_Transport_II_Volume_Rendering/The_Equation_of_Transfer), light scattered toward the eye contributes along the path, with the intervening medium attenuating the result. Approximate the return from the high fixture in the thinner folds and reuse the rising flow coordinates to carry the ridges into the ceiling layer. Keep fresh soot concentrated around the flue and advect the front of the bank away from the pipe. Verify both the bright fold and the dark trunk during onset. The bank and the column have separate review windows.

### Why area alone misses the opening

In the fourth take, frame 335 has nearly the right average luma. Only 36% of the combined area above luma 192 is bright in both views. The strip in front of the saddle is 54 code values too bright, the tongue beside the door is 91 too dim, and the far hot edge is 43 too dim. Moving the exposure in either direction misses part of the effect.

Separate the position of the reacting gas from that of the opaque cloud. The [GPU Gems chapter on 3D fluids](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids) uses a reaction coordinate to control fire colour. [PBRT on transmittance](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance) relates the surviving light to the integrated extinction over a segment. In Pressure, let the gases escape alongside the lower door first. The two fronts meet later under the vessel. The outer spray sees the side fire while the denser centre screens it. Keep the light tied to the moving material and rotate around the tear to check the depth.

Reflections at grazing angles are sensitive to small changes in local slope. [PBRT on microfacet roughness](https://www.pbr-book.org/4ed/Reflection_Models/Roughness_Using_Microfacet_Theory) describes how surface roughness spreads the reflected energy. Check a tight and a broad response against the same two light sources, vary the normal on the slab and avoid an unbroken bright band where spray reaches the ground. Limit the reflected flash to the time before the cloud screens it.

## Distinguish a lens mismatch from a modelling error

Follow at least two depths at once. Mark a dial rim at the front, the furnace opening behind it and the caged lamps at the sides. Change the camera position with focal length and compare both the centres and the projected width and height of each round rim. Moving the eye changes the size ratio of objects at different depths. Cropping alone preserves that ratio. Keep the aperture and focus calculation on the same gate. [OpenCV projection and calibration](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html) describes the image and world coordinates. [Three.js PerspectiveCamera](https://threejs.org/docs/pages/PerspectiveCamera.html) takes the vertical angle in degrees. For a frame of width W, height H and focal length f in pixels, the vertical angle is 2 atan(H / (2f)) and the horizontal angle is 2 atan(W / (2f)).

For the instruments, inspect the stepped case, removable ring, window, hand, hub, printed face and threaded socket as distinct depths. See the [Ashcroft 1010 assembly](https://www.ashcroft.com/wp-content/uploads/2020/09/datasheet-1010-pressure-gauge.pdf) and [1009 case and ring](https://www.ashcroft.com/products/pressure/pressure-gauges/1009-25-35-pressure-gauge/). Take proportions from the film. Let the interior gasket and hand shadow fall on the print. Preserve a broad dark return on the spun case and a finer moving highlight on the rolled lip. Compare them in motion. [PBRT on conductor reflection](https://pbr-book.org/4ed/Reflection_Models/Conductor_BRDF) explains why the same disturbance looks different on bare metal and an insulating coating.

## Following the material across the room

A plume meeting a ceiling turns and spreads beneath it. When that current reaches a wall, material can return into the room and thicken the upper layer. See section 2.4 of the [NBS ceiling study](https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nbsir84-2856.pdf#page=16). For this shot, give the soot pulses a centre that leads the edges. Keep that delay as the dark trunk turns beneath the beams. Light the thin outer fold from the practical. Test the upper-left bay separately. In the renderer, the returning pocket integrates the length of a ray through a bounded ellipsoid, clips against opaque depth and uses the same opacity moment as the other flows. This approximates the visible circulation. It does not solve a room-scale pressure field.

For the explosion, compare the two cool centres and their bright rims independently. [PBRT on thermal spectra](https://pbr-book.org/4ed/Radiometry,_Spectra,_and_Color/Representing_Spectral_Distributions) separates a blackbody distribution's spectral shape from its normalization. Use a warm RGB approximation with independently changing strength in the shot. A colour in the graded film does not determine a physical temperature. [PBRT on volume integrators](https://pbr-book.org/4ed/Light_Transport_II_Volume_Rendering/Volume_Scattering_Integrators) explains how emission along the path contributes to the result. Weight the local fire and the reflected light by the remaining visibility on each segment. Let dense ash screen the near face and shade the curl from below. Follow the same moving material from a reverse angle.

At the deck, check the early reflection at the rear seam before the rolling shoulder overtakes it. The smaller light beneath the grate has its own specular return. The right wall catches the split through the pipe supports, with a deeper shadow behind the return pipe. Compare how long each light remains visible at floor level. An exposure change across the entire frame cannot move one reflection past the other.

## Recovering the direction of the flash

A measurement of a lit surface entangles its finish and the incident light. [Marschner's inverse rendering research](https://graphics.stanford.edu/~srm/thesis/index.html) describes estimating scene properties from photographs. [PBRT's light transport equation](https://www.pbr-book.org/4ed/Light_Transport_I_Surface_Reflection/The_Light_Transport_Equation) separates emission from incident light scattered toward the viewer. These ideas suggest a practical test for this shot. Lock the camera and exposure response, vary an illumination parameter, and measure its effect at several different angles and times. Carry the resulting material and light rig into a second set of frames. Use only changes that continue to make sense from an inspection view.

The first expanding lobe below the door and the rear breach have distinct paths to the floor. Follow a reflected ray from the eye off the wet slab, compare its direction to each opening and let normal variation spread the return. The rear tear becomes visible before the larger cloud reaches the floor. Its return is brief. A little later, airborne dust blocks the longer path but leaves the nearest light visible. On the back wall the original shadow from the furnace changes because light now arrives from the other side of the jacket. Let the return light wrap around the service pipes. Keep the existing angular falloff, normal detail and shadow from the actual solid parts.

For the trial on frame 335, measure the upper wall at x355–408, y36–100, the upper flue at x219–268, y33–84 and the visible deck at x318–422, y246–259 on a 472 by 268 picture. These are inspection areas. Define the paths on the materials in metres. A shift in the inspection camera must move the highlights and silhouettes with the geometry. In particular, raising a global exposure to light the wall also brightens an already bright flue.

## Furnace return and roof coupling

Compare three changes in separate runs. First adjust the floor response with the gas motion fixed. Then vary the density of the low return while keeping the grate and the opaque surfaces fixed. Finally inspect the upper third of the room, including the two fixed lamps and the crown valve through the drifting steam. The lit underside of a flow needs a separate response from the unlit carbon core. Raising scattering across both together cleared the instrument silhouette, but overlit the ceiling in the first full-resolution trial.

In the seventh capture, a clipped volume immediately below the door admits reflected light and partially hides the black saddle as the plume rises. The low cloud dissipates at release. The floor reflects the hot seam across the opposite wet edge, where the long light path is still open. In the ceiling flow, the momentum of the dense centre carries it straight up for a short distance after the lighter edge has already turned. Widening the flow too early hid the dark pulsing core. A narrower core and thicker outer shoulder preserve the intermittent outlet in the orbit view.

The coupled light and motion checks matter here. The stationary crown silhouette at rest becomes harder to measure against bright moving steam. Compare its attached valve at rest and during recoil in the same view before adjusting the flex. Confirm the result on the encoded film and in the smaller interactive rendering buffer using the original tracking windows.

## Following the flash out to the walls

The largest remaining full-frame difference occurs as the room fills, nine frames after release. Inspect the exposed ceiling between the hot edge and the left post, the far end of the right girder, the near valve bank and the dark passage through the middle of the torn jacket. The bright areas can match in size while the fixtures around them receive very different amounts of light.

[Sun and colleagues on single scattering](https://publications.ri.cmu.edu/a-practical-analytic-single-scattering-model-for-real-time-rendering) explain how a light can scatter toward the viewer along the path to a solid surface. [The Decima lighting presentation](https://www.advances.realtimerendering.com/s2017/DecimaSiggraph2017.pdf) discusses the apparent size of sphere lights and the direction of highlights. A useful approximation here treats the luminous front and the rear breach as separate extended sources. A broad hot roll lights faces which see only its edge. A narrow bare point can leave the same faces entirely dark.

Measure the distance along a ray to the closest point to each source. Clip the contributing interval against the real surface. A soft column of light through the smoke should terminate at that surface and should disappear when the source is behind the eye. Use the existing depth moments of the volume for the strongest occlusion. The far wall and the nearer smoke need different amounts of fill. Validate at a second view angle to distinguish a highlight anchored to the material from a flare that belongs to the lens.

For the valve bank, compare the projected ellipse of each wheel to its hub position. Turning the whole bearing around its vertical axis changes both the apparent rim width and the lateral reach. Tilting the rod toward the floor can change the height of the hub without moving its case, but breaks the horizontal drilling through the casting. Keep the bearing and its wheel on one horizontal axis and fit the camera and socket together.

### Contact and reverse playback

Clip a steam ray to its supported distance from the seat. Before searching along that interval, reject rays whose transverse ranges cannot reach the widest possible cone, including the extra width during shutoff. At the barrel, check the joint in the moving vessel's coordinate system. Check the upward exhaust and the crown in the fixed room. Only reject an entire chord when all three tests miss. The original sample positions stay in place along a surviving barrel ray.

The valve bore, spindle, wheel centre and torus normal must share a line. Check the actual shaft endpoints before static batching. The surviving pivots also permit a second check of height, reach, direction and offset in the running scene. Do this at both viewport sizes. Projection and focus can change the apparent slope of the visible rim.

The exposure pass takes both the current flash intensity and the height of the rising light. Set both values before the first draw even if the new values are zero. For a regression test, sample a quiet frame, jump into the flash and return to the quiet frame. Capture the first draw immediately. A second draw can hide a stale light.

## Light on the two sides of the aisle

At first release, the hottest pixels remain between the core of the plume and the ground. The light on the edges of the room arrives before the broad peak of the fire. The right flange stays cool on its sheltered face and catches orange on its narrow return. At the other edge the wall behind the gauges receives light through the gap beside the bearing. Early in the pan this light is still present while the rest of the aisle is dark.

The [light interface in Physically Based Rendering](https://pbr-book.org/4ed/Light_Sources/Light_Interface) describes the set of directions subtended by a finite source at a surface. For a realtime approximation, use the orientation of the rolled edge, its position in the room, the height of the advancing front and its apparent width. Use a separate rise for the initial light through the slit and the broader reflection off the floor. Let roughness and flaking oxide locally interrupt that reflection. Verify the colour on the dark side of the post and the occupied area of the flame separately. Increasing exposure everywhere washes out the moving rim.

### Finding the cost of an image

Record the time of the solid pass, the media passes, the lens preparation, the six diffusion levels and the final exposure separately. Include the period when both media passes run. A cold frame after a seek can include additional shadow and shader work. Alternate complete frame tests in the two versions to check whether the isolated result persists. Use the same drawing buffer and shot times.

[AMD's depth of field technique](https://gpuopen.com/manuals/fidelityfx_sdk/techniques/depth-of-field/) distinguishes focused areas from large blur kernels. If kernel cost dominates, small circles can use fewer taps, provided both foreground reach and shutter travel are small. [Microsoft's shader optimization guide](https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/dx-graphics-hlsl-optimize) discusses avoiding expensive work in coherent branches. In a volumetric pass, check whether the source actually contributes to the interval before taking samples. Compare the last few visible wisps through the first flash before accepting a speedup.

A costly wall material can run behind a solid gauge or drum and contribute nothing to the frame. [GPU Gems on pipeline performance](https://developer.nvidia.com/gpugems/gpugems/part-v-performance-and-practicalities/chapter-28-graphics-pipeline-performance) recommends submitting large opaque occluders first so the hardware depth test can reject hidden pixels. Test a coarse split between the foreground, the machinery, the floor and the walls. Retain ordinary depth testing, transparent order and the original map resolution. Check contact seams where nearly coplanar objects meet.

## Following the separated flow

The first sheet of burning gas curves around the lip of the lifting jacket. Keep its shape attached to the moving steel while the two plumes beneath it continue in the room. The deepest shadow belongs inside the bend. Add radiance at the leading edge and entrain cooler gas into the lower return. Compare the position of the dark passage as well as the total bright area. [Feldman, O’Brien and Arikan](https://graphics.berkeley.edu/papers/Feldman-ASP-2003-08/Feldman-ASP-2003-08.pdf) separate expansion from advected material. [Nguyen, Fedkiw and Jensen](https://graphics.stanford.edu/~henrik/papers/fire/) distinguish the flame front from the material moving around it. The shot uses local analytic approximations to those behaviours.

Measure the first horizontal plume at several distances from the door. Its centre can rise at the entrance, descend and then turn upward again. A single angle fitted to its tip misses that sequence. The [opening jet experiments](https://www.jstage.jst.go.jp/article/aije/89/825/89_659/_article/-char/en) give useful context for the heating of the surrounding wall. The furnace test uses a moving hot core, a cooler entrained layer and a delayed return alongside the opening.

For gauges, inspect the moving hand separately from the case, ring and window. See the [Ashcroft 1009 construction](https://www.ashcroft.com/products/pressure/pressure-gauges/1009-25-35-pressure-gauge/) and the [conductor reflection discussion in Physically Based Rendering](https://pbr-book.org/4ed/Reflection_Models/Conductor_BRDF). The paper and enamel retain their print when a small specular reflection crosses the rolled rim. Look at the narrow strip of wall below a case when judging its brightness. A reflected strip which works during the pan can be much too strong in the close view.

### Capture colour and motion

[FFmpeg's filter reference](https://ffmpeg.org/ffmpeg-filters.html#scale) describes sample range, colour matrix and output pixel format. A matrix tag in the bitstream only describes how to interpret the stored samples. Compare a full-range JPEG decoded through RGB before conversion to limited-range BT.709 against a direct conversion. Decode the resulting H.264 at the same size for both tests. Preserve the original audio packets and time base.

If a fixed lamp is moved, recheck the apparent rocking using its actual centre as well as the original tracking neighbourhood. At this scale the low valve travels about 1.56 pixels. A tenth of a pixel in the reference motion can move the relative error by more than six percentage points. Use the same neighbourhood size, optical flow and detrending in both comparisons. Keep the original marks for the release gate.
