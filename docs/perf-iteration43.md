# Iteration 43 | Surveyor surface generation

## Starting point

Live release 6460e1b against the original baseline. Changes are signed, with lower times and costs preferred. The second time column measures startup tasks. GPU time is per measured frame.

Page|Score|Live ms|Change|MB|Change|Startup tasks ms|Change|GPU ms|Change
---|---|---|---|---|---|---|---|---|---
Homepage|100|3,090|-36.9%|2.26|-51.6%|282|+5.0%|5.63|+17.5%
Redline|100|2,817|-22.8%|2.70|-14.0%|271|-9.1%|4.26|-1.6%
Tide Pools|98|1,778|-25.9%|9.27|-53.6%|522|-4.1%|4.21|+26.8%
Pressure|89|4,247|-19.8%|9.41|-47.7%|854|-13.2%|5.27|+17.1%
Ashfall|72|1,146|-38.7%|16.07|+564.5%|805|+54.9%|5.97|+34.0%
Surveyor|83|1,420|-35.9%|4.23|-11.1%|905|-39.2%|4.22|-10.8%

Ashfall scored 72, 86 and 69 on repeats. Independent artwork landed in 9cab1f8 before the new release. Compare that film separately from the unchanged lab. No row satisfies the joint 90% targets.

## Implementation and hostile review

Keep all four 512-square maps, their texture settings, sampling, upload and draw paths. Preserve random calls, JS number arithmetic, float32 height rounding and byte conversion. Write channels directly to avoid 1,048,576 four-element array expressions. Replace the height scratch grid with five rows. This cuts temporary storage from 1,048,576 to 10,240 bytes. The four output buffers still occupy 4 MiB.

Independent review challenged seam wrapping, stale imports and storage reuse. Pin rows zero and one. For each y from two onward, write into one of three rotating slots and compute normals at y minus one. A reused slot held y minus three, outside the required three rows. Finish with 510/511/0 and 511/0/1. Check flat, maximum, boundary and pseudorandom fields. Version all four import ancestors together. Roll back all four files together on any map difference, lifecycle failure or reproducible startup regression.

## Verification

Run tools/performance/surveyor-finishes.mjs with Node, the old and new checkout paths and chrome, firefox or webkit. Compare within each engine. Ten pairs per engine matched every byte of all four maps. Initial median generator times fell from 50.1 to 21.4 ms in Chrome, 56 to 19.5 in Firefox and 100 to 15 in WebKit. A separate Chrome profile attributed 38.3 vs 22.1 ms to the function. The startup harness covered eleven conditions including restored contexts, missing capabilities, failed compilation, mobile and rig controls.

Two orders of 433 poses each at 1920 by 1080 included 361 timeline samples plus rig, reverse, orbit and diagnostic views. Candidate comparisons changed 619 and 672 pixels across each sequence, versus 644 and 661 on unchanged repeats. Peak difference was one code value. These samples bound observed variation. Map identity covers arbitrary camera sampling of the changed data.

Eight paired launches per profile gave median ready deltas of +5.0 ms locally and +4.4 ms at 65 ms latency and 5 MB/s. Constrained task time fell 18.4 ms, with seven wins. Script transfer grew 191 bytes. Sampled heap peaks varied from a 0.92 MB drop locally to a 9.9 MB rise under throttling. A further six pairs gave -6.2 and +69.1 ms to readiness and -6.7 and -20.9 ms in tasks. After forced collection backing storage rose 529 bytes and JS heap medians differed by about 16 and 211 kB paired. There is no demonstrated retained memory saving. First preview timing uses [requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) expected display time separately from interactive readiness.

## Alternatives rejected

* Surveyor bundling used [esbuild external imports](https://esbuild.github.io/api/#external) for common code and geometry helpers. Ten scene requests became one and transport fell 9,011 bytes. The first six constrained pairs improved 111.2 ms, then eight more improved only 8.2 ms against 27.5 ms absolute unchanged variation. Task duration rose in all eight by a median 46.7 ms. Keep the independent modules and readable failure injection.
* Redline tried a D24 depth replay to skip fully covered two-by-two groups with a 0.12 height margin. The earlier 615 settled samples were supplemented by normal, odd, resized and reverse sentinel checks, each exercising over 7.6 million rejected samples. Total beauty GPU ratios were 1.041 forward and 1.006 reverse against 1.014 on unchanged repeats. Depth cost consumed the backdrop saving.
* Pressure JPEG coefficient re-encoding matched 66 mip levels in hardware Chrome and SwiftShader. Optimized sequential and progressive outputs saved 74,071 and 188,698 bytes across six images. Across all six orderings constrained ready medians were 4,132 ms original, 4,193 sequential and 4,231 progressive. Paired changes were +190 and +170 ms with +47 and +56 ms in startup tasks. Keep existing files. A separate shader split at plume age 0.3125 changed color and depth in three of eleven samples each against zero control differences. Reject despite stable alpha.
* Homepage, Tide Pools and Ashfall keep their established rendering paths for this change. Retest all six public routes after deployment and inspect the homepage handoff and directed Redline path separately.

## Release decision

A 335 ms paired constrained preview delay triggered two additional six-order trials including an unchanged copy. Rotating ports gave +69 ms preview and +28 ms ready, with +44 ms ready on the unchanged copy. Serving all arms on a single port gave -94 ms preview and +1.6 ms ready, versus -109 ms preview and +11.3 ms ready for unchanged. In that test tasks fell 15.9 ms and sampled peaks fell 3.08 MB paired. Ship for bounded generator work and scratch storage only. The evidence does not establish a whole-page speedup.
