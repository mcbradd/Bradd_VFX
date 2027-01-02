# N19 · Surveyor dust

**Rejected for publication.** In both views the existing shader showed more distinct curls at the edge of the foot. The atlas produced a softer, dimmer puff without adding visible detail. Its PNG added 68,933 bytes before timing metadata. Keep the existing shader. [Trial specification](world.md#n19--tsubunova) · [Surveyor dust](../../studies/lab/surveyor-dust.js)

## Method

This was a local procedural proxy for the fixed-view flipbook workflow. Python generated original smoke from seeded, filtered noise with a rotating field, expanding edge and fading opacity. The trial used a 384 × 384 RGBA atlas with sixteen 96 × 96 frames and separate JSON timing for a 1.73-second non-looping puff. The temporary shader selected a frame from normalized age and rotated each quad by its instance index. The test used the existing simulation for contacts, travel and grains. It tested the atlas approach without running TsubuNova or its exporter.

The repository’s breakdown driver rendered the walker in local Chrome with Playwright, WebGL through ANGLE on the RTX 4090, a 960 × 540 canvas, seed 42 and the default gait. Playwright intercepted the dust module and PNG only for the candidate. The camera targeted the walker’s lower body at distance 8.5 and pitch 0.34 radians. I compared 1.01 seconds at yaw 0.64 and 1.40 radians, advanced to 1.38 seconds at yaw 0.64, then sought back to 1.01 seconds. [Capture driver](../../tools/breakdowns/lab.js) · [Gait clock](../../studies/lab/surveyor-gait.js)

## Observations

Both versions rendered without browser console or page errors. The crop around each contact showed no square border or detached puff. The existing shader preserved more visible dust over the shadow. The candidate softened the outer curls. These stills cover two angles and a seek. They cannot establish continuous playback quality or frame-rate savings.

On the return seek, the decoded JPEGs differed from their first captures by at most 3 channel levels out of 255 for the current shader and 4 for the atlas. Neither had pixels above an eight-level difference. The small differences allow a visual match without claiming pixel identity. No site asset or runtime module changed.
