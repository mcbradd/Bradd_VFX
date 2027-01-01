# Undertow performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build b6de036](https://github.com/mcbradd/Bradd_VFX/commit/b6de0364b587682c2ad10e95ef2674b851a3f301) · [Method and limitations](README.md#test-setup)

### Directed camera

0 of 5 profiles showed the scene in under 500 ms. 3 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,079 → 2,891 | 11.67 → 23.83 | 23.95 | 23 | 2,517 |
| Tablet | 2,530 → 2,366 | 22.50 → 24.17 | 24.00 | 23 | 4,539 |
| Laptop | 2,110 → 2,591 | 24.00 → 24.00 | 24.00 | 24 | 440 |
| Desktop | 1,550 → 1,691 | 24.00 → 24.00 | 24.00 | 24 | 317 |
| Workstation | 1,796 → 1,727 | 23.17 → 24.00 | 24.00 | 24 | 403 |

### Free camera

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 3,040 → 2,872 | 16.00 → 41.33 | 45.80 | 34 | 2,657 |
| Tablet | 2,622 → 2,540 | 23.17 → 52.33 | 53.50 | 45 | 4,514 |
| Laptop | 2,036 → 2,044 | 36.50 → 43.17 | 43.50 | 30 | 312 |
| Desktop | 1,776 → 1,707 | 55.67 → 55.83 | 55.90 | 55 | 1,752 |
| Workstation | 1,737 → 1,629 | 55.83 → 55.83 | 55.75 | 55 | 97 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Live baseline

