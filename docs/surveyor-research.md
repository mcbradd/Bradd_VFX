# Surveyor terrain and support research

The [foot planting trial](field-craft.md#post-24) establishes a world-space anchor. The [Surveyor notes](surveyor.md) document the rig and repeatable browser checks. The local GDC knowledge base entry *Procedural Terrain Tools Multiply Level Iteration Speed* points to the Frostbite terrain talk. Its practical implication here is to keep the seed fixed when comparing one control at a time. [Frostbite terrain tools](https://www.youtube.com/watch?v=tBXzyoK4GvE&t=60s)

## Lunar ground at foot scale

Apollo 11 observations include raised rims on craters about a metre across, shallow troughs and a larger crater with blocks on its floor. The sample team also reported angular fragments concentrated near a 2 m crater and a range of burial depths. These observations support mixing shallow depressions, rimmed bowls and partly embedded blocks. They describe a particular landing site. [Apollo 11 Preliminary Science Report, chapter 3](https://ntrs.nasa.gov/api/citations/19700000726/downloads/19700000726.pdf)

The Apollo orbital survey measured craters from roughly 400 m to 300 km across. Its depth and rim relationships cover a different scale from the walking route. Use the surface photographs to guide the visual profile and tune dimensions against the foot and leg workspace. [USGS Professional Paper 1046-C, figures 19–26](https://pubs.usgs.gov/pp/1046c/report.pdf)

For a procedural approximation, scatter centres in seeded world cells. Evaluate any neighbouring cell whose profile overlaps the sample, including across strip boundaries. Use distance divided by radius to shape a recessed interior and an annular lip. Fade the outer edge to zero with a continuous slope. Vary radius, rim height and burial independently. A rock that can carry a foot needs a corresponding surface in the height query. A raised patch in the shared mesh gives the solver a single-valued surface with no overhangs.

Keep elevation as a vertical scale and frequency as a multiplier on horizontal coordinates. At the original 0.125 m spacing, a 0.25 m wavelength spans only two samples. Use several vertices across a load-bearing feature and reserve finer detail for shading. Confirm that both sides of each seam return the same heights. [Surveyor mesh and interpolation](../studies/lab/surveyor-ground.js)

## Decide when to steer

McCrory and colleagues plan a body path over a height map using terrain and gait constraints. Their humanoid planner combines graph search and path refinement. A body-sized obstacle needs a route decision before a foot reaches it. [Humanoid Path Planning over Rough Terrain using Traversability Assessment](https://arxiv.org/abs/2203.00602)

For the generated Surveyor course we know the large rock footprints in advance. Reserve space around each one for the swept leg span, choose the nearer clear lane, and use the tangent of a smooth lateral curve for heading. The generator spaces the obstacles so the turns can finish independently. This simplification would need a different planner for arbitrary overlapping barriers. The height cutoff and buffer are specific to this rig.

A foothold chosen in a rotating frame will skate if recomputed from the current heading. Evaluate the intended contact in the frame at mid-stance, transform it into world coordinates and bring that point into the current chassis frame. Repeat for the next contact. Rotate the shoe as well as its center. Test drift by undoing translation **and** yaw. Sample the swept tread envelope against the obstacle footprint on both turns. [Route and ground](../studies/lab/surveyor-ground.js) · [Foot placement](../studies/lab/surveyor-support.js)

## Choosing a step

An alternating tripod gait transfers support between legs 0, 2, 4 and legs 1, 3, 5. A stable pose needs the supporting group to balance the body throughout the other group's swing. Evaluate both ends of stance because the body moves relative to the fixed foot. [Koos, Cully and Mouret, section 4.2](https://arxiv.org/pdf/1302.0386#page=8)

A terrain planner can rank candidate footholds by height variation, slope and curvature near a nominal target. The HyQ study also checks nearby obstacles against the shin workspace. For Surveyor, sample across the actual shoe, estimate a plane and measure the residual heights relative to that plane. A smooth incline and a sharp crest can have similar centre slopes but very different support areas. [On-line and on-board planning and perception for quadrupedal locomotion, sections III–IV](https://arxiv.org/pdf/1904.03693#page=2)

ViTAL evaluates terrain roughness, leg collision, reach and swing clearance separately. Its stair trial changes chassis pitch to make room for the next step. Apply that idea to the six-leg rig with a small deterministic search around each nominal foothold. Keep a selected world anchor stable through stance. Sample the intermediate swing path and increase clearance over a ridge, then check the resulting ankle path against the link workspace. A centreline sample can miss a toe strike. [Fahmi et al., ViTAL, foothold criteria and figure 4](https://arxiv.org/pdf/2212.01246)

The links are 1.04 m and 1.58 m long. The triangle inequality gives an ideal hip-to-ankle distance of 0.54–2.62 m. Allow a margin for the knee bend and account for the 0.18 m normal offset to the ankle. A square root clamped at zero prevents a numerical error while leaving an impossible target unresolved. Check both solved lengths after each pose. [Surveyor leg geometry](../studies/lab/surveyor-legs.js)

## Weight, grip and balance

A support polygon test checks geometry. The feasible region also depends on contact friction and actuator capacity. Orsolino and colleagues show how increasing gravitational load changes the available region with fixed torque limits. Their figure 8 compares three and four supporting feet. [Feasible Region, sections III–V and figure 8](https://arxiv.org/pdf/1903.07999#page=10)

For a lightweight static approximation, assume vertical reactions at three point contacts. Project the centre of mass onto the horizontal plane and solve for the barycentric shares of the contact triangle. The shares sum to one and their weighted contact positions reproduce the projected centre. A negative share means that this solution needs a pulling contact. A near-zero triangle area makes the calculation ill-conditioned. During overlapping stance, two valid tripod solutions can be blended if both balance the same projected centre. A general six-contact solve has multiple possible load distributions.

Weight in newtons is mass in kilograms times local gravity. At lunar surface gravity of 1.62 m/s², a 600 kg vehicle weighs 972 N. With equal shares, each of three supports carries 324 N. A load shift to a 50% share puts 486 N on that foot. These numbers illustrate the calculation. [NASA Moon Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html)

With Coulomb friction, the tangential demand must stay within μ times the compressive normal reaction. For a vertical reaction on a plane inclined by θ, the ratio is tan θ. A 30° slope requires μ of at least 0.577 under that assumption. Increasing mass scales both components equally. For a visible weight effect, use a fixed actuator capacity or a compliant suspension. A linear spring of stiffness k in N/m compresses by F/k metres under axial load F. With k = 10,000 N/m, the example loads above compress it by 32.4 and 48.6 mm. [Modern Robotics, friction](https://modernrobotics.northwestern.edu/nu-gm-book-resource/12-2-1-friction/) · [OpenStax, common forces](https://openstax.org/books/university-physics-volume-1/pages/5-6-common-forces)

These static estimates assume rigid ground and neglect inertia, transient impact, soil shear and sinkage. A friction deficit indicates a failed equilibrium test for the assumed reaction. Predicting a slip distance requires a motion model. The coefficient, stiffness and load limits need calibration against the chosen vehicle and surface.

## Repeatable checks

- Compare the same seed and distance at two elevations and two frequencies. Measure the spread of heights and the change in adjacent sample differences. Count blocks and craters independently.
- Shift the projected centre toward one support on level ground. Its load share should rise. Double mass at fixed geometry and check that the estimated forces double while the friction ratio stays constant.
- Lower grip across the threshold on an inclined patch. Record the foothold change or loss of support. Check the same pose after a seek.
- Sample the sole at touchdown and through swing. Record missed clearance, planted drift, the largest link error and the smallest support margin. Repeat across strip boundaries and all four gaits. [Browser fixture](../tools/check-surveyor.py)
