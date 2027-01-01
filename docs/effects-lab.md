# Effects lab and agent guide

[Open all ten studies](https://mcbradd.github.io/Bradd_VFX/studies/lab/) · [Search the 39 sources](https://mcbradd.github.io/Bradd_VFX/studies/lab/guide.html)

Use the source IDs in field-sources.txt to trace a claim. Each numbered section in [worlds](field-worlds.md), [craft](field-craft.md), [tools](field-tools.md) and [temporal repair](temporal-repair.md) records the conditions of its trial. Distinguish tests of a transferable technique from benchmarks of a named product. Keep the limitations attached when reusing a result.

See the [scene review and production notes](vfx-scene-review.md) for the visual checks and references behind the latest revisions.

## Choosing a renderer

* For an already rendered plate, use the [donor study](../studies/field/) and preserve source times. It has no free camera.
* For the [inlet](../studies/lab/?study=water), render opaque depth first. Bend the source lookup only when the shifted depth is behind the water. Use an unsigned-byte target without floating-point render support. The impact uses a common launch time for ballistic parcels, a widening ring and surface displacement.
* For [Pressure](../studies/lab/?study=smoke), follow the [boiler shot specification](pressure.md). Compare the relief jets and firebox exhaust at 6.5 seconds. For [fire](../studies/lab/?study=fire), gate density in world space and integrate front to back. Sparks and the local fire light share the burner origin.
* For articulated parts, the [Surveyor rig](surveyor.md) solves six rigid chains against scrolling terrain. Compare the support tripods in Effects. For flexible contact, the mantle is an analytic example. Use the constraint trials in source 37 before moving to a garment solver.
* For a reflective vehicle see the [Redline material notes](redline-realism.md). Compare mirrored, reduced-resolution and full-resolution views. Do not assume a visible change proves realism.

## Update and verify

The gallery is in studies/lab. Each page loads the selected preview and its renderer together. The scene takes over automatically after the first draw, preserving playback time and pause state. For an added study use repeatable state derived from the scene clock. Keep the labels, source IDs and production instructions together in studies.js. The viewport reduces pixel count after sustained slow frames, then recovers gradually. Orbit a paused frame, return to the same view, and compare the pixels. Check active motion on at least one physical target before publishing device-specific frame-rate claims.

From the Pages root, use Python with Markdown and Playwright, Chrome and FFmpeg. Start a loopback HTTP server. To regenerate only a subset, pass space-separated scene IDs to render-lab.py. Keep the 288 px menu crops in sync with the full-size previews.

    python tools/build-field.py
    python tools/render-lab.py http://127.0.0.1:8247 smoke fire
    python tools/pack-gallery.py
    python tools/pack-gallery.py --check
    python tools/check-field.py http://127.0.0.1:8247
    python -B tools/check-pressure-media.py
    python tools/check-pressure.py http://127.0.0.1:8247
    python tools/check-surveyor.py http://127.0.0.1:8247
    python tools/check-lab.py http://127.0.0.1:8247

Repeat the three URL-based checks against https://mcbradd.github.io/Bradd_VFX after deploying main. For exact image comparisons on GPUs with variable multisample rounding, use the same check-lab.py command with the optional --software flag. The desktop matrix includes all four variants and five passes for each 3D study. The mobile matrix checks layout, camera reset and playback in Chromium emulation. The repair test sends continuous touch sequences, including two reversals in one gesture. Use the [asset list](../studies/lab/credits.md) for provenance.