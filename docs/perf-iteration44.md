# Iteration 44 | Transparent Ashfall samples

## Baseline

Public measurements on 0fa6709 against the original baseline. Negative changes are reductions. Ashfall artwork changed independently during previous iterations. The resource columns measure transfer, main thread startup task time and GPU time per measured frame. None of the pages meets the joint 90% goal.

Page|Score|Live ms|Change|MB|Change|Startup tasks ms|Change|GPU ms|Change
---|---|---|---|---|---|---|---|---|---
Homepage|100|3,049|-37.7%|2.26|-51.6%|287|+7.1%|5.87|+22.6%
Redline|100|2,732|-25.1%|2.70|-14.0%|281|-5.6%|4.04|-6.7%
Tide Pools|97|1,424|-40.7%|8.79|-56.0%|460|-15.4%|4.30|+29.6%
Pressure|81|4,050|-23.5%|9.41|-47.7%|914|-7.1%|5.40|+20.0%
Ashfall|71|1,368|-26.8%|16.12|+566.5%|927|+78.4%|6.18|+38.7%
Surveyor|73|1,397|-36.9%|4.23|-11.1%|714|-52.0%|4.33|-8.4%

## Profile and rejected geometry experiment

Use [WebGL timer queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) at 1920 by 1080. Reject disjoint or failed samples. Separate per-draw attribution and whole-stage measurements. Stage timers run detached from playback and exclude page work. Never compare them directly with the public RAF interval. Measure 361 directed frames, 96 orbital poses and 24 diagnostic draws separately.

The revised camera warranted new bounds. Grouping the ridge into 16 sectors, testing enclosing boxes against the clip planes and dropping entire invisible groups removed an average 61,305 of 118,784 ridge triangles on the directed path. A separate reorder-only control addressed depth ties. Independent review caught an obsolete opening camera track and a draw counter that could misclassify the cone. Rechecked actual stage coordinates and used the layer uniform. All 791 final images matched both controls at 1920 by 1080, 1919 by 1079, portrait and reverse execution order. The four matched whole-stage GPU ratios were 0.9992, 1.0004, 1.0000 and 1.0245. Reject. The ridge draw itself cost only about 0.11 ms. Four plume draws averaged a combined 1.59 ms, making them a better candidate.

## Implementation specification and independent challenge

