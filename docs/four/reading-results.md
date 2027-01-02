# R16 | Portfolio reading controls

The essay contents and the two Henry VII comparison panels use 14px labels. The comparison buttons wrap when space is tight. The essay links have 8px vertical padding. At heights up to 520px the contents scroll with the page. These rules live in the shared base stylesheet. The three affected pages request its `reading1` revision. [Styles](../../portfolio/_astro/Base.wJj-1Ygm.css) · [Overview](../../portfolio/) · [Essay](../../portfolio/judging-ai-output/) · [Game case](../../portfolio/projects/overlords-and-outlaws/)

## Browser observations

The baseline came from the public site in desktop Chrome. The revised measurements came from the locally served Pages checkout in the same browser. Playwright emulated touch at the three smaller sizes. The desktop check used mouse clicks. Dimensions are CSS pixels rounded to the nearest pixel.

| Viewport | First essay link | Detail button on both pages | Result |
| --- | --- | --- | --- |
| 320 × 568 | 106 × 40 | 96 × 44 | Touch passed |
| 360 × 820 | 106 × 40 | 96 × 44 | Touch passed |
| 812 × 375 | 180 × 40 | 96 × 44 | Landscape touch passed after adjusting the contents position |
| 1280 × 820 | 230 × 40 | 96 × 44 | Mouse passed |

The original first essay link measured 76 × 25 at 360px wide. Its text increased from 10px to 14px. The original portrait buttons also used 10px labels at that width. At 1280px both controls used 11px labels. The buttons retained their 44px height.

The first landscape trial left the final link outside the viewport. The vertical list was taller than the available area below the masthead and stayed pinned when the browser tried to scroll the last link into view. Allowing the contents to move with the page restored access to the provenance section.

At each size the first and last essay links reached the corresponding sections. On both comparison panels the full portrait and detail selections updated the visible image pair and pressed state. All eight essay links and the two buttons per panel had separate bounds. The pages fit the viewport without horizontal overflow. The browser reported no page errors. Narrow portrait and landscape captures showed complete labels.

## Public check

The combined Pages release at `d8bc8cf` served all three HTML files and the `reading1` stylesheet byte for byte as committed in `55e0c38`. Live Chrome reproduced the dimensions and interaction results above at all four sizes. The first and last essay links worked, including a landscape tap on the provenance link. The full and detail views switched correctly on both portrait panels. No control overlap, horizontal overflow or browser errors appeared. [Overview](https://mcbradd.github.io/Bradd_VFX/portfolio/) · [Provenance](https://mcbradd.github.io/Bradd_VFX/portfolio/judging-ai-output/#provenance) · [Game case](https://mcbradd.github.io/Bradd_VFX/portfolio/projects/overlords-and-outlaws/)
