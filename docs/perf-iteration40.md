# Iteration 40 · Ashfall arm geometry

## Live starting point

The desktop Lighthouse score, median of three cold 1080p Chrome launches and separate GPU measurements are compared with the original audit. Negative changes mean lower costs. The current Ashfall artwork differs from the original baseline. All 18 launches reached the live canvas without page errors.

### Public measurements on 4a55429

Page|Score|Live ms|Change|MB|Change|Startup tasks ms|Change|GPU ms|Change
---|---|---|---|---|---|---|---|---|---
Homepage|100|2,900|-40.8%|2.26|-51.6%|259|-3.4%|5.88|+22.9%
Redline|100|3,512|-3.7%|2.95|-6.0%|429|+44.2%|4.43|+2.5%
Tide Pools|99|1,724|-28.1%|9.27|-53.6%|479|-11.9%|3.84|+15.7%
Pressure|89|3,876|-26.8%|9.11|-49.4%|787|-20.0%|5.67|+26.0%
Ashfall|90|1,168|-37.5%|17.40|+619.7%|639|+23.0%|4.63|+4.0%
Surveyor|83|1,417|-36.0%|4.23|-11.1%|678|-54.4%|3.44|-27.3%

No route reached all the budgets. Redline's cold median rose from 2.74 s to 3.51 s. Alternating just the prior and current postprocessing code on the same local build gave 2.84 and 2.78 s with overlapping ranges. This does not explain the live variation.

## Research and implementation

The current astronaut repeats 338 parts on each arm. Test for exact geometric redundancy while leaving rigging, UVs, animation, maps and wire data independent. The [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#meshes) describes tangent handedness and winding under reflection. That convention alone cannot establish equality of this particular authored mesh. The packer compares every affected word and triangle with its actual counterpart.

Use the S40A format only if 46,703 right-side vertices and 176,436 indices follow the matched left span in the current model, or the same invariants hold on a new model. Store positions, normals, tangents and indices through the end of the left arm. Preserve all skin and UV streams in source order. Restore the missing suffix into the full allocations with unsigned word copies, sign-bit operations and reversed triangles with adjusted indices. Preserve positive zero on reflected normal and tangent X when required by the source. Verify the JS layout and compressed payload before rendering. Failed symmetry proofs retain the S37A representation. Invalid downloads use the existing GLB fallback.

### Adversarial review

The first encoder compared dictionary size to the full vertex count after truncating positions. It emitted distances for an all-unique prefix that the decoder would skip, or failed when a backward reference exceeded 65,535. Compare against the actual stream length. Check both sides of the distance boundary, signed zeros, subnormals, malformed pairing metadata, independent skin weights and UVs. The helmet still requires its own part data. Run these commands from the Pages checkout.

```
python -B tools/ashfall/check-mirror.py
python -B tools/ashfall/pack-operator.py --check
node tools/ashfall/check-skin.mjs
node tools/ashfall/check-wire.mjs
node tools/ashfall/check-skin-gl.mjs http://127.0.0.1:12074/Bradd_VFX/
```

The last check requires a locally served copy at the URL supplied. It captured all 741,924 corners in caster, solid and wire. At 1080p the 361 film frames, 240 orbit poses and 15 diagnostic frames matched release 4a55429. All 75 studio poses matched for the candidate, missing file, truncated packet and a valid gzip with a modified byte at decoded offset 1,000,000. The fallback cases requested the original GLB. Context recovery passed. These samples complement the exact decoded buffers. They do not cover every continuous camera position.

### Local results

* Geometry fell from 4,430,426 to 4,136,388 bytes compressed and from 11,968,766 to 9,618,492 bytes inflated. Geometry and texture uploads are unchanged.
* Four local launches per arm gave median 847.2 to 833.5 ms, with main task time through two more animation callbacks of 818.8 to 806.6 ms. At 65 ms latency and 5 MB/s, six launches per arm went from 3799.7 to 3729.3 ms. Main tasks were 730.0 and 734.5 ms. The transfer saving alone corresponds to 58.8 ms at that rate.
* First Mesh submission in the frame sweep measured 28.9 and 28.6 ms. Per-pose GPU time ratios in alternating comparisons were 1.002, 1.002 and 1.004 at desktop, intermediate and portrait sizes. Reversing the test gave reference over trial ratios of 1.049, 1.059 and 1.043. No steady-state speedup is claimed.

## Rejected experiments

**Redline and homepage.** Specialized motion projections skipped 3,752 full pose evaluations, saved about 290 KB in temporary arrays and reproduced 57,616 contact words, 10,808 pose samples plus 615 startup and 615 settled frames. Eight cold contact-table builds per arm fell from 8.55 to 2.90 ms. Four actual cold gallery launches per arm gave 2670 to 2709 ms and tasks 652 to 658 ms. The isolated 5.65 ms gain could not establish a startup or total CPU improvement. Keep the shared pose implementation.

**Pressure and Surveyor.** On the public network the last required leaf module finished after the other scripts. In two local pairs per scene at 65 ms and 5 MB/s the leaf dependencies always finished before Three.js. Earlier imports advanced the leaf responses by 88 and 103 ms respectively, with zero exclusive delay left to eliminate in either control. Pressure handoff worsened 58 ms and playback started 112 ms later. Surveyor handoff improved 55 ms but the second preview frame was 56 ms later. Reject both changes. The local HTTP/1.1 harness cannot establish the same ordering as the public origin.
