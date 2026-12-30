# Ashfall production handoff

[Production board and asset register](ashfall.md) · [Field guide](ashfall-methods.md) · [Shot player](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall)

Use the [astronaut rebuild plan](ashfall-operator.md) for all new character work. The procedural, cutout and generated UV body pipelines are retired.

## Historical indexed suit transport

After baking a new pressure.bin, run the following from the repository root. Retain pressure.bin for fallback. The runtime uses a byte-plane transpose and first-reference index coding. Neither path changes bind positions or joint weights. The file name refers to the astronaut's pressure suit in Ashfall.

1. Run `python tools/ashfall/pack-skin.py` to regenerate pressure.skp. The script requires NumPy.
2. Update the point, corner and color counts and both printed digests in studies/ashfall/skin-buffer.js. Change the query revisions on both binary requests and their importing modules. Update the test fixture URLs in tools/ashfall/skin-roundtrip.mjs. Keep old snapshots reproducible when the model changes.
3. Run `python tools/ashfall/pack-skin.py --check` and `node tools/ashfall/skin-roundtrip.mjs`. Confirm the original and reconstructed records agree at every referenced corner and that a corrupt stream selects the original. The two-byte distance format rejects distances above 65,535.
4. Run `python tools/pack-gallery.py` and `python tools/pack-gallery.py --check`. Check the film, wire view, inspection camera and restoration, including the deployed asset response. Verify the version in tools/ashfall/capture.py.

## Integration contract

The stage creates one WebGL2 context per gallery canvas and lazily requests this study. The originating lens sees x increasing right, y increasing down and z increasing away from the viewer. A pixel position p at distance d maps to ((p − (640,352)) × d / 1152, d). The reference frame is floor(24 × time), with an exposure at index 360. Cinema frames fit the full 20:11 aperture. A free camera rotates around the moving subject. Scale and the motion into depth are inferred from a single view. The off-camera terrain, materials and rigging are designed extensions. The build combines measured, time-varying material maps and procedural geometry, lighting and particles. It is specific to this camera path and performance.

| Order | Accountable role and deliverable | Binding and invariant |
|---|---|---|
| 1 | Lead, high effort. runtime.js and ashfall.js | Set viewport, uniforms, clean depth and GL state. Depth origin is the camera. Trigger ages use elapsed time. A manual launch starts the whole take at 111. At 70 ticks the pane breaks. |
| 2 | Environment, high effort. valley.py, drift.py and valley.js | Interpolate 38 surveys against 14 ridge stations. Remove foreground objects before fitting. Displace a 256 × 96 indexed grid. Sample separate near and far clinker charts, an emissive mask, a sky dome and the optical-depth integral. Sample forward and backward UV offsets on an 80 × 36 grid. Use two phases of flow for the crust. Draw coarser surrounding sectors on orbit. |
| 3 | Effects, high effort. heat.py and vent.js | First and second jet volumes, spatter, shock-lit smoke, heat and falling slag. Read the current mouth from the survey. The first jet falls away before the damaged pane becomes the focus. |
| 4 | Character artist, rigger and runtime engineer | Prove the arm in isolation. Deliver named flexible and rigid components, source cages, fixed triangles, mount frames and matched bakes. Verify every exported part and the contact and pose tests in the [astronaut plan](ashfall-operator.md) before scene integration. |
| 5 | Destruction, high effort. hatch.py, hatch_uv.py and hatch.js | Bake rigid hardware and triangulated pane with bevels, inside face, return and open cavity. Preserve the broken contour. Reverse seeks to 180 always restore the unbroken surface. |
| 6 | Flight, high effort. flight.js, meteor.js, wake.py and wake.js | Draw hot stone, seams, sparks and jet in front of the target as it approaches. Sweep the 65 rings toward the lip with wind and turbulent roll. Allow the smoke to detach while the stone drops. |
| 7 | Destruction, medium effort. chips.py and chips.js | Render depth-tested tetrahedral spray and measured glints after the stone. End short-lived highlights at 213, keep the sill deposits on the hatch. |
| 8 | Playback, medium effort. site.js and sound.js | Preserve the stereo mix, output-time clock, explicit mute preference, media fallback, seek, resize and background pause. Render each distinct cinema exposure when needed. Retain free-view input response at browser cadence. |
| 9 | Verification and release, independent high effort | Test the assembled stage with audio and controls, replay with reduced motion, check desktop and compact textures independently. Reject conclusions based solely on a mean over all pixels. Keep the reference, model weights and diagnostic captures external to the website. |

## Historical reproduction with the private source

The following commands reproduce an earlier stage. The performer and kit scripts build obsolete geometry. Keep those runs in a separate historical checkout. New character work starts with the isolated arm test above.

Use a clean external work directory. The implementer used FFmpeg, Python with OpenCV, NumPy, SciPy, Shapely 2.1 or later, Pillow, ONNX Runtime, Playwright, Chrome, WebKit and a separate CUDA PyTorch installation with Transformers and the cached Small depth model. The valley pass uses the locally cached LaMa ONNX file with its digest pinned in valley.py. It caches reconstructed material surveys in the external ground directory. Use a new directory after a change to the exclusion masks.