Keep all geometry, lighting, camera transforms, integrated distances, jitter, field textures, animation and sampling counts unchanged. Use the zero endpoints of [smoothstep](https://raw.githubusercontent.com/KhronosGroup/OpenGL-Refpages/main/es3.0/smoothstep.xml) and the current [blend factors](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/blendFunc). A transparent premultiplied contribution adds zero and multiplies the destination by one. Plumes have depth writes disabled.

1. Suppress only the fourth, summit draw up through frame 122. Its release weight stays zero through 123. Keep 123 for margin and retain all existing state restoration.
2. Skip samples above 7.46 m where the gas cap has already reached zero at 7.45 m. The summit independently reaches zero at 3.3 m. Use 3.31 m as its guard.
3. After both wind adjustments, test the summit radius before warp. Each normalized field component can offset the lateral position by at most 0.18 m. Thus the total offset is at most 0.255 m. A radius exceeding 2.58 m remains beyond the 2.3 m zero contour even after warp. Keep both earlier radius checks.
4. For the other vents continue on exact zero opacity, before shadow lookup and lighting. Never use an epsilon threshold. Retain the original transmittance stop, coarse 24 and fine 42 steps and all visible arithmetic.

Review challenged shader compilation, nonuniform texture access, manual taps, summit identification and blend or depth state. The volume has a single linearly filtered level. Test both pointer profiles and sample before foreground occlusion as well as after compositing. If height functions, sampler, warp, vent coordinates, blend state or attenuation change, rederive the limits. Revert the plume module and all seven referencing files together for any reproducible image change.

## Trial matrix

All six variants matched an unchanged repeat and the reference in 141 screening poses. Median per-pose candidate divided by reference GPU times follow. Lower is better.

Variant|Directed|Before release|Later|Orbit
---|---:|---:|---:|---:
Summit draw only|0.9913|0.8400|0.9996|1.0308
Draw and bounds|0.8598|0.8566|0.8612|1.0367
Draw, bounds and zero gas opacity|0.8360|0.8318|0.8374|1.0221
Also skip zero summit shape|0.8355|0.8370|0.8345|1.0265
Draw and zero gas opacity|0.9668|0.8304|0.9768|1.0253
Draw and summit bounds only|0.8749|0.8477|0.8831|1.0300
Unchanged repeat|0.9969|0.9880|1.0005|1.0296

Choose the third version. The extra summit branch gave no material advantage. Orbit results remain inside the unchanged variation. Separate 84-pose alternating tests at full HD gave median times 2.178 vs 1.819 ms, and 2.182 vs 1.821 ms with browser order reversed. Touch settings gave 1.597 vs 1.294 ms. The unchanged full HD ratio was 1.0003. The 1399 by 788 and 1080 by 1920 tests also improved. These are rendering cost results only.

## Other routes and challenges

* Homepage and Redline. Trace startup native shader compilation separately from mesh fetching. A dynamic station count in the temporary street shader retained exactly three iterations. Independent review identified implicit city texture sampling and mirrored draws as risks. Leave the city alone and assert the uniform before first use. The first prototype declared the uniform below a function that referenced it and timed out. Move it before that function and check emitted shader order. Three revised variants passed the trace binding check. On Redline the unchanged trial reached live at 2,707 ms, rails at 2,663, combined at 2,692 and traffic at 2,785. On the homepage those were 3,287, 3,055, 2,775 and 2,760 ms. Only one trace per configuration. None cleared the 5% screen on both routes, so stop before full image certification. A 615-frame match from a previous traffic-only trial cannot certify these variants.
* Tide Pools. Offline triangle intersection with a one-texel halo touched 1,675 of 4,096 finest shelf tiles, 2,873 blade tiles and 2,298 chip tiles. Pressure dial geometry covered 3,444. These are texture coordinates, not a complete derivative footprint. Filling untouched areas can change visible parent mip levels. A future test must preserve the exact parents and verify actual samples over all views. Even removing all modeled unused tiles would leave the Tide field packet plus lighting, and Pressure lighting plus boiler flow, above each entire transfer budget.
* Surveyor. The native 80-frame preview has 1,348,918 bytes of AVC packets in 1,351,237 bytes. The first 40 presentation frames already depend on 41 packets. The remaining 577,824 bytes would be deferred, with no total saving. A previous segmented version increased renderer tasks by about 192 ms. Keep native playback. Investigate terrain synthesis only if it can reproduce the decoded maps exactly, including mip samples, with measured CPU and transfer wins.

## Reproduction

Use Node with Playwright, Chrome and Express. Run the following from the new checkout using a complete checkout of 0fa6709 as BEFORE. The test creates a new browser per variant, validates the actual script responses and compares SHA-256 hashes of full RGBA buffers with an independent unchanged repeat. It checks step count, submitted origins, frame index, depth mask and blending. Run the shorter screen first to detect infrastructure failures.

```sh
node tools/performance/ashfall-plumes.mjs BEFORE . --short
node tools/performance/ashfall-plumes.mjs BEFORE .
node tools/performance/ashfall-plumes.mjs BEFORE . --coarse --reverse
```

## Verification and decision

The 791-view comparison covered all 361 directed frames, 400 orbital poses and 30 diagnostics. Desktop, touch, odd-size and portrait profiles each matched the unchanged control in all 791 final images. Another 587 boundary cases per pointer type checked the plume output before occlusion and the final image. Both matched, including 99 manual launches per profile. The packaged command also passed the short touch test on complete checkouts. These tests sample the camera space on Chrome with ANGLE D3D11 and an RTX 4090. The zero contribution argument applies independently of camera pose. Other driver behavior remains unmeasured.

Six alternating cold-launch pairs per condition showed a modest cost. Local ready medians were 1,297 and 1,316 ms (paired +27.7 ms). At 65 ms and 5 MB/s they were 3,705 and 3,713 ms (paired +8.5 ms). Paired startup tasks changed by +26.6 and -29.7 ms. Local transfer grew about 180 bytes. Ship for the repeated GPU savings over the film, with no startup or transfer improvement claimed. Recheck public measurements separately.
