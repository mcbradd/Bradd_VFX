# Iteration 27 · The directed Ashfall release

## Public measurements on 340347f

The homepage now opens a 361-exposure Ashfall film with an audio clock. The hash URL still opens interactive free view. It no longer represents the homepage destination. Keep both in every performance script. Compare future Ashfall changes against the same renderer, route and camera settings. Retain historical target values separately. A timing difference across the artwork replacement cannot establish an optimization gain.

| Destination | Lighthouse | LCP ms | Blocking ms | Lighthouse MB | Live 3D ms | MB at live | MB after four more seconds | Startup tasks ms | GPU ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 96 | 374 | 168 | 2.48 | 4,484 | 2.46 | 2.46 | 572 | 6.59 |
| Redline | 98 | 482 | 133 | 1.05 | 4,132 | 1.02 | 2.95 | 507 | 6.09 |
| Tide Pools | 91 | 494 | 252 | 10.97 | 1,818 | 10.47 | 10.95 | 831 | 3.38 |
| Pressure | 72 | 662 | 821 | 11.02 | 6,955 | 10.70 | 11.00 | 2,149 | 2.32 |
| Ashfall film | 69 | 1,109 | 1,038 | 21.67 | 1,872 | 21.63 | 23.55 | 1,714 | 0.55 |
| Surveyor | 70 | 596 | 1,102 | 4.62 | 2,085 | 4.29 | 4.29 | 1,632 | 5.41 |

One desktop Lighthouse run per URL. Other measurements use fresh Chrome sessions on an RTX 4090, 1920 × 1080 CSS pixels and the site's existing adaptive buffers. Times and encoded body counts are medians of three launches. The class marker follows submission and precedes physical presentation. Check preview motion, input, audio and loop coverage separately. GPU time measures the median interval from the first intercepted draw to the end of its animation callback over 19.5 seconds. It excludes earlier uploads and clears. All six timer runs completed without disjoint or pending queries. The film drew 468 times and averaged 1,369,704 buffer pixels. Free view drew 1,103 times, averaged 2,073,600 pixels and took 0.75 ms per measured interval. Free view scored 70 with 21.74 MB transferred in Lighthouse.

None of the six routes achieved the twin 90% objectives. Redline and the homepage still need work on the interval between preview and interactive rendering. Pressure has the slowest launch. Tide Pools and Pressure each transfer about 11 MB. Surveyor spends most of its cold start on main-thread tasks. Ashfall dominates transfer and texture storage.

## Ashfall texture specification and review

Retain every texel, frame, shader, camera, sampling parameter and timeline event. Keep all nine performer sheets available for immediate arbitrary seeks. A two-sheet streaming window could defer 9,155,048 bytes but would introduce a cold seek dependency and transfer the full set during the loop. It fails the interaction requirement without further work.

The valley reads relief and advection as two normalized channels. Both hatch registration lookups use the same pair. The three RGB8 PNGs have zero blue and no alpha or colour profile. Their 4,029,843 texels occupy 16,119,372 bytes as RGBA8. Test native bitmap and packed byte uploads to RG8. Both target 8,059,686 bytes with unchanged red and green precision. Count this as logical texture storage. Driver backing, staging allocations and bitmap decode can differ.

