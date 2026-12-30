# Iteration 39 · Texture lifetimes, skinning and lab transfers

## Measured baseline

All six public destinations were tested on 3fea5a8 using a desktop Lighthouse run, three cold Chrome launches per route and a separate 19.5-second GPU interval sample on an RTX 4090. Time to live 3D measures the handoff. Bytes include four further seconds. Percentages compare with the original audit. Negative changes are improvements. GPU intervals cover the instrumented draw callback and exclude browser composition. They are sensitive to clock state, camera phase and the existing adaptive resolution.

| Page | Score | Ready ms | Change | MB | Change | Main tasks ms | Change | GPU ms | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 100 | 2848 | −41.8% | 2.26 | −51.6% | 275 | +2.6% | 5.80 | +21.2% |
| Redline | 100 | 2742 | −24.9% | 2.95 | −6.0% | 258 | −13.5% | 4.59 | +6.1% |
| Tide Pools | 99 | 1466 | −38.9% | 9.09 | −54.5% | 466 | −14.4% | 2.79 | −15.9% |
| Pressure | 88 | 3844 | −27.4% | 9.19 | −48.9% | 849 | −13.8% | 5.47 | +21.7% |
| Ashfall | 80 | 854 | −54.3% | 16.77 | +593.3% | 680 | +30.8% | 4.35 | −2.3% |
| Surveyor | 83 | 1401 | −36.7% | 4.29 | −9.7% | 673 | −54.8% | 4.58 | −3.3% |

No page meets the 90% goal. Ashfall's original baseline predates the 153-joint performance. A subsequent independent revision ee7d95c rebuilt the helmet, changed orbit behavior and reworked the volcanic flight. Use that revision for the following Ashfall comparison.

## Redline · reuse the shutter input for highlights

The old pipeline keeps the per-stratum image after it finishes accumulating the shutter. Highlights start only after the last stratum. Write single samples straight into the accumulation texture, then always read that texture in the mask pass. Reuse the expired RGB8 stratum texture as the highlight output. Preserve the RGBA8 aperture mask. The highlight shader consumes RGB only. Keep every tap, time, sample count, derivative, exposure, lens and camera operation intact.

Review identified four risks. The opaque canvas needs an RGB-compatible [copy destination](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/copyTexSubImage2D). A sampler cannot read the active output. A mixed-format framebuffer may be unsupported. Finally the previous highlight pyramid could contaminate the next sample. Reset the input filter, disconnect both mask samplers before drawing, check the mixed framebuffer on resize and allocate a separate RGBA8 output on failure. The [WebGL guidance on RGB storage](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) is why this report distinguishes logical payload from driver allocation.

* At 1920 × 1080 after multisampling, the requested texture payload including used mips fell from 38,696,280 to 27,640,200 bytes. This is 11,056,080 bytes or 28.6% of this post-processing set. Single-only starts used 30,404,220 bytes before the change. Physical RGB storage can be padded.
* All 615 startup and 615 settled comparisons matched. Run `node tools/performance/redline-frames.mjs startup REF TEST` and repeat with settled. Each root ends at Bradd_VFX/.
* Run `node tools/performance/redline-lens.mjs REF TEST desktop` from a scratch folder, then use touch and software. The 30 desktop states include transitions among 1, 2, 3, 4, 7 and 11 samples, odd-sized and portrait resizes, Split and context restoration. The forced fallback matched as well. Touch exercised a single moving exposure. SwiftShader covered three smaller states. The final frame and all 18 mip readbacks per state matched in each path.
* Sequential full sweeps showed large GPU clock drift. Alternating individual poses across two pages, 48 paired samples per size, produced median time ratios within 1% of unity in both orders at 1920 × 1080, 1399 × 788 and 480 × 816. No playback acceleration is claimed.

## Ashfall · use the existing skin dictionaries directly