After the [concurrent motion update](https://github.com/mcbradd/Bradd_VFX/commit/a2ef5b7c5c5cff8a563f039d5cc25a7bdf4ad535), five new Lighthouse reports in the audit's before-lh directory cover [the deployed shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=undertow). Values below are rounded milliseconds and transferred bytes. FCP and LCP can include the still. Neither measures a complete interactive frame. TBT measures blocking tasks across the audit window.

| Profile | FCP | LCP | TBT | Bytes |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 1199 | 3137 | 5102 | 4687879 |
| Tablet | 609 | 1318 | 3996 | 4773726 |
| Laptop | 311 | 671 | 2946 | 4773949 |
| Desktop | 250 | 313 | 1138 | 4773702 |
| Workstation | 97 | 117 | 1224 | 4774394 |

The original workstation trace, before the concurrent stroke changes, transferred 3,903,883 bytes for seven scene inputs. Cutis, water and diver grain alone account for 3,157,309 bytes. At the matrix's mobile 1,638.4 kbit/s the seven inputs alone take about 19 seconds at that byte count. A 500 ms cold full-quality target requires a different transfer budget on constrained links. Record misses per profile. These reports contain no sustained GPU rate.

## Changes to test

1. Start the four Nacre rasters, water field, grain and history together before procedural construction. Currently water starts after all actor maps and history resolve. Keep single requests, native validation and failure propagation. Retain the standalone factory defaults. Release decoded maps and water on failed preparation of the inputs. Measure request starts, last response, mapping, compile, warmup and first real draw separately. Earlier starts can compete with the poster. [Promise settlement](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)
2. Update the opaque scene's world matrices once after pose. The vendored Three r188 renderer checks matrixWorldAutoUpdate before each render. Sun, torch, base and diagnostics share a pose. Habitat culling changes visibility and refreshes its bed transform. Keep per-view culling, camera updates and the independent FX tree. This removes three redundant full tree traversals on a normal draw. Verify matrices and pixels before accepting a speedup. [Object3D](https://threejs.org/docs/pages/Object3D.html) · [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)

## Further experiments

Profile both offscreen warmup draws and the GPU fence before testing a single warmup. Preserve superseded-selection isolation and context recovery. Test early route-specific fetch hints only with matching URLs and credentials. Consider lossless asset packing after measuring decoding time and checking every channel. Keep the current WebGL2 stack. Use disjoint-checked GPU timers to separate shadow, surface, scattering, particles and bloom costs. Investigate exact repeated-pose shadow reuse only with invalidation for light movement, cast pose, steering and context restoration. Continuous inspection changes fractional poses and directed playback already deduplicates exposures. [GPU queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) · [Context loss](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/isContextLost)

## Acceptance and rollback

Repeat five fresh navigations per profile on matched hardware and network. Measure navigation through first completed full-resolution scene draw with working controls. Report median and p95 against 500 ms. Separate the 24 Hz authored exposures from interactive refresh. Measure two full loops and continuous orbit using submitted and presented frame times, per-second rates, p95 and stalls. Require sustained 24 fps and target 60 fps in free view. Check native playback separately if present.

Compare identical camera and clock captures at 0, 72, 144, 268, 359 and the wrapped endpoint in all five modes. Require exact pixels on matched hardware. Inspect iris, membranes, suit grain, kelp silhouettes, shadow edges, volumetrics, plankton and glare. Preserve resolution, sample counts, depth, color, controls and audio. Exercise seeking, pause, split, steering, tap, orbit, resizing, scene switching, failed fetch and retry. Roll back each change independently on mismatches, errors, first-interaction stalls or persistent regressions. Restore the matching scene entry version when reverting the release.

## Implemented and checked locally

The scene entry now starts seven requests before building the cast. Actor mapping overlaps outstanding transfers. The opaque scene uses one explicit world update per draw. Changes to the actor modules use version 4391753383564802. The final scheduling and stage imports use 4391753383564902. The warmup, fence, shaders and imagery retain their original settings.

Run `node tools/performance/undertow-inputs.mjs` from the release root. The Node 24 run verified seven distinct requests before the first await, simulated a grain HTTP 503 and confirmed four bitmap closures. It validated real water, grain and history files and compared 14,868 world matrices across two culling views at seven poses. Node syntax checks and Git whitespace checks passed. The bitmap decoder was mocked. See the [portfolio test results](README.md) for browser coverage.


## Directed playback

The first baseline before the latest stroke and particle update submitted 5.67, 9.67 and 13.50 fps on the mobile, tablet and laptop profiles over the six-second measurement window. The scene must retain its 24 Hz integer exposure clock. The follow-up experiment splits creature and habitat evaluation across two module workers. Limit prediction to six exposures, one pending job per actor during warmup and six pending or ready poses per actor afterward, and return transferred buffers for reuse. Only consume the exact requested frame. Never wait on an overdue job. Restore the local generator’s attribute views and saved transforms before an uncached pose or seek. Leave swimming, interactive light, effects, culling and final shading on the current pose. See [transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects).

The two payloads are 1,784,560 and 2,308,616 bytes per exposure. There can be six ready buffers plus the current display buffer per actor. This is about 28.7 MB before the worker runtimes, original geometry and rendering allocations. Recycle the previous buffers after redraw. Terminate idle workers after 2.5 seconds. Keep the synchronous path on browsers without workers, reported CPU counts below four, reported device memory below four GiB or a data-saving preference. This path also serves paused inspection and failed imports. Test main-thread latency, memory pressure and actual devices before widening use.

Separate changes reduce repeated lid and appendage calculations, preserve the exact order of kelp triangle accumulation, simplify particle transforms and skip distant influence tests. All actor imports and affected effects modules use version 4391753383564802. The module workers share the compact core URL with the page. Poses are copied into separate staging arrays for transfer. The generator's original buffers stay attached.

Run these checks from the release checkout against a sibling copy of 96f9432. Use the same host, Chrome version and drawing surface for the frame comparisons.

```powershell
node tools/performance/undertow-creature.mjs ../reference --all
node tools/performance/undertow-habitat.mjs ../reference --full
node tools/performance/undertow-wake.mjs ../reference all
node tools/performance/undertow-poses.mjs
node tools/performance/undertow-frames.mjs $referenceURL $candidateURL
```

The integrated CPU comparison preserved 421 creature poses across 57 meshes, 372 habitat poses across 135 unique geometries and 2,311,667 active effects instances including reverse, wrap and fractional seeks. The staging test checked 46 transferred or fallback poses per actor. In one paired Node run the median calculation times were 5.59 → 4.36 ms for the creature, 3.33 → 2.61 ms for the habitat and 1.14 → 0.75 ms for effects. Host activity varied. These numbers measure CPU calculations in isolation.


## Animation integration

The reference advanced to [96f9432](https://github.com/mcbradd/Bradd_VFX/commit/96f9432afe91c0de8e56ee563459b45cf837e92d) after the initial baseline. The merged build includes the updated swimming arc, lights, effects history, foam front, near crown height, submerged root endpoint and published artwork. Both baseline routes were repeated after this revision. The paired CPU results above refer to the new path. In Chrome all 60 full-buffer hashes matched the new reference with workers enabled, including 25 checks with both actors available, and all 60 matched under forced worker failure. The test crosses the loop and alternates between integer poses, five passes and fractional inspection.

## Free-camera scheduling

Three consecutive intervals above 31 ms enable parallel evaluation of the current fractional pose. Camera input, light direction and all rendering remain on the main thread. Give each pair of replies up to 14 ms before using the exact local calculation for any missing actor. After eight successive deadlines, keep the local path until timing resets. Paused inspection remains synchronous. The browser can run a timer late under load.

The first transition test exposed a full queue of directed requests. The workers now recycle a returned buffer for the current free-camera time before taking on more speculative work. Compare against the original at fractional times immediately following a directed batch, on both sides of wrap and after a seek. Run the [switch test](../../tools/performance/undertow-switch.mjs) with the Pages root URL to check real controls and a worker that never replies.

## Later animation revision

After the first rollout, [the new arm stroke](https://github.com/mcbradd/Bradd_VFX/commit/32cfff28dd19412c00d609e286419a7505d62c6f) and [a lighting update](https://github.com/mcbradd/Bradd_VFX/commit/6d95173532d7869d657a7b3f2f72169b42355c5a) changed the diver and surface response. All 60 sampled views on the new art matched its synchronous renderer both with workers active and with workers disabled. The comparison measures the scheduling change independently of the new art. Cache versions in the earlier trials identify those trials only.
