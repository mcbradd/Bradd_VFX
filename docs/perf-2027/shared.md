# Shared rendering and delivery plan

The initial release baseline was [330b3d5](https://github.com/mcbradd/Bradd_VFX/commit/330b3d596eb8725f8240d8d982e55682abad31ac). Later tests include the concurrent Salt Circuit, Undertow and Ashfall releases through fbebf7f. Target a usable, fully rendered scene in less than 500 ms from cold navigation. Count visible motion at 24 fps or better and aim for 60. Preserve the original camera, pixels, interaction, sound, fallback and reduced motion paths. Loading plates and lab teasers do not qualify. Measure any native preview separately from the WebGL handoff.

## Shorten the critical path

The Tide Pools, Surveyor and Undertow mobile reports each transfer about 442 kB for two Three.js modules. Even the entire 500 ms budget, with zero latency at 1,638.4 kbit/s, delivers only 102,400 bytes. Keep the pinned r188 shader code and public API. Produce deterministic compact modules from the vendored sources, preserving names, licenses and one shared core instance. Route dynamic and preloaded references to the same files. Compare exports, output, compressed bytes and request counts. Revert on incompatibility or image changes.

Start scene-specific downloads during HTML parsing with the consuming request type, credentials and exact URL. Discover the renderer, chosen module and expensive dependencies together. Match glTF bitmap requests to the fetch loader. Avoid unrelated scene requests and preserve the live handheld Ashfall handoff. See [module preloading](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload) and [preload matching](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload).

Let Pressure build while concrete maps decode. Hold texture handles immediately but publish the material only when all its original maps are ready. Start Tide Pools lighting compilation while waiting for geometry and discard preparatory resources on failure. Start Redline mesh preparation on actual entry, keeping digest checks, retry and a single shared promise. Keep script versions and the inline copy synchronized.

Use fixed-clock reference and candidate renders to inspect fine lines, shadow edges, translucency, contact, color, pass alignment and camera movement. Verify context recovery, input, audio and request failures. A quality regression disqualifies a speedup. Keep the existing resolution policy.

## Interpret the evidence

Use [Lighthouse simulation](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md) for navigation diagnostics. In an independent Chrome process, observe gated canvas drawing at refresh boundaries and [video frames](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) at expected display time. Record load, first usable scene, cadence, tails and stalls. Canvas samples estimate submitted frames and can miss GPU or compositor drops. [Device emulation](https://developer.chrome.com/docs/devtools/device-mode/) shares the host GPU. Repeat on real phone, tablet, laptop, desktop and workstation hardware before certifying the entire range.
