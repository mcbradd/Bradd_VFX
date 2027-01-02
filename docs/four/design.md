# Design references and field guide readability

The post lists 19 resources. The original Design Bookmark shortcut leads to its motion library. The Land-book homepage returned a browser challenge, so the comparison uses its published Pro feature list. Uiverse and Typescale were readable through the web index after direct requests returned 403. The other pages returned HTTP 200. The decisions below concern the portfolio at revision `bdfdf71`. [Original post](https://x.com/renproton/status/2139150334144786938)

## R01 Design Bookmark

Rejected. The motion gallery supplies animated interface patterns and code. A disclosure transition could show the relationship between an effect and its technique, but the field guide already opens native details and jumps to a source by fragment. A height animation would delay the scroll target while the page is settling. Check rights for the specific component before reuse. [Motion library](https://designbookmark.com/m) · [Terms](https://designbookmark.com/terms) · [Guide](../../studies/lab/guide.template)

## R02 Slidshift

Rejected. The slide library supplies editable presentation layouts. The Henry VII comparison could become a two-slide review for a client, but the online case already switches between detail and full portrait with the same captions. A deck would duplicate the evidence and remove the visitor’s direct choice. Free slides require an account and other slides require Pro. The terms permit use in presentations and restrict redistribution as a library. [Slides](https://slidshift.com/) · [Terms](https://slidshift.com/terms/) · [Comparison](../../portfolio/index.html)

## R03 Shotreel

Rejected. The browser studio can animate stills into a looping orbit or stack. A board reveal could use the existing Eskate product images, but a fixed camera loop would omit the selected parts and finish. The configurator already exposes the object for inspection. Free exports require an account and allow portfolio use up to 720p. Commercial work requires Pro. [Studio](https://shotreel.app/) · [Terms](https://shotreel.app/terms) · [Configurator](../../eskate/index.html)

## R04 Neaticons

Rejected. The six-style icon set includes animated variants. A camera glyph could sit beside Ashfall’s Reset camera button, but its visible text distinguishes it from Reset all, which has a different effect on the study. A hover cue also misses touch input. The free set permits commercial projects and excludes hover animation. Redistribution as an icon collection is restricted. [Library](https://neaticons.com/) · [License](https://neaticons.com/license) · [Arm controls](../../studies/ashfall/arm.html)

## R05 DJECT Studio

Rejected. A Figma or Framer template could prototype a new case-study card grid. The projects index already groups the five cases by their design decisions and links into the same editorial layout. Importing a template would require rebuilding the navigation and project metadata around a second design system. Paid products include a standard personal and commercial license. Some offer extended rights separately. [Catalog](https://djectstudio.com/) · [License](https://djectstudio.com/license) · [Projects](../../portfolio/projects/index.html)

## R06 Shotbase

Rejected. The capture app can organize paired screenshots by scene and tag them locally. Its advertised local AI workflow runs on macOS. The Windows review machine already uses Playwright to capture the field player at fixed dimensions and record the input sequence. The 7-day Mac trial would require a second capture environment. [Capture workflow](https://shotbase.com/) · [Field checks](../../tools/check-field.py)

## R07 Cosmos

Rejected. A collection of lakeside silhouettes could help plan a new departure shot. Still Water already documents the silhouettes, lift and crossing against the finished film. An external mood board would weaken the connection between those notes and their actual frames. Save references for internal review and obtain rights from the original creators before publication. [Collections](https://www.cosmos.so/) · [Copyright policy](https://www.cosmos.so/legal/copyright-policy) · [Shot breakdown](../../atelier/still-water/index.html)

## R08 Fontshare

Rejected. A replacement display face could be compared against the main heading and project labels at phone width. The existing local Barlow and Manrope files already support the display and reading roles. A new face would change line breaks and add a font request to the already busy Redline handoff. Fontshare offers personal and commercial use. Check the selected family’s license for embedding and redistribution. [Catalog](https://fontshare.com/) · [Foundry](https://www.fontshare.com/about) · [Current faces](../../studio.css) · [Homepage](../../index.html)

## R09 Realtime Colors

Proposed contrast trial. Use the site’s palette preview to compare text, background, accent and control colors. Generated colors may be used commercially. The site’s content has separate terms. Apply the selected values only to the field guide template and rebuild with `python tools/build-field.py`. [Palette preview](https://www.realtimecolors.com/) · [Template](../../studies/lab/guide.template) · [Build](../../tools/build-field.py)

The existing `#aaa` metadata, `#ff756d` links and `#b8b9bd` copy yield 8.37, 7.43 and 9.92 to 1 against `#0c0d0e`. The shared translucent border is much harder to see. Try the portfolio’s existing `#717177` border on the search field and topic selector. It gives 4.01 to 1 against the page and 3.48 to 1 against the `#1b1d20` control fill. These are calculated ratios for solid colors. Check the actual sticky bar over a scrolled entry and the empty-result state. Keep the change if both boundaries are clear, labels meet 4.5 to 1, and keyboard focus remains visible. [Shared palette](../../studio.css) · [Guide styles](../../studies/lab/lab.css)

## R10 Unicorn Studio

Rejected. Its shader editor could prototype a displaced glass layer above the Redline preview. The wet street already reflects the vehicle and neon from the scene camera. A second interactive canvas would compete for pointer input, rendering time and visual attention during the preview handoff. The free tier limits publishing and the commercial license is listed on a paid tier. [Editor](https://www.unicorn.studio/) · [Plans](https://www.unicorn.studio/pricing) · [Handoff](../../home.js)

## R11 Rive

Rejected. A state machine could animate the game’s hand-off prompt when the player changes seats. The game already handles the private turn transition and renders the player’s controls from current state. A second animation state would need to track the same transition and reduced-motion preference. The editor’s export terms and splash-screen options depend on the plan. [Editor](https://rive.app/) · [Plans](https://rive.app/pricing) · [Game](../../game/index.html)

## R12 Shadergradient

Rejected. The MIT-licensed project supplies moving gradients for React and Vue, with editor integrations for Figma and Framer. A gradient behind the Eclipse title would introduce a separate rendering layer while the scene already demonstrates lensing and stellar plasma. A background effect would obscure the distinction between the simulated light and the interface. [Site](https://shadergradient.co/) · [Source and license](https://github.com/ruucm/shadergradient) · [Gallery](../../studies/index.html)

## R13 Uiverse

Rejected. Community components can be copied as HTML and CSS, Tailwind or React. An animated toggle could replace the field guide’s topic control, but the existing native selector handles all categories, keyboard input and platform pickers. A custom control would need to recreate those interactions. The library identifies its elements as MIT licensed. Retain the applicable notice if using an element. [Library](https://uiverse.io/) · [License statement](https://uiverse.io/tags/license) · [Filters](../../studies/lab/guide.template)

## R14 Land-book

Rejected. The curated gallery offers page and section references filtered by industry, color and typography. The portfolio’s opening could be compared with other art-director introductions, but the current first view pairs the headline with the actual Tudor portrait and leads into its revision evidence. A generic landing-page structure would break that sequence. Treat the gallery as reference material and clear rights for individual work. [Gallery](https://land-book.com/) · [Pro features](https://land-book.com/pro) · [Portfolio](../../portfolio/index.html)

## R15 Footer Design

Rejected. The footer gallery groups examples by visual treatment, including typographic and compact layouts. The portfolio already ends with a direct email invitation and three professional profiles. A larger grid would duplicate primary navigation and push the contact links farther down the page. The gallery supplies examples for inspection. [Footer gallery](https://www.footer.design/) · [Portfolio footer](../../portfolio/index.html)

## R16 Type Scale

Proposed typography trial. The Typescale board supports a base size, scale ratio, responsive breakpoints and separate heading and body settings. Use the existing Manrope face with a 15 px base and a 1.125 ratio. One step gives roughly 17 px for a compact title and three steps give roughly 21 px for a wide title. Compare those sizes with the current 16–22 px range. Use 13 px for metadata, close to one step below the base. Keep the current 1.7 line height in expanded entries. The board’s CSS export and font rights are separate. [Typescale](https://typescale.com/) · [Guide template](../../studies/lab/guide.template)

At 320, 375 and 1360 px, check a long title, a source fragment and the empty search state. Narrow screens should allow the search field to shrink with `min-width:0` and the filter row to wrap when necessary. If it wraps, match the fragment scroll margin to the measured sticky bar height. Check that the count, topic and disclosure marker remain legible and that a keyboard user can open and close a result. Keep the candidate only if the guide fits without horizontal scrolling or obscured titles. Rebuild the public guide from the template. [Generated guide](../../studies/lab/guide.html) · [Build](../../tools/build-field.py)

## R17 Iconoir

Rejected. The MIT SVG collection could standardize the fullscreen and camera reset pictograms. The film player already uses local symbols with accessible labels. The arm study distinguishes camera reset from full reset through visible text. Replacing the existing symbols would require checking each meaning and touch target without solving a demonstrated ambiguity. Preserve the MIT notice with distributed copies. [Icon library](https://iconoir.com/) · [License](https://github.com/iconoir-icons/iconoir/blob/main/LICENSE) · [Film controls](../../studies/salt-circuit/index.html)

## R18 Dark Mode Design

Rejected. This gallery can help compare how dark pages separate captions, links and panels. The field guide already has a consistent palette, and the actual issue is the faint boundary around its controls. A gallery screenshot cannot establish the contrast of a translucent sticky bar over moving content. Use the local measurements in R09 and treat the featured work as reference. [Gallery](https://www.darkmodedesign.com/) · [Guide](../../studies/lab/guide.template)

## R19 LottieFiles

Rejected. A lightweight vector loop could illustrate loading while Redline starts. The homepage already plays a scene preview before the live renderer takes over. A separate animation would hide the first useful image and require its own playback lifecycle. Free animations use the Lottie Simple License, including its redistribution conditions. Premium assets have separate terms. [Library](https://lottiefiles.com/) · [Licensing](https://help.lottiefiles.com/animation-licensing-basics-) · [Preview](../../home.js)
