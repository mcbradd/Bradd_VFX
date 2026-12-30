# Iteration 42 · Film layout and resource tradeoffs

## Evidence before implementation

Desktop Lighthouse and three cold launches per destination measured revision 6132dd5. Transfer includes four seconds after the first live draw. GPU callback time comes from separate Chrome playback on an RTX 4090. Positive changes mean more work relative to the original audit. The Ashfall baseline predates the new character, animation and film. Later revisions 73bceb8, 258e267 and ec71796 changed its artwork, crop and posters again.

Page|Score|Live ms|Change|MB|Change|Startup tasks ms|Change|GPU ms|Change
---|---|---|---|---|---|---|---|---|---
Homepage|100|3,024|-38.2%|2.26|-51.6%|266|-0.8%|5.81|+21.4%
Redline|97|2,710|-25.7%|2.70|-14.0%|320|+7.5%|4.81|+11.3%
Tide Pools|99|1,453|-39.5%|8.79|-56.0%|456|-16.3%|2.78|-16.3%
Pressure|89|3,888|-26.6%|9.11|-49.4%|792|-19.6%|5.61|+24.6%
Ashfall|70|943|-49.5%|15.96|+560.1%|680|+30.9%|4.92|+10.5%
Surveyor|81|1,553|-29.9%|4.23|-11.1%|696|-53.2%|4.27|-9.7%

Two follow-up Lighthouse runs scored Redline 97 and 97, and Ashfall 82 and 84. Keep all observations. The first Ashfall score includes a 2.81 s largest paint. These cold scores alone cannot establish sustained GPU performance.

## Implementation and adversarial review

Lighthouse attributed a 0.11294 layout shift to Redline's stage. The initial CSS fills the viewport. A slow parser can present that box before the cinema class constrains it to the film rectangle. The 152.47 px displacement over a 1350 px viewport explains the score. [Layout stability guidance](https://web.dev/articles/optimize-cls) recommends allocating the intended space before content appears.

1. Apply the existing shot class and focal point to the parent immediately before parsing the stage. Retain head discovery and append the same poster as the first child. Preserve hash routing, reduced motion, accessibility and controls. No change to render dimensions, lens, film timing, shaders or interaction.
2. Compare both HTML versions with matched assets. Pause after the stage tag until the browser samples its rectangle, then hold the remaining response for 900 ms. Also test a delay inside poster insertion and an ordinary load. A fixed timer alone missed the parser boundary on a cold launch. The final harness rejects an expired barrier and asserts actual sampled geometry. Never infer real paint timing from the forced pause.
3. Reject any new stage movement or different final rectangles, selected shot, poster, player controls or resource selection. Use the sum of observed shifts for regression detection. Lighthouse separately calculates its session-window score.
4. Run node tools/performance/gallery-layout.mjs BEFORE AFTER with two checkout roots. The full matrix on 6132dd5 covered 11 routes, three viewport orientations and three delivery schedules. The original stage shifted in 24 of 99 comparisons. The candidate shifted in zero. Both controls gave zero in all 33 unsplit cases. Repeating the two desktop stage splits after the poster revision ec71796 reproduced 0.11294 and 0.05919 for Redline and Ashfall, both reduced to zero. On ordinary local Lighthouse runs in ABBA order, Redline recorded 97/100/100/100 with 565/564/564/564 ms largest paints. Ashfall recorded 81/79/80/87 with 696/566/564/563 ms largest paints. There is no demonstrated startup or GPU saving from this layout repair.
5. On 6132dd5, 615 Redline startup samples and 616 Ashfall samples at 1920 × 1080 agreed exactly with their controls. All 616 Ashfall samples also agreed after the refit at 258e267. The tests include directed, orbit and diagnostic samples. No statement of exhaustive floating-point pose coverage follows from sampling.

## Rejected transport changes

The Tide Pools prototype stores five signed residuals per byte or an escape and five literals. Two equal-effort 7-Zip streams shrank from 2,246,642 to 2,172,795 bytes before JS overhead. Independent review identified simultaneous temporary code buffers of up to 1,501,815 bytes and the need to verify old-format recovery. The final prototype reproduces both generations and rejects stale recovery data where Web Crypto is available. All 17 normal and recovery cases restored 16,203,776 bytes exactly. Across 2,700 field poses, 796,262,400 bytes of texture input matched. In the first 732-pose GPU screen, 209 pixels differed by one channel step versus 253 in an unchanged repeat. Light maps agreed. The raw inputs and unchanged renderer give stronger evidence than relying on pixel tolerances alone.

Six balanced pairs per profile measured median unthrottled readiness of 1002→1012 ms, then 1018→1032 ms after recovery hardening. At 65 ms and 5 MB/s, medians improved from 2732→2700 ms and 2719→2701 ms. Startup task time increased in both profiles in both rounds. Final medians were 497→513 ms and 544→570 ms. Leave the existing streams live. A future implementation must remove the extra pass and temporary buffers before retesting.

[Brunsli](https://github.com/google/brunsli/tree/c18b9625ef045b0b89ebb4439ae2339e2160df71) restored all six Pressure material JPEGs and all three 6132dd5 Ashfall suit JPEGs byte-for-byte. Gross savings were 489,260 and 1,669,834 bytes. A local Zig 0.14.1 wasm32-wasi build with O3 and LTO used 192,325 gzip bytes and took 141 and 552 ms median across three Node decodes, including input and output copies. Linear memory reached 32.5 and 78.8 MB. At 5 MB/s, ideal net wire savings are only 59 and 296 ms before JS overhead. Overlap might hide latency, but CPU and memory rise. No decoder or third-party artwork was added to production.

## Redline and Surveyor

A guarded uniform loop reduced expanded service-light call sites from thirteen to seven. Five of 21 startup frames changed, including Split and free camera views. All 21 unchanged controls agreed. Reject this path before timing. For Surveyor, the prior 1.896 ms median main pass sets an upper bound on savings from optimizing that pass alone. A single pass cannot provide a 90% reduction of the full 4.27 ms interval. Retain all visible geometry and the current resolution.
