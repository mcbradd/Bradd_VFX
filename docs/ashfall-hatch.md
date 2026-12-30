# Ashfall hatch and glass

The [shot register](ashfall.md) identifies the single source. Run `python tools/ashfall/hatch.py PATH_TO_EVIDENCE` from the Pages checkout after decoding the 1280 × 704 frames as `frames/000.png` through `frames/360.png`. The offline builder uses NumPy, OpenCV, SciPy and Shapely 2.1 or later.

## Geometry and appearance

The camera track follows the pane, steel upright, far post, three latch heights and the corners of the far rail. Cubic interpolation yields a pose for each of the 361 exposures. The renderer converts those coordinates to the same positive-depth space as the performer and projectile. The depth curve and hidden faces are estimates from a single view.

The binary holds 11,932 triangles in the housing, glazing, supports, rear compartment and hardware. Each vertex carries two local coordinates in sixteenths of a pixel, a millimeter offset and a material number as four signed 16-bit values. The rails have open gaps, the trim has stepped depth and the back carries three ribbed access plates. A chamfered return runs from the far upright under the lower latch and rail. Two uprights descend from the sill, tied with braces and locking collars. A gradual reverse-angle fade keeps the performer visible when the camera crosses behind the housing.

The renderer selects the intact pane before frame 181, then the cut pane with its own inner edges and a recessed compartment. The opening follows the connected dark region on frame 280, simplified and triangulated in local coordinates.

## Surface registration

The builder runs `hatch_uv.py` to isolate fifteen exposed hardware angles in one WebP atlas. The opening view borrows intact glass from frame 35 inside feathered occlusion masks. This preserves the contact shadow without burning the gloves into the pane. Hinge gaps are masked out. A reduced copy of the seven-angle static material occupies the lower right corner for disoccluded surfaces and manual launches.

The shader projects the world point on each foreground face through the capture lens independently of the orbiting viewer. A 41 × 45 control grid per exposure registers local material coordinates against the nearest exposed angle. The PNG stores signed subpixel offsets. For frames 0 through 180 it carries a second registration to an adjacent angle, used in a narrow transition where the camera reveals metal beyond the first sample’s crop. The offline solver uses pyramidal Lucas–Kanade optical flow, rejects occluded matches and refines the field with local optical normal equations. Fine radial cracking, grime, reflected lava and settled chips on the sill are surface detail. Rear panels and side finishes are designed.

## Impact and tests

At frame 181 the breached pane and 3,700 instances of spinning four-sided glass use the same impact clock. The stage draws the opaque case first, then the meteor, then the spray so the nearest splinters cross the face of the rock. A near cone represents chips already accelerated toward the camera during the first impact exposure. Each instance has a reproducible angle, rotation, velocity, air resistance and gravity. A manual launch starts at virtual frame 111 and reaches contact after 70/24 seconds. Fragment trajectories approximate the observed fan.

Local Chrome checks returned identical image hashes on forward and reverse visits to frames 0, 180, 181, 194 and 312. Inspections covered off-axis front and rear views, manual launches and all five display modes. In frame 280 the isolated opening measured 9,828 pixels against 9,918 reference pixels with 98.59% intersection over union. The test takes the connected component containing (176,409) at red below 57 in x = 136–224, y = 294–542. This checks the contour at its source frame.

## Sampled fidelity

A local integrated Chrome check sampled 37 exposures from 0 through 360 in steps of ten at 1280 × 704. It used the project comparator’s reference-derived regions. Mean full-scale RGB error improved from 4.76% to 1.91% for the hatch and from 4.82% to 2.42% for the pane. Mean structural loss fell from 34.95% to 8.98% for the hatch and from 33.35% to 11.83% for the pane. These sampled structural errors exceed the 8% target. The regions also contain moving gloves, the volcanic bomb, dust and open rail gaps. The largest sampled pane loss was 48.96% at frame 190. The integrated scene was under development during these measurements.

## Secondary glints

The finishing pass measures green-channel highlights above a morphological opening during frames 181–213. It removes the clast footprint, clips the expanding fan, and fits principal axes and brightness in separate neighborhoods around local peaks. A 14-byte instance carries the subpixel center, longest-axis angle, projected radii, peak light and alpha estimate. chips.js draws a small spinning octahedron for each peak. The fitted highlights supplement the continuous simulated spray. There are 39,262 measured glints over 33 exposures, with at most 1,591 active in a single draw. Six expanding ellipsoids carry warm pulverized glass and cool soot across the two rails. The soot rises as powder drops down the sill. An additional occlusion term suppresses the scorched compartment highlights until the clast clears the breach. Individual measured peaks have no guaranteed identity between exposures and can include a few reflected highlights.
