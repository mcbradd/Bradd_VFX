# VFX breakdowns

The directory in the homepage's VFX scenes dialog defines the scene list. The main player, lab and field study all load the same gallery on request. The gallery stores the last effect per scene for this page visit. Each player owns pausing and resuming its own clock and audio.

## Writing a breakdown

Open with one detail the viewer can spot in this clip. In the build steps, explain why I chose a setting where I introduce it. For example, 65 positions give me 64 spans along the tail light trail. Across 0.94 seconds of history I get a new position about every 15 milliseconds, close enough to follow the curve through the turn.

Link a familiar observation to the technique that recreates it. Distinguish measured quantities from values I tuned for the shot. Check numbers and units against the implementation, and check the capture recipe for differences in speed, scale, exposure or visibility.

## Updating a take

1. Edit the scene entry in `studies/breakdown/notes.js`. Each entry contains the clip ID, display name, first-person observation, build paragraphs and a source file relative to `studies/`. The first item opens by default.
2. Update the matching recipe in `takes.py`. Time and span are in source seconds. Length sets playback duration. Poster selects a fraction of that duration. The recipe includes the camera, context geometry, any exposure or timing changes and the individual layer selections. Text replacements apply to a private loopback server during capture only. A missing match means you need to check the recipe against the changed shader or scene.
3. Use Chrome with WebGL 2, Python with Playwright and Pillow, and FFmpeg with libx264. From the repository root, inspect three frames before rendering. You can pass a scene name to process its whole set.

```sh
python -B tools/breakdowns/render.py redline-trail --proof ../vfx-breakdown-review
python -B tools/breakdowns/render.py redline-trail
python -B tools/breakdowns/pack.py redline-trail
python -B tools/breakdowns/check.py
```

Masters and proof sheets stay outside the site in `../vfx-breakdown-review/`. Inspect the compressed MP4 in motion and the WebP thumbnail under `studies/breakdown/media/`. The films are silent. Only the selected movie streams. The shared clip player supports reduced motion, scrubbing and playback at quarter, half and normal speed.

## Verification

Run the usual gallery pack and camera checks. To exercise every clip in a browser and compare files with a running copy, supply the root URL including its trailing slash.

```sh
python tools/pack-gallery.py
python tools/pack-gallery.py --check
python tools/check-camera-controls.py
python -B tools/breakdowns/check.py --url https://mcbradd.github.io/Bradd_VFX/ --media
```

For a local run use a server that serves the project under `/Bradd_VFX/` and supports byte ranges. The browser check alternates desktop and emulated touch layouts. It checks the displayed observations and build steps against the catalog, starts paused and exercises playback, speed, timeline, selection, the overview grid, keyboard navigation and return focus. Separately check the homepage Redline preview, its handoff to 3D, and the interactive shot with motion enabled.
