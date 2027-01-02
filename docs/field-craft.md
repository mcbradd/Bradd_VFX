# Character work, physical effects and game feel | field guide

The numbered sections follow the supplied posts. Each experiment isolates a failure that can be observed in a small scene. The measurements below come from original fixtures, public project documentation and one live asset inspection. Source footage supplied design references. Model speed, cost and production quality depend on the host and the shot.

For character work, start with [deformation and part construction](human-performance.md) and [baking and real-time delivery](humanoid-rendering.md). The [Ashfall plan](ashfall-operator.md) applies the tests to a repair at a laboratory hatch. See [Ashfall production methods](ashfall-methods.md) for the scene and effects.

## Run the checks

Use Python 3.12+ with NumPy, SciPy, OpenCV and Requests. Run from the Pages checkout. For the optional WebGL 2 test, install Python Playwright and use an installed Chrome. The board is a diagnostic image generated from analytic silhouettes. Keep it outside the checkout.

```powershell
python tools/field-craft.py
python tools/field-craft.py --glsl --board "$env:TEMP/field-craft.png"
python tools/field-craft.py --catalogue
```

The last command reads public OpenGame metadata and two GLBs into memory. It inspects headers, index counts, joint bounds, normalized weights and animation metadata. It writes no character files. Network results can change. All other tests use local inputs. The experiments do not require downloads of external scripts, commercial API calls or model weights.

<a id="post-10"></a>

## 10 · Match the beat before the shader

