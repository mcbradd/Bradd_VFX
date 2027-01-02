# Animation, film and delivery

The second half of the animation list covers motion controls, portrait animation, production tools and encoding. The decisions below use the checked-out Pages assets and upstream revisions. [Original post](https://x.com/0xqinshi/status/2139039165924659206)

## Q11 Motion

Rejected. Motion can animate a collection of DOM elements with a shared sequence or drive numeric values through an update callback. A staggered entrance for the homepage project cards would require coordinating the dialog opening, keyboard focus and reduced-motion settings. The current CSS already limits transitions to visitors who allow motion. An added entrance would delay access to project links without explaining a scene or adding a control. [Homepage behavior](../../home.js) · [Transition rules](../../folio.css)

Reviewed revision `50300ac431f0`. MIT. [README](https://github.com/motiondivision/motion/blob/50300ac431f071ce3cc063a16f4712bcbac0e99f/README.md) · [Implementation](https://github.com/motiondivision/motion/blob/50300ac431f071ce3cc063a16f4712bcbac0e99f/packages/framer-motion/src/animation/animate/index.ts) · [License](https://github.com/motiondivision/motion/blob/50300ac431f071ce3cc063a16f4712bcbac0e99f/LICENSE.md)

## Q12 Manim

Rejected. The 3Blue1Brown edition builds a scene in Python through setup, construction and teardown. A narrated diagram could show how the Deadbeat gear ratios turn a common phase into different angular speeds. The existing clock lets visitors hold time fixed and compare Tick with Sweep on the actual wheels. A separate render would require synchronizing two timing models for the same demonstration. [Clock study](../../studies/lab/studies.js) · [Timing code](../../studies/lab/clock.js)

Reviewed revision `fafa083a4fb2`. MIT. [README](https://github.com/3b1b/manim/blob/fafa083a4fb274bba9cabde0b6e2f50ba6da0622/README.md) · [Implementation](https://github.com/3b1b/manim/blob/fafa083a4fb274bba9cabde0b6e2f50ba6da0622/manimlib/scene/scene.py) · [License](https://github.com/3b1b/manim/blob/fafa083a4fb274bba9cabde0b6e2f50ba6da0622/LICENSE.md)

## Q13 Animated Drawings

Rejected. The pipeline detects a drawn humanoid, estimates joints, segments the figure and applies BVH motion. Its renderer loads a configured scene, view and controller. A paper cutout of the Ashfall astronaut could illustrate the shoulder arc, but the repair study depends on finger clearance and contact with a fixed cylinder. A flat articulated silhouette would hide the depth of a collision. [Arm inspection](../../studies/ashfall/arm.js) · [Clearance check](../../tools/ashfall/arm/clearance.py)

Reviewed revision `b85968485751`. MIT for code, supplied weights and the Amateur Drawings dataset according to the README. [README](https://github.com/facebookresearch/AnimatedDrawings/blob/b859684857519c7424da51a0b0862fbd1fd258f4/README.md) · [Implementation](https://github.com/facebookresearch/AnimatedDrawings/blob/b859684857519c7424da51a0b0862fbd1fd258f4/animated_drawings/render.py) · [License](https://github.com/facebookresearch/AnimatedDrawings/blob/b859684857519c7424da51a0b0862fbd1fd258f4/LICENSE)

## Q14 LivePortrait

Rejected. The inference entry point checks FFmpeg and passes crop and motion options to a portrait pipeline. A driving clip could animate a still of the Salt Circuit pilot for a fixed preview. The interactive film needs the pupil clipped by the eyelid through the blink, the visor reflection to move with the viewer and the cheek to read from an oblique view. A video layer would detach those cues from the camera. The existing portrait already provides a specific eye track at frame 125. [Portrait construction](../salt-portrait.md) · [Interactive film](../../studies/salt-circuit/)

Reviewed revision `9b294b3d0536`. MIT code with separate noncommercial research terms for the InsightFace detection models. [README](https://github.com/KlingAIResearch/LivePortrait/blob/9b294b3d0536135442ea73cb01e6cb3ca7029dd3/readme.md) · [Implementation](https://github.com/KlingAIResearch/LivePortrait/blob/9b294b3d0536135442ea73cb01e6cb3ca7029dd3/inference.py) · [License](https://github.com/KlingAIResearch/LivePortrait/blob/9b294b3d0536135442ea73cb01e6cb3ca7029dd3/LICENSE)

## Q15 ComfyUI

Rejected as a new integration. Atelier already distributes ComfyUI API graphs and lists the model weights for each task. The node definitions expose typed inputs for text encoding and conditioning. The existing approach lets a creator edit the quay or relight a shot locally, then compare a take in the browser. Exposing a generation queue to visitors would require a compute service and a model inventory for a page designed to play recorded takes. [Workflow library](../../atelier/) · [Edit graph](../../atelier/workflows/edit.json)

Reviewed revision `756a14f75868`. GPL-3.0 for the application, separate terms for weights and extensions. [README](https://github.com/Comfy-Org/ComfyUI/blob/756a14f758682361d57a5332f837080b1624df5f/README.md) · [Implementation](https://github.com/Comfy-Org/ComfyUI/blob/756a14f758682361d57a5332f837080b1624df5f/nodes.py) · [License](https://github.com/Comfy-Org/ComfyUI/blob/756a14f758682361d57a5332f837080b1624df5f/LICENSE)

## Q16 OpenMontage

Rejected. Its storyboard review groups takes and costs before rendering. Its composition guide chooses between HTML timelines in HyperFrames and React compositions in Remotion. A montage of the five Atelier films would need a controlled shot list, explicit cuts and source attribution. The existing collection already links each film to its individual takes and audio layers. Automated sourcing and narration would introduce new media into a portfolio of authored work. [Collection](../../atelier/) · [Last Orders breakdown](../../atelier/last-orders/)

Reviewed revision `cdf36a075870`. AGPL-3.0. [README](https://github.com/OpenMontageInc/OpenMontage/blob/cdf36a075870201b164c1d865c00dbf7243c9ac0/README.md) · [Implementation](https://github.com/OpenMontageInc/OpenMontage/blob/cdf36a075870201b164c1d865c00dbf7243c9ac0/skills/core/hyperframes.md) · [License](https://github.com/OpenMontageInc/OpenMontage/blob/cdf36a075870201b164c1d865c00dbf7243c9ac0/LICENSE)

## Q17 HyperFrames

Rejected. The CLI exposes a renderer and a font localization command. A timed HTML composition could turn the Forest Delivery breakdown into a short title sequence. Its three clips already have a reproducible cut, with the original shot timing and mix specified in Python. A second timeline would need to track each replacement shot and every audio cue. The interactive breakdown already lets viewers play the shots separately. [Breakdown](../../atelier/forest-delivery/) · [Rebuild script](../../atelier/forest-delivery/rebuild.py)

Reviewed revision `b21eedeb104f`. Apache-2.0. [README](https://github.com/heygen-com/hyperframes/blob/b21eedeb104fe90f9ace041b930aac36eadb6be8/README.md) · [Implementation](https://github.com/heygen-com/hyperframes/blob/b21eedeb104fe90f9ace041b930aac36eadb6be8/packages/cli/package.json) · [License](https://github.com/heygen-com/hyperframes/blob/b21eedeb104fe90f9ace041b930aac36eadb6be8/LICENSE)

## Q18 Remotion

Rejected. The React frame hook translates composition time into a sequence-local frame. That would suit a repeatable title card at each cut in Contour. Its continuity depends on the green glint passing from the ring to the hand and the photograph. A title overlay would cover part of that visual handoff. The existing Python edit already fixes the cut points and handles replacement footage without a React render pipeline. [Story and limits](../../atelier/contour/study.json) · [Cut implementation](../../atelier/contour/rebuild.py)

Reviewed revision `9c312d858bae`. Remotion License, with a free tier that includes individuals and for-profit organizations of up to three employees. [README](https://github.com/remotion-dev/remotion/blob/9c312d858baec46bbd8020c556f973b29e86603e/README.md) · [Implementation](https://github.com/remotion-dev/remotion/blob/9c312d858baec46bbd8020c556f973b29e86603e/packages/core/src/use-current-frame.ts) · [License](https://github.com/remotion-dev/remotion/blob/9c312d858baec46bbd8020c556f973b29e86603e/LICENSE.md)

## Q19 Voicebox

Rejected. Voicebox manages voice profiles and generated audio through a local backend. A recorded, authorized narrator could supply spoken instructions for the Atelier film breakdowns. Last Orders uses hull creaks and the kitten call to identify the unseen customer. Narration would compete with that cue and add another playback track. The page already offers the individual effects for close listening. [Sound design](../../atelier/last-orders/) · [Playback controls](../../atelier/atelier.js)

Reviewed revision `3448b18eb769`. MIT code with model-specific weight terms. [README](https://github.com/jamiepine/voicebox/blob/3448b18eb769349bf64a1e54737aa368a1446678/README.md) · [Implementation](https://github.com/jamiepine/voicebox/blob/3448b18eb769349bf64a1e54737aa368a1446678/backend/main.py) · [License](https://github.com/jamiepine/voicebox/blob/3448b18eb769349bf64a1e54737aa368a1446678/LICENSE)

## Q20 FFmpeg

Proposed trial. The four Atelier short-film kits each cut three 80-frame shots at 16 fps, apply fades and mix a 15-second soundtrack. The current files report 240 H.264 frames and 15 seconds of AAC audio. The rebuild scripts level stems before encoding. The Pressure and Salt checks cover separate productions. A quick check of the four delivered files would catch a truncated export or a missing audio stream before a replacement goes public. [Example edit](../../atelier/still-water/rebuild.py) · [Pressure checks](../../tools/check-pressure-media.py) · [Salt checks](../../tools/check-salt.py)

Add a local Python check for Contour, Forest Delivery, Last Orders and Still Water. Read the expected dimensions from each kit's `study.json`. Use `ffprobe -v error -count_frames -show_streams -of json` on each `film.mp4`. Require one H.264 video stream, the expected dimensions, 16/1 average frame rate, 240 decoded frames and a 15-second video duration. Require one AAC track within one frame of the video duration. Report the file and mismatched field on failure. Compare one public film's SHA-256 with its local copy after publishing. The stream check measures delivery integrity. Audibility and synchronization require playback review. [Public example](https://mcbradd.github.io/Bradd_VFX/atelier/still-water/film.mp4)

Reviewed revision `5b9943648aa7`. LGPL-2.1-or-later for most files, with optional GPL components and build-specific restrictions. [README](https://github.com/FFmpeg/FFmpeg/blob/5b9943648aa7bf4717e362f54eb8d60923492db0/README.md) · [Implementation](https://github.com/FFmpeg/FFmpeg/blob/5b9943648aa7bf4717e362f54eb8d60923492db0/fftools/ffprobe.c) · [License](https://github.com/FFmpeg/FFmpeg/blob/5b9943648aa7bf4717e362f54eb8d60923492db0/LICENSE.md)
