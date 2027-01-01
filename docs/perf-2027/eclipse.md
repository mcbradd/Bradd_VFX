# Eclipse performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1,847 → 1,012 | 55.17 → 56.00 | 56.15 | 55 | 1,899 |
| Tablet | 1,496 → 1,142 | 55.50 → 56.00 | 56.15 | 55 | 879 |
| Laptop | 1,207 → 881 | 55.33 → 56.00 | 55.85 | 55 | 288 |
| Desktop | 1,446 → 1,120 | 55.33 → 55.83 | 55.65 | 55 | 185 |
| Workstation | 1,320 → 962 | 55.33 → 56.00 | 55.70 | 55 | 100 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Live baseline

One Lighthouse run per profile from the live gallery at revision 330b3d5. Source files follow the pattern `before-lh/eclipse-<profile>.json` in the audit workspace. Paint metrics and blocking time are in milliseconds. Bytes cover the whole page. The preview can contribute to paint, so these values cannot establish first interactive frame or sustained playback. [Lighthouse paint metric](https://developer.chrome.com/docs/lighthouse/performance/first-contentful-paint)

| Profile | FCP | LCP | TBT | Bytes |
| --- | ---: | ---: | ---: | ---: |
| mobile | 1134 | 2336 | 1469 | 309584 |
| tablet | 573 | 1195 | 954 | 309528 |
| laptop | 288 | 887 | 501 | 309578 |
| desktop | 181 | 181 | 293 | 309379 |
| workstation | 78 | 78 | 246 | 309479 |

The mobile script transferred 3,888 bytes and finished at 290 ms. The preview finished at 429 ms. The scene submits one fullscreen program. The sky uses four star layers per escaping ray. Each layer computes two noise samples, a footprint, two exponential terms and a color mix. The ray loop runs up to 48 iterations. Each plasma evaluation uses ten field samples and the disk blends two evaluations per crossing.

## Proposed changes

Keep both star samples before the branch. Return zero when the first sample is at or below the threshold. GLSL smoothstep clamps to zero there. This skips the footprint, exponential terms and color mix for empty cells without changing the noise coordinates or relying on implicit derivatives inside a new divergent branch. Reuse the initial normalized direction for the impact calculation and move the time-only gas rotation outside the loop. Leave the integration sequence intact. The driver may already eliminate duplicate expressions. Measure divergence before attributing a speedup. [GLSL ES 3.00, sections 8.3 and 8.9](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf)

For startup, trace the interval from module completion through seeded field upload, program readiness and first draw. Test early submission of the existing shader while the field is prepared through the shared loader. Keep the single WebGL2 program unless a measured compile cost justifies splitting the diagnostic pass. Extra programs can increase first-use latency.

## Image checks

Compare straight and curved rays at the same orbit, including an edge-on view, an oblique view and a face-on view. Check the split boundary, diagnostic crossings, trapped rays, star cores, distant halos and the far side of the disc. Compare before and after a tap and across the plasma flow exchange. Preserve all 48 steps, both plasma flows, the original noise and the high precision film curve.

## Acceptance and rollback

Use the existing playback harness against the reference and candidate with matching profiles, cold browser contexts, identical network shaping and the same GPU. Record at least three runs per profile, the first real scene frame from navigation, one-second frame counts, median and p95 frame intervals and stalls. Target under 500 ms cold and at least 24 fps sustained with 60 fps preferred. Record the renderer and any emulation. Confirm output with matched RGBA captures at fixed resolution, camera, time and controls. Require exact equality on the same backend. Check shader and network errors. [WebGL compilation and measurement guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Revert the individual scene change if pixels differ, controls regress or repeated measurements show slower startup or playback. Restore the original scene module from 330b3d5 and refresh the gallery version through the release process.

## Local verification

The shader now skips zero star contributions, reuses the initial ray and computes the gas rotation once. The numeric check covers 257 sample values for each of four thresholds and the threshold boundary. `node --check studies/eclipse.js` and `node --test tools/performance/eclipse.test.mjs` passed. The startup proposals remain open. Shader compilation, pixel equality, first scene timing and playback require browser verification.