The [WebGL 2 texture format table](https://registry.khronos.org/webgl/specs/2.0/) specifies RG8 with RG and UNSIGNED_BYTE. Follow [pixel storage rules](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/pixelStorei) for the 779-pixel hatch map. Its 1,558-byte rows need byte alignment on typed uploads. Restore the previous setting even if upload fails. Keep the original PNG fallback for missing capabilities or invalid data.

The second trial replaces 2,856,476 bytes of PNGs with 2,317,390 bytes in gzip streams. Store each channel separately with modular byte differences along the chosen axis. Validate dimensions, plane count, predictor, exact length and reconstructed bytes before use. A reviewer changed one residual in an otherwise valid stream. The initial decoder silently propagated this across hundreds of pixels. The revised decoder verifies each reconstructed digest and uses the PNG if verification fails. Test both valid and corrupted streams on hardware and software. Include real shader interpolation, reverse seeks, context recovery and the compact asset path. Reject a timing regression or image difference even if file size improves.

## Pressure experiments

Moving the 76-step pressure front into a separate floating-point stage reduced two instrumented launches from 7.41 and 7.17 seconds to 5.08 and 4.84 seconds. Six raw colour and depth comparisons differed near the rupture despite an exact depth transport check across 8,856,182 nonzero values. Disabling roof smoke did not remove those differences. Reject this split.

Instead, reuse the steam program for a roof-only draw and preserve release ordering. The first trace reached the marker in 4.99 seconds against 6.70 seconds in the adjacent control. All 84 initial raw colour and depth poses matched. The extra target costs 20 logical bytes per gas pixel during the release. Measure that cost and the extra draw independently before considering promotion.

## Surveyor material generation

Scalar writes removed 1,048,576 small array writes from four material textures. The isolated CPU trial fell from 57.8 to 25.3 ms and every uploaded texture hash matched. Six paired launches gave 2,074 ms for the original and 2,098 ms for the trial. Across 433 comparisons, both an unchanged repeat and the trial had one-level pixel variation. The early Three.js dependency hint also moved work into context setup. Keep the current code until a measurable end-to-end benefit survives the preview and motion checks.

## Disposition of the first trials

On 340347f, framebuffer readbacks for all three maps matched the original on the RTX 4090 and in SwiftShader. Valid gzip streams with modified residuals selected the PNG fallback on both. A separate missing-file test passed. Both the packed and native trial matched the reference for all 361 exposures and 360 additional camera and control combinations at 1920 × 1080. The unchanged repeats and three restored-context checks also matched. The packed trial passed 104 compact-asset comparisons at source resolution. The public homepage test exercised the Redline and Ashfall handoffs under regular and reduced motion. The next artwork revision, 71d3ffd, replaces the advection field and revises the impact and compact assets. Rebuild from that source and repeat comparisons before considering deployment.

The shared Pressure shader matched all 398 normal 1080p comparisons. Capture showed 538 changed pixels across comparisons against 467 in an unchanged repeat, with a maximum difference of one channel level in both. A separate 494-sample normal sweep found one candidate-only alpha difference on an orbit view at 8.25 seconds, before rupture. Colour and depth also varied in two repeated controls. Keep the production shader unchanged while isolating camera and raster variation.

## Updated artwork and release decision

On 71d3ffd the regenerated map streams total 2,928,139 bytes against 3,533,782 PNG bytes. Use the same full and compact assets as the production shot. A single dedicated worker returns digest-checked buffers and terminates after all jobs settle. A download that stalls for 30 seconds or a worker that fails to answer within five seconds after dispatch falls back to the PNG. Context loss cancels outstanding jobs. The fallback keeps RGBA8 and has no storage or transfer advantage.

Four local cold launches per arm measured 1,859 to 1,824 ms median readiness, and four per arm at 65 ms latency and 5 MB/s measured 5,863 to 5,837 ms. The latter renderer task medians were 1,815 and 1,825 ms. They exclude worker CPU. Treat timing as inconclusive. The reason to ship is the reproducible saving of about 603 KB after code overhead and 8.06 MB of logical texture storage. These timing trials preceded the final timeout guards.

The worker path matched all 721 full-resolution frame comparisons, three restored frames and 104 compact checks. A single-threaded precursor missed one exposure in phone emulation. The worker trial covered all 361 slider exposures on an emulated phone and workstation with synchronized audio starts and seek checks. Slider observations cannot establish screen scanout or physical device performance. With all three maps pending, forced context loss rejected all three stale requests. The restored run uploaded three valid textures. Both a silent worker and a stalled response returned all three original PNG textures. See the [rebuild instructions](ashfall-build.md#two-channel-field-assets).

The 494-sample Pressure capture sweep matched colour, alpha and depth. A targeted normal-quality replay with the same opaque depth and camera also matched the two shaders at the suspect orbit positions. The earlier cross-launch difference alone cannot establish shader drift. Additional target memory and sustained cost remain unresolved.
