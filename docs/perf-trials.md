# Pressure and Redline performance trials

Iterations 24 and 25 used the renderer at b17851a. Both kept the existing live scene code. The 90% goals remain open.

## Iteration 24 · Pressure

The initial profile implicated the volume shaders. The experiment kept the number and order of jet evaluations and supplied the bound of two as a uniform to discourage double specialization. A separate variant grouped Gaussian inputs into two vectors. Record all shaders at startup and after seeks to 2.40, 14.10, 14.60 and 2.40 seconds. Reject a shifted compile, changed scene output or first-use stall. Use a repeated baseline and two 398-sample 1080p comparisons. Alternate original, vector, jet and reverse to check order.

All six traces recorded 46 links with no additional link on seek. Instrumented readiness for the original was 8.654 and 9.324 s. The vector version took 8.245 and 9.085 s. Its longest native pixel spans were 7.139 and 6.861 s against 7.059 and 7.165 s in the controls. The jet version reached the marker in 6.930 and 7.582 s. Its longest spans were 5.941 and 5.998 s. These diagnostics include instrumentation and cannot replace public launch probes.

The normal jet variant comparison found 13,659 changed pixels across 398 samples while the untouched controls were identical. At sample 180 the peak reached two channel levels, failing the gate. Capture found 13,954 changed pixels versus 445 in the repeat, both peaking at one level. The browser received the loop source only in the candidate iframe. Keep both trials out of production. A follow-up should identify which calculation moves before changing compiler controls.

## Iteration 24 · Redline

Merging vapor and mist preserved all 25 startup samples in the screening test. It created a 3.763 s native vertex compile in one trial, versus 1.937 s for the longest prior vertex compile in the reference diagnostic. The live marker reached 4.600 s versus 4.001 s. The projected link-count benefit does not justify adopting the merged path. Test skipping inactive tire emitters independently of any shader change.

## Iteration 25 · Pressure compiler isolation

The earliest change in the previous jet test occurs during steam. Test three separate explanations for the large observed timing change. First, check whether removing unused helpers can reduce native compiler work. Second, vary the declaration separately from the active jet logic. Third, replace one or both fixed rupture loop bounds with exact uniforms. Require a repeatable startup win before considering a fidelity trial. Keep the original volume sampling, lights and arithmetic.

