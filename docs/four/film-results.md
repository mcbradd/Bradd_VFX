# Q20 · Atelier film delivery

Implemented the FFmpeg export check. Run `python tools/check-atelier-films.py` from the Pages checkout. Add `--live` to download Still Water into a temporary directory, check its streams and compare its SHA-256 with the local export. The check reads the expected dimensions from each film’s production settings. [Script](../../tools/check-atelier-films.py) · [Specification](film.md#q20-ffmpeg)

The local run and public sample passed with ffprobe `N-123588-g9c63742425-20260323`. Each file contained one H.264 video stream at 16 fps with 240 decoded frames and a duration of 15 seconds. Each also contained one 15-second AAC stream.

| Export | Dimensions | Result |
| --- | --- | --- |
| [Contour](../../atelier/contour/) | 912 × 608 | Passed |
| [Forest Delivery](../../atelier/forest-delivery/) | 912 × 608 | Passed |
| [Last Orders](../../atelier/last-orders/) | 912 × 608 | Passed |
| [Still Water](../../atelier/still-water/) | 960 × 544 | Passed |
| [Public Still Water](https://mcbradd.github.io/Bradd_VFX/atelier/still-water/film.mp4) | 960 × 544 | Passed, identical bytes |

Both copies of Still Water returned SHA-256 `9ce288847a0c350b2c000d1042914b7b5f96bed51824cbd6ec10c388cf3375a6`. As a negative control, the first Contour shot failed the finished-film check because it has no audio stream. The check covers stream integrity and duration. Assess audible cues and synchronization during playback.
