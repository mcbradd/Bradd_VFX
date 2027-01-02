# Effect studies visual review

The nine labs were compared against the published portfolio before release. Chrome used WebGL 2 with ANGLE Direct3D 11 on an RTX 4090. Each run used a fresh context, a 900 × 620 CSS viewport at pixel ratio 1, reduced motion, muted audio, default intensity and the supplied scene seed. The test waited for the live canvas and hidden preview. Screen captures include the player’s status badge.

Scroll to the selected variant, seek to the first time, advance to the second, seek back and orbit from the restored pose. The test also captures Clay, Mesh, Effects and Split. The split remains registered across the center of each study. On the water study the splash remains associated with the impact location. The Surveyor diagnostic view shows the legs on their landing targets.

| Study | Seconds | Revision | Motion | Return | Orbit | Observation |
|---|---|---:|---:|---:|---:|---|
| Tide pools · Impact | 5.84 → 6.15 | 1.1407 | 21.1724 | 0.0000 | 39.6753 | Foam collects along the uneven lip of the left slab. The fresh spray spreads and subsides. Reflected glints remain on the wet stone. |
| Pressure · Rupture | 14.68 → 14.80 | 0.2573 | 9.5910 | 0.0003 | 39.9310 | The wake adds a faint warm sweep near the lower edge. The flame cloud largely hides the floor at impact. At 6 s the valve plume has a warmer underside in both the directed and wider views. |
| Flash point · Wind | 2.40 → 2.67 | 0.0904 | 2.0807 | 0.0001 | 9.0946 | The sparks move with the draft. The upper rim carries the strongest local change. Smolder shows the hot bed with much less visible flame. |
| Spool up · Throttle | 3.55 → 3.89 | 1.2437 | 3.4963 | 0.0000 | 14.1333 | A brighter strip travels through the outer blades. The intake and guard retain their silhouette through orbit. |
| Mantle · Gust | 4.00 → 4.38 | 0.0687 | 1.9687 | 0.0000 | 5.9202 | The crown, outer fold and hem receive localized light. The edge remains attached to the moving sheet in the oblique view. |
| Surveyor · Scurry | 2.40 → 2.73 | 0.1138 | 27.3788 | 0.0000 | 46.6784 | A stronger powder puff and larger grains appear under the leading shoe at 1,680 kg than at 420 kg. The light load lifts the body higher. |
| Long grass · Gale | 2.40 → 2.74 | 22.6116 | 19.3597 | 0.0000 | 37.1805 | Blade tips catch light along the wind front. Neighboring clumps bend at different times. Wire runs meet the posts in both views. |
| Deadbeat · Tick | 2.41 → 2.63 | 0.3003 | 1.8554 | 0.0000 | 11.7441 | The catchlights and burnished teeth follow the train. The largest gear advances visibly as the clock crosses the next tick. |
| Breakdown · Arc | 2.15 → 2.19 | 0.8173 | 0.3746 | 0.0000 | 8.9269 | The right terminal lights up as the discharge crosses the gap. The branches remain anchored to the metal tips in the oblique view. |

The columns give mean absolute RGB differences on a 0–255 scale. Revision compares the first image with the published reference. Motion compares the two sampled times. Return compares the first image with the same time after reverse seeking. Orbit includes the focused canvas outline. The largest return difference was 0.0003. No browser errors, failed HTTP responses or WebGL errors appeared.

For small changes, inspect crops or amplified difference images. At 6 s Pressure changed by at most 10 levels at the relief plume. Mantle changed by at most 17 levels along the fabric. The paired views establish visible changes at these samples. Deterministic numeric probes cover the underlying physical relationships.

Run `python tools/principles/review-labs.py` from the checkout for a comparison against the published site. Pass `--base https://mcbradd.github.io/Bradd_VFX/` for a standalone live check or supply both `--base` and `--baseline` for a paired review. Append study IDs for a subset. Private captures default to the sibling Bradd_VFX_Audits principles/lab directory.

## Tide pools wave and foam revision

Compared the same 960 × 540 breakdown cameras at the start, poster and end of each take. In Moving surface the diagonal rows across the foreground give way to short ridges of different lengths. The light threads on the sand branch and separate, and the horizon reflections and glints no longer line up in repeated rows. Rain ripples highlights the signed drop slopes over a faint surface. Foam breaks into patches along the ledges as the water retreats. Checked the compressed clips, the 18-second preview and its small fallback. The spatial correlation probe covers the former pair of wave translations. It cannot judge foam or lighting. The desktop and touch layouts ran in Chrome on desktop GPU hardware.