The helmet revision has 190,073 vertices and 741,924 corners. Each vertex previously expanded a four-byte joint tuple and four float weights. Keep the pair of exact unsigned 16-bit dictionary indices instead. Upload the 253 joint records and 713 weight records in a 15,456-byte uniform block. Bind a separate point from the animated Take block. Use integer vertex fetch and preserve lookup order, the original palette, skin arithmetic, loop flags and all helmet draw ranges. See [WebGL 2](https://registry.khronos.org/webgl/specs/latest/2.0/) and [GLSL ES 3.00](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf).

The adversarial checks cover insufficient block size and binding counts, failed linking, rejected table allocation, interrupted loading, GLB fallback and stale programs. Revert both caster and solid programs together. Retain the reference attributes for the fallback. Driver compilation and dynamically indexed reads can cost time even with identical inputs, so check GPU timing independently.

* Solid GPU buffer payload dropped from 15,892,660 to 12,866,948 bytes. Combined savings after Mesh are 10,380,112 bytes in the gallery and 13,632,592 bytes in the inspector. CPU geometry before Mesh drops by 3,041,168 bytes. Textures and animation data are unchanged.
* Run `node tools/ashfall/check-skin.mjs` for the byte checks and `node tools/ashfall/check-skin-gl.mjs TEST` for hardware transform feedback. Each of caster, solid and wire reproduced all 741,924 corners. The 616 gallery and 75 studio cases matched the new reference, including original-model fallback in the inspector.
* Alternating poses in two page orders showed no consistent playback penalty. Trial/reference medians in the first order were 1.003, 1.006 and 0.998 at desktop, 1370 × 1000 and portrait sizes. Reversed reference/trial medians were 1.062, 1.052 and 1.031 respectively. This is a memory change.

## Tide Pools · dispose inactive targets

Clay and Mesh skip water shading. Release the full refraction and half-size reflection targets when either is selected, and retire the rain slope texture outside Rain or in these inspection passes. Split prepares the lit path once before both sides. Recreate the maps on demand before the next beauty draw. No change to active Final resolution, geometry, simulation or shader sampling.

Actual WebGL calls during a Rain to Clay transition deleted the 1920 × 1080 and 960 × 540 RGBA16F and depth attachments plus the 1280 × 1280 RGBA8 slope texture. This releases approximately 37.66 MB assuming four bytes per depth sample. On eight returns to Final, median CPU submission was about 2.1 ms versus 1.9 and 2.0 ms for controls. This is a tradeoff on mode switches.

Review caught a real restoration defect. After context loss, the old render-target descriptors retained callbacks that tried to delete stale framebuffers on a Rain to Impact transition. Replace all three descriptors on restoration and rebind the relevant uniforms. The instrumented delete check and `tide-restore.mjs` then passed. Full comparison covered 788 poses, with 228 differing pixels in total versus 324 between unchanged controls, at most one code value. The integrated build repeated this comparison with 267 differing pixels against 341 in the control. Light maps matched. No exact-match claim is made for these varying framebuffer samples.

Reject the separate schedule and shoreline representation. Four local cold pairs showed natural JS heap falling from 26.08 to 18.50 MB, but collecting twice gave 8.08 versus 7.91 MB plus backing storage of 36.25 versus 36.46 MB. Median ready rose from 1,010 to 1,022 ms and four-second main tasks from 861 to 878 ms. This does not demonstrate a retained-memory win.

## Pressure, Surveyor and Tide Pools · smaller transfers

Keep [gzip](https://www.rfc-editor.org/rfc/rfc1952) and the existing loader. Compare a multipass 7-Zip encode with [Zopfli](https://github.com/google/zopfli) offline. Pin the smaller verified output per raw hash. Six active files together fell from 6,215,562 to 5,770,007 bytes. These assets span different routes. The two emergency delta files save a further 289,259 bytes only when requested.

| Member | Before | After |
| --- | ---: | ---: |
| coastal_rocks.delta.gz | 840529 | 776173 |
| industrial_workshop_foundry.delta.gz | 1135264 | 1065863 |
| boiler-flow.delta.gz | 794235 | 781368 |
| coastal-light.gz | 988333 | 899961 |
| drift-fields-c0c3666e15df.gz | 618970 | 570270 |
| reef-fields-a4e91d5150f5.gz | 1838231 | 1676372 |
| drift-delta.gz | 708387 | 627830 |
| reef-delta.gz | 2309779 | 2101077 |

Reject a changed byte after inflation, an invalid trailer or an unexpected compressed hash. Keep the same URLs because cached members decode identically. Expect no improvement in decoded size or rendering cost. Existing valid outputs need no extra compressor. Rebuilding missing pinned files uses 7z or zopfli on PATH. New payloads use the previous encoder.

Run `python -B tools/pack-lighting.py --check`, `python -B tools/pack-tide-fields.py --check` and `node tools/performance/tide-field-roundtrip.mjs`. All 15 field scenarios restored 16,203,776 bytes exactly. The pose sweep compared 796,262,400 bytes over 2,700 poses. Run `node tools/performance/lighting.mjs SITE_ROOT` for eight lighting cases. The fixture disables float staging on its mock renderer to inspect the source textures. It passed with both normal and damaged assets.
