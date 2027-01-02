# Directed gallery review

Chrome on the RTX 4090 compared the same camera and frame against release 74e6c74 in a 900 × 560 viewport. Each count covers pixels with more than three levels of change in at least one RGB channel. These counts locate changes. They do not grade the result.

| Shot | Observation | Recovery or second view |
|---|---|---|
| Ashfall | The hot pane edge and suit respond to the impact together. Frame 182 changed 9,314 pixels. | Frame 203 had zero pixels over the threshold. The orbit showed the light across the helmet. |
| Undertow | The passing front lights the silt near the hand and lamp. Frame 64 changed 17,605 pixels. | Frames 55 and 92 had zero pixels over the threshold. The plume is less prominent from the side. |
| Redline | The spray and wet track response are local. Frame 36 changed 2,028 pixels, frame 276 changed 229. | Frame 355 had zero pixels over the threshold. A separate low orbit test rejected the initial circular contact patch. Restoring the rounded tread preserved all six swept areas and 16,995 cleared pixels. |
| Orrery | Light travels across the mechanisms as the flare rises. Frame 185 changed 51,141 pixels. | Frame 180 returned exactly. The transient orbit hint must disappear before comparing screenshots. |

All four returned to the sampled second frame with zero mean channel error. Use [review-gallery.py](review-gallery.py) with a base URL and private output directory, then rerun with a second directory and `--reference` pointing to the first. The [tap review](tap-review.md) covers the other four gallery shots.

The historical Ashfall flight test also checks an older smooth camera move. Its peak speed and acceleration assertion fails on both the original and revised camera with the authored impact jolts. This review keeps the existing camera and leaves that historical assertion unchanged.
