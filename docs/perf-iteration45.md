# Iteration 45 | Ashfall hatch startup and six-route tests

## Redline and homepage

On 2df47d6, split the existing 512-square RGBA32F texture vertically. Lower half retains road radiance. Upper half writes streetView and city before mixing into road, including the 31–215 m transition. Preserve half-size mirror output, original tarmac sampler, absolute coordinates, even quad alignment and the full replacement shader. Independent review in gallery17/play48/redline.md flagged extra draws, mirror restoration and stale pixels.

All 615 startup frame hashes matched. One profile each gave 2,624 to 2,331 ms for Redline and 2,782 to 2,453 for homepage. But 84 alternating poses at 1080p produced a median startup rendering cost ratio of 1.133, confirmed in reverse order (1/0.881), with an unchanged control of 1.003. Portrait cost rose 23%. Hold. The next design must avoid extra submissions, and must retest both film and interactive paths on the latest revision. See the qa45 trace, frame and timer logs in the audit archive.

## Pressure

Independent live observation of existing room meshes on 361 directed views found an average 9.23 submissions / 45,786 indices outside tighter bounds. Across 124 shadow refreshes the actual average was 6 submissions / 29,616 indices, below the offline prediction. See pressure-full.log. Isolate the bounds trial, keep Three's original sphere rejection and test each camera and shadow frustum independently. No renderer gain established. See gallery17/play49 and water17/play49.

## Ashfall and material assets

After 2df47d6, df4c907 adjusted the artwork including plume density and extended the transparent frame skip to 123. On this latest artwork a control with only the zero-contribution shortcuts removed matched every one of 587 fine and 587 coarse poses at both plume and final checkpoints. Live paired launch diagnostic was 66.75 ms faster paired median in 5/8 wins with essentially neutral task time. This differed from the slower whole-route retest, which also showed slowdown in homepage and Redline. d71d3c8 changed gallery description and alternative text only. Evidence in liveart44 and qa44/paired-art.jsonl. Tide shelf and Surveyor regeneration follow-ups in water17/play48 and seam17/play48 failed size or CPU feasibility screening.

## Pressure release gate

The trial retained the sphere test and added world bounds. Among 427 full HD capture poses it reduced surviving draws from 17,707 to 13,962 and shadow submissions from 3,980 to 3,018. All 361 normal playback frames matched. Capture with multisampling differs by a maximum of one channel level, including between unchanged runs. The candidate changed 297 pixels across the timeline versus 336 for the unchanged repeat. A separate all-stock run changed 420 and 473 pixels. Capture hash parity remains unresolved.

For the same 361 film poses, paired GPU time ratios were 0.9985 and 0.9956 with opposing draw order. The unchanged control was 0.9941. The gain is indistinguishable from measurement noise. Keep the current renderer. The diagnostic logs intentionally flag nonidentical capture images. Do not describe this trial as pixel identical.

## Texture budgets

- Tide Pools. Expanding the shelf UV mask by 16 texels left 1,538 of 4,096 tiles outside the mask. Preserving the exact four-sample channel sums or permutations in 786,432 parent groups still cost 3,834,093 bytes for a sparse stream against 1,033,016 bytes shipped. Re-encoding reached 1,008,761 bytes but restoring the differences grew it to 2,409,647. Reject. A CPU parent test alone cannot establish anisotropic or hardware mip parity.
- Surveyor. The complete Python terrain bake and pinned WebP encoder reproduce both maps. A 2.68 s reference raster excluding encoding is uncompetitive with the 121 ms historical request window. This does not predict performance of a new browser implementation. Require an exact worker benchmark before replacing either map.
- Ashfall. Re-optimizing the three JPEG Huffman tables saved zero bytes. A streaming trial used separate image hashes and began [bitmap decoding](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap) before the [whole packet digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) could finish. Independent review found a race where a failed speculative decode masked a transport failure. After isolating attempts and [closing late images](https://developer.mozilla.org/en-US/docs/Web/API/ImageBitmap/close), ten lifecycle cases and eight independent checks passed. In six alternating pairs each, the first decode started 969 ms earlier locally and 1,752 ms earlier with simulated networking. Paired startup changed by +11.15 and -0.05 ms. Median simultaneous completed bitmaps rose from one to three on both profiles. At 4096 by 2048 this represents 32 versus 96 MiB of RGBA8 equivalents, not a measurement of physical allocations. Reject.

## Ashfall hatch implementation specification

A cold Chrome profile attributed 1,431 samples to the first hand-contact uniform lookup. This can include a wait for earlier queued work. It does not mean the lookup itself consumes that much CPU. Follow [WebGL parallel linking guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#compile_shaders_and_link_programs_in_parallel) by using the existing runtime queue. No extension dependency is needed.

1. Submit both original programs immediately. Register one afterLinks callback for the casing contact array and the two age locations. Keep mesh creation, textures, uniforms, shader text, draw order, playback and error checks intact.
2. Preserve the context-generation check and resolve creation before finishLinks. No render function may escape before the queue drains. Check the separate suit viewer, mesh worker and restored contexts. Propagate versions through both entry points and regenerate the inline gallery.
3. Alternate fresh Chrome instances at 1920 by 1080. Check served hatch bytes, ensure all link calls precede contact lookup, count one close per bitmap and rule out master fallback. Compare time to active canvas and main-thread task duration independently. Include 65 ms latency with 5 MB/s down and 1 MB/s up. Task duration includes waits.
4. Reject if the candidate adds a repeatable delay, produces a different sampled image or causes a lifecycle failure. Compare against an unchanged repeat. Do not infer reduced GPU cost from shorter startup tasks.

Independent review verified that only createAshfall calls createHatch. The viewer uses the performer and the worker imports habitat. The reviewer identified that the initial timing probe checked only the suit module. A second probe checks hatch bytes and actual call order. The first six local pairs improved by a median 133.5 ms, but the network-limited pairs improved by just 9.4 ms.

## Verified candidate on d71d3c8

Six more pairs per profile in Chrome on the RTX 4090 verified the actual hatch response against source and checked lookup order. Local paired median time to the active canvas fell by 126.45 ms with six wins. Startup task duration fell by 140.37 ms. On simulated networking the median paired improvements were 11.25 ms with four wins and 594.17 ms with six wins respectively. The contact lookup itself went from a median 811 ms locally and 547 ms on the network profile to below timer resolution. Waiting can move elsewhere. Only count the end-to-end difference.

The candidate and unchanged control each matched the original pixel hashes on 791 desktop and 791 touch-profile views at 1920 by 1080, plus 141 portrait touch views at 1080 by 1920. The landscape sets include all 361 directed frames, 400 orbit poses and 30 alternate passes. These samples do not exhaust continuous motion or other drivers. Normal loading, the separate suit viewer, corrupted and unavailable packed animation, context restoration, homepage handoff and both motion preferences passed locally.

Ship only the queued lookups and cache references. This leaves the large map and geometry transfers intact. Startup gains cannot be extrapolated to a 90% transfer, memory or frame-time saving.
