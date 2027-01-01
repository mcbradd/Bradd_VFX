# Undertow performance specification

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

The scene entry now starts seven requests before building the cast. Actor mapping overlaps outstanding transfers. The opaque scene uses one explicit world update per draw. Changed child imports use version 4391753383564701. The warmup, fence, shaders and imagery retain their original settings.

Run `node tools/performance/undertow-inputs.mjs` from the release root. The Node 24 run verified seven distinct requests before the first await, simulated a grain HTTP 503 and confirmed four bitmap closures. It validated real water, grain and history files and compared 14,868 world matrices across two culling views at seven poses. Node syntax checks and Git whitespace checks passed. The bitmap decoder was mocked. GPU timings, visual equivalence, cold targets and live verification remain pending.
