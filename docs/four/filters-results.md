# Field guide filters and type

## R09 Realtime Colors

Implemented the contrast trial using the existing portfolio border color. The search field and topic selector now use a solid `#717177` outline. Its calculated contrast is 4.01 to 1 against the solid page background `#0c0d0e` and 3.48 to 1 against the control fill `#1b1d20`. The old translucent white rule blended to roughly 1.6 to 1 on the page. The palette preview supplies the comparison method. The values come from the site and the ratios use relative luminance. [Palette preview](https://www.realtimecolors.com/) · [Shared styles](../../studio.css)

## R16 Type Scale

Implemented the 17–21 px heading range and 13 px topic labels. The field guide keeps its local Manrope font. On narrow screens the search field can shrink and the controls can wrap. A first-column minimum keeps the timing table’s labels readable. The header name wraps when the available width is 280 px or less. The introduction links to the scene comparison. [Typescale](https://typescale.com/) · [Template](../../studies/lab/guide.template)

Source links now restore an entry hidden by a topic or text filter. The guide clears filters only when the destination is hidden. The entry opens and moves below the sticky header and measured filter height. A resize observer updates that height when the controls wrap.

## Browser check

Rebuilt with `python tools/build-field.py` and opened the local output in Chrome through Playwright. The browser used local files served through intercepted requests. Phone dimensions were emulated. The test opened post 33, entered an unmatched search, cleared it, and followed a fragment to post 01 while both filters hid it. Enter closed the entry and Space reopened it. A final jump opened post 39. All four runs retained the visible headings and reported no page errors.

| Viewport | Document width | Filter height | Post 33 clearance below filters |
| --- | ---: | ---: | ---: |
| 240 × 600 | 240 px | 93 px | 9 px |
| 320 × 568 | 320 px | 67 px | 12 px |
| 375 × 812 | 375 px | 67 px | 12 px |
| 1360 × 940 | 1360 px | 77 px | 12 px |

The narrowest case exercised two filter rows. The link label and target were checked locally while the comparison page was under development. [Field guide](../../studies/lab/guide.html#post-33) · [Comparison](../../studies/lab/tools.html)
