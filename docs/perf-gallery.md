# Redline and Ashfall performance

## Baseline and acceptance

The 2026-12-30 desktop Lighthouse runs used the public Pages deployment, Chrome and one fresh browser per route. The source reference is f123f125. The first column of timings measures the largest painted element, which can be the poster. The interactive milestone requires a successfully submitted and presented WebGL frame, enabled controls and a working orbit. Measure both.

| Route | Score | LCP | Blocking | Main thread | Transfer | 10% transfer budget |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| studies/?shot=redline | 96 | 495 ms | 169 ms | 542 ms | 1,243,754 B | 124,375 B |
| studies/#ashfall | 100 | 373 ms | 63 ms | 331 ms | 2,454,131 B | 245,413 B |

Redline fetched the 146,966 B poster at 251 ms and the 804,855 B car at 556 ms. Ashfall fetched the 194,604 B poster at 98 ms and the four suit streams at 400 ms. The last suit stream ended at 728 ms. The observed document transfers ended at 242 and 82 ms respectively, already beyond the 49.5 and 37.3 ms LCP targets. The poster and geometry together exceed the respective byte budgets. A 90% reduction requires a structural change in representation or delivery. A warm cache is a separate scenario. [LCP phases](https://web.dev/articles/optimize-lcp)

On the local reference with Chrome ANGLE D3D11 on a GeForce RTX 4090, loading the stage from a blank document took 2,960 ms for Redline and 1,117 ms for Ashfall. These single measurements include scene imports, preparation and program linking after stage import. The first GPU query returned 156 and 23 ms. A later beauty frame at 1920 × 1080 returned 8.45 ms at Redline frame 288 and 13.75 ms at Ashfall frame 178. Driver caches and outstanding work affect these samples. Repeat matched runs before calculating gains. Exclude synchronous readback from timing. Reject disjoint GPU queries. [GPU timers](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query)

## Research and first implementation proposal

1. **Overlap the car request with startup.** The static module graph is already flattened by the gallery packer. The Redline entry waits for driver warmup and the synchronous preparation of materials and lighting before fetching the car. Add a route-specific, low-priority preload for the verified Rosso URL with the same origin, destination and credentials as fetch. Gate on the existing streaming and digest checks. Keep the fitted poster at high priority. Check that a single request supplies the existing decoder, with no traffic for unrelated scenes. Preserve the progress timeout, digest checks and original fallback. Compare median usable-frame time and poster LCP on the first load and after a route switch. Roll back if the preload competes with the poster or creates duplicate requests. [Preload](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload) [Module preload](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload)
2. **Begin suit streaming at entry.** The Ashfall loader starts four requests together with shader compilation. Test four low-priority preloads for the exact versioned URLs, selected only for Ashfall when gzip streams are supported. Verify request reuse, no LCP regression and full recovery after a missing lane. Allow no dependency on network order. Keep the suit's original indexed geometry and separate visor. One-way memory tests on the exact input streams using Brotli quality 9 yielded 718,951 B for the car and 1,903,037 B for all four lanes, compared with 814,723 B and 2,086,118 B on disk. That saves 11.8% and 8.8% before additional compatibility and decode costs. Keep gzip this iteration. [Compression streams](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream/DecompressionStream)
3. **Reduce Redline vertex memory without changing precision.** The car uploads 212,280 vertices with ten floats each. The final two attributes only feed an unread varying. Retain six float32 position and normal components. Store the four original detail channels in one unsigned byte each, including the two material identifiers and the constant values 1 and 0. Preserve the original shader text to reuse cached programs. Keep vertex order, index bytes, the grille and intake corrections, and CPU contact interpolation. Use a 28-byte stride with a word view over the material slot. Copy the same vertex records for the lazy wireframe expansion. Validate the uploaded bytes and all beauty and diagnostic passes. This should save 2,547,360 B each in the CPU and GPU indexed vertex buffers and 7,562,448 B in the optional expanded wire buffer. Measure these allocations separately from total process memory. [Vertex attributes](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/vertexAttribPointer)
4. **Test the cost of Ashfall's obscured sky.** The terrain shader runs before the opaque suit, including a 69-step march and multiple scattering integrations. Measure sky, suit and particles separately using timer queries. A depth prepass may cost more than it saves because the landscape writes fragment depth and the suit has 531,414 triangles. Investigate a conservative stencil for areas provably covered by the suit, accounting for the terrain's depth, silhouette, clip planes, shadow and all camera poses. Require a measured gain and exact output before merging. Keep the existing pose cache for fixed-light shadow maps. [WebGL guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
5. **Profile Redline before changing shading.** Time the reflection, car depth, car shading, effects and postprocess independently. Keep the original sample grid, exposure and rain contacts. A single first-use shader link or draw can exceed a warmed frame by an order of magnitude. Test overlap with driver startup, preserving the asynchronous completion checks and serial fallback. A second context can increase GPU memory and duplicate work. Measure before retaining it. [Parallel compilation](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/)

## First iteration results

The final Redline upload uses 5,943,840 B for positions, normals and detail instead of 8,491,200 B, a 30% reduction for this buffer. Index storage is unchanged. Each of the 212,280 vertices matched across both the compressed and fallback decoders, along with all 630,204 indices and 512 rain contacts. The 1080p capture compared 615 Redline and 495 Ashfall images with byte-identical results. Each sweep includes the full 24 Hz directed loop, 16 yaw angles at five pitch offsets in three poses, and all five passes under interaction. The first Redline trial also matched four samples after the combined road shader replaced the startup pair. The final packing preserves all shader inputs. These samples cover the tested camera positions only.

The preload trial reused every mesh request. On localhost the first Rosso fetch moved from 315 ms to 17 ms and the first four suit requests from 760 ms to 19 ms. Five paired runs with alternating order and fresh page contexts gave median time to the ready transition plus two animation frames of 303 → 365 ms for Redline and 226 → 232 ms for Ashfall. Median LCP moved from 92 to 108 ms and 128 to 120 ms respectively. The first run included a 13.5 s Redline compile on the candidate. The shared browser and graphics driver retained caches between runs. Rejected the preloads and restored the original program declarations. The first iteration retained Ashfall’s original streaming and rendering code. The proposed **preload** steps above are historical experiments.

Eight warm GPU queries per selected frame implicated the Ashfall landscape in most measured draw time. At frame 178 the full-screen terrain and sky took 2.68 ms, the visor 0.22 ms and the body 0.40 ms. At Redline frame 288 the car draw took 0.81 ms and the tiled road took 0.54 ms across the shutter samples. These are per-draw measurements with instrumentation overhead. A single run can vary with GPU clock and background work. Neither scene has met the overall 90% target.

## Second iteration

The suit contains 368,417 indexed vertices and 531,414 triangles. All vertices appear in their original order at first use. The packer verifies that property and the 16-bit distance limit before writing four streams. A zero introduces a vertex. A nonzero index code counts back from the next unused index. The first triangle referencing each new vertex supplies a predictor from its lowest corner, or the immediately preceding vertex if none are available. Signed residuals use zigzag coding for the original three 16-bit positions and six byte attributes. The existing gzip byte lanes keep decompression incremental. The loader restores the indices and vertices directly in the final upload buffer. Each stream includes the expected counts, format revision, part number and eight bytes of the indexed mesh digest. An invalid stream aborts the remaining requests and uses the original pressure.mesh. The older lane files support cached clients.

The original and restored records and index bytes share SHA-256 14729c233290229173b42570702e0451e4452f81e34e80f8995b1f588c5a6d06. The four new streams total 1,660,532 B compared with 2,086,118 B, a 20.4% saving. The prototype used 22.3 ms for warm synchronous gzip and restore against 28.8 ms for the original, measured in Node. Browser tests used seven paired local Chrome page contexts, alternating order. Median bytes through the initial frame fell from 2,461,605 to 2,043,469 (17.0%). Median time to the ready transition plus two animation frames fell from 177 to 158 ms (10.7%). Median poster LCP held at 92 ms. The first baseline included a 2.1 s graphics cold start. These figures describe the local run with shared driver caches.

The 495-frame 1080p sweep returned identical hashes. Twenty-seven loader checks covered fragmented reads, missing, oversized, short or swapped streams, incompatible headers, invalid indices and the fallback. The offline packer verifies every decoded vertex and index with python tools/pack-pressure.py --check. The repeated sections showed substantial differences in normals and wear data despite similar geometry. A shader trial skipped plume samples below the exact zero-density threshold. All 24 sampled frames matched, but median GPU time rose from 4.16 to 4.69 ms, so the shader stayed unchanged.

## Verification

Use separate local reference and candidate servers with identical compression, fresh contexts and the same hardware. Record at least five paired runs with alternating order, noting browser, driver, cache, resolution, request timing, errors and background activity. Compare median and spread for LCP, navigation to rendered and controllable frame, request bytes through readiness and through a full loop, CPU time, peak memory and GPU work per matched frame. The 90% criterion applies independently to each measurement. Track hidden and paused work separately. A delayed resource still counts when the scene needs it.

Compare SHA-256 of full RGBA readback for every 24 Hz directed frame, all five inspection passes, yaw around the full circle, pitch beyond both limits, pointer motion, tap, steering, intensity, split and still views. Test 1920 × 1080, portrait, narrow and panoramic crops, fast shutter transitions, and both startup and upgraded Redline paths. Run the gallery input, pacing, startup, fidelity and fallback checks. Verify exact equality for lossless data changes. Sampled views cannot prove a continuous camera bound. Any geometric removal requires a conservative projection bound across the complete orbit, poses, reflections, shadows and inspection views. Repack inline controls and check packer consistency before deployment.

## Ninth iteration · lossless light transport and the suit mesh

### Homepage and Redline

Keep the night map at 64 × 224 and preserve all seven roughness and diffuse slices. The offline packer verifies that every alpha word is 0x3c00. It predicts each RGB word from the left, above and diagonal neighbors within one slice. Separating the residual byte planes gives HTTP compression more repeated values. The importer reconstructs half-float words in integer arithmetic, verifies the length and checksum and makes the same RGBA16F upload as before. Rebuild and verify with python tools/pack_night.py --check and node tools/performance/night-atlas.mjs. The original atlas remains available for comparison and older pages.

The two light modules fell from 90,392 to 35,967 transfer bytes on the local compressed server. Five alternating pairs per entry point at 65 ms latency and 5 MB/s produced the same uploaded light bytes on all 20 launches. The entire upload hashed to 2ae620f265af9ad8ad119abd2fd83bc79fdb9ee65a1f23e1bd01343304745aeb. This saves transfer only. Live canvas medians were 4.108 → 4.144 s for the scene and 4.377 → 4.432 s for the homepage. The local startup differences were small and unfavorable. Geometry, lighting, shutter, render resolution and inspection controls are unchanged.

### Ashfall

The isolated four-stream Brotli trial reduced the predicted suit mesh from 1,660,532 to 1,527,258 bytes. Rebalancing lowered the largest part from 577,954 to 387,751 bytes. The reconstructed index split and geometry hash matched through ten CPU tests, including damaged inputs and fallback. However Chrome 159.0.8154.113 on the audit machine threw TypeError for new DecompressionStream('brotli'). Retain the existing four gzip inputs. An unsupported decoder would add code and fallback risk while saving no requests on this browser. Revisit only after testing the actual [compression format support](https://compression.spec.whatwg.org/#supported-formats) and end-to-end decode costs.

### Redline frame controls

The initial shared-browser startup test flagged 67 of 615 frames. Repeating it flagged 65 at different positions. Reversing the order put the 68 mismatches on the original build. First-to-first comparison gave 615 identical hashes, and running each build in a fresh process again gave 615 identical hashes. The upgraded backdrop also matched 615 of 615. The cause inside Chrome remains unproven. The order control shows the issue can occur on the untouched reference with exactly the same GPU texture data.

Run node tools/performance/redline-frames.mjs with startup or settled and two site roots. The harness compares all 360 directed frames, 240 orbit samples and 15 pass and interaction cases at 1920 × 1080. It selects the same backdrop state in both runs. Treat timing from a readback loop as diagnostic only.

## Tenth iteration · homepage and Redline car data

### Hypothesis and review

The car by itself exceeded the original full-page transfer budget on both routes. Recombine existing repeated and mirrored body records, delta-code local triangle offsets and derive rear wheel data from front wheel data plus signed residuals. Preserve every original record, index, normal, material assignment and roof sample. This changes the wire format only. Do not simplify the mesh or alter the renderer.

The review found that the homepage hint still requested the previous Redline revision and two tests still expected the former stream. Update the hint, packed dependency list and module imports together. Confirm one Redline module and one car request in a supported browser. The clearance test previously interpreted adjacent packed data as a part identifier. Read the GPU layout directly, with finish at byte 24 and part at byte 25 of a 28-byte vertex.

### Recovery and acceptance

Keep both older transports available. Limit decompression length, validate spans and references, then verify the reconstructed mesh against the existing SHA-256 before exposing it to the renderer. Check with python tools/pack-rosso.py --check, node tools/performance/rosso-streams.mjs and node studies/tests/redline-clearance.mjs. Compare the actual decompressed payload across zlib versions, since equivalent streams can use different gzip bytes.

The candidate gzip is 672,387 bytes against 814,723. The 5,492,744 decoded bytes, including all 512 sampled roof contacts, matched in the CPU tests. The fallback suite covers damaged, unsupported and absent streams. Brotli compressed the same payload to 604,275 bytes in a separate trial, but remained unavailable through the browser decoder used for testing.

### Fidelity observations

All 615 1920 × 1080 comparisons matched on the initial backdrop. The upgraded backdrop matched all 615 separately. Both versions used their first WebGL context in a fresh browser. The sample covers 360 directed frames, 240 orbit poses and 15 inspection and interaction combinations. Wheel clearance and all recovery tests passed. These results apply to the tested driver and camera samples.

### Local transport and launch costs

Using alternating order, five fresh pairs per route at 65 ms latency and 5 MB/s gave a car request of 806,393 → 672,692 bytes locally. Redline median live time was 4.054 → 4.044 s. Homepage median was 4.276 → 4.292 s. Browser task time increased from 494 to 526 ms on Redline and 539 to 569 ms on the homepage. The median blocking sample fell from 77 to 71 ms and 76 to 69 ms respectively. This is a bandwidth saving with added CPU work. Do not claim a startup speedup.

Four alternating pairs of paused Redline loads measured browser heap separately from backing storage. At 750 ms after handoff, median JS heap rose from 6.71 to 8.44 MB and backing storage fell from 24.63 to 22.09 MB. After two forced collections the changes were +34,338 and +5,578 bytes respectively. These are browser samples, not total GPU allocation or peak process memory.

## Redline and homepage · vertex and lighting trials

The current Redline geometry alone occupies 672,387 bytes. The Redline and homepage cold transfer targets are 124,375 and 468,526 bytes respectively. Ashfall's four geometry streams total 1,660,532 bytes against a page allowance of 245,413. Packing GPU buffers can reduce resident memory without bringing the original downloads any closer to those budgets.

### Compact car records

The first prototype stores a 16-byte vertex with signed coordinates, normals, material and six rounding corrections. It preserves 212,280 vertices and 630,204 indices. Vertex upload drops from 5,943,840 to 3,396,480 bytes and wire data from 17,645,712 to 10,083,264. The positions, normals and material values all matched the original CPU records when decoded by GPU transform feedback. CPU proof also matched the 512 roof contacts. All 17 spot checks per rendering path matched.

Reject this implementation. The complete 615-pose comparison revealed the same 56 nonidentical renders on both the split and combined backdrops. Fifty were film frames and six were orbit samples. The untouched controls had no differences. The feedback comparison stops before applying the complete vertex transform and interpolating the varyings. Verify the actual clip coordinates and varyings before reopening this trial. The geometry savings above apply only to the rejected experiment.

### Mirrored lights

A separate trial evaluates the 24 mirrored car light positions in a 6 × 4 floating-point target per shutter sample for the road. It preserves the fragment arithmetic for the rays. Independent full-HD stage runs matched all 615 poses on both paths, including repeated references. Actual homepage autoplay produced one different hash in each of two 17-pose sets. Reversing launch order with repeated poses showed variation on an unchanged reference and between consecutive redraws. Establish deterministic asset and draw state on the home path before interpreting the difference. The extra pass and texture fetches also need separate GPU measurements. Do not ship either gallery experiment in the texture release.

## Redline · retained mesh memory and wireframe inspection

### Rejected normal compression

The earlier 16-byte record changed 56 rendered poses. A separate 24-byte trial retained all float positions, shader source and material bytes. Its signed normalized shorts saved 849,120 vertex bytes. Every vertex component and all 615 poses on each of two backdrop paths matched in Chrome on NVIDIA D3D11. The independent review required a second renderer. On SwiftShader, transform feedback found 17,288 differing normal components out of 636,840. They were the exact components identified by the CPU reciprocal-rounding test. There were no negative endpoint values. Reject this format. A single machine and a passing film test can miss a backend-specific change.

### Accepted design and review

Keep the 28-byte records and shaders. The old index view retained an entire 5,492,744-byte decoded file after its vertex data had been converted. Copy just the 2,520,816 index bytes to a dedicated backing store. Two pairs of fresh Chrome sessions loaded the same module and mesh and forced collection twice before and after preparation, then checked 512 roof contacts. The increase in backing storage measured by Chrome fell from 11,436,595 to 8,464,667 bytes in both orders. The 2,971,928-byte difference persisted after roof sampling. The copy temporarily costs an extra index array during decoding. This saves retained storage and leaves file transfer and normal GPU uploads unchanged.

Wireframe shading uses the vertex index modulo three to select a barycentric coordinate. Every triangle needs all three labels. Componentwise filtering followed by a minimum treats those labels symmetrically. Keep the original triangle sequence, winding and every fetched attribute. Reuse a vertex when it already has the required label. For each triangle, select the assignment reusing the most existing records. Use a separate vertex array and index buffer on first wire inspection only.

The reviewer proposed retaining fixed corner labels to preserve the literal varying inputs. We measured both alternatives. Counts include padding and the separate element buffer.

| Wire layout | Physical records | GPU bytes | Reduction |
|---|---:|---:|---:|
| Original expanded vertices | 630,204 | 17,645,712 | — |
| Indexed with fixed labels | 431,979 | 14,616,228 | 17.2% |
| Indexed with label reuse | 289,541 | 10,627,964 | 39.8% |

The selected method saves another 3,988,264 bytes over fixed labels. It spends more CPU time assigning labels once. It also creates temporary lookup arrays on first use. All 630,204 corner fetches matched the seven original 32-bit words and each triangle used all three labels. The two VAOs retained independent bindings. The GPU readback test found no extra wire reallocation on subsequent draws.

### Camera and device evidence

* The existing 615-pose 1920 × 1080 gallery comparison matched every hash for the split and upgraded backdrops. Each path covers the directed film, orbit views and interactions.
* A second comparison drew all 615 poses in wire mode between two regular draws. Both orders matched all 617 hashes per path. On SwiftShader the smaller ten-draw wire and return test also matched.
* With the release served locally, run `node tools/performance/rosso-wire.mjs <local-site-url> <baseline-checkout> wire.json --full --reverse`. The baseline is ebfd50b. The actual GPU buffers and camera views matched two unchanged controls across 240 poses and after forced WebGL recovery. The tool verifies the same shader sources, element order and VAO attributes. The separate clearance test also checks the copied index bytes.
* The original and new startup-path wire GPU medians after the first draw were 0.875 and 0.486 ms. For the upgraded path in reverse order they were 0.820 and 0.441 ms. The first synchronous frame readback took 169.7 vs 160.7 ms and 183.1 vs 160.6 ms respectively. These are single sweeps on the tested RTX 4090. They include browser and driver effects. The measured interval reductions apply to wire inspection only.
* Recovery and fallback tests compare the original roof-contact digest across transport paths, synthetic parts 13–15, wheel clearance and module versions. The active camera inputs, rain, exposure, audio, shading and image resolution are unchanged. Revert the wire code and its versioned imports together if a driver exhibits repeatable edge differences.

## Redline garage shading trial

The initial street program accounted for the longest native pixel compile in the Redline trace. A local trial wrote garage shading into the same floating-point tile as the road, then sampled it in the street pass. The tiled path included the reflected garage and retired the three temporary programs together after the final program became available.

One trace moved the Redline live marker from 4.001 to 3.505 s. The union of native D3DCompile intervals moved from 3.150 to 2.657 s. The trial added 19 draws per 1080p startup sample including the mirror. A single diagnostic trace does not establish a repeatable timing improvement.

The first 17 views were exact. At 1920 × 1080, 614 of 615 startup readbacks matched two unchanged controls. All 615 settled readbacks matched. Startup pose 584, frame 288 with yaw 0 and pitch input 1.7, changed red from 189 to 188 at pixel (1710, 435) with a top-left origin. The other channels and every other pixel matched. The discrepancy reproduced in reversed launch order while both controls remained identical. This tiny difference alone does not demonstrate perceptible loss. The trial missed its exact comparison criterion and introduced extra draws, so it remains unpublished. Future trials should preserve the original floating-point expression and quantify the extra draw cost before changing the startup path.
