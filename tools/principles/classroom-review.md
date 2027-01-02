# Room to Wonder

The renderer uses one light profile for the sun vector, shadow map, room exposure and the brightness of 72 airborne particles. Each mote traces a ray toward the window wall. The sill, frame and mullions attenuate direct light. A soft edge at the frame keeps crossing particles from flickering. The two ceiling fixtures share the selected lamp power. Their position now determines where the light pools on the ceiling, board and desks. The floor uses the original 1024-pixel canvas with a deterministic pattern of grain, knots, wear and recessed joints.

The room is dry and the visitor uses a first-person camera. The contract records those two exclusions. Window exposure models the openings and their frames. It approximates scattering without tracing furniture occlusion or measuring light in lux.

## Matched review

Local Chrome through Playwright loaded the Pages entry with reduced motion at 1100 × 740 and 390 × 844. The mobile check used emulated touch and device scale 1. I compared the entrance in Daylight, Golden hour and After hours, then returned to Daylight. I also inspected Room overview and Front row. The board remained readable. The night light now reaches the board from the ceiling fixtures, and the floor grain follows the plank direction. The entry and return images matched pixel for pixel at desktop. At mobile they differed by one channel level in one pixel. Before the change, selecting Daylight after another preset raised the lamp power from its initial zero value. The initial view now uses the same profile as Daylight.

The keyboard and emulated joystick both changed the reported position. Dragging changed the heading. Escape closed the tutorial. The plant discovery changed the light to Golden hour. No browser errors appeared. These browser samples exercise the visible renderer and controls. The numerical check separately samples moving dust at four times, including a repeat after changing the source light.

## Measurements

All 11 checks passed. The opening-to-shadow contrast was 1.0. At 1.8 m above the floor, the low sun reached 1.91 m farther into the room than the daylight ray. Dust opacity gained 0.354 in the beam, reached a peak of 0.461 and kept at least 0.150 m clearance from room boundaries in the samples. Repeating a sample gave zero error. The floor red channel spanned 11 levels along the sampled plank, neighboring plank means differed by 12.73 levels and the joint contrast was 28 levels. Two full texture evaluations matched byte for byte.

## Rebuild

From the Pages checkout run `node tools/principles/build-classroom.mjs ../CreativeDirection` with the CreativeDirection dependencies installed. This build used source revision `6313e7412ed4247c43f32aae46daf763e7d31810` and Vite 8.2.1. The build hook applies the scene changes to the editable TypeScript in memory, preserves portfolio branding, verifies the shared bundle and stylesheet and updates the generated classroom entry. The runtime import carries the content hash of the [scene functions](../../studies/principles/classroom.mjs). Check the new entry against the [measurements](scenes/classroom.mjs) and [contract](scenes/classroom.json) after rebuilding.
