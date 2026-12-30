# Iteration 31 · Critical requests after the suit replacement

## Public release 323c257

Desktop Lighthouse, three independent 1920 × 1080 launches and transfer four seconds after the first live draw. All 18 launches reached interactive rendering without page errors. Both motion settings passed the public homepage handoff. LCP can measure a poster before shader compilation completes. The targets below are 10% of the corresponding initial live marker and full transfer. The initial Ashfall route used different artwork.

| Route | Score | LCP ms | Ready ms | Target ms | MB | Target MB | Startup task ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | 100 | 349 | 2934 | 490 | 2.26 | 0.467 | 269 |
| Redline | 100 | 485 | 2694 | 365 | 2.95 | 0.314 | 261 |
| Tide Pools | 98 | 506 | 1080 | 240 | 10.47 | 1.997 | 455 |
| Pressure | 90 | 635 | 3766 | 529 | 9.49 | 1.800 | 982 |
| Ashfall | 82 | 706 | 773 | 187 | 14.74 | 0.242 | 549 |
| Surveyor | 82 | 716 | 1260 | 221 | 4.29 | 0.475 | 870 |

## Evidence and candidate specifications

### Ashfall

The public GLB response used gzip, 11,762,112 bytes before HTTP headers. A byte-plane trial separated 3,920,238 bytes of compressed geometry from 7,155,034 bytes of unmodified JPEG payloads. That saves 686,840 bytes on the compressed network path. Comparing with the raw 15,327,556 bytes overstates the gain. Preserve all vertex and triangle order, original float bit patterns, all joint influences and all three JPEGs. [Mesh compression guidance](https://meshoptimizer.org/#mesh-compression) describes the distinction between compression and quantization. The next packet stores identical vectors in dictionaries and predicts the remaining words reversibly. Its first offline build needed 3,306,865 bytes of geometry. With the JPEGs this saves 1,300,213 bytes against the public gzip response. Using the actual first decoder as the comparison point increased local median reconstruction, hashing and inflation from 21.90 to 29.52 ms. Verify total cost against the production GLB.

The review identified a recovery hazard when either response stalls and a memory spike if all three bitmaps survive until the last decode. Require a deadline reset on actual progress for each stream, abort on lost context, release each bitmap promptly, verify lengths and content before use and retain the original GLB as a fallback. Recheck the separate inspector, wire expansion and the full film.

### Surveyor

Four interleaved launches per arm under 65 ms latency and 5 MB/s gave 1,676 to 1,418 ms readiness after hinting the lighting, two terrain maps and four modules. First presented preview worsened from 542 to 1,280 ms. Local first presentation also moved from 716 to 1,083 ms. Reject this schedule. Test the requests separately and start the terrain maps from the first actual video presentation. Keep a normal path for reduced motion, data saving and missing callbacks.

### Tide Pools

Move the four stone JPEG requests ahead of the glTF parse while preserving the existing loader and orientation. The real asset and sampler comparison passed offline. Median readiness changed from 3,087 to 3,071 ms on the constrained link and 1,004 to 999 ms locally in four launches per arm. Startup task time locally stayed at 512 ms. The small change and added bitmap ownership, error handling and request priority risks do not justify shipping the experiment.

### Pressure

The original trace recorded eleven texture transfers in the last 192 ms before the marker. Test [Three.js texture initialization](https://threejs.org/docs/pages/WebGLRenderer.html#initTexture) after submitting all room programs, one immutable map at a time. Stop at readiness, loss of context or a non-default target. [Scheduler yield](https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield) creates a continuation, so verify the context generation after each yield. A rejected yield must retain the ordinary first draw. Two original launches took 3,610 and 3,678 ms. Two trial launches took 3,564 and 3,504 ms. These traces justify further comparisons only.

### Homepage and Redline

The current loader waits for both car geometry and linked programs before submitting buffers. The [WebGL blocking call guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#avoid_blocking_api_calls_in_production) suggests keeping independent work ahead of synchronous status queries. Test uploading mesh, tire and contact data during the parallel compilation window while retaining the link readiness gate, original draw order and all generated inputs. Reject an increase in blocking time, input delay or stale context work.

## Browser decisions

* Redline. Three launches per arm took 2,619 ms with the existing code, 2,632 ms with early roof contact generation and 2,659 ms with all independent uploads moved ahead of link completion. Startup tasks also increased from 643 ms to 669 and 700 ms. Keep the original order. A release would additionally need explicit cleanup if a pending link fails after an allocation.
* Pressure. Four cold launches per arm moved median readiness from 3,736 to 3,602 ms after adding the guarded scheduler. The first presented video frame moved from 710 to 876 ms and startup tasks increased from 1,147 to 1,305 ms. Reject both early-upload variants.
* Surveyor. The first video-triggered trial produced 1,595 ms readiness against 1,721 ms in the initial small test. Six fresh launches per arm then gave 1,710 versus 1,707 ms. In three of six constrained runs a late hint repeated the already issued lighting request. No second body transferred, but the browser recorded the additional request. Gate the hint on the build phase.
* Ashfall. Four local launches per arm with gzip enabled moved from 752 to 779 ms. Startup tasks rose from 703 to 765 ms. On the 5 MB/s connection with 65 ms latency, readiness moved from 3,267 to 2,984 ms and tasks from 503 to 461 ms. These are separate connection profiles. The local server and Pages compress the GLB differently. The observed Pages size and the verified sidecar lengths determine the file saving. Test a worker before choosing between the scheduling options.
* The inspector matched all 63 RGBA hashes and draw histories across three runs at 1920 × 1080. Forcing either sidecar to return a 404 matched 17 additional poses in each case using the original GLB. This inspector reloads after context loss. The interactive film has a separate restoration path.


## Implementation decision

In the final Surveyor preload experiment, skip hints after the terrain builder starts. It took 1,842 ms versus 1,743 ms on the constrained link and 1,185 versus 1,178 ms locally. Keep the production request order.

A decode worker for Ashfall used another temporary 6,780,428 bytes and reduced local task duration by only 13 ms compared with the first main-thread implementation. Instead, observe context loss during the two simultaneous requests and check the field texture at scene assembly. Repeated driver queries during decode interrupted other work. Removing those intermediate queries moved median startup from 794 to 702 ms in the dedicated trial. On forced context loss while either stream was stalled, the obsolete load aborted without a GLB retry. A new stage drew Final, Mesh and Final after restoration.

Keep the existing 31-joint rig and authored materials. The runtime now verifies the predicted geometry and JPEG bundle separately. It restores the exact six attribute arrays and original index order, including all signed zeros. The downloadable GLB remains the source and runtime fallback. Check it with the commands below. Regenerate with the packer without the check argument after an approved asset change, update affected request versions throughout the gallery, and repeat the comparisons.

    python tools/ashfall/pack-operator.py --check
    node tools/ashfall/check-wire.mjs
    python tools/pack-gallery.py --check

### Mesh inspection

The shader assigns one barycentric component from the vertex ID modulo three. Reusing only the original vertex ID would draw incorrect edges. For each of the three original corner positions, number the distinct source vertices at first use. Assign three times that number plus the corner position as the new index. The resulting single indexed draw preserves all 392,280 corner inputs. The three lists contain 65,933, 72,809 and 72,811 distinct source vertices. The 218,433 allocated slots include 6,880 padding slots. Keep 32-bit indices. Four 16-bit batches would save a further 403,828 bytes and add three draws. Permuting triangle corners would change the exact shader inputs.

The wire buffers now occupy 16,422,564 bytes instead of 26,675,040. The solid buffers remain 7,800,504 bytes. Release the CPU geometry references after the first successful Mesh upload. These are buffer payload counts. Driver allocation and process peak memory require separate measurements.

### Combined test

With four fresh launches per arm, median local readiness changed from 741 to 591 ms and startup tasks from 697 to 574 ms. At 5 MB/s and 65 ms latency, readiness changed from 3,262 to 2,990 ms. Median startup tasks on this link increased from 424 to 530 ms. The individual measurements clustered near 420 and 620 ms. Do not infer a uniform CPU gain. Geometry and wire storage savings are independent of those timings.

The wire version passed 1,226 fixed 1080p views and 112 coarse-pointer samples including recovery. These include all 361 film frames in Final and Mesh, plus camera and interaction variations. All five inspector arms matched, including forced GLB fallbacks. The updated test requires an indexed draw in Mesh on the candidate and a non-indexed draw on the original. It compares the entire frame in both cases.

The integrated candidate also matched an unchanged repeat and the reference at all 1,226 poses in reverse order. In a separate timing test, submitting the first Mesh took 38.5 and 38.1 ms on the two controls and 19.2 ms on the candidate. Across 144 interleaved Mesh poses, median GPU time was 1.54 and 1.60 ms in the controls and 1.47 ms in the candidate. The median individual ratio to the average of the two controls was 0.986. Treat this small timing change cautiously. The larger savings are in buffer payload and first Mesh submission. After forced garbage collection V8 reported 17.90 MB of backing storage in each reference and 2.58 MB in the candidate after Mesh. This reading excludes GPU storage and transient peak memory.
