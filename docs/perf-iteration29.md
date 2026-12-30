# Iteration 29 · World-space Ashfall

## Baseline change

The public scene switched to a600c93 during the third run of iteration 28. The first two launches transferred 24.42 MB each with the earlier artwork. The new renderer is a different workload. Discard the mixed Ashfall series for comparisons. Use three new public launches on the replacement and a separate GPU pass. The first Surveyor GPU record overlapped a local trial and was also repeated alone.

## Design and adversarial review

1. Submit the independent shader links before querying locations. Five factories previously requested locations immediately. Defer their lookups to the scene join, verify all program links there, including the delayed debris pass, and keep the existing first-use verification for a standalone consumer. The benefit comes from independent driver work. Hardware and driver schedules vary. [WebGL performance guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#compile_shaders_and_link_programs_in_parallel)
2. Number suit points at first reference, store sixteen byte planes and two planes of distances to the next unused vertex. Zero introduces a point. The maximum distance is 309. Maintain order and winding for 316,596 corners. Validate the decoded bytes and retain the original asset on failure. The file shrank from 1,191,242 to 462,169 bytes. Local decoder overhead includes a transient 2,385,192-byte payload plus a digest operation. Solid and wire GPU payloads stay unchanged. The old wire expansion still occurs on first Mesh use. A 12-second abort bounds a stalled packed request before fallback. Original bytes must remain available to old clients.
3. Use a short-lived module worker to generate the habitat and index the hatch independently. Compare every attribute word including signed zero. Preserve the original corner sequence, provoking vertex and a distinct vertex ID modulo three for each corner. The mesh shader takes the minimum of those three barycentric components. Only their permutation can change. Reject indices at or above 65,535 because of [WebGL 2 fixed-index primitive restart](https://registry.khronos.org/webgl/specs/latest/2.0/). Exclude the glass spray, where full vertex IDs also drive brightness and tetrahedron assembly. A five-second timeout, failed worker or unprofitable packing retains the expanded path. Revalidate the GL context before upload.
4. In the newer scene the suit is already indexed. Discard the 5.92 MB estimate from the earlier model. Full record comparison for the two remaining meshes verified 146,460 corners. Resident vertex and index buffers total 1,808,960 bytes, down from 2,942,304. This excludes worker scratch memory and driver allocations. Earlier alternatives on the retired scene would have added 1.31 MB of precomputed geometry or 529 KB of remapping data. The current worker generates both index streams locally.

## Measurements

Alternate arms in fresh Chrome profiles on localhost. Use the actual 1920 × 1080 gallery canvas including the first draw and two following animation callbacks. Each row below summarizes six cold starts per arm. Use only within-block changes.

| Trial | Reference ready ms | Trial ready ms | Reference tasks ms | Trial tasks ms |
|---|---:|---:|---:|---:|
| Inline indexing | 1,692 | 1,734 | 1,646 | 1,686 |
| Worker indexing | 1,692 | 1,683 | 1,646 | 1,642 |
| Deferred uniform queries | 1,740 | 1,236 | 1,693 | 1,188 |
| Skin transport alone | 1,740 | 1,719 | 1,693 | 1,680 |

Both indexing paths matched all 1,226 sampled poses and restored frames. Reject the inline route because of its main-thread cost. The worker alone has no established startup advantage. Its value is in geometry storage. The joint trial also tests older browser fallback by denying worker creation and altering one byte in a valid compressed suit. The independent uncompressed-in-memory geometry and original compressed suit must still render correctly.

## Integrated gate

The initial six launches per arm measured 1,719 to 1,107 ms. The stale-program guard was added during that block. A separate final four launches per arm measured 979 to 652 ms to ready, 996 to 661 ms to the second callback and 951 to 634 ms of startup tasks. In two pairs at 65 ms latency and 5 MB/s, readiness moved from 1,185 to 913 ms. The host ran faster during the final block. Compare arms only within a block. The steady-state GPU budget is a separate measurement.

Fifteen decoder tests include changed bytes in a valid gzip stream, fallback, stale contexts and full wire expansion. The combined version matched the reference and repeat across 1,226 full-size poses including every film frame in final and wire modes, low-angle inspection, effect controls and the impact. Another 112 poses passed with a coarse pointer. Restored contexts matched. In a browser with a blocked worker and corrupted packet the unmodified fallback also matched. The homepage test now waits up to one second for the dialog close event to pause both preview videos. Normal and reduced motion passed. These checks sample a continuous orbit and cannot guarantee every driver.

The [rebuild notes](ashfall-build.md#indexed-suit-transport) cover cache revisions and packet checks.

## Public verification of a5af49a and the following Ashfall change

GitHub Pages returned all 13 changed files byte for byte. The homepage handed off to the interactive Redline URL in both motion modes. Ashfall changed during the third launch. Its row uses a separate retest of the new renderer. Three fresh 1920 × 1080 Chrome launches per page reached live rendering. The table combines a separate desktop Lighthouse run, medians from those launches and a separate 19.5-second GPU sample. Transfer includes the four seconds following the live marker. GPU timing starts at the first instrumented draw within an animation callback and excludes earlier work.

| Page | Lighthouse | LCP ms | Blocking ms | Live ms | Startup tasks ms | Transfer MB | Heap MB | GPU median / p95 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | 97 | 529 | 154 | 4227 | 582 | 2.46 | 7.04 | 4.70 / 7.96 |
| Redline | 99 | 483 | 113 | 3847 | 546 | 2.95 | 6.48 | 3.28 / 6.49 |
| Tide Pools | 87 | 558 | 296 | 1962 | 946 | 10.95 | 19.24 | 3.10 / 4.71 |
| Pressure | 76 | 646 | 580 | 5274 | 2101 | 9.81 | 24.05 | 5.29 / 7.66 |
| Ashfall | 60 | 1870 | 1326 | 1770 | 1515 | 4.09 | 14.90 | 2.25 / 4.94 |
| Surveyor | 60 | 2124 | 1140 | 2070 | 1637 | 4.29 | 17.63 | 4.93 / 6.95 |

The paired local measurements isolate the shader changes. The live figures include network, page scheduling and variable machine load. Pressure's Lighthouse blocking time increased from 277 to 580 ms in the two single runs. Its full transfer should be measured after handoff, since Lighthouse finished before all assets arrived. Before that renderer change, Ashfall LCP moved from 8,817 to 836 ms without a change to its rendering code. No causal improvement can be inferred from those paint readings. All six pages remain above at least one resource or time limit.
