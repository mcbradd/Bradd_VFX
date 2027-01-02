# VFX creation and delivery

Use the [scene comparison](https://mcbradd.github.io/Bradd_VFX/studies/lab/tools.html) before choosing a tool. Search by subject or choose the closest scene. [Production decisions](../../docs/four/results.md) separate techniques we used from packages we shipped. Keep the original source and make a separate export for experiments.

## Five principles

Start with the [production contract](../principles/README.md) and [scene examples](../principles/portfolio.md). Record surface response, support, lighting, linked effects and stable detail for every subject before editing. Run the local comparison for changed scenes and record reviewed bindings. Prepare before committing to refresh module URLs against HEAD. For already committed work run `python tools/principles/refresh-imports.py --base RELEASE_SHA` against the last release first. Keep the [route map](../principles/coverage.json) current. Guide, prepare and check run every numeric probe. Live also compares deployed renderer files.

## Working sequence

1. Capture a fixed camera, viewport, seed, time and intensity before changing a shot. Identify the feature that must survive orbit and a backward seek. For a film choose one cut and its adjacent frames. For a page choose the smallest useful viewport.
2. Make one change. Use existing shaders and a deterministic per-object value for timber, stone and vegetation variation. Keep shared moisture and shadow fields in world space. Preserve wire, wheel and foot contact. Compare the original and candidate under the same light. Reject extra bytes or passes without a visible benefit.
3. For characters, write the expected hold, release and follow-through before editing keys. Sample contact from two angles. Check the eye aperture, cheek and visor on both sides of a blink. Keep skin data and topology independent of optional contact aids. See the [grip](../../docs/four/grip-results.md) and [portrait](../../docs/four/portrait-results.md) reviews.
4. Verify frame stepping, paused orbit, Home, the visible Reset camera button, slider focus and explicit mute. Treat browser emulation separately from hardware evidence. For technical pages compare typography, focus, touch and landscape access. Keep the shot and the preview linked to the same subject.
5. Run the checks below. Publish through main on mcbradd/Bradd_VFX, wait for Pages success and run the live checks. If a comparison reveals regressions, keep its evidence and leave the original in place.

## Workstation setup

Run commands from the Pages checkout. The local workstation already has Python, Chrome, Node 24, FFmpeg with ffprobe and the listed Python packages. On a new workstation install those programs and use an isolated Python environment. The offline Node packages stay under this directory. The public viewer loads neither Node nor these packages.

    python -m pip install -r tools/creation/requirements.txt
    npm ci --prefix tools/creation --ignore-scripts --no-audit --no-fund

## Routine commands

| Command | Use |
|---|---|
| `python tools/creation.py check` | Check both guides, the CSV, generated noise sample, GLB layouts, inline gallery, camera regressions and four film kits without rewriting source. |
| `python tools/creation.py prepare` | Repack the gallery and regenerate both guides and CSV, then run the checks. Review the diff before publishing. |
| `python tools/creation.py assets` | Inspect the layouts and compare deduplication and pruning in a temporary directory. This samples the two Salt Circuit projects and terrain and preserves separate vertex buffers. |
| `python tools/creation.py live` | Check Pages routes, search and mute behavior, homepage handoff, Redline, Deadbeat, both inspectors and the public Still Water sample. Hold 3D requests to verify visible preview motion, then check live playback after handoff and with blocked media. |
| `python tools/creation.py live --all` | Expand camera checks to all eight gallery shots and nine effect studies. |
| `python tools/creation.py guide` | Run the compact guide, WAV and GLB checks used by the [workflow](../../.github/workflows/creation.yml). |

Use `python tools/check-vfx-layouts.py --arm candidate.glb` or `--head candidate.glb` to catch incompatible vertex packing before replacement. The arm reader needs contiguous fitted-hand positions and matching edge flags. The pilot consumes separate position, normal, UV and diffusion attributes. The check derives counts from the export. A pass still needs a visual comparison. For one other GLB use `python tools/check-portfolio-assets.py --transform-dir tools/creation --separate path/to/file.glb`. Keep terrain source hashes intact.

Run `node tools/creation/impact.cjs --write` only when deliberately refreshing the lesson WAV. Default mode compares every byte. The guide uses native playback and the shared mute preference. For a route change use `python tools/check-portfolio-routes.py --write-report` after publication to refresh the evidence.

## Updating the knowledge base

The original guide reads `docs/field-*.md`, `docs/field-sources.txt` and the temporal repair notes. The scene comparison reads the [audit chapters](../../docs/four/README.md) and pipe-delimited route lists in that folder. Each row has a URL, visible title, content tags, closest tool IDs and a specific production constraint. Use a stable two-digit source ID with a letter prefix for each tool heading. Update the section list, entry counts, related tasks and explicit implementation or rejection cases in [the builder](../portfolio-matrix.py). A new applied case needs a short result and a linked evidence record. Update the relevant template under `studies/lab/`, then run prepare. Keep private captures outside Pages.
