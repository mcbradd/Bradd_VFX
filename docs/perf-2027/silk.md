# Mantle

## Baseline

One Lighthouse report per profile in the audit directory before-lh/silk-*.json at 330b3d5. Values are milliseconds. Paint may include the preview and script time covers the audit window. [Lighthouse throttling](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md)

Profile | FCP | LCP | Blocking | Script evaluation and startup
---|---:|---:|---:|---:
desktop | 157 | 307 | 346 | 2153
laptop | 263 | 691 | 1437 | 4824
mobile | 928 | 2337 | 2923 | 8988
tablet | 511 | 607 | 1432 | 7050
workstation | 75 | 142 | 424 | 2179

## Plan

### Construction and rendering

The 256 columns each contain 84 samples. Compute column-only sine and cosine terms once per update and reuse the identical wave sine in fold and angle. Preserve arithmetic order, full radial sampling, analytic collision correction and indexed normal accumulation. Mark normals dynamic before the first upload. Compare per-update time and upload stalls on the existing r188 renderer. [Buffer attributes](https://threejs.org/docs/pages/BufferAttribute.html) [Indexed normals](https://threejs.org/docs/pages/BufferGeometry.html)

Next, profile the two 1024-square canvas weaves and double-sided physical shading separately. Test lossless precomputed texture bytes only if the weave, dashed border, mip chain and bump response match the original on every device. Compare request latency against generation cost. Measure a worker or vertex shader prototype only if the CPU remains limiting. Require identical contact, normal interpolation, shadow deformation and same-frame input response. Avoid a second renderer or solver.

### Acceptance

Compare exact Float32 positions and normals, UVs, triangle indices, material values, weave drawing commands and orb and support transforms for each look at multiple gains. Check Satin, Silk, Linen and Gust at the crown, hem and corners, including close-ups, Split, both sides, shadows, loop closure, pause, seek, orbit, zoom and portrait resizing. Revert the scene patch for altered folds, contact, visible texture detail, shading or a timing regression.

Measure at least five cold navigations per profile from navigation start to first complete interactive frame with final lighting. Target under 500 ms. Measure sustained visible cadence across two 18-second loops, including median and p95 intervals, stalls, CPU and GPU time. Require at least 24 fps and aim for 60. Match browser, viewport, DPR, GPU and network, then repeat on actual hardware. Preserve resolution, materials, controls and reduced motion.

## Local evidence

Implemented column term reuse, a shared wave sine and dynamic normal uploads. The changed expressions avoid 148,992 trigonometric evaluations per update by inspection. The test matched position, normal, UV and index bytes, material values, transforms and recorded canvas commands across 20 samples.

Run `node tools/performance/workshop-scenes.test.mjs silk` from the repository root with 330b3d5 available. The test covers four modes at five time and gain pairs. See the [portfolio test results](README.md) for browser coverage. Further profiling ideas above remain proposals.


## Second pass

The live baseline averaged 11.67 fps on the mobile profile and 16.50 fps on tablet. Cache the portion before the changing release angle. In this part of the curve the drop distance is zero, so the complete position is a rigid offset from the support. Store unrounded components to preserve the final Float32 conversion. Beyond release, reuse the sine and cosine of the common shoulder angle. Compute the exact contact distance near or inside the sphere and skip the square root only outside a conservative margin. Accumulate triangle normals directly into the existing dynamic buffer in index order with the same winding, normalization and rounding. All 20 sampled geometry, material and transform states still match.