The comparison places a generated clip and a real-time GLSL rendition side by side. The five effects include a chained ring, a trail of ice spikes, a bright drawn path, crossing arcs and a bell above water. Extract one event sheet per effect. Record the onset, apex, fade, contact position, world scale and camera. Rebuild the timing as curves, make the trigger repeatable, then look for a sliding base or detached glow from a second angle. A generated clip can guide motion without defining a usable particle system. [Post 10](https://x.com/kevin_t_ngo/status/2133664950212342063)

For a new effect, use an image reference for silhouette and value grouping. Nano Banana 3 is a Gemini image model. Muse Video 2 accepts image references and can generate footage from a first frame. The fal endpoint also accepts multiple references, indexed by their order. Log input order, generated duration and elapsed queue time separately. The reported five clips in about two minutes is one author's experience. [Google image generation](https://ai.google.dev/gemini-api/docs/image-generation) · [Meta video guide](https://dev.meta.ai/docs/muse-video) · [fal endpoint](https://fal.ai/models/meta/muse-video-2/reference-to-video/api)

**Trial.** A one-second expanding pulse used 49 samples on a 512 px render. Linear interpolation between the endpoints missed the analytic ring radius by up to 53.085 px. Five evenly spaced keys reduced the maximum error to 8.136 px. A WebGL 2 fragment shader rendered those five-key samples. Reading a radial scan from each of 49 actual draws gave a maximum centroid error of 0.098 px against the fitted curve. Add keys around the acceleration or fit the easing itself before adjusting bloom. This trial measures a synthetic motion target and shader output, with no inference timing claim.

**Pressure timing study.** In [the boiler room](../studies/lab/?study=smoke), scrub from 13.88 to 13.92 seconds. The hiss builds before the seam opens. Frame 333 holds the steel and frame 334 shows the first flash. A windowed analysis of the original stereo mix separates low impacts from high-frequency hiss. Sample both curves at the current media position, including on reverse seeks. Follow the [cue sheet and shader references](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/pressure.md) to reproduce the shot and test a slow frame during playback.

**Read the instrument bank.** Pause at 3.96 seconds and orbit the three gauges in Clay. Each handwheel sits squarely on its spindle. Check the threaded collars, then switch to Final and follow the shadow of the needle across the enamel. Watch how the dial rims narrow as the camera moves past the manifold. Compare the wheels against the firebox and the two fixed lamps to judge the lens. [Camera and gauge notes](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/pressure-effects.md#distinguish-a-lens-mismatch-from-a-modelling-error)

**Follow the smoke.** Pause at 11.8 seconds and orbit above the furnace. Follow each pulse of black smoke up the chimney. The centre rises first, the edges curl under the ceiling and smoke collects in the bay above the gauges. Keep the white relief steam on a separate path so it cannot erase the column. [Ceiling jet research](https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nbsir84-2856.pdf#page=16) · [Volume and lighting notes](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/pressure-effects.md)

**Check the rocking.** Track a handwheel against the two fixed lamps from frames 318 to 333. Subtract camera motion before measuring the swing. Watch the lower frame in Clay as the barrel rises, then use Split to see how the jacket bends around the rivets. [Rig and deformation](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/pressure-foundry.md) · [Film comparison](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/pressure-fidelity.md)

**Read the flash.** Stop the film at 13.96 seconds and switch between Final and Effects. Follow the curved edge under the boiler down to the floor. The thin sheet lights first. Thicker rolls carry the soot outward. A small white core can reach full brightness while most of the room stays dark. Compare the bright area as well as the peak frame. For motion checks, [track nearby points](https://docs.opencv.org/4.x/d4/dee/tutorial_optical_flow.html) on each fitting. Watch for a plume crossing the tracked patch. A moving cloud can make a fixed edge appear to shift.

<a id="post-18"></a>

## 18 · Test the generated rig under rotation

Rigel3D jointly predicts surface geometry, skeleton, skin weights and semantic joint labels from a single image. The video shows a moving figure with a skeletal overlay. The inference repository describes GLB and FBX export, with Blender needed for FBX. Its tested setup uses Linux, Python 3.10, PyTorch 2.4.0 and CUDA 11.8 on an NVIDIA GPU with at least 24 GB of VRAM. Verify the model and dataset terms separately from the code license. [Post 18](https://x.com/DimmensCK/status/2137790727115686290) · [Rigel3D project](https://nchatzis.github.io/Rigel3D/) · [Inference and export](https://github.com/nchatzis/Rigel3D)

**Trial.** A ring with equal weights between two bones retained 86.60%, 70.71% and 50.00% of its radius under 60°, 90° and 120° axial twists using linear blend skinning. A rigid half-angle rotation retained the full radius in each case. This is a controlled twist, distinct from elbow flexion. Check rest matrices, joint indices, per-vertex weight sums and the axes of the target skeleton. Then test a crouch, twist, reach and shoulder lift. Inspect the seam and fingertip contacts in close-up. If the radius collapses, spread the twist across helper joints or test an alternative blending method in the target renderer. This fixture tests the deformation principle without running the model. [glTF skinning](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#skins)

<a id="post-23"></a>

## 23 · Isolate one effect before importing a demo

The original list includes 12 browser examples and links to a separate 20-project tool list. The linked material ranges from standalone scenes to reusable modules. The individual projects identify their code as MIT, including Hyper Mix in its README and package metadata. Preserve each project's license and copyright notices. Check separately licensed audio, imagery, branding and third-party dependencies before distribution. [Post 23](https://x.com/nagi_aiwatch/status/2137854143179989061) · [Related tool list](https://x.com/nagi_aiwatch/status/2137404009921319067)

| Example | Technique to isolate | Production check |
| --- | --- | --- |
| [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) | Impulse, dye advection and pressure projection | Test pointer coordinates and lower the simulation grid independently of display size. |
| [Wave Ride](https://github.com/StarKnightt/wave-ride) | Barrel profile, spray and transmitted light | Check the moving horizon, wave occlusion and the time to first WebGPU frame. |
| [Force Field VFX](https://github.com/lejrimostfa/force-field-vfx-threejs) | Deflect a fire jet at the shield | Measure cold shader compilation separately. The project warns of roughly 20 seconds on first load. |
| [Bolt](https://github.com/spite/codevember-2026/tree/main/21) | Grow a branching discharge through an implicit glass volume | Use a worker for the branching tree. Lock the delayed strike to the finished path. Check the separate sound credits. |
| [three-painterly](https://github.com/minchenlee/three-painterly) | Scrub baked debris or apply a brush pass | Check the WebGL 2 and Three.js r160+ requirement. Compare the same event before and after seeking. |
| [WebGPU Galaxy](https://github.com/dgreenheck/webgpu-galaxy) | Compute particles, dragging and bloom | The documented ceiling is 750,000 particles. Measure fill rate, memory and drag response on the actual target. |
| [Hyper Mix](https://github.com/edankwan/hyper-mix) | Morphing and particle choreography | The manifest references a local Three.js build and Browserify. Port the behavior into the host renderer first. |
| [Fabric](https://github.com/holokat/simulation-studies/tree/main/fabric) | Pull, pin, cut and burn a sheet | Compare stretch at pins and ensure the cut affects the solver as well as the surface. |
| [Volumetric Aurora](https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_volume_aurora.html) | Integrate emission along a view ray | Check motion at the horizon and cut the ray steps in a second quality tier. Match the example to its Three.js revision. |
| [Volumetric Particle Flow](https://github.com/dli/flow) | Accumulate particle density and lighting | Inspect self-shadowing separately from point size and test whether camera rotation reveals particle sheets. |
| [Three Stylized](https://github.com/Steve245270533/three-stylized) | Wind-driven instanced grass | Track visible blades, alpha overdraw and whether grass bases remain attached on slopes. |
| [00GameDevs VFX Library](https://github.com/00vchannel/00GameDevs-VFX-Library) | Select one procedural effect and control its lifecycle | The current README lists 109 effects and 38 shared runtime modules. Include the selected effect's imports, check the bundle and release resources on removal. |

**Trial.** A periodic 64 × 64 field with seeded random velocities had root-mean-square divergence 2.025 before pressure projection and 8.14 × 10⁻¹⁶ afterward. The paired finite differences and Fourier solve suit this periodic fixture. An obstacle needs explicit boundary treatment. A second test reproduced all 61 reverse samples for 512 analytic ballistic particles by evaluating positions at the original times. For debris with collisions, retain a cache or deterministic state snapshots. Reverse integration of a dissipative simulation can diverge. These are independent tests of the fluid and rewind techniques. They give no throughput estimate for the listed projects.

<a id="post-24"></a>

## 24 · Inspect the actual asset before budgeting

OpenGame advertises 2,375 characters and 168 animation presets. Its remote MCP and public read-only API support discovery. The standard GLB can contain all clips. The smaller variant requires Draco and WebP support. Treat a compatible loader as part of the delivery budget. The asset license allows use in finished games, including commercial and browser games, and forbids redistribution as an asset library, package, template or tool. Link to the catalogue when teaching the workflow. [Post 24](https://x.com/Jackmudr/status/2137673949639225809) · [OpenGame API and loader notes](https://github.com/opengamehq/game-character-database) · [Asset license](https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md)

**Trial.** The public Istra Flint of Observatory entry listed 194,323 triangles. Both fetched GLBs contained 579,516 triangle indices, giving 193,172 triangles. Each had 203,204 vertices and 52 joints. Every normalized weight sum was exactly one and all joint indices were in range. The bare GLB measured 14,327,084 bytes. The animated GLB measured 24,833,232 bytes, with 168 clips. Its standard run had 53 channels over 0.7333 seconds. These are structural checks. Test root motion, foot planting, decoder cost and pose quality before selecting a character. [Sample metadata](https://characters.opengame.io/v1/characters/istra-flint-of-observatory)

**Surveyor field test · Foot planting on endless terrain.** In the [leg articulation study](../studies/lab/?study=walker), select Effects and pause while one tripod is airborne. Advance the clock through touchdown. A planted foot holds its world coordinate while traction permits. A stance anchor uses the same triangle diagonal as the rendered ground. Return the surface height at the contact point, estimate its slope across the shoe, then solve the two rigid links from the tilted ankle pivot. Use a separate knee pole for each mounting angle. Use [Inspect pistons](../studies/lab/?study=walker&view=pistons) to check the two sliding stages against the distance between their pins. The [rig, terrain and physical lens notes](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/surveyor.md) include a repeatable test for drift across tile boundaries.

**Balance and grip experiment.** Follow the cyan markers in [Route view](../studies/lab/?study=walker&view=route) with Scurry. Surveyor climbs low shelves, steers around tall blocks and descends the far slope. Reduce Rocks to zero and compare the straight route. Keep the seed and time fixed. Increase Rocks and Craters to place load-bearing outcrops and rimmed depressions across the tripods. Elevation scales vertical relief. Frequency changes the spacing of rises in the ground. In Effects the white sphere marks the center of mass. Shift it sideways to redistribute the vertical loads shown at the feet. Raise Mass to compress the suspension, then reduce Grip until a bar turns red. Watch that foot move downhill during stance. The [terrain and support research](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/surveyor-research.md) connects Apollo surface observations, foothold planning, friction constraints and load transfer to the experiment.

<a id="post-26"></a>

## 26 · Build a turntable before fitting details

Use a consistent A pose and eight views at 45° intervals. Create a second face sheet if expression fidelity matters. Preserve the camera height, focal length, center, scale and floor across the sheet. Compare the brow, mouth and ear landmarks independently of the overall silhouette. Generated views can disagree about hair, costume seams and the back of the head. Choose a canonical design and document conflicts before refining geometry. [Post 26](https://x.com/EvanFurniss/status/2137652826583322942)

**Trial.** A 300 × 300 orthographic figure composed of ellipsoids had the head and torso depth reduced to 65% of the reference. The front and back matched perfectly. Across eight views the mean intersection over union was 0.9229, with 0.7586 at the worst side view. Changing depth to 95% raised the mean to 0.9889 and the worst to 0.9694. Use the side and oblique views to find a missing dimension before spending time on materials. This toy figure isolates one defect. The author's eight-to-ten-hour iteration estimate concerns their own project.

<a id="post-27"></a>

## 27 · Compare cloth solvers on the same take

Physika provides a Blender bake path and a standalone Python workflow. Its publisher reports 58 clean cases in a 61-scene suite. The current benchmark notes distinguish 8 clean Blender results at defaults with self-collision enabled, 17 on the same tuned scene files and 42 after searching settings. Four initially misoriented collision setups were corrected. The clean criterion allows shallow body intersections and stretch up to four times rest length. It does not score the appearance of folds. The 28× peak timing is a developer measurement on particular scenes. The project also notes cases where small cloth runs faster in Blender. [Post 27](https://x.com/ravisparikh/status/2137637143711531039) · [Physika methodology](https://github.com/voyager-so/physika/blob/main/docs/benchmarks.md) · [Cloth setup](https://github.com/voyager-so/physika/blob/main/docs/cloth.md)

Use metres, a fixed sample rate, matched mass per area, collision thickness, animated obstacles and identical output frames. Report solver time, peak strain, self-contact and penetration separately. Keep warm-up and cache writing in distinct timings. For baked deforming fabric, choose a vertex animation texture or a short morph sequence. The standalone direct GLB animation path handles rigid transforms. A recorded take needs a separate runtime collision policy. [Game export](https://github.com/voyager-so/physika/blob/main/docs/game-engines.md)

**Trial.** A 75-point pinned arc followed a moving circular obstacle for two seconds at 120 Hz. The prototype used a banded length-constraint solve plus radial contact projection. Both six and sixteen iterations kept a 2 mm minimum vertex clearance. The first setting reached 577.35% peak extension relative to rest length. Sixteen iterations cut peak extension to 1.30%. The lower count would pass a simple penetration check despite severe stretching. This deliberately difficult cross-section has no area, self-collision or material model. It tests acceptance criteria independently of Physika and NeDO.

<a id="post-28"></a>

## 28 · Locate errors with OpenCV

Freeze the camera, resolution, visibility and pose before taking a binary object mask. Calculate intersection over union as shared foreground divided by the union. Track a worst-view score alongside the mean. For the inspection sheet, show shared pixels in green, missing pixels in amber and excess pixels in magenta. Use the difference mask to crop the defect with enough context to identify the affected feature. Inspect depth and normals separately for interior seams. [Post 28](https://x.com/JamesDa55049936/status/2137798269770076571) · [OpenCV contour and bounding operations](https://docs.opencv.org/4.x/d3/dc0/group__imgproc__shape.html)

**Trial.** In the figure from post 26, the largest mismatch occupied a 69 × 170 px bounding box starting at (116, 15). The corrected model's worst score improved on three held-out angles, 22°, 112° and 247°, from 0.9254 to 0.9888. The optional board renders the eight fitted angles before and after the edit. Review the approved target at the same distance and inspect held-out lighting separately. The fixture uses masks alone. A good silhouette cannot demonstrate healthy topology or recover hidden geometry.

<a id="post-29"></a>

## 29 · Verify the head fit and the near/far budget

The quoted recording identifies the workflow as turntable-person and shows separate face and body turntables. The name in the post is transposed. Google's project is GNM, and this recipe uses GNM Head. It fits a head to the video, refines its silhouette, builds a body and garments, and exports near and far GLBs. The pipeline documents six motions, 14 expressions and blinking. The recording shows 49,556 near and 8,522 far triangles for that one subject. [Post 29](https://x.com/PromptoReality/status/2137595361539871112) · [Quoted recording](https://x.com/PromptoReality/status/2137565833631305851) · [turntable-person](https://github.com/kesusugar/turntable-person) · [GNM Head](https://github.com/google/GNM/blob/main/gnm/shape/README_HEAD.md)

Treat focal length and crop as calibration inputs. Hold the profile and jaw out for review, then test eye closure and the face under sun, shade and night lighting. The author's published examples include manual review and several stages of fitting. Allow for camera calibration and iteration beyond the quoted 20-minute run. The project distributes instructions and tools. Fetch GNM separately and preserve its Apache 2.0 and tongue-mesh MIT notices. [Setup](https://github.com/kesusugar/turntable-person/blob/main/SETUP.md) · [Notices](https://github.com/kesusugar/turntable-person/blob/main/NOTICES)

**Trial.** Recounting all three published examples gave near/far pairs of 47,289/7,169, 53,277/8,657 and 54,689/8,708 triangles. The totals reconcile exactly. The first near mesh falls short of the stated 48,000–55,000 range and the third far mesh exceeds its 8,700 ceiling by eight triangles. Check both counts on the shipped files. A separate 528-vertex parametric limb retained the same topology when its radius changed by 10 mm and its elbow rotated by 90°. The endpoint moved 707 mm. This checks the shape/pose contract with a toy mesh. No GNM inference ran here. [Published measurements](https://github.com/kesusugar/turntable-person/blob/main/EXAMPLES.md)

<a id="post-31"></a>

## 31 · Fit the body before the costume

The seven illustrated stages of Aurora document a skeleton assembled from anatomy references, muscle volumes, skin, hands, garment fitting and animation. The author describes correcting a shoulder from the skeleton outward and using a hand turntable to resolve a bad thumb. In a hands-on-hips pose, the suit separated by up to 20 mm at shoulders and elbows. The revised sequence moved the body first and checked the garment afterward. Use licensed references and document the origin, scale and anatomical assumptions of each layer. [Post 31 and breakdown](https://x.com/sam_builds/status/2137692576748580957)

**Trial.** A layered arm section had 4 mm neutral clearance. A localized 9 mm increase in the underlying volume left a 5 mm overlap. Rebuilding the shell from the deformed surface restored 4 mm. The fixture uses radial measurements at corresponding stations. On an actual rig, test signed distance and intersections through the motion. In a second timing fixture, staggered hip, chest, head and hand curves first moved on frames 1, 3, 5 and 7 and reached the same final value. Compare the contact frame and overall balance before adjusting delay for style.

<a id="post-33"></a>

## 33 · Make timing and player feedback testable

Start with the fixed simulation tick. Log press, release, ledge departure, landing, action consumption and recovery. Make the first press after a missed jump observable. Use separate clocks for simulation, hitstop and UI feedback. The Japanese summary groups 20 techniques. These are tuning candidates whose effects depend on camera scale, movement speed and game genre. [Post 33](https://x.com/makeryinc/status/2137837435342233735) · [Original illustrations](https://x.com/Jessica74087045/status/2137682677822079089) · [Celeste timing examples](https://www.mattmakesgames.com/articles/celeste_and_forgiveness/index.html)

| Area | Controls and acceptance check |
| --- | --- |
| Movement | 1 permits a jump briefly after leaving a ledge. 2 buffers a press before landing. 5 increases downward gravity. 6 shortens a jump on release. 17 restores dash on landing. Sweep the timing boundaries and require one action per press. |
| Combat | 4 trims the hurtbox. 8 allows post-hit dodge cancellation. 10 gives a timed dodge immunity window. 11 corrects a near miss. 12 preserves one final hit point once. Show the actual bounds and replay both a hit and a miss. |
| Readability | 7 leads the camera. 9 telegraphs an attack. 14 limits simultaneous attackers. 15 warns about attacks from outside the screen. Verify warning time at every supported aspect ratio and with audio disabled. |
| Impact | 3 briefly pauses motion. 13 trails the health bar. 18 layers a transient, body and tail. Keep UI and feedback clocks advancing when the simulation pauses. |
| Learning | 16 attracts nearby pickups. 19 restarts close to the failed obstacle. 20 teaches safely, tests the skill and then varies a rule. Measure retry time and check that an unearned pickup cannot cross a wall. |

**Jump grace in Celeste.** Ground contact refreshes a 100 ms timer. Each airborne update subtracts elapsed time. When the player jumps, the game consumes the buffered press and clears the timer. The local fixture below uses the same duration to test both sides of landing. [Ground contact and countdown](https://github.com/NoelFB/Celeste/blob/1b0ce45c75e05649ae91b44a8bb6b196684e4352/Source/Player/Player.cs#L714-L720) · [Jump consumption](https://github.com/NoelFB/Celeste/blob/1b0ce45c75e05649ae91b44a8bb6b196684e4352/Source/Player/Player.cs#L1660-L1664)

**Trial.** A 100 ms window accepted three, six and twelve early or late ticks at 30, 60 and 120 Hz. The next tick outside each boundary failed. A held input consumed at the first landing did not trigger another jump. A nominal 50 ms freeze rounded to 66.67 ms at 30 Hz and matched 50 ms at 60 and 120 Hz. Use a high-rate simulation or track fractional time when freeze duration matters. The fixture exercises timing and consumption, leaving player preference and the other interventions for playtesting.

**Listen for the attack.** The first impact reaches full strength in 1 ms. The second takes 30 ms. Both use the same noise, peak level and tail. Listen for how the first hit cuts through sooner. [Build notes](../docs/four/timing-results.md)

<audio id="impact-attack" aria-label="Impact attack comparison, sharp then soft" controls preload="none" src="impact-attack.wav" style="max-width:100%"></audio>
<script type="module" src="impact-attack.js"></script>

<a id="post-35"></a>

## 35 · Separate foam coverage, bubbles and caustics

Intertidal's Cove combines a simulated surface, whitewater particles and a lit pebble bed. The source video tracks the progression from flat foam to clustered bubbles. Pause the live scene and compare Beauty with Clay, Particles, Wetness and Mesh at the same moment. Inspect contact around the rock, then watch the patch fade as the water pulls away. [Post 35](https://x.com/jeantimex/status/2137803101583368381) · [Cove](https://jeantimex.github.io/Intertidal/?scene=cove) · [Intertidal](https://github.com/jeantimex/Intertidal)

The project converts counts into a coverage map using a separable 5 × 5 binomial blur. Its layer normalization accounts for cell area and particle budget. Cohesion uses a spatial potential. For caustics, refract light through the moving surface and estimate the changing footprint on a receiver plane. A single plane can misplace highlights on deep water or steep walls. [Foam thickness shader](https://github.com/jeantimex/Intertidal/blob/main/web/src/shaders/whitewater/raft.wgsl) · [Whitewater](https://github.com/jeantimex/Intertidal/blob/main/docs/whitewater.md) · [Caustics](https://github.com/jeantimex/Intertidal/blob/main/docs/caustics.md) · [WebGPU Water](https://github.com/jeantimex/webgpu-water)

**Trial.** On a seeded 96 × 96 Poisson count field, the normalized blur reduced standard deviation from 2.833 to 0.796 while preserving a constant input. Of 200 small bubbles, 16% in a uniform scatter were within 0.055 normalized units of a large center. Ring placement around 20 large bubbles raised that to 100% by construction. A smooth edge fell to 0.394 opacity at 85% of the radius and zero at the boundary. A one-dimensional refraction approximation conserved 4,096 samples and produced light intensities from 0.719 to 1.531 times the mean at a receiver depth of 0.25. These diagnostics test the components separately. Use actual motion to check breakup, advection and temporal shimmer.

**When a wave still looks like a displaced plane.** A field y = h(x,z) gives each vertical line one intersection. A breaker needs several. Watch it in side view with the sky hidden and the surface in clay. If the crest never projects past its support, adding tessellation or noise cannot fix the missing geometry. Track steep, converging fronts, then attach a separate sheet with a leading edge that travels forward, curls down and returns to the surface. Vary its span, age and direction along the front. Stop at solid rock. The [breaking-wave method of Thürey and colleagues](https://cgl.ethz.ch/Downloads/Publications/Papers/2007/Thue07b/Thue07b.pdf) explains why the extra geometry matters.

**Follow the landing through the water column.** Tie the crest, spray, foam, entrained air and wake to one event. Leave small bubbles below the interface and carry them sideways while they rise. Let turbulence decay more slowly than the splash. Independently carry sediment close to the bed, with lift driven by local shear and a settling term. In quiet water keep weak circulation and residual air near rough ledges. A uniform brown layer across the pool hides depth. See [guided air and wet foam](https://www.wetafx.co.nz/assets/Uploads/PDFs/2022-Guided-Bubbles-and-Wet-Foam-for-Realistic-Whitewater-Simulation.pdf) and [sand under oscillatory flow](https://doi.org/10.1017/jfm.2016.246).

**Spend triangles on outlines.** Compare projected silhouettes before and after simplification, especially at water level. Transfer albedo, tangent-space normals and occlusion/roughness/metalness from the dense scan to padded UV islands. Preserve sRGB only for color and keep moving wetness, shadows, reflections and refracted sun separate from the bake. Test the dry and wet material in the same view. [Tide Pools implementation and audit](https://github.com/mcbradd/Bradd_VFX/blob/main/docs/tide-volume.md)

<a id="post-37"></a>

## 37 · Measure neckline freedom as well as contact

The quoted demonstration shows a single dress over a moving body. Its 75 samples include 60 side points and 15 central ones. The reported medians were 2.36 mm at the sides and 16.17 mm in the center. The creator used NeDO for cloth and a reduced-order finite-element model for soft-tissue contact, with an offline 120 Hz simulation. Treat the gap distribution as an observation for this garment. NeDO's published solver benchmarks use different setups and report their own timings. [Post 37](https://x.com/nagi_aiwatch/status/2137867504878010587) · [Original demonstration](https://x.com/MENGYIZHANG10/status/2137807935019598166) · [NeDO paper](https://arxiv.org/abs/2612.31513) · [Reference implementation](https://github.com/zhojyu/nedo)

**Trial.** The pinned-arc fixture from post 27 measured the two endpoints and midpoint independently. With sixteen constraint iterations, the side medians stayed at 2.00 mm and the center median reached 14.27 mm. The center varied across 2.82 mm over the take. Inspecting only the minimum gap would hide that movement. A real garment needs surface samples in persistent material coordinates, an animated body-space distance query and separate metrics for collision, stretch and sliding. This proxy uses one-way contact on a rigid circle and has no tissue deformation or friction model.

<a id="post-38"></a>

## 38 · Allocate topology where the joint changes shape

The cited dragon breakdown describes a high-detail sculpt, a lower-density game mesh and a posed rig. Use the sculpt to settle the silhouette. Retopologize the deforming regions with planned edge flow. Then bake fine surface detail. Retopology changes connectivity and baking transfers appearance. Place joint loops before binding and review both the outer stretch and the inner fold. Compare the decimated mesh under a grazing light and check the final camera distance. [Post 38](https://x.com/xKaka1456/status/2137843311092383907) · [Original character breakdown](https://x.com/Southclaws/status/2137628757951209720) · [Blender retopology](https://docs.blender.org/manual/en/latest/modeling/meshes/retopology.html)

**Trial.** A 60 mm radius quarter-circle gives a known bend profile. Two, four, eight and sixteen equal segments produced maximum chord deviations of 4.567, 1.153, 0.289 and 0.072 mm. At 4 px/mm, four segments can lose 4.6 px of silhouette. Eight reduce that to about 1.2 px. Use the expected on-screen size to decide where another loop earns its cost. The curve test covers geometric sampling. Repeat the weight and twist checks from post 18 on the bound mesh, since extra segments alone cannot cure skinning collapse.
