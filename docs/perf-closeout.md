# Bradd VFX performance closeout

The last full public audit measured [6351d6b](https://github.com/mcbradd/Bradd_VFX/commit/6351d6b). The Redline contact lookup described below came afterward. No further tests were requested. None of the six pages met the combined 90% startup and resource targets.

## Live measurements

Lighthouse scores describe initial page performance. Live time measures navigation to the first active 3D canvas. Transfer includes four more seconds of playback. Changes are relative to the original baseline. A minus sign means a reduction. GPU time is the median sampled frame time. Startup task duration includes waits.

Page|Score|Live ms|Change|MB|Change|Startup tasks ms|Change|GPU ms|Change
---|---|---|---|---|---|---|---|---|---
Homepage|100|2,975|-39.3%|2.26|-51.7%|244|-9.2%|5.68|+18.5%
Redline|100|2,778|-23.9%|2.70|-14.0%|279|-6.4%|4.67|+7.9%
Tide Pools|99|1,659|-30.9%|9.27|-53.6%|459|-15.7%|4.05|+21.9%
Pressure|89|3,943|-25.5%|9.11|-49.4%|772|-21.6%|5.39|+19.7%
Ashfall|80|1,534|-17.9%|16.05|+563.7%|1,101|+111.8%|5.54|+24.4%
Surveyor|84|1,287|-41.9%|4.23|-11.1%|771|-48.2%|4.24|-10.5%

Seventeen of eighteen cold launches reached 3D. Tide Pools fell back to preview on its third run. Its medians use the two successful launches. Six separate diagnostic launches all reached 3D, but the first failure's cause remains unknown. The 16.54 MB transferred during that run is consistent with continued video playback. The diagnostic launches did not replace it.

The original Ashfall baseline predates the replacement artwork. Differences include new assets and performance changes. The [last Ashfall implementation](perf-iteration45.md) moved three shader lookups into the existing queue. All 1,723 sampled desktop, touch and portrait views matched. This does not establish parity at every camera position.

## Final implementation

Redline and the homepage share the same car. For the standard 512 rain contacts the loader can now use a 2,031-byte table of 677 triangle selections, including misses. It still calculates the positions, normals and acceptance decisions from the original mesh. It checks the table digest and uses the lookup only for a verified mesh instance. Other counts, unavailable verification and invalid tables retain the original search. Regenerate the table after a mesh or selection change with `node tools/performance/pack-rosso-roof.mjs --write`.

The isolated implementation matched all 677 selections and all 512 contact records, including signed zeros. Six alternating local Redline pairs recorded 1.41 MB less JavaScript heap at the measurement point by paired median, with lower readings in all six. This is a snapshot, not peak memory. The additional transfer was approximately 2.53 kB. The paired median startup change was −39.6 ms, with only three faster launches. Startup task time changed by +2.1 ms. There is no reliable speed claim. No subsequent homepage or full rendered comparison was completed for this change.

The 52-part vertex upload remains excluded. Its mock matched the buffers but did not establish driver cost. The Tide Pools shadow attachment remains unchanged because the initial capture failed in the reference harness. Both remain outside the public results.
