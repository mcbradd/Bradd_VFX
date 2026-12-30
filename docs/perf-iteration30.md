# Iteration 30 · Camera motion on a paused Surveyor frame

## Implementation and review

A paused orbit changes the viewing camera. It leaves the articulated pose and directional light fixed. Reuse the solved gait, terrain, contacts, dust and hose positions for identical elapsed time, command sequence, seed, terrain parameters, mass, grip, bias and inspection state. Keep aperture outside the cache and calculate lens focus and camera clearance every frame. Recompute the rig overlay on its first use at each new pose.

Reuse the sun depth map only for the same renderer, shadow target, caster mode, layer mask and pose revision. The unlit wire override needs no sun texture. Split can switch caster sets mid-frame, so retain both passes. Honor explicit updates on both the renderer and light. Restore the renderer flag even on exceptions. Forget the map on context restoration, target changes, disabled updates or draw failure. See [Three.js renderer controls](https://threejs.org/docs/pages/WebGLRenderer.html) and [per-light updates](https://threejs.org/docs/pages/LightShadow.html).

The independent review found an encoding change in the loader and incomplete handling of external shadow flags. Restore the original strings byte for byte and change only import versions. Require a writable target before recording a refreshed map. Future moving lights or caster animation outside the pose inputs must invalidate the cache. Remove the cache if this invariant changes.

## Evidence at 1920 × 1080

Run the following from the candidate checkout with a separate e6204e4 reference. The measured lab files also matched 5946d34 before the concurrent Ashfall change.

    node tools/performance/surveyor-startup.mjs ../base30 . startup.json
    node tools/performance/surveyor-pixels.mjs ../base30 . survey.json

The original startup assertion required identical aggregate shadow counts. It failed because three paused draws dropped from 453 to 151 submissions. Check the first draw independently and require zero additional shadow submissions on the two identical redraws. Eleven startup cases passed. In the 433-frame comparison the control repeat differed at 617 pixels and the candidate at 663. Both peaked at one code value.

A second, 68-frame control included orbit and zoom in all views, split wipes, terrain edits, seek, seed changes, inspection, reset, forced shadow refresh, context loss, recovery and resumed playback. Exact hashes failed even for unchanged launches. Comparing the raw pixels found 51 changed pixels in the control and 225 in the candidate, with a maximum difference of one code in each. Camera state and every non-shadow draw matched. Shadow draws fell from 10,383 to 6,873. These results cover the tested states. They do not establish identical pixels for every possible camera position.

One timer run reported 1.20 to 0.74 ms median GPU time for paused Final orbit and 2.14 to 4.11 ms for Split. GPU clocks varied between runs. Split still has both passes. Count the saved submissions separately from elapsed GPU time and from ongoing playback.

## Pressure

An earlier attachment test did not cover RGB correctly. Read all colour channels, alpha and depth. The production versions from iterations 28 and 29 matched at 494 poses in each quality. One unchanged normal control differed in depth at 8.25 seconds. Translating the roof attachment saved about 49% of late coverage but changed 94 colour, 94 alpha and 95 depth samples in each quality. Reject it. Keeping the origin yielded no useful upper or right crop. Clearing to zero and restricting writes with a scissor passed 84 poses per quality. It retains the full 6,725,100 and 31,609,360 byte attachments and affects only the end of the film. Keep it experimental.

## Startup and media

Use the [presented video frame callback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) alongside the live canvas marker and buffer length. The [Media Source specification](https://www.w3.org/TR/media-source-2/) separates appending coded frames from presentation. Deferring a 390,541 byte Surveyor segment reduced early transfer on the 5 MB/s, 65 ms test. The combined driver and segmented arm moved three-run median readiness from 1,779 to 1,665 ms but increased startup tasks from 761 to 859 ms and delayed motion. Keep the original file.

Ashfall changed independently during testing. The new 31-joint astronaut at e6204e4 replaces a 462,169 byte asset with a 15,327,556 byte GLB. Rebaseline before attributing any transfer changes to the optimizer.

## Redline and homepage

The temporary street shader shades a parapet, train, soffit and pier separately. A trial selected the last opaque hit in original priority order and evaluated its identical sky response once. It kept the settled shader intact. Explicit sky LOD avoids a derivative dependency there, but the parapet also reads an implicit texture inside a divergent condition. Require exact images and check the first-draw cost separately from linking. See the [GLSL ES specification](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf) and [parallel shader compilation](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/).

All 902 startup poses matched exactly. Gallery, restored context, serial, missing float targets and settled checks also passed. On localhost the median of three launches fell from 2,953 to 2,714 ms in Redline and from 3,031 to 2,952 ms on the homepage. Separate GPU runs varied with clocks. Alternating 210 matched poses across two controls and the trial gave medians of 4.97 and 4.99 ms in the controls and 5.43 ms in the trial. The median of the individual candidate-to-control ratios was 1.029. Reject the shader under the resource criterion. Keep the existing draw path.
