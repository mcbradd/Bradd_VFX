# Long grass · fence detail

**Accepted for release.** Each of the 13 posts now uses an index-based width, height and grain offset. The same wood material and texture serve every post. The fence still uses 13 boxes and 24 wire segments. Both wire runs use the actual positions of adjacent posts. The grass keeps its original random sequence.

I compared the original and revised scene in Chrome through Playwright at 1240 × 800 with reduced motion. I paused Still air and Gale at 2.40 seconds and repeated Gale after a 130 px horizontal and 27 px vertical drag toward the hillside. The revised silhouette shows irregular timber widths and tops. The wires meet the posts through both angles. I saw no obvious grain seams. These views show the fence at scene scale.

The post geometry extends 80 mm below its pivot-relative center to keep the feet embedded. Sampling all four lower corners against the triangulated soil gave at least 82 mm of burial. Projecting the wire endpoints into the tilted post frames kept the full 14 mm wire radius inside all 26 attachment points. The narrowest lateral clearance was 4.8 mm. [Scene](../../studies/lab/?study=meadow) · [Source](../../studies/lab/meadow.js)