~~~powershell
$work = 'C:\Projects\AshEvidence'
New-Item -ItemType Directory -Force "$work\frames"
ffmpeg -v error -i "$work\target.mp4" -map 0:v:0 -start_number 0 -compression_level 1 -threads 6 "$work\frames\%03d.png"
ffmpeg -v error -i "$work\target.mp4" -map 0:a:0 -af atrim=end_sample=481333 -c:a pcm_s16le studies/ashfall.wav
G:\Atelier\env\Scripts\python.exe tools/ashfall/depth.py $work
python tools/ashfall/hatch.py $work
python tools/ashfall/performer.py $work
python tools/ashfall/kit.py $work
python tools/ashfall/valley.py $work "$env:TEMP\field-lama.onnx"
python tools/ashfall/drift.py $work
python tools/ashfall/heat.py $work
python tools/ashfall/wake.py $work
python tools/ashfall/chips.py $work
python tools/ashfall/compact.py
python tools/ashfall/pack-fields.py --check
python tools/pack-gallery.py
python tools/pack-gallery.py --check
python tools/check-camera-controls.py
~~~

Serve the checkout root at port 8264 and use this sequence. For homepage checks use a server that also mounts the root at /Bradd_VFX/ or the public URL. The preview builder derives every poster and the independent muted four-second gallery loop from stage renders. The interactive shot never requests that movie.

~~~powershell
python tools/check-ashfall-audio.py "$work\target.mp4"
python tools/ashfall/capture.py "$work\release" --views --profile
python tools/ashfall/compare.py "$work\release" --reference "$work\frames" --depth "$work\depth" -o "$work\release.json"
python tools/ashfall/capture.py "$work\compact" --touch --views --profile
python tools/ashfall/compare.py "$work\compact" --reference "$work\frames" --depth "$work\depth" -o "$work\compact.json"
python tools/ashfall/preview.py "$work\release"
$env:PORTFOLIO = 'https://mcbradd.github.io/Bradd_VFX/'
$env:SITE = $env:PORTFOLIO + 'studies/'
python tools/ashfall/home.py --site $env:PORTFOLIO
python tools/ashfall/player.py "$work\public-player" --site $env:PORTFOLIO
python tools/ashfall/native.py
node tools/ashfall/check-rig.mjs
node tools/ashfall/orbit-clearance.mjs
node studies/tests/gallery-input.cjs
node studies/tests/redline-startup.cjs
node studies/tests/redline-playback.cjs
~~~

## Review decisions

The first review challenged the implied 15-second endpoint, staging an instant break at the first contact rather than on rebound, posing a convincing second hand through the reflection, keeping a stable opening and estimating mobile cost from a workstation. Source inspection retained exposure 360 and contact 181. A later review found doubled projectile silhouettes, a missing air hose, metal smears, hard-edged plume extraction, split lava veins, excessive orbit geometry and a native audio loop stopping at zero. Directional masking, added rig parts, local re-registration, advected material coordinates, narrower emission coverage, reduced peripheral tessellation and a single boundary retry address those findings.

The first version used 4096-wide charts and a 3648-high relief texture on all devices. The compact path selects half-size performer, stone-bank and sky charts and a three-quarter-size hatch for coarse pointers, device memory at most 4 GiB when reported, or texture limits below 4096. Relief and advection use two-dimensional layouts that fit 2048. Compact pages fit that limit. The compositor uses offline sharpening on the downsampled suit and basalt. The aperture uses a 1644 × 1620 sheet to preserve the radial fissures. The desktop retains higher optical detail. Device or driver memory pressure and subsequent scene switches remain separate tests.

The public WIP uses two consecutive slow measurement windows before reducing resolution during directed Ashfall playback. An early tablet-layout test showed a 208 ms refresh gap and nine backing buffer sizes in a loop on the workstation. The probe now records resize times and browser long tasks. The soundtrack continues through stalls to preserve cue timing.

At 24 fps a new exposure is due every 41.67 ms. The performance gate counts distinct sequence frames across a complete wrap, records slow refreshes and tests controls after playback. An offscreen synchronized GPU profile and responsive browser emulation cannot establish thermal performance or speaker output on a physical mobile device. The capture tool also checks deterministic reverse seeks, every view mode, manual trigger states, rear views and low-angle inspection. A failed visual or physical-device gate keeps the goal open.

## Two-channel field assets

After changing advection, relief or hatch registration, retain the RGB8 PNG with zero blue for fallback. Use Python with Pillow and NumPy to run `python tools/ashfall/pack-fields.py` and commit each changed .rg file. Refresh the matching PNG query string in the caller and in the runtime dataMaps table together. The packed path inherits the same query. Update each printed decoded digest in the table, then repeat with `--check`. Bump the worker URL for decoder changes and propagate runtime revisions through Ashfall, stage, site, homepage and capture. Repack the gallery. Verify both network paths and compare the full directed sequence, interactive views, compact assets and context restoration. Changing a digest without rebuilding its map forces the larger PNG path.
