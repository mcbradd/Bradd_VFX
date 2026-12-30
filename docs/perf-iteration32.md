# Iteration 32 · Tide Pools and Pressure

The previous live run measured 1,080 ms to Tide Pools, 3,766 ms to Pressure and 800 ms to directed Ashfall. The last Ashfall release cut measured delivery from 14.74 to 13.43 MB but missed its preceding 773 ms handoff. Homepage, Redline and Surveyor measured 2,934, 2,694 and 1,260 ms. Keep the 90% goals open for every route. No result below establishes a whole-scene reduction of that size.

## Tide Pools

The source bake is deterministic. Reproduce the [PCG64](https://numpy.org/doc/stable/reference/random/bit_generators/pcg64.html) stream and the [NumPy normal sampler](https://github.com/numpy/numpy/blob/v2.4.6/numpy/random/src/distributions/distributions.c) with its [licensed tables](../tools/tide-mineral/LICENSE.txt). Align the cubic spline prefilter and periodic sampling with [SciPy map_coordinates](https://docs.scipy.org/doc/scipy/reference/generated/scipy.ndimage.map_coordinates.html). The Rust module embeds stream offsets and normalization values for this specific tile. It uses row buffers and separable interpolation for unwarped fields. Changing the source bake requires rechecking every byte.

Start one [WebAssembly instance](https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiate_static) in a worker during module loading on eligible devices. Copy the finished tile out of module memory and [transfer ownership](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects). Verify the size and SHA-256 before upload. Match the original orientation, filtering, mip generation and color interpretation explicitly because [DataTexture defaults](https://threejs.org/docs/pages/DataTexture.html) differ. Retain the original WebP for failures, timeout, missing APIs and low core counts. End the worker on completion or page exit.

The first prototype increased fast startup by 56 ms. The smaller implementation uses 5,177,344 bytes of linear memory and a temporary 2,359,296-byte output. The recipe is 24,314 bytes against 1,381,176 for the WebP, a 98.2% asset reduction before worker code. This saves bandwidth at the cost of startup computation. GPU texture storage remains unchanged.

Four interleaved fresh Chrome launches per arm at 1920 × 1080 compared with 8ecfaf7. Values are medians in ms. Renderer process CPU includes worker time. The main thread measurement alone misses this cost.

Connection | First video | Ready | Main thread | Renderer CPU
---|---|---|---|---
Local | 471 → 456 | 1,005 → 993 | 521 → 515 | 657 → 816
5 MB/s and 65 ms latency | 496 → 491 | 3,091 → 2,758 | 596 → 571 | 844 → 980

The fast difference is small. A slow worker can still delay fallback. Test the failure paths before changing the timeout. The validation compared all ten GPU mip levels, seven fallback cases, 17 startup recovery paths and context recovery. The 56 poses showed two single-code pixel differences in both the candidate and unchanged repeat. Across 732 orbit comparisons the candidate differed at 184 pixels and the repeat at 234, all by at most one code. These are samples. Exact input equality protects camera positions between them.

Run from the release checkout with Node, Playwright, Express, Chrome and Python with Pillow installed. Use Rust 1.94.1 with wasm32-unknown-unknown and add `--build` to the Python command to rebuild from source.

```sh
python tools/tide-mineral/check.py
node tools/performance/tide-mineral.mjs ../reference-8ecfaf7 .
node tools/performance/tide-orbit.mjs ../reference-8ecfaf7 . long --pixels-only --packed-reference
node tools/performance/tide-restore.mjs ../reference-8ecfaf7 . --packed-reference
node tools/performance/tide-startup-recovery.mjs .
```

## Pressure

Skip the 2048² shadow refresh only for the unlit basic wireframe override in Mesh mode. Invalidate reusable shadow state and keep lit modes and both Split halves intact. Review challenged mode-only gating, stale shadows, flat test frames and context recovery. Test normal, capture, Mesh and Final restoration with changing poses and real contrast. All 125 normal comparisons and Mesh samples matched exactly. Capture had 30 differing pixels outside Mesh against 21 on repeat, peak one code. Unchanged controls also varied at this scale. There is no claim of bit identity for every capture.

Across 120 interleaved 1080p Mesh frames, median GPU times were 0.871 and 0.828 ms for the two controls and 0.608 ms for the candidate. Median paired cost fell 31.45%. This applies only to Mesh inspection. It does not improve opening playback.

## Rejected work

Redline mirror clipping passed 630 paired poses in each traversal. Review expanded the ripple bound and tested full depth clears. Even with 15.38% less reflected area in the center track sample, paired GPU cost rose 3.5%, or 3.4% with full clears. Keep the current pass. Sparse Tide foam matched 796,262,400 bytes across 2,700 states. Skipping 66.3% of history calculations moved isolated GPU time from 0.9321 to 0.9318 ms. The branch-free version regressed. Neither ships. Surveyor moving shadows and the homepage preview remain unchanged.
