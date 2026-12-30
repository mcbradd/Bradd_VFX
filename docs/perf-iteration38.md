# Iteration 38 · Isolated shader trials after 3fea5a8

## Pressure

The question was whether one bounded loop with uniform thresholds could avoid compiler expansion in the release composite. This trial preserved all 168 binary32 threshold values and all scalar consumers. Steam and the original fallback shader did not change. See [the earlier compiler experiments](perf-trials.md).

In four fresh launches, control / candidate / candidate / control, traced time to ready was 3,662 / 3,606 / 3,536 / 3,686 ms. The time covered by compiler work was 3,095 / 3,018 / 2,972 / 3,102 ms. The longest interval moved from composite to steam. The small improvement fails the fidelity requirement.

Two reference sweeps at 494 transition samples agreed on every color, depth and alpha hash. The trial differed on 381 color hashes and 381 depth hashes. Alpha differed at three samples, at ages 0.33999, 0.34 and 0.56354. These are counts of buffer comparisons, not counts of changed pixels. The endpoint check alone cannot establish equivalent rendering. Retain the original literal ramp calculations. The nonzero exit in sweep.log records this rejection.

## Redline and homepage

Change only the street program's traffic loop bound from a literal three to an integer uniform set to three. Keep all three vehicles and their material, visibility and accumulation logic. See [the earlier split experiment](perf-iteration28.md). Two-order native traces used fresh Chrome processes at 1920 × 1080. Times are milliseconds.

| Route and order | Ready reference | Ready trial | Compiler union reference | Compiler union trial |
| --- | ---: | ---: | ---: | ---: |
| Redline reference first | 2933 | 2823 | 2403 | 2306 |
| Redline trial first | 2761 | 2690 | 2240 | 2206 |
| Home reference first | 2848 | 2831 | 2268 | 2222 |
| Home trial first | 3160 | 2871 | 2482 | 2261 |

Redline improved by about 3.2% when comparing the two medians. The two homepage pair differences varied from 17 to 289 ms. Two pairs are too few to claim a reliable improvement. The street program still ended last. The first 615 startup frame matches were exact.

## Transfer review

The offline Pressure JPEG trial needs browser testing because progressive scans increased both local and constrained startup in the separate Ashfall study. Surveyor and Pressure residual gzip changes are small relative to their budgets. The new interactive request calculator uses the six fresh Lighthouse reports, with the same accounting window for both endpoints.

## Redline playback decision

All 615 samples matched again with the trial first and with the reference first. With reference first the median paired trial/reference GPU interval was 1.067. With trial first the median paired reference/trial interval was 1.231. In each order the second arm was slower, so the data cannot establish a GPU improvement or a stable regression. The gallery startup difference also fell below the predeclared 5% screen. Do not publish this trial. The trial left 3fea5a8 unchanged.
