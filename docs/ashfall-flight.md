# Ashfall flight and impact

Use the [supplied film](ashfall.md#direction-and-timing) as the only reference. All frame numbers are zero-based at 24 fps. The measured positions below are pixels from the upper left of a 1280 × 704 frame. Keep the film and comparison images private.

For the current 3D trajectory, deformation and runoff, see [Molten impact](ashfall-impact.md). The following notes describe the original measurements and earlier implementation.

## What the camera sees

[The calibration table](../studies/ashfall/flight.js) records estimated centers and radii of the visible rock. The [comparison tool](../tools/ashfall/compare.py) uses these measurements for image regions. Motion blur, occlusion and clipping make the estimates uncertain, especially near contact and exit.

| Frame | Film landmark |
|---|---|
| 111 | First visible rock near (1132, 255), radius about 19 px |
| 147 | Highest measured center near (892, 43) |
| 180 | Intact glass, rock near (231, 462), radius about 85 px |
| 181 | Fracture and spray, rock near (197, 490), radius about 73 px |
| 182–189 | Rebound up and to the right |
| 207–212 | Rock crosses the lower edge and disappears |

## What the stage simulates

[flight-world.js](../studies/ashfall/flight-world.js) interpolates one path in lab metres under the [moving camera](../studies/ashfall/stage-space.js). Stage Y increases downward. Incoming and outgoing segments have separate velocities at frame 181. The floor bounce around frame 224 and the resting position held from 248 are inferred for orbit inspection. Keep the full trajectory in 3D when revising the shot.

[meteor.js](../studies/ashfall/meteor.js) rotates and displaces a sphere, shades a cracked crust and stretches the rock slightly along its motion on approach. Its nominal radius decreases from 0.232 m at launch to 0.163 m at contact. These dimensions are artistic estimates. The hot exhaust follows the flight tangent. Older parcels drift and spread from their release points, so the trail can separate from the rebounding rock. Noise, seeded spatter and depth-tested volumes supply the detail.

[vent.js](../studies/ashfall/vent.js) anchors both eruptions to the same outlet. The first begins at 111 and the second at 331. A [manual launch](../studies/ashfall.js) retimes the shot to 111. The [pane](ashfall-hatch.md) breaks 70 ticks later.

## Reading the wake

At frame 146, look for warm outward-facing curls above the darker plume. At 181, follow the broad arc back toward the vent as the rock strikes the glass. Each smoke parcel retains its emission time. After six ticks the parcel can drift across the trajectory and in depth, with neighboring parcels rolling together. A noise field in parcel coordinates breaks up the sunlit edges. The nozzle keeps its original animation. The curls are an authored approximation of turbulent motion.

An isolated 1280 × 704 comparison changed only the meteor module. The [wake mask](../tools/ashfall/compare.py) follows the reference path and excludes the rock. Over frames 112–195, mean absolute RGB error fell from 9.73% to 8.92% of full scale and luma error from 9.62% to 8.73%. Mean edge strength rose from 1.19% to 1.33% against 1.58% in the film. These averages give each exposure equal weight.

| Frame | RGB error before | After | Edge strength before | After | Film |
|---|---:|---:|---:|---:|---:|
| 146 | 10.60% | 8.37% | 1.03% | 1.34% | 1.72% |
| 181 | 5.79% | 5.69% | 0.50% | 0.57% | 0.64% |

The measured hot pocket retained the same centroid and pixel count at all 61 samples. Mean centroid distance to the film was 1.75 px and mean absolute area error was 4.01%. The plume still runs dark on average. At contact the structural similarity loss rose from 19.88% to 21.12%, even as RGB error decreased. The detached rolls near the vent remain smoother than the film.

## Verification

Follow the [capture sequence](ashfall-build.md#verify-the-shot). Inspect the projectile, its surrounding region and the wake separately through launch, crest, descent and contact. [landmarks.py](../tools/ashfall/landmarks.py) follows the bright leading pocket of the wake on frames 120–180. Its centroid is distinct from the rock center. Check the orbit for separation at launch, occlusion at the breach and the final landing outside the directed view. See [reported measurements and limits](ashfall-take.md#evidence-and-open-issues).
