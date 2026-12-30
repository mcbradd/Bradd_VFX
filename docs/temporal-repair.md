# Temporal repair | field guide 01

[Open the comparison](../studies/field/) · [Source workflow](https://x.com/aimikoda/status/2135566217515549159) · [Test data](../studies/field/pilot.json)

The source describes a conditional escalation path for action footage. Its tool preferences (Antigravity, Neon Orchestrator, Opus, Astra, Nano Banana and GPT Image) are anecdotal. The experiments here isolate the image operations. No comparison of those assistants or image models was performed.

## Reproduce

From the Pages root use Python with numpy, opencv-python and onnxruntime, and FFmpeg with ffprobe on PATH. Download [lama_fp32.onnx](https://huggingface.co/Carve/LaMa-ONNX/tree/c3c0c9e468934d62e79c329e35d82dd09ff8c444) outside the repository. The script checks SHA-256. Model weights stay local.

    python tools/repair-pilot.py PATH_TO_ONNX
    python tools/repair-grid.py
    python tools/repair-master.py
    python tools/pack-gallery.py
    python tools/pack-gallery.py --check
    python tools/check-field.py https://mcbradd.github.io/Bradd_VFX

For local review serve the root over HTTP and substitute its URL. Browser checks use Python Playwright and installed Chrome. Inspect the split manually at normal speed and with motion reduced.

## Decision record

1. Keep the source and timestamp map immutable. Mark suspect regions before processing. Here each Salt Circuit pilot frame 12–43 (zero based) is independently damaged in memory. The donor is always the clean frame five samples earlier. This models isolated faults. For consecutive damage restrict candidates to verified intact frames. The known mask avoids testing a detector.
2. Start with the least flexible motion model. On this rigid prop [OpenCV ECC](https://docs.opencv.org/4.x/dc/d6b/group__video__track.html) estimates rotation and translation from surrounding detail. Inspect the residual and reject unstable fits, parallax or disocclusion. A high correlation does not prove the interior matches. Direct paste averaged 7.05 absolute channel levels, registered paste 2.00 and injected damage 14.52. Alignment beat direct paste on 32/32. The common mask has a 7 px margin and 3 px Gaussian sigma. Score only inside the 46 px radius on decoded 8-bit channels. Also inspect the outer seam and temporal motion separately.
3. [LaMa](https://github.com/advimman/lama) reconstructs plausible context. Its CPU ONNX port averaged 10.15 on this structured detail and erased small fasteners. It used a hard 48 px mask, unlike the feathered donors. This is a workflow comparison with different masks. It does not rank general inpainting quality.
4. Before paying for a generated grid, validate the crop map. Nine 144 px squares at source (704,123) returned byte-identically through PNG and JSON. Use larger cells for fine detail. A generator may resize the sheet or drift across frames. Remeasure geometry and grade on return.
5. A synthetic diagonal gain and offset in decoded RGB gave 3.656 mean channel error. A weighted RGB affine fit with eight brightness bands and ridge 0.00001 on slopes gave 0.244 on every fifth pixel held out. This shares scene content with training. It tests a known cast before final rounding, not YUV mastering, generalization or lighting changes. Check color tags and range separately before any fit.
6. [FFmpeg](https://ffmpeg.org/ffmpeg.html) fixture drops every seventh sample at offset three and adds silent AAC. A single filtered render with passthrough frame timing, demux time base and copied audio preserved all 69 video PTS and 239 AAC packet PTS and SHA-256 hashes. Check actual sync independently for real sound and edit lists.

## Runtime cost

Cache four eight-frame lossless WebP sheets. Each contains a reference and four 144 px interventions per sample. Decode the first sheet before the others. Reuse decoded frames for scrubbing and draw only when the sample or controls change. Pause on hide. A decoded 832 × 2816 RGBA sheet costs 8.94 MiB before browser overhead. Keep additional studies on separate routes so these buffers are released on navigation.