[ANGLE's translator](https://github.com/google/angle/blob/main/src/compiler/translator/Compiler.cpp) already runs pruneUnusedFunctions. A shorter GLSL input alone is weak evidence of lower native cost. Record the SHA-256 prefix and duration of the long [D3D compiler](https://github.com/google/angle/blob/main/src/libANGLE/renderer/d3d/HLSLCompiler.cpp) inputs. Compare in both orders. Chrome on another platform may use a different backend.

| Condition | Rupture hash prefix | Long compile, ms | Instrumented readiness, ms |
|---|---|---|---|
| Pruning control | 6454f1652 | 5670, 6065 | 6651, 7059 |
| Exclude three helpers | 07db562b4 | 5883, 6239 | 6939, 7321 |
| Exclude jet only | 0a98ff29d | 6204, 6198 | 7289, 7175 |
| Loop control | 6454f1652 | 6143, 5644 | 7133, 6696 |
| Previous jet edit in rupture only | ce018cd26 | 5864, 6007 | 6846, 7025 |
| Declaration alone | ce018cd26 | 5815, 5644 | 6822, 6663 |
| Two light steps | dfdf12d59 | 5853, 5905 | 6830, 6913 |
| 76 march steps | 97fcd7746 | 6763, 5649 | 7849, 6699 |
| Both bounds | 9c9001071 | 5837, 5854 | 6865, 6801 |

None of the shorter source variants reduced both native spans. In the second group the release-only change reproduced the earlier hash while leaving the steam hash alone. Its average readiness was 6.936 s against 6.915 s for the control. Adding a declaration produced the same native rupture hash and matched the fastest control compile to the nearest millisecond in the reverse run. A fixed input also varied by over a second between march trials. These small samples do not establish a compiler speedup. Keep the shipped shader and preserve immediate access to the full shot.

All 18 traces reported 46 linked programs. The original seek diagnostic observed a framebuffer draw after each request. This alone cannot prove that the requested time was rendered, or exclude a delayed native compile. For future candidates, verify time and age uniforms on the bound program and extend tracing through the final seek. This screening test provides no new pixel equivalence claim for Pressure.

## Iteration 25 · Redline draw ranges

Preserve shader text, instance IDs, all drawable geometry, lens samples, light accumulation and output resolution. Reduce only the trailing count of [instanced draws](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/drawArraysInstanced). Remove tire vapor after the latest possible surviving emission, cap rubber strips after their first fully faded closing row, and omit the initial spray draw before the first legal birth. Skip mist on the directed density diagnostic where all its emitters exit. Keep an unmodified control, repeat it, then run the trial and force context loss and restoration. Compare 1920 × 1080 RGBA hashes separately from GPU timer measurements. Reject a changed image, a failed recovery, or an overall cost increase.

Review found a rounding case at 14.09999999 s where JS and the shader can select adjacent spline segments. The original proof underestimated heat but the draw retained the affected row. Expand the bound to include the preceding segment and test displaced clock samples. At 14.8999999 s an excluded row can still sample that segment. Its bounded strength stays below 0.00191 against the existing 0.002 cutoff. No new opacity threshold was introduced.

The expanded offline check covered 497,969 lane tests at 47,098 times. Actual submitted vertices over the 360 directed poses include the shutter samples requested by the scene. These counts are a subset of the full renderer.

| Draw group | Control | Trial | Reduction |
|---|---:|---:|---:|
| Tire vapor | 2,903,040 | 2,817,744 | 85,296 |
| Rubber | 832,920 | 654,952 | 177,968 |
| Spray | 13,731,200 | 13,619,200 | 112,000 |

Measure elapsed GPU time with disjoint checks in separate sessions without pixel readbacks. Each run includes 360 directed poses, 21 boundary samples, 48 diagnostic poses and 240 camera poses. Reverse both the order of the poses and the order of launches.

| Order | Control total ms | Repeat total ms | Trial total ms | Control median ms | Repeat median ms | Trial median ms |
|---|---:|---:|---:|---:|---:|---:|
| Forward | 4,500 | 3,584 | 4,460 | 4.579 | 3.953 | 4.543 |
| Reverse | 4,341 | 4,494 | 3,366 | 4.414 | 4.460 | 4.077 |

The largest savings did not repeat across orders. The forward trial median was inside the range of its two controls. At gzip level 6 the two edited renderer modules together cost 450 additional bytes. The change also introduces a second copy of several emission rules in JavaScript. Keep this combined variant out of production. The next isolated test can cap the rubber strip at 149 rows without duplicating the vapor simulation. Its closing row is past 6.1 seconds even at the earliest phase, and the original alpha blend and depth mask make later rows inert.

The 669 startup poses and 97 separate upgraded poses each matched the original RGBA hashes at 1920 × 1080. Repeating the control and restoring the WebGL context in the candidate produced the same hashes. The submitted shaders also matched. These are sampled checks, and the timing results above cover startup only.

## What the current transfer budgets require

For each route, order requests by transferred bytes in its most recent complete live Lighthouse report. As a thought experiment, give each of the largest requests zero cost until the rest fit the budget. The final column counts the minimum number of existing requests that would have to change if all remaining request costs stayed fixed. It is an optimistic bound on these captures. Real replacements need bytes too. The audit window includes variable amounts of preview playback.

| Route | Budget in bytes | Measured bytes | Largest request | Bytes left if largest were free | Minimum changed requests |
|---|---:|---:|---|---:|---:|
| Homepage | 468,526 | 2,480,553 | Car mesh | 1,812,359 | 7 |
| Redline | 124,375 | 1,053,667 | Car mesh | 385,501 | 6 |
| Tide Pools | 2,116,143 | 10,964,962 | Reef fields | 9,125,465 | 13 |
| Pressure | 1,801,618 | 10,718,580 | Foundry lighting | 9,582,432 | 21 |
| Ashfall | 245,413 | 2,037,616 | Suit block 1 | 1,459,271 | 5 |
| Surveyor | 476,180 | 4,300,793 | Preview video | 2,948,620 | 6 |

The captures come from iteration 20 and the Tide Pools retest in iteration 23. These sums use individual network request records. The original targets use the initial Lighthouse total, rounded down to whole bytes. A future design must address several sources of cost together. For example, on Redline even a free mesh leaves over three times the target. On Pressure, preserve the original lighting, flow and material values while testing shared decoding costs against the independent files. Measure the whole interaction and track total loop delivery separately so a later fetch cannot count as elimination.
