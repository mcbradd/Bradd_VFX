# VFX scene review and production notes

For a performance review, see the [scene findings and test mistakes](perf-2027/agent-notes.md). Record visible scene startup, the worst second of playback and unique source exposures separately. Verify that a faster opening preserves the first transition, contact, inspection controls and the return to frame zero.

The [VFX scenes menu](../index.html#scenes) contains eight gallery scenes, nine Lab scenes and the Borrowing time comparison. The separate Style Exploration collection has its own review process.

## How to review a revision

1. Start at the homepage, check the selected thumbnail and animated preview, then wait for the interactive renderer. Compare the same camera, viewport, pass and time on the prior and revised builds. Inspect the subject at normal scale before zooming in.
2. Check five qualities separately. These are composition, physical relationships, timing, light and material, and presentation through the actual controls. Hold the release for a broken demonstration, even when other qualities look strong.
3. Trace the dominant action from its source through space to its receiver. Look for detached contacts, missing shadows and flat layers exposed from the side. Step across onset, peak, recovery and the loop boundary. Keep a distinct test for seek and camera reset.
4. Review the opening with the controls visible, then try a low orbit, a rotated light where offered and a narrow touch layout. Keep text and transient hints clear of the action. For a fixed plate, compare alignment and preserved detail instead of turning the camera.

## High-impact corrections

| Study | What failed | Implementation and repeatable check |
| --- | --- | --- |
| [Mantle](../studies/lab/?study=silk) | The support punctured the fabric and the hem flattened into separate strips. | Anchor the cloth to the crown, give the unsupported span its own curved folds and keep the weave in rest coordinates. Inspect the underside at 10.98 s. The nearest point on every triangle was checked against the sphere over 876 poses. This analytic drape has no self-collision solver. [Cloth contact reference](https://graphics.stanford.edu/papers/cloth-sig02/) |
| [Long grass](../studies/lab/?study=meadow) | Bare ridges showed through the fence. | Carry the planting into the distance with tinted turf and layered hills. Sample wind at the roots and keep the same blade deformation in the diagnostic views. Compare Still air and Gale at 2.4 and 3.15 s. [GPUOpen grass study](https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/) |
| [Deadbeat](../studies/lab/?study=clock) | Axles disappeared against the dial and the face washed out on orbit. | Matte enamel separates the rims, bridges and bearings. A common driver distributes phase by tooth count. Check the four meshing pairs, Tick holds and reversed motion, then orbit Explode. This is an illustrative train. [KHK gear fundamentals](https://khkgears.net/pdf/gearabc_a1.pdf) |
| [Breakdown](../studies/lab/?study=arc) | Parallel channels had the same weight. | Keep the two electrode contacts, taper the leader and forks separately and drive spill on nearby metal. Compare Slow and Cascade from the side. The branching is a visual analogy to [stepped leaders](https://www.noaa.gov/jetstream/lightning/how-lightning-is-created/jetstream-max-lightning-process-keeping-in-step). |
| [Spool up](../studies/lab/?study=engine) | The blade stack read as a flat disk. | Build curved sections from root to tip and follow the leading edge with a contrasting strip. Inspect the open shell at 9 s and separate the four stages in Explode. The shaft arrangement draws on [NASA’s turbofan explanation](https://www.nasa.gov/aeronautics/aeronautics-stem/bga/turbofan-engine/). The counter-rotation is illustrative. |
| [Flash point](../studies/lab/?study=fire) | The proxy box cut an arc through the flame. | Use depth at the first visible layer. Drive the emitter, metal and ground lighting from the same clock. Inspect the blue jet, smoldering rim and wind at oblique angles. The reaction zone is an approximation informed by [Nguyen, Fedkiw and Jensen](https://www.graphics.stanford.edu/papers/fire-sg02/). |

The shared studio uses a surface of revolution to roll the floor up around the subject in every direction. The original environment still lights the materials. The backdrop is excluded from Mesh so its edges cannot mask the effect. See [Three.js scene environment](https://threejs.org/docs/pages/Scene.html) and [lathe geometry](https://threejs.org/docs/pages/LatheGeometry.html).

## Camera and staging

- **Surveyor** keeps the reference camera at 2.4 s. A smooth lift clears the foreground during the first ridge crossing. Check the planted feet at 6.12, 9.67 and 10.98 s, then enter piston inspection. Travel time continues past 18 s.
- **Undertow** holds the wings and diver in one wide view before moving closer. **Monolith** needs clear water below the traveler so the warm reflection survives the control gradient. **Flux** uses strand depth to reduce additive buildup at crossings. Check the leading pulse in motion.
- **Ashfall** has separate requirements for portrait Explore and the authored cinema frame. **Redline** needs a clean homepage handoff and readable tire contact. In **Bloom**, **Eclipse** and **Orrery**, inspect the unfurl, returning light bands and crossing supports with the prompt visible.
- In **Borrowing time** compare the entire helmet rim with the divider centered. In **Pressure** follow the gauges through the drum release. In **Tide pools** compare the breaker, rock contact and runback at the same time after seeking.

For render and release commands see the [Lab guide](effects-lab.md). Review evidence containing private reference frames stays outside Pages.
