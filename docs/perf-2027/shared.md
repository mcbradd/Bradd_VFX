# Shared rendering and delivery plan

The initial release baseline was [330b3d5](https://github.com/mcbradd/Bradd_VFX/commit/330b3d596eb8725f8240d8d982e55682abad31ac). Later tests include the concurrent Salt Circuit, Undertow and Ashfall releases through fbebf7f. Target a usable, fully rendered scene in less than 500 ms from cold navigation. Count visible motion at 24 fps or better and aim for 60. Preserve the original camera, pixels, interaction, sound, fallback and reduced motion paths. Loading plates and lab teasers do not qualify. Measure any native preview separately from the WebGL handoff.

## Shorten the critical path

The Tide Pools, Surveyor and Undertow mobile reports each transfer about 442 kB for two Three.js modules. Even the entire 500 ms budget, with zero latency at 1,638.4 kbit/s, delivers only 102,400 bytes. Keep the pinned r188 shader code and public API. Produce deterministic compact modules from the vendored sources, preserving names, licenses and one shared core instance. Route dynamic and preloaded references to the same files. Compare exports, output, compressed bytes and request counts. Revert on incompatibility or image changes.

Start scene-specific downloads during HTML parsing with the consuming request type, credentials and exact URL. Discover the renderer, chosen module and expensive dependencies together. Match glTF bitmap requests to the fetch loader. Avoid unrelated scene requests and preserve the live handheld Ashfall handoff. See [module preloading](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload) and [preload matching](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload).

Let Pressure build while concrete maps decode. Hold texture handles immediately but publish the material only when all its original maps are ready. Start Tide Pools lighting compilation while waiting for geometry and discard preparatory resources on failure. Start Redline mesh preparation on actual entry, keeping digest checks, retry and a single shared promise. Keep script versions and the inline copy synchronized.

Use fixed-clock reference and candidate renders to inspect fine lines, shadow edges, translucency, contact, color, pass alignment and camera movement. Verify context recovery, input, audio and request failures. A quality regression disqualifies a speedup. Keep the existing resolution policy.

## Interpret the evidence

Use [Lighthouse simulation](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md) for navigation diagnostics. In an independent Chrome process, observe gated canvas drawing at refresh boundaries and [video frames](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) at expected display time. Record load, first usable scene, cadence, tails and stalls. Canvas samples estimate submitted frames and can miss GPU or compositor drops. [Device emulation](https://developer.chrome.com/docs/devtools/device-mode/) shares the host GPU. Repeat on real phone, tablet, laptop, desktop and workstation hardware before certifying the entire range.

## Lab preview compositing

On the 3840 × 2160 preset the first three seconds of several lab scenes alternate long gaps and rapid draws. Isolate the control updates, video lifetime and the 180 ms dissolve. In local Spool Up trials the canvas opacity animation produced 11–14 submissions per half-second early on. Canceling the finished animation did not solve it. Fading the preview above the opaque WebGL surface produced 28 throughout two trials. This is evidence on one host, without a GPU-driver diagnosis.

Use the same easing and duration, keeping the live canvas at full opacity inside the isolated screen. Let pointer input reach the canvas throughout the dissolve. Restore normal stacking on finish or cancellation. Keep the audio handoff, pause, reduced motion, context recovery and preview-only paths. Count the first live draw only after the overlaid preview starts to clear. Require frame comparisons, preview recovery and repeat timing at 4K before release.

All nine labs now fade the preview over the running scene. The visible-draw probe accounts for the overlaid preview. Run `node tools/performance/lab-handoff.mjs <Pages-root> <output-directory>` to freeze the dissolve at 90 ms, verify that input still hits the canvas and test completion and cancellation. All nine passed locally. In a separate six-second Workstation pass, Flash Point, Spool Up, Deadbeat and Breakdown each submitted 55 or 56 frames in every second at their original buffer settings. Of 63 fixed lab comparisons with b2a426a, 62 matched on the first capture. A one-level difference in one Breakdown pixel also occurred in the reference repeat, which matched the candidate exactly. The strict comparison script flags any nonzero difference.

### Second handoff check

The first live 897079d handoff run found another case. Tide Pools and Surveyor both dipped to 22 submissions in a Workstation second despite averages over 52. In subsequent local Tide Pools trials the dip persisted with no dissolve, a native file instead of Media Source, a paused preview, forced transforms and an explicit layer hint. Hiding the preview removed the dip but would remove visible playback.

For wide screens test a full-strength opacity filter on the video layer alone. It should leave color, timing and opacity unchanged while allowing a different compositor path. Compare paused video pixels before and after, verify the original video is still playing during loading and repeat cold navigation for all affected profiles. Preserve the original preview on narrow screens. Remove the single rule if it adds cost or affects color on another browser. This workaround is based on observed Chrome behavior. It does not establish the underlying driver cause.

Two more Tide Pools and two Surveyor local trials with the identity filter submitted 27 or 28 frames per half-second through the four-second sample. The same paused preview frames matched exactly with and without the filter in Tide Pools, Surveyor, Pressure and Spool Up. Run `node tools/performance/lab-preview-pixels.mjs <Pages-root> <output-directory>` with Chrome at 3840 × 2160. Only the preview receives the filter, at 1280 CSS pixels and wider.

### Alternating lab launches

The handoff recovered the four previous Workstation cadence failures. To investigate slower cold starts we alternated [b2a426a](https://github.com/mcbradd/Bradd_VFX/commit/b2a426a7087fa7b692ab183404fa4130558c0810) and [6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b) in six pairs per route with first build order reversed on each pair. Both came from local HTTP with compression, fresh Chrome and the same visible draw probe. Use SAMPLE_MS=1000 and compare only the first draw in this experiment. The runs include the new navigation and controls. They cannot isolate the cost of a particular CSS rule.

| Scene / profile | Previous median, ms | New median, ms | Median paired difference, ms | New build faster |
| --- | ---: | ---: | ---: | ---: |
| Flash Point / Mobile | 1,771 | 1,743 | −38 | 4/6 |
| Surveyor / Tablet | 2,475 | 2,002 | −151 | 3/6 |
| Spool Up / Workstation | 1,193 | 1,171 | +24 | 1/6 |
| Deadbeat / Tablet | 1,434 | 1,532 | +85 | 0/6 |

Each paired difference is the newer time minus the preceding or following control time in that pair. The median difference can disagree with the difference of the two medians. Keep Deadbeat on the regression list. Trace the timing of the first shadow pass, map upload and compositing with identical UI versions. Also check the new controls separately. Preserve the dial marks and the original pixel budget.
