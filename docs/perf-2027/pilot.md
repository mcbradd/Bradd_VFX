# Borrowing time

<!-- release-data -->
## Live results

[January 1, 2027](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) · [Build 1d1e10c](https://github.com/mcbradd/Bradd_VFX/commit/1d1e10cc2c6b9e2d462d25c85b9615036ca15db6) · [Method and limitations](README.md#test-setup)

3 of 5 profiles showed the scene in under 500 ms. 5 of 5 submitted at least 24 frames in every measured second.

| Profile | First draw, ms | First 6 s, fps | Full 20 s, fps | Lowest 1 s, fps | Lighthouse LCP, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1,076 → 675 | 15.17 → 31.33 | 31.80 | 28 | 7,973 |
| Tablet | 902 → 444 | 15.50 → 32.00 | 31.95 | 31 | 1,065 |
| Laptop | 694 → 626 | 16.00 → 32.00 | 32.00 | 31 | 289 |
| Desktop | 584 → 260 | 16.00 → 31.83 | 31.95 | 31 | 283 |
| Workstation | 664 → 440 | 16.00 → 31.83 | 31.95 | 31 | 184 |

Arrows compare one baseline sample with one release sample on the same Windows GPU. The last three columns show the release. The cold draw uses the visible scene gate. Lighthouse simulates a separate navigation. Artwork and lighting changed during development, so the differences include those changes. Earlier figures and proposed experiments below retain their original scope.
<!-- /release-data -->

## Baseline and target

Live Lighthouse simulations at 330b3d5. Times in ms from navigation. Each report transferred about 5.30 MB. The score is Lighthouse performance. Paint metrics can reflect text and do not establish the first usable canvas or motion cadence.

| Profile | FCP | LCP | Speed Index | Blocking | Score |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 1039 | 1339 | 2978 | 202 | 96 |
| Tablet | 487 | 2647 | 1236 | 176 | 93 |
| Laptop | 259 | 1325 | 709 | 95 | 95 |
| Desktop | 171 | 587 | 418 | 0 | 100 |
| Workstation | 220 | 224 | 447 | 0 | 100 |

Target under 500 ms to a real frame with both canvases, matching score and working controls. Measure sustained distinct poses at 24 fps minimum, aiming for 60. The current 32 frames take exactly two seconds at 16 fps. Repeated draws do not increase the source rate.

## Startup experiment

The original loader waits for pilot.json and all 1,296,226 bytes of the first eight-frame WebP. A lossless 832 × 352 slice of frame 12 measured 158,754 bytes with Pillow method 6. Preload this slice and the measurements, then fetch the seven remaining rows and other atlases after the first draw. Keep the original first atlas for fallback. Expect faster first draw and less initial decode work. Measure whether the extra request delays the full loop. Mobile simulation at 1,638.4 kbit/s allows only 102,400 bytes in 500 ms even before latency. The complete slice alone needs about 775 ms at that rate. Faster profiles need measurement. [WebP encoding](https://developers.google.com/speed/webp/docs/cwebp) · [Image decode](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode)

## Motion investigation

A local Farnebäck estimate on the clean 544 × 352 references with three pyramid levels and a 15 px window gave median and p95 flow magnitudes of 0.58 and 3.10 px across adjacent pairs. The loop boundary reached 2.02 and 4.95 px with mean absolute channel difference 7.68. These estimates do not establish correspondence on the repaired metal. [OpenCV optical flow](https://docs.opencv.org/4.x/d4/dee/tutorial_optical_flow.html)

An additional experiment could test bidirectional consistency checks for each complete composite, deriving the detail from the same warped region. Test 32 fps with one midpoint per interval before trying 64 fps on a 60 Hz display. Label synthetic playback explicitly, hide scores between source frames and snap pause, seek and mode changes to exact originals. Compare held-out middle frames against their measured pixels and inspect screw positions, reflections, mask edges, split alignment and the wrap. Reject ghosting, invented features or unreliable motion. Preserve the original 16 fps path until validated. [Display scheduling](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)

## Verification and rollback

Compare decoded RGB for every row and browser canvas pixels for all five modes at split 0, 50 and 100. Verify F 012–043, exact scores, table, reduced motion, visibility, pause, keyboard, touch and missing-plate behavior with tools/check-field.py. Test failed slice requests separately. Measure cold navigation to first usable paint, time to full range, actual distinct frames, loop durations and median and p95 intervals across ten settled loops. Repeat across five profiles with matched cache, network, viewport and hardware. Revert the field HTML, script and generated slices together if fidelity, failure recovery or full-range latency regresses. Keep the original atlases.

## Implemented locally

The versioned field script now loads pilot-opening.webp with the score data, then pilot-rest.webp and the three other plates. The original first atlas handles either slice failing. The first range exposes frame 12 until the rest arrives. Run python tools/performance/pack-pilot.py after regenerating the source atlas. Pillow checked each tile byte for byte and OpenCV confirmed the stacked RGB pixels match all 832 × 2816 pixels. The two files total 1,258,748 bytes, saving 37,478 bytes on the normal path. Node syntax passed. See the [portfolio test results](README.md) for browser coverage. The original 16 fps path remains available when optional interpolation cannot load.

## Motion playback candidate

When all plates have decoded, the player can load a 213,376-byte grid of bidirectional displacements. The Direct donor uses its own motion near the repaired region. The display alternates source frames and estimated half-frames over the original two seconds. Only source frames show scores. Pause, seek and reduced motion retain original pixels. A missing or corrupt grid falls back to source cadence. Regenerate with `python tools/performance/pack-pilot-motion.py studies/field studies/field/pilot-motion.bin` and verify the reported checksum matches motion.js.

Over 30 held-out clean frames, mean absolute error against the middle original dropped from 4.666 with nearest sampling to 3.360 with the motion estimate. For Direct, crop error dropped from 3.078 to 2.097. The estimated blink and wrap are slightly softer than the source exposures. Judge the moving result separately and retain the untouched original for every measurement. Browser timing determines whether the playback target is met.

## Off-thread interpolation

The original synchronous calculation averaged 19.55 fps on one 20-second live mobile run. The revised renderer gives a module worker the decoded bitmaps and the verified motion field. Up to four half-frames can be in progress or ready. The cache key includes frame and repair method. The divider crops the current pair immediately. A missing job, disabled worker or unsupported platform uses the same integer sampling math locally. An unavailable motion field retains the 16 fps source. Idle workers terminate after 2.5 seconds. Keep the original scores tied to their exact source exposures.

The worker and synchronous paths matched all 480 comparisons across 32 frames, five views and three divider positions, including the detail crop. The test also checked uncached reverse jumps and idle cleanup. Run the [worker test](../../tools/performance/pilot-worker.mjs) with a Pages root URL. The initial frame can precede the rest of the plate. Check the time to a second submission and the lowest one-second frame count as well as the average.

## First loop experiment

On the previous Mobile release the first original was visible at 434 ms, the next draw came at 888 ms and the motion label appeared at 1,960 ms. The first two measured seconds submitted 11 and 13 frames. On Tablet the motion label appeared at 969 ms. Keep the first original and interactive inspection available immediately. Fetch the first continuation and prepare the motion field alongside it. Let the existing worker start as soon as it has a pair, feed it new slices as they arrive and refuse interpolation across an incomplete boundary. Avoid duplicate decoding or worker creation, preserve cancellation and the original fallback. Check first draw, time to motion, first two seconds and full playback. Compare the actual rendered frame, crop, labels and score in all modes, including a deliberately withheld atlas, motion corruption, unavailable workers, reduced motion and a failed opening image.

### Progressive playback checks

The continuation atlas and optional motion field now start with the page. The large atlases decode to image bitmaps, with native image decoding as a fallback. The worker receives each group of slices as it becomes available. The compute queue stays four pairs deep and will not use an unavailable neighbor, including a partially loaded loop seam. The 32 fps indicator waits for a ready first pair, or the synchronous fallback. The original 16 fps mode, exact scores, comparison divider and reduced-motion path remain available.

On local HTTP all five profiles produced 32 frames in each of six measured seconds. First draws ranged from 183 to 395 ms and second submissions from 343 to 462 ms. These are local checks. The delayed-atlas test observed all eight originals and seven intermediate poses without drawing the invalid eighth pair. The preview and worker tests matched all 720 source and 480 worker checks. A stalled worker, a disabled worker and reduced motion passed. Repeat with `pilot-progress.mjs`, `pilot-frames.mjs` and `pilot-worker.mjs` in tools/performance using a Pages root.

### Opening atlas requests

The intermediate build 12438e6 could request a late image a second time when the preloaded response was unavailable to the bitmap decoder. The second request saw a cached body, but this failed the single-request check. Build d858fd7 starts the remaining atlas fetches as soon as the module runs and decodes their responses directly. The opening plate still takes priority. On local HTTP across the five profiles, first draws took 184–314 ms and second submissions took 361–407 ms. All six sampled seconds on each profile had 32 submissions. The production test passed with a held image, a disabled worker, a stalled worker and reduced motion.

## Early image decode

[Build 1d1e10c](https://github.com/mcbradd/Bradd_VFX/commit/1d1e10cc2c6b9e2d462d25c85b9615036ca15db6) starts decoding the first exposure while the browser parses the document. After a successful decode it can fetch the next seven exposures even while the player module is still in transit. The player waits for the measured scores and the real plate before enabling inspection. Reduced motion skips the motion code and data. The four viewer stylesheets now travel with the document in their original order. The gallery packer reads the editable sheets, adjusts the studio font paths and checks the inline copy.

The full first atlas still recovers a missing opening or continuation. Without bitmap support the browser uses native images. If bitmap decoding rejects a downloaded blob, native image decoding reuses its bytes through a temporary URL. The loader revokes the URL after decoding and releases the startup promises after handoff. No plate, crop, score, timing or motion-field data changed.

### Alternating launches

Four pairs per profile on compressed local HTTP compared the previous field viewer with the new one. Each trial used fresh Chrome, alternating order, the matrix CPU and display profiles, 85 ms of simulated network latency and 102.4 Mbit/s downstream. Each time is a median. The last column counts launches with first draw under 500 ms and at least 24 submissions in each of two seconds starting 250 ms after the draw.

| Profile | First draw, ms | Second submission, ms | 24th submission, ms | Qualifying launches out of four |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 554 → 510 | 804 → 719 | 1,535 → 1,472 | 0 → 2 |
| Tablet | 552 → 495 | 799 → 667 | 1,511 → 1,375 | 1 → 2 |
| Laptop | 506 → 482 | 730 → 607 | 1,414 → 1,293 | 2 → 3 |
| Desktop | 492 → 290 | 623 → 506 | 1,302 → 1,232 | 3 → 3 |
| Workstation | 473 → 299 | 606 → 496 | 1,293 → 1,200 | 2 → 4 |

A separate Mobile trace showed about 190 ms in layout. Deferring the article below the viewer spread work across two passes without improving first draw. The released page keeps the article, fonts, original canvas sizes and browser-selected rendering path.

### Live follow-up

On the host connection the five-profile median first draw went from 574 to 444 ms. Median second submission went from 816 to 726 ms. Laptop and Workstation were slower on both measures. Only Tablet submitted a second frame in under 500 ms. These single launches on a shared connection include network variation. On Laptop the document's first byte took 94 ms on the previous build and 230 ms in this run.

| Profile | First draw, ms | Second submission, ms | Lowest 1 s, fps |
| --- | ---: | ---: | ---: |
| Mobile | 824 → 675 | 1,151 → 1,058 | 31 → 28 |
| Tablet | 590 → 444 | 966 → 498 | 28 → 31 |
| Laptop | 557 → 626 | 639 → 819 | 32 → 31 |
| Desktop | 574 → 260 | 816 → 580 | 31 → 31 |
| Workstation | 332 → 440 | 707 → 726 | 29 → 31 |

The independent Mobile Lighthouse simulation regressed from 2,684 to 7,973 ms for largest contentful paint. Both runs selected the introductory paragraph. First contentful paint improved from 1,034 to 978 ms. In the playback trial the opening image finished downloading at 592 ms, already past the deadline. The first visible canvas followed 83 ms later.

For local and live validation, run the pilot-frames, pilot-worker and pilot-progress scripts in tools/performance against the served site root. They covered 720 source and fallback cases, 480 worker comparisons, a withheld module, a held later atlas, blocked and stalled workers, reduced motion and rejected bitmap decoding. Seven fixed views matched between the previous and new local viewer, and between the new local viewer and production. To revert, restore studies/field/index.html, studies/field/pilot.js, tools/pack-gallery.py and the matching progress tests from the parent of 1d1e10c. Preserve later unrelated edits when reverting.

## Slower connections

The live Mobile bandwidth trial on [6f2408b](https://github.com/mcbradd/Bradd_VFX/commit/6f2408b4ed34147763744380655ad546994ebb5b) showed the opening after 4.47 seconds. Motion waited another 19 seconds for the first seven additional exposures. The later atlases competed for bandwidth even though they could not yet be used. This was a separate test with Chrome network throttling applied directly to playback.

[The revised loader](https://github.com/mcbradd/Bradd_VFX/commit/c8f0422a85e918ca9d9d0f95e8b868aa01ac816a) draws the opening original, completes the first eight exposures, then requests the remaining three atlases in parallel. Missing opening or continuation images can still recover through the full first atlas. No image, pose, crop, score or motion field changed. The first partial loop can repeat before the whole sequence arrives. The first submission alone cannot establish smooth motion.

| Profile | First draw, ms | Second submission, ms | Mean fps | Lowest 1 s, fps |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 4,465 → 2,266 | 23,786 → 8,145 | 1.40 → 21.55 | 0 → 0 |
| Tablet | 1,339 → 833 | 7,724 → 2,715 | 22.10 → 28.85 | 0 → 0 |
| Laptop | 508 → 679 | 4,029 → 1,795 | 26.75 → 30.35 | 0 → 5 |
| Desktop | 410 → 279 | 1,651 → 724 | 30.45 → 31.60 | 1 → 25 |
| Workstation | 403 → 601 | 661 → 854 | 32.00 → 32.00 | 32 → 32 |

Arrows show the two production runs in order. Each used a new browser, a 20-second window and the CPU, latency and bandwidth settings from the [protocol](README.md#test-setup). These ten trials are separate from the 135 host-network playback cases and from the simulated Lighthouse results. A zero means an entire measured second passed without a new submission. Only originally measured frames carry a score. A repeat of the same opening frame does not count as more content.

Run the standard playback runner with SHAPE=1 and the pilot filter. Clear SHAPE for the matrix. The pilot-progress test checks request order and the single request for each atlas. Roll back pilot.js and the two links in field/index.html together if the change prevents recovery or delays the full sequence.

### Throttled retest

These are separate 20-second live trials on c8f0422 and 1d1e10c, in that order. The playback browser applies the network settings directly. Keep these results separate from the host-network table.

| Profile | First draw, ms | Second submission, ms | Mean fps | Lowest 1 s, fps |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 2,266 → 2,222 | 8,145 → 8,083 | 21.55 → 21.25 | 0 → 0 |
| Tablet | 833 → 858 | 2,715 → 2,733 | 28.85 → 28.30 | 0 → 0 |
| Laptop | 679 → 982 | 1,795 → 1,864 | 30.35 → 30.75 | 5 → 13 |
| Desktop | 279 → 382 | 724 → 862 | 31.60 → 31.45 | 25 → 22 |
| Workstation | 601 → 884 | 854 → 951 | 32.00 → 31.90 | 32 → 30 |

The original opening WebP alone is 158,754 bytes. At 1,638.4 kbit/s it takes at least 775 ms to transfer even before latency, page bytes or decoding. The next seven exposures add 1,099,994 bytes. Together those two files need at least 6.15 seconds on that link. An earlier request alone cannot meet the Mobile deadline. A future packing change should test the first adjacent pair separately, measure both first and second submissions, and reject any change to the original pixels, inspection crop or scores. A short loop cannot establish sustained full-sequence delivery.
