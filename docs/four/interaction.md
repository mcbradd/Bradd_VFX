# Camera, simulation, sound and browser checks

The [Kana Works post](https://x.com/kanaworks_ai/status/2138845191582908785) pairs a fixed camera with individual effect toggles and a before-and-after comparison. The decisions below use the Pages checkout at `bdfdf71`. Each upstream link points to the inspected revision. License labels summarize the repository files. The proposals use the installed browser test tooling and existing viewer code. K13 shares the glTF Transform assessment with N07 in [art](art.md).

## K08 · camera-controls

The library installs against Three.js, interpolates position and target with `setLookAt`, and advances damping with `update(delta)`. `saveState()` captures a reset target. `reset(false)` returns immediately, while an animated reset requires continuing updates even when playback is paused.

**Proposed trial.** Apply the immediate reset behavior to the [Ashfall arm study](../../studies/ashfall/arm.html) using its existing [viewpoint function](../../studies/ashfall/arm.js). The orthographic viewer already handles arrow keys, Space, zoom, two-finger pinch and pan. Map unmodified Home on the focused canvas to the enabled Reset camera button. Expose the shortcut in the canvas instructions and its accessible shortcut metadata. Restrict it to the canvas so Home still moves a focused slider to its minimum. Use the existing handler to restore the whole view, zoom and pan. The film player already recognizes Home on the viewer, giving visitors a familiar key.

Reject a full controller swap. The arm view uses bone-relative framing and derives orthographic bounds from the current pose. A second camera owner would compete with this framing and require extra update ticks. The main gallery also distinguishes taps that trigger effects from drags that orbit. A camera-only shortcut preserves those gestures. K15 specifies the check.

[yomotsu/camera-controls README](https://github.com/yomotsu/camera-controls/blob/c51601107e266097edf6a9caa57bfa9eaa77427c/readme.md) · [Implementation](https://github.com/yomotsu/camera-controls/blob/c51601107e266097edf6a9caa57bfa9eaa77427c/src/CameraControls.ts) · [MIT license](https://github.com/yomotsu/camera-controls/blob/c51601107e266097edf6a9caa57bfa9eaa77427c/LICENSE)

## K09 · Tween.js

The library interpolates object properties with easing, delays and chains. `start(time)` and `update(time)` accept explicit timestamps. Calling `stop()` ends a running tween. A group can coordinate several independent animations. The package declares MIT and the license also credits Robert Penner’s easing equations, although GitHub’s license classifier returned NOASSERTION.

**Rejected.** A quadratic ease could soften the shift from the whole arm to the hand in [arm.js](../../studies/ashfall/arm.js). The viewer already recomputes bounds from the animated skeleton. Interpolating those bounds while the elbow bends could obscure the joint during the transition. A wall-clock tween would also continue during a paused frame comparison. The [film player](../../studies/realtime/player.js) queues edits for the next refresh and restores a pose from the selected frame. Both viewers benefit from immediate, repeatable inspection. A future directed move would need explicit film time and a check that seeking directly to a frame produces the same camera as playing through it.

[tweenjs/tween.js README](https://github.com/tweenjs/tween.js/blob/09f2a635d7021d4f0c6be50a182ebc5be79ee2ba/README.md) · [Implementation](https://github.com/tweenjs/tween.js/blob/09f2a635d7021d4f0c6be50a182ebc5be79ee2ba/src/Tween.ts) · [MIT license](https://github.com/tweenjs/tween.js/blob/09f2a635d7021d4f0c6be50a182ebc5be79ee2ba/LICENSE)

## K10 · Rapier

Rapier provides 2D and 3D rigid-body physics in Rust with JavaScript bindings. The TypeScript binding exposes a pipeline step. A browser simulation would need a world, colliders, body state and integration parameters, plus a fixed step and a way to recover state on seek.

**Rejected.** For [Salt Circuit](../salt-tread.md), a rigid wheel and ground collider could solve contact and friction for an unscripted vehicle. The existing wheel angle comes from travel divided by the measured front and rear radii of 0.643 and 0.677 m. The tread print follows each axle and spray starts 0.29 radians after the shoulder leaves contact. Replacing that relationship with simulated slip could separate the tracks and spray from the directed cut. The [rally shot](../salt-rally.md) already has an explicit frame range and camera match. A physics pass would need to reproduce the same track edge and release frame after reverse scrubbing, with no visitor-driven vehicle motion to justify the additional state.

[dimforge/rapier README](https://github.com/dimforge/rapier/blob/475caa3ff4646fd9a796b67d14116256f4962bc7/README.md) · [Implementation](https://github.com/dimforge/rapier/blob/475caa3ff4646fd9a796b67d14116256f4962bc7/bindings/typescript/src/pipeline/physics_pipeline.rs) · [Apache-2.0 license](https://github.com/dimforge/rapier/blob/475caa3ff4646fd9a796b67d14116256f4962bc7/LICENSE)

## K11 · three-mesh-bvh

A bounding volume hierarchy lets Three.js skip triangles outside the ray path. Build the tree on a geometry and use accelerated raycasting with `firstHitOnly` for nearest-hit queries. Direct tree queries work in local coordinates. Tree construction can change index order. Moving a rigid object and deforming its vertices have different maintenance costs. Vertex edits require refitting or rebuilding the tree.

**Rejected.** [Undertow’s torch](../../studies/undertow/fx-form.js) casts twelve perimeter rays and a center ray against a sparse animated receiver hull. The nearest intersection determines the cone length, projection normal and target visibility. A tree on the full creature would add construction and deformation work to a deliberately reduced receiver. A global mesh prototype override would also affect unrelated picks. The smallest future comparison would use one stable receiver, measure construction and query time separately, and check all 13 distances and the center hit identity against native raycasting. The existing sparse geometry gives no evidence of a triangle bottleneck.

[gkjohnson/three-mesh-bvh README](https://github.com/gkjohnson/three-mesh-bvh/blob/5ea9ded90ed492a667de5b7dc50bb429c47106c0/README.md) · [Implementation](https://github.com/gkjohnson/three-mesh-bvh/blob/5ea9ded90ed492a667de5b7dc50bb429c47106c0/src/utils/ExtensionUtilities.js) · [MIT license](https://github.com/gkjohnson/three-mesh-bvh/blob/5ea9ded90ed492a667de5b7dc50bb429c47106c0/LICENSE)

## K12 · Howler.js

The core selects Web Audio with an HTML media fallback. The spatial plugin adds listener orientation, source positions and attenuation. Its positional operations depend on Web Audio. A moving source needs camera and emitter coordinates in the same space, with consistent updates across cuts.

**Rejected.** The [film player](../../studies/realtime/player.js) uses a single PCM buffer as its timing reference and keeps the remaining 2,160 samples of Salt Circuit silent at the loop boundary. Moving a sound around the listener would require separate stems and a position track for each source. Panning the whole mix would move ambient sound along with the subject. The [shared sound controls](../../sound.js) already preserve mute preference and offer an unmute action for blocked playback. A second audio manager could introduce a competing clock and duplicate activation handling. Revisit spatial playback for isolated emitters with an authored path and compare a seek, a loop and a muted reload.

[goldfire/howler.js README](https://github.com/goldfire/howler.js/blob/1d3053576a860e9854645493ad6c4a72c6cc6e45/README.md) · [Implementation](https://github.com/goldfire/howler.js/blob/1d3053576a860e9854645493ad6c4a72c6cc6e45/src/plugins/howler.spatial.js) · [MIT license](https://github.com/goldfire/howler.js/blob/1d3053576a860e9854645493ad6c4a72c6cc6e45/LICENSE.md)

## K14 · stats.js

The monitor updates an FPS panel over an interval of roughly one second. The MS panel measures elapsed time between `begin()` and `end()`. Memory reporting depends on the browser exposing `performance.memory`. The measured interval can include CPU submission while GPU work continues asynchronously.

**Rejected.** An overlay on [Redline](../../studies/?shot=redline) could indicate a change in cadence when adjusting the rain angle. The [gallery measurements](../perf-gallery.md) already distinguish poster paint from interactive readiness, and the [performance probe](../../tools/performance/probe.mjs) captures actual scene frames. An FPS counter would conceal the loading distinction and its averaging could hide brief stalls. A persistent panel would also cover the scene and contaminate comparison captures. For a future local comparison, bracket identical frames with the same camera and pixel budget and record interval changes alongside the rendered images.

[mrdoob/stats.js README](https://github.com/mrdoob/stats.js/blob/71e88f65280fd5c6e91d1f84f0f633d372ed7eae/README.md) · [Implementation](https://github.com/mrdoob/stats.js/blob/71e88f65280fd5c6e91d1f84f0f633d372ed7eae/src/Stats.js) · [MIT license](https://github.com/mrdoob/stats.js/blob/71e88f65280fd5c6e91d1f84f0f633d372ed7eae/LICENSE)

## K15 · Playwright

The browser automation API supports keyboard input, locators, screenshots and isolated browser contexts across Chromium, Firefox and WebKit. The client sends a key press through the browser channel. The repository contains the JavaScript implementation. The site already uses the Python binding for its [camera controls check](../../tools/check-camera-controls.py) and [lab captures](../../tools/check-lab.py).

**Proposed trial.** Use a fresh Chromium page on the [arm study](../../studies/ashfall/arm.html). Wait for Reset camera to become enabled. Select the 120° bend, verify frame 106 and pause, then capture the focused canvas at the default whole view. Press ArrowLeft and verify that the canvas changes. Press Home and compare the restored canvas with the first image at the same viewport. Check that the timeline, selected layer, lighting and playback state stayed fixed. Focus the timeline and press Home to verify native slider behavior. Repeat the keyboard path against the deployed URL. For a phone-sized viewport, check the visible Reset camera control and a drag followed by a tap. Report the browser and viewport as emulation where applicable.

The existing fallback check intentionally blocks the renderer. Use a real interactive frame for the orbit comparison. For other routes, use the page’s actual visitor action as the assertion, such as the homepage preview handoff, a terrain selection or the contact link destination. A successful HTTP response alone cannot verify these interactions.

[microsoft/playwright README](https://github.com/microsoft/playwright/blob/f68056bdfe0228d91f5f5e2926f95267a32d8d52/README.md) · [Implementation](https://github.com/microsoft/playwright/blob/f68056bdfe0228d91f5f5e2926f95267a32d8d52/packages/playwright-core/src/client/input.ts) · [Apache-2.0 license](https://github.com/microsoft/playwright/blob/f68056bdfe0228d91f5f5e2926f95267a32d8d52/LICENSE)
