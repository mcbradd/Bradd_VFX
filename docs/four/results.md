# Production decisions

[Search by page and tool](https://mcbradd.github.io/Bradd_VFX/studies/lab/tools.html) · [Download the grid](https://mcbradd.github.io/Bradd_VFX/docs/four/matrix.csv) · [Trace the sources](links.md)

The grid has 105 rows and 174 source entries. The 18,270 intersections express suitability decisions, including shared decisions across related pages. They count neither independent experiments nor distinct packages. The 174 entries retain repeated listings, ten illustrated techniques, named authoring products and quoted workflows. The tool dossiers preserve the original proposals. The dispositions below close those proposals.

## Applied to the site

| Change | Scope and evidence |
|---|---|
| K08 camera reset | The existing controls now handle Home in [eight gallery shots](gallery-results.md), [nine effect studies](lab-results.md) and [two model inspectors](inspector-results.md). K08 supplied a behavior to adopt. The site keeps its existing camera implementation. Five interactive films already had Home. |
| K01 and Q08 surface variation | [Long grass](timber-results.md) uses a deterministic grain phase and dimensions per fence post. All 26 wire attachments still meet wood. The instanced grass keeps its seed. |
| R09 and R16 readability | [Guide controls](filters-results.md) have stronger borders, responsive sizing and reliable source anchors. The [portrait and essay controls](reading-results.md) grew to 14px and short landscape windows can reach the last essay section. The comparison uses the same type and contrast principles. |
| N22 and N32 feedback | [Lesson 33](timing-results.md) adds a user-triggered comparison of two original noise attacks and a cited explanation of the jump grace period. The fixture stays independent of the game code. |
| K15 navigation | [Route checks](routes-results.md) combine URL and source validation with a browser sample. The guide links to a searchable comparison with a CSV export. The comparison accepts a page, decision and search query together. |

## Implemented as production checks

| Method | Outcome |
|---|---|
| D01 contour review | The [Salt Circuit pilot](portrait-results.md) passed four blink samples at two angles. The study keeps the existing head and eye timing. |
| C01, A01 and F01 motion and contact review | A [two-angle grip review](grip-results.md) checked the hold, release and finger clearance against the original motion brief. The review used existing geometry. |
| Q20 delivery | The [FFmpeg check](film-results.md) counted 240 decoded frames per feature for Contour, Forest Delivery, Last Orders and Still Water. The public Still Water file matched the local export. |
| N07 and L01–L10 model checks | The [asset inspector](../../tools/check-portfolio-assets.py) records transfer and geometry evidence. The [arm comparisons](arm-results.md) and [other assets](assets-results.md) show why the proposed rewrites were rejected. |

## Rejected after trials

| Candidate | Deciding observation |
|---|---|
| K01 / Q08 glint filter | [Undertow](glints-results.md) showed no visible improvement at either resolution. The original ceiling shader remains. |
| N19 haze flipbook | [Surveyor](dust-results.md) retained sharper curls from its existing shader. A procedural proxy for the atlas method added 68,933 bytes. The test did not execute TsubuNova. |
| N07 / K13 / Z14 deduplication and pruning | Default interleaved buffers changed the [fitted hand](arm-results.md) and conflict with the [pilot reader](assets-results.md). Compatible layouts saved at most 0.425% on the arm and only 272 bytes across the other 16 paths. Preserve the originals. |

## How to read a rejection

**Close** means the page-specific assessment considered the tool a direct alternative. **Adjacent** means the tool serves a related job under that page’s content tags. **Outside scope** means the page lacks a demonstrated task for the tool. These decisions reject adding or changing a dependency in this revision. They do not remove a tool already present in production. The route notes document what would be at risk. The individual dossier explains the mechanism and its limitations.

The study sampled desktop Chrome and emulated narrow or touch layouts. It establishes no physical handset performance, audio hardware quality, universal cross-engine equivalence or general frame-rate gain. The [source register](links.md) documents link depth and access limits. An upstream licensing note describes the reviewed revision, with bundled art, motion, trained weights and software considered separately.

## Regular creation pipeline

The [workflow](../../tools/creation/README.md) keeps the offline tools, asset guards, camera tests and film checks together. Use `python tools/creation.py check` before release and `python tools/creation.py live` after Pages updates. The expanded Home test passed across all 17 gallery and lab scenes in live Chrome. Both model inspectors also passed. The live comparison displayed all 174 entries and retained its scene and search query on reload at 320 and 1280 CSS pixels. The lesson respected a saved mute choice and paused on close.

## Reproduction

Run the following from the Pages checkout with Python, Markdown, Beautiful Soup, requests, Playwright with Chrome, Pillow, NumPy and FFmpeg available. Inspect individual scripts for additional test options. The URL checks exercise the published site.

    python tools/portfolio-matrix.py
    python tools/build-field.py
    python tools/pack-gallery.py
    python tools/pack-gallery.py --check
    python tools/check-camera-controls.py
    python tools/check-inspector-home.py https://mcbradd.github.io/Bradd_VFX/
    python tools/check-atelier-films.py --live
    python tools/check-portfolio-routes.py
