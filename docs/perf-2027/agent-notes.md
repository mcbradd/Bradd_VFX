# Performance audit handoff

**January 1, 2027 · Bradd VFX · Targets missed.** The [rolling report](https://mcbradd.github.io/Bradd_VFX/docs/perf-2027/) covers 23 scenes, 27 routes and five emulated profiles. Only Borrowing Time on Tablet, Desktop and Workstation reached a visible draw in under 500 ms and at least 24 draws in every measured second. No scene passed on all five profiles. The highest 20-second average was 56.80 fps.

[Evidence and scene specifications](README.md) · [135 recorded cases](measurements.csv) · [Shared rendering plan](shared.md) · [Later Ashfall work](ashfall.md#hatch-shaders-and-camera-motion)

## What the measurements support

| Question | Observation | Implication |
| --- | --- | --- |
| Did startup improve? | The median fell from 2,407 to 1,711 ms. 96 of 135 starts improved and 39 regressed. | The observed change was 28.9%. The site-wide gain fell short of the requested orders of magnitude. |
| Does a fast paint mean the scene is ready? | 58 Lighthouse LCP values were under 500 ms. Three of the 135 paired playback runs reached a usable draw that quickly. | A poster, heading or loading video can satisfy a paint metric. Keep both clocks. |
| Does average fps protect the worst second? | 129 cases averaged at least 24 fps. 123 reached 24 every second. Redline Mobile averaged 37 but opened with two draws. | Inspect all 20 windows and the longest gap. A healthy mean can hide a stall. |
| Did these runs qualify five hardware classes? | Chrome ran on one Windows RTX 4090 with five viewport, scale, input and CPU profiles. | Physical mobile GPUs, integrated graphics, thermals, and final display timing remain unverified. |
| Does the matrix describe the latest code? | Its 135 rows span eight published revisions. The latest measured batch was c13b25b. The report snapshot was a180a17. | Later Orrery lighting and controls, Ashfall drifts and [0b27c95](https://github.com/mcbradd/Bradd_VFX/commit/0b27c957d8d2f3acbb7e1f7befbd948179dc25c2) came afterward. Keep those comparisons separate. |

The matrix counts a visible submission below 500 ms, strictly, and at least 24 submissions in each one-second window for 20 seconds starting 250 ms after first visibility. It uses the host connection. Lighthouse 13.9.1 used separate fresh navigations and simulated networks. A submission can miss display. The original baseline sampled six seconds, so compare the first six seconds on each side for changes in cadence. The every-second count on that common window rose from 111 to 125. The full 20-second count of 123 answers a different question.

## Where to look first

These are the results stored in the rolling CSV. Directed and free views count separately where available. The final column names the slowest recorded opening across the views. Follow each name for the implementation, prior trials and remaining constraints.

| Scene | Cases | Median first draw | Under 500 ms | Every second ≥24 | Slowest opening |
| --- | ---: | ---: | ---: | ---: | --- |
| [Ashfall](ashfall.md) | 10 | 18,009 ms | 0 | 3 | Tablet free, 24,823 ms |
| [Redline](redline.md) | 10 | 5,308 ms | 0 | 8 | Mobile directed, 7,022 ms |
| [Pressure](smoke.md) | 5 | 4,138 ms | 0 | 5 | Tablet, 4,829 ms |
| [Forest Delivery](forest-delivery.md) | 5 | 3,468 ms | 0 | 5 | Mobile, 4,775 ms |
| [Salt Circuit](salt-circuit.md) | 5 | 2,778 ms | 0 | 5 | Mobile, 5,054 ms |
| [Long Grass](meadow.md) | 5 | 2,695 ms | 0 | 5 | Mobile, 3,530 ms |
| [Undertow](undertow.md) | 10 | 2,616 ms | 0 | 7 | Mobile directed, 4,404 ms |
| [Flash Point](fire.md) | 5 | 2,191 ms | 0 | 5 | Mobile, 3,557 ms |
| [Tide Pools](water.md) | 5 | 1,929 ms | 0 | 5 | Mobile, 3,662 ms |
| [Surveyor](walker.md) | 5 | 1,893 ms | 0 | 5 | Workstation, 2,552 ms |
| [Contour](contour.md) | 5 | 1,630 ms | 0 | 5 | Mobile, 2,225 ms |
| [Mantle](silk.md) | 5 | 1,554 ms | 0 | 5 | Mobile, 1,878 ms |
| [Deadbeat](clock.md) | 5 | 1,502 ms | 0 | 5 | Tablet, 1,670 ms |
| [Monolith](monolith.md) | 5 | 1,495 ms | 0 | 5 | Laptop, 2,143 ms |
| [Spool Up](engine.md) | 5 | 1,467 ms | 0 | 5 | Tablet, 2,057 ms |
| [Orrery](orrery.md) | 10 | 1,405 ms | 0 | 10 | Laptop free, 1,999 ms |
| [Breakdown](arc.md) | 5 | 1,343 ms | 0 | 5 | Mobile, 1,711 ms |
| [Last Orders](last-orders.md) | 5 | 1,296 ms | 0 | 5 | Mobile, 1,788 ms |
| [Bloom](bloom.md) | 5 | 1,179 ms | 0 | 5 | Workstation, 1,209 ms |
| [Eclipse](eclipse.md) | 5 | 1,012 ms | 0 | 5 | Tablet, 1,142 ms |
| [Flux](flux.md) | 5 | 1,004 ms | 0 | 5 | Mobile, 1,097 ms |
| [Still Water](still-water.md) | 5 | 971 ms | 0 | 5 | Mobile, 1,185 ms |
| [Borrowing Time](pilot.md) | 5 | 444 ms | 3 | 5 | Mobile, 675 ms |

The twelve misses on the sustained floor were Ashfall (seven), Undertow (three) and Redline (two). Six cases passed on the mean and missed on the floor. Keep the original poor sample even if a repeat passes. Redline Mobile later reached 53 in its lowest second. That variation merits a repeatable trace before changing art quality.

## Decisions worth keeping

- **Measure the transfer constraint first.** At 1,638.4 kbit/s, 500 ms buys at most 102,400 bytes before round trips or any CPU work. The compact Three.js pair still weighs 224,769 gzip bytes, about 1.10 seconds of transfer by itself at that rate. This bound applies to routes that need both modules on that cold link. It does not explain every delay on the unshaped host.
- **Find the latest required work.** In [Ashfall](ashfall.md#hatch-shaders-and-camera-motion), the original Desktop trace showed hatch readiness at 4,967 ms and terrain readiness at 3,750 ms. They overlapped. Splitting glass from metal let the compiler remove unreachable branches. Further splits added work without a clear win. On the integrated artwork, [15 alternating pairs](ashfall-drift-starts.csv) gave 5,458 → 4,452 ms to first draw. Keep the earlier [50 pairs](ashfall-starts.csv) separate.
- **Check the cost at the next cut.** Preparing just one Last Orders cut moved a 940 ms stall to the first transition. Reusing hull data and geometry preserved the original cut timing. The Still Water and Last Orders comparison matched 806 of 806 images. See [the film repeats](film-repeats.csv).
- **Test hidden work and handoff.** The [lab comparison](shared.md#alternating-lab-launches) isolated overlapping preview and canvas animation. Deadbeat on Tablet still regressed in six of six pairs. A faster loop does not establish a faster entry.
- **Keep local gains local.** [Salt Circuit](salt-circuit.md) improved a terrain lookup by roughly 54×. Its Mobile scene start still took 5,054 ms. Report the timed function, whole route, device profile and test conditions together.
- **Protect source timing.** A live camera can move while the same authored pose is held. Ashfall evaluates the original lens path between 24 Hz exposures when capacity permits. Borrowing Time uses labeled motion estimates between 16 originals per second. Report source exposures separately from submissions and inspect the loop seam.

## Errors to avoid on the next run

| What went wrong | Check that catches it |
| --- | --- |
| The initial diagnosis attributed a serialized wait to the wrong draw. | Record program readiness, first use, upload and presentation timestamps separately. A blocking call can wait for earlier work. Remove diagnostic queries for the timing run. |
| The mobile probe stopped after 361 draws. Once the camera moved between ticks, this covered only part of the source loop. | [Track source progress modulo 361](../../tools/ashfall/mobile.py), then check distinct frames in exactly one cycle. Keep the ≥330 exposure threshold, point budget, pause and seek checks. |
| Recovery assumed exactly three warmups. Splitting the hatch required a fourth. | [Verify each program](../../tools/performance/ashfall-recovery.mjs) for air, fittings, casing and pane, reject repeats or visible warmups, and check rebuilding after a lost context. |
| A new breakdown module broke the request comparison. Ground and habitat also used stale worker keys. | [Validate the exact launcher URL once](../../studies/tests/gallery-input.cjs), then compare the remaining requests to preload hints. Check the worker graph against the main thread. An equal filename with a different version is a different cache entry. |
| A first-cut speedup and a one-code-value shader difference looked small in isolation. | Compare the entire loop, including transitions and diagnostic passes. Repeat the unchanged control. Revert deterministic image changes. Record nondeterminism separately. |
| Another branch changed the artwork during timing. | Pin both commits. If the measured scene changes, preserve the first cohort, merge the art in isolation and start a separate cohort. Keep the estimates separate. |

## Reproduction and release

1. Use the Pages repository on main. Check the remote, worktrees, current Pages build and local modifications first. An older source checkout targets a different site. Preserve concurrent work in a detached worktree and fast-forward only. Compare shared gallery entry points and versioned imports before regenerating the inline copy.
2. Use the [suite commands](README.md#reproduction). Record the exact deployed SHA before and after each batch. Save raw output outside the published checkout. Use a fresh Chrome process per case, run paired trials sequentially with alternating order, and log the renderer, URL, module versions, sizes, errors, network, timestamps and frame windows. Match starting and ending buffers. Keep timing separate from readback and profiling.
3. Compare repeat controls at matching source ticks, fixed resolution and camera. Exercise manual impacts, seeks, alternate views, low angles, reduced motion, audio, touch, worker failure, serial compilation and context restoration. Discard changes that win by removing correct work. An unresolved timeout remains a failed check for that build.
4. Rebuild the CSV and HTML from the paired records. Check all 27 routes, five profile keys per route, both revision fields and module lists. Run [check-targets.py](../../tools/performance/check-targets.py). Exit 0 means the targets pass, 1 means valid evidence misses at least one target, and 2 means invalid evidence. This matrix exits **1**.
5. Run both pack checks, publish through the Pages main branch and verify deployed bytes. Exercise the Redline homepage preview and direct interactive route, the changed shots and [the report UI](../../tools/performance/check-report.mjs). Record the measured code SHA separately from any documentation-only SHA. Do not relabel older samples when documentation changes.

This closes the audit with the measured misses intact. The final production verification covered file integrity and playback behavior. The 135-case matrix remains the earlier measurement.
