# Salt Circuit surveyor

The station figure follows the first 66 frames of `site/media/reel.mp4`. Its height, horizontal position and contact points come from `data/salt-circuit/station/flats/motion.json`. The references show a red suit and dark head, hands and boots. The helmet hardware, carried equipment and reverse views are inferred.

## Geometry and materials

The source is the Local Atelier Pixal model generated from the A-pose concept. It contains 45,396 vertices and 62,000 triangles. The conversion rotates the source to face negative Z, fits the 1.77 m bind pose and closes the arm and leg angles. The 15-bone skeleton drives a continuous skin. Adjacent bone influences blend across the joints, and duplicated UV seams share weights. Four quantized influences sum to 255 per vertex.

The 1024 px base color map uses sRGB. The 512 px metallic and roughness map uses linear data. A material adjustment darkens the helmet and warms the suit. The station reflector renders the same posed model as the main camera. The compressed transfer totals 1.12 MB. Browsers without DecompressionStream or SubtleCrypto use a matching raw geometry buffer.

Rebuild the model with python tools/salt-walker-pack.py PATH_TO_PIXAL_GLB. Use python tools/salt-walker-inspect.py PATH_TO_PIXAL_GLB PREVIEW.png to inspect the input. Run python tools/salt-walker-check.py BASE_URL against the Pages checkout to check skin weights, material switches, repeat seeks and resource disposal.

## Motion

Each leg bends at the knee using the law of cosines with two 0.405 m segments. The projected ankle tracks set lateral separation. A phase curve supplies depth, ankle lift and opposing arm movement. Pelvis and shoulder turns counter each other. The pose evaluates from the frame index so seeking produces the same pose as playback.

## Review

The isolated model was inspected at six angles including front, rear and both sides. In the local player, frames 8, 16, 32, 49 and 63 showed full-frame mean absolute RGB errors between 3.81% and 4.17%. The fixed walker crop from x 414–448 and y 519–582 ranged from 10.32% to 12.17%. Differences remain in the silhouette, the boot contact and the reflected outline. Errors are normalized by 255 and expressed as percentages.
