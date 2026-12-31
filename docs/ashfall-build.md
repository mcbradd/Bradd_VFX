# Ashfall build and verification

> Historical character notes. The [Tripo workflow](ashfall-tripo.md) supersedes the former suit, skeleton and associated build steps.

[Shot and source](ashfall.md) · [Operator rebuild](ashfall-tripo.md#rebuild) · [Current measurements](ashfall-tripo.md#comparison) · [Player](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall)

Use the supplied film as the sole visual and sound reference. Keep the source, decoded frames, model caches and diagnostics outside the public checkout. Fit the camera, contact targets, scale and timing from the film. Build missing surfaces in 3D. Never project footage onto the scene or substitute a second model for inspection.

## What the player draws

[The stage](../studies/ashfall.js) runs 361 exposures at 24 fps in one WebGL2 context. The [camera and floor transform](../studies/ashfall/stage-space.js) use the same lab space in the directed shot and free orbit. X points right, Y down and Z away from the opening camera. The final exposure starts at 15 seconds. [The stereo mix](ashfall-audio.md) wraps after 481,333 sample frames at 32 kHz.

| Draw order | Current implementation |
|---|---|
| Valley and vent | [Caldera, ground and plumes](../studies/ashfall/valley.js), followed by [molten jets and ejecta](../studies/ashfall/vent.js). Both bursts use the same outlet. |
| Operator | [Skinned suit](../studies/ashfall/performer.js) with a shared pose for shadows and visible surfaces. |
| Laboratory | [Fixed exterior](ashfall-habitat.md) and [window assembly](ashfall-hatch.md), with distinct intact and cut geometry. |
| Flight and debris | [The stone, wake and impact](ashfall-flight.md) precede the glass spray. A manual launch starts at frame 111 and breaks the pane at 181. |
| Air | [Two baked velocity fields](ashfall-air.md) drive depth-tested flakes, localized ejecta, drifting suspension and heat-lit scatter. |

<a id="indexed-suit-transport"></a>
<a id="two-channel-field-assets"></a>

The [final color pass](../studies/ashfall.js) reads the current RGBA8 scene color, 24-bit depth and reduced-resolution optical layer. It combines near and distant suspension with depth-aware filtering, keeping the brightest portions of the eruptions visible through haze. A short filter follows the direction of high-contrast edges. Four wider samples preserve local contrast on fine details and scatter light from strong warm sources. A small exposure adjustment eases out over the pullback. The pass uses no frame history. Its radius decreases on short viewports. The clay, wire and isolated effects bypass this step, including the clay side of the split. Test a resize and a reverse seek after changing it.

## Assets and revisions

The historical suit and image registration packages are retired. For character work follow the [current export sequence](ashfall-tripo.md#rebuild). [The operator loader](../studies/ashfall/operator-buffer.js) reads `operator.geo` and `operator.maps` with `astronaut.glb` as fallback. The inspector also uses `operator.loops`. After a take export, [pack_take.py](../tools/ashfall/pack_take.py) regenerates `take.atk` and updates the motion digests in `performer.js`. Keep `take.bin` for fallback.

Update changed asset URLs and their importing modules through the stage and gallery. Check inspector and worker imports too. [The gallery packer](../tools/pack-gallery.py) verifies the motion digests and refreshes inline code. Run from the Pages checkout root.

```powershell
python tools/pack-gallery.py
python tools/pack-gallery.py --check
python tools/check-camera-controls.py
node tools/ashfall/check-take.mjs
node tools/ashfall/orbit-clearance.mjs
```

## Verify the shot

Serve the checkout at `http://127.0.0.1:8264/`. Use Python with NumPy, OpenCV, Pillow and Playwright, plus FFmpeg, Chrome, Playwright Chromium and Node with Playwright. The examples use the private evidence directory below with `target.mp4`, decoded 1280 × 704 images `frames/000.png` through `360.png` and matching inverse-depth arrays in `depth/`. [depth.py](../tools/ashfall/depth.py) can generate those arrays offline using CUDA, PyTorch, Transformers and the locally cached Depth Anything V2 Small model. They guide comparison masks only.

```powershell
$work = 'C:\Projects\AshEvidence'
python tools/ashfall/hatch.py "$work" --check-mesh
python tools/check-ashfall-audio.py "$work\target.mp4"
foreach ($profile in 'desktop','touch') {
    $out = Join-Path $work "verify-$profile"
    $options = @('--views','--profile')
    if ($profile -eq 'touch') { $options += '--touch' }
    python tools/ashfall/capture.py $out @options
    python tools/ashfall/compare.py $out --reference "$work\frames" --depth "$work\depth" -o "$out.json"
    python tools/ashfall/landmarks.py "$work\frames" $out
}
```

For the window installation, run [the hand fit check](../tools/ashfall/operator/fit.py) against the intact window triangles for both gloves. Review frames 0–34 in profile. The near left fingertips should roll off the fixed seal and the far right fingers should lift from the glass.

Inspect the [capture](../tools/ashfall/capture.py) for the two hand releases, both jets, the flight arc and contact. Review the added orbits, pass images, manual triggers and reverse seeks. Check [regional losses](../tools/ashfall/compare.py) and [event and shape failures](../tools/ashfall/landmarks.py) separately against the [acceptance criteria](ashfall.md). The touch flag emulates input on desktop Chrome. Synchronous readback measures draw cost. Check playback, gestures and sound on the target devices separately.

## Publish and verify

For visual changes regenerate the posters and silent directory loop from the reviewed stage capture with `python tools/ashfall/preview.py "$work\verify-desktop"`. [The preview builder](../tools/ashfall/preview.py) uses frames 130 and 181, diagnostic passes at impact and 64 renders for the four-second tile. Refresh preview URL revisions and repeat both gallery pack commands.

Publish through `main` of `mcbradd/Bradd_VFX`. Verify the deployed asset bytes and open the [live shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall). Run the homepage, playback and Redline checks against the public site.

```powershell
$root = 'https://mcbradd.github.io/Bradd_VFX/'
$env:SITE = $root + 'studies/'
python tools/ashfall/home.py --site $root
python tools/ashfall/player.py "$work\verify-public" --site $root
python tools/ashfall/native.py
node studies/tests/gallery-input.cjs
node studies/tests/redline-startup.cjs
$env:EVIDENCE = Join-Path $work 'redline-playback'
node studies/tests/redline-playback.cjs
```

[The player test](../tools/ashfall/player.py) samples the timeline slider and Web Audio starts. Report missing frames, failures and any unverified devices explicitly.
