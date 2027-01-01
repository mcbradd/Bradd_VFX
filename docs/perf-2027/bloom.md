# Bloom performance specification

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b) · [Method and limitations](README.md#test-setup)

0 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1,395 → 1,180 | 55.00 → 56.00 | 55.60 | 55 | 1,692 |
| Tablet | 1,314 → 1,057 | 55.50 → 55.33 | 55.30 | 55 | 870 |
| Laptop | 1,137 → 1,179 | 55.50 → 55.00 | 55.65 | 55 | 407 |
| Desktop | 1,112 → 889 | 55.17 → 56.33 | 56.50 | 56 | 375 |
| Workstation | 1,165 → 1,209 | 55.50 → 55.83 | 55.85 | 55 | 73 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Live baseline

One Lighthouse run per profile from the live gallery at revision 330b3d5. Source files follow the pattern `before-lh/bloom-<profile>.json` in the audit workspace. Paint metrics and blocking time are in milliseconds. Bytes cover the whole page. The preview can contribute to paint, so these values cannot establish first interactive frame or sustained playback. [Lighthouse paint metric](https://developer.chrome.com/docs/lighthouse/performance/first-contentful-paint)

| Profile | FCP | LCP | TBT | Bytes |
| --- | ---: | ---: | ---: | ---: |
| mobile | 1093 | 2185 | 7698 | 313894 |
| tablet | 592 | 778 | 193 | 314182 |
| laptop | 288 | 902 | 516 | 314154 |
| desktop | 177 | 177 | 276 | 314087 |
| workstation | 79 | 79 | 208 | 314201 |

The mobile script transferred 5,670 bytes and finished at 278 ms. Geometry arrived at 330 ms and the preview at 425 ms. Four programs render the garden, the shadow map, the flower and pollen. Each lit frame submits 134,580 triangles twice. The 1024 square depth map feeds nine comparison samples per lit surface fragment. The main vertex shader evaluates each surface five times for position and finite differences.

## Proposed changes

Reuse the depth map only when all pose and light inputs match exactly. The private texture depends on time, pointer, orbit, opening, steering and tap age. Energy, divider and canvas size do not enter the shadow projection. Clay and Mesh skip depth generation. A changing pose still needs a fresh map. This targets paused edits and repeated frames. Exercise the first lit frame and every invalidation input in a mock draw test.

Return the existing Clay, Mesh and Effects results before the expensive petal and dew material path. Keep the nine samples for Effects and the lit side of Split. Mesh derivatives must run in uniform control flow. Check real timings because the compiler may already eliminate work. [GLSL ES 3.00, sections 8.9 and 8.12](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf)

For startup, trace the first shadow allocation, geometry upload and four links separately. Test preloading the geometry dependency through the shared loader and overlapping program compilation with grid preparation. Retain the WebGL2 instancing pipeline. A separate geometry engine would add startup work and require a new shading path.

## Image checks

Compare the first pose, a full opening, a tap burst, the 2.58 s cutoff and the same pose after pause, split drag, resize and scene return. Check every pass and both sides of Split. Preserve all grid counts, the 1024 square map, nine depth samples, exact finite differences, dew refraction, pollen ID order and additive blending.

## Acceptance and rollback

Use the existing playback harness against the reference and candidate with matching profiles, cold browser contexts, identical network shaping and the same GPU. Record at least three runs per profile, the first real scene frame from navigation, one-second frame counts, median and p95 frame intervals and stalls. Target under 500 ms cold and at least 24 fps sustained with 60 fps preferred. Record the renderer and any emulation. Confirm output with matched RGBA captures at fixed resolution, camera, time and controls. Require exact equality on the same backend. Check shader and network errors. [WebGL compilation and measurement guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Revert the individual scene change if pixels differ, controls regress or repeated measurements show slower startup or playback. Restore the original scene module from 330b3d5 and refresh the gallery version through the release process.

## Local verification

The shader now returns the comparison colors before material evaluation. The shadow callback retains its last pose. The mock verified that unchanged lit draws share one map, each input change triggers a redraw and pollen IDs switch after 2.58 s. `node --check studies/bloom.js` and `node --test tools/performance/bloom.test.mjs` passed. The startup proposals remain open. Shader compilation, pixel equality, first scene timing and playback require browser verification.
