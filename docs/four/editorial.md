# Portfolio pages and editorial evidence

The 12 portfolio pages share a stylesheet, navigation and a local font stack. The primary decisions concern reading order, credit, evidence and the ability to inspect a specific revision. The gallery contains eight individual work records. The two portrait panels each offer six sitters and a separate detail comparison. These choices are local to the page. The essay’s eight headings have direct fragment links. [Design sources](design.md) · [Animation sources](motion.md) · [Film tools](film.md) · [Asset optimization](optimization.md)

## Shared typography trial

**R16 Type Scale.** Use 14px for the essay contents and the portrait comparison buttons. The titles and the detail labels need enough visual separation for quick scanning. This size matches the existing filter buttons and gallery controls in the shared studio stylesheet. Add the rules at the end of the base stylesheet and update its URL across all 12 pages. Keep the current fonts. [Base styles](../../portfolio/_astro/Base.wJj-1Ygm.css) · [Studio styles](../../studio.css)

```css
.revision-controls button, .essay-toc a { font-size: 14px; }
.revision-controls { flex-wrap: wrap; }
.essay-toc a { padding-block: 8px; }
```

A temporary style on the public pages in desktop Chrome at 360 × 820 increased the first essay link from 76 × 25 to 106 × 40 CSS pixels. The portrait controls grew from 10px to 14px type and retained 44px height. At 1280 × 820 the original 11px labels increased to 14px. At both widths the full portrait selection showed the correct comparison and pressed state on both pages. The provenance link reached its section. Document width matched the viewport on all three pages. These are browser emulations with injected CSS. Repeat after publication. [Essay](../../portfolio/judging-ai-output/#provenance) · [Overview](../../portfolio/#portrait-heading) · [Game case](../../portfolio/projects/overlords-and-outlaws/#portrait-heading)

## Page decisions

### Art direction overview

The selected work leads into the revision example and then six individual portraits. The detail view reveals the wrong century in the first Henry VII portrait. The full view puts the correction back in context. Keep the original and revised images paired. R02 Slidshift could package these as slides, but the slide boundary would hide the surrounding explanation. Q14 LivePortrait would introduce a second performance into a comparison about historical specificity. Reject both. Apply R16 to the toggle and check the six sitter buttons separately from the two comparison buttons. [Selected work](../../portfolio/#selected-work) · [Portraits](../../portfolio/#portrait-heading)

### About

The maker and director sections connect hands-on production to team decisions. The teaching section gives readers the practical consequence. R08 Fontshare and Q03 Taste Skill could suggest a new heading face. The local serif and sans pairing already separates the headings from the narrative. Changing font metrics risks breaking the deliberately staggered headings. Reject the replacement. [About](../../portfolio/about/)

### Contact

The address, copy button, professional links and availability each serve a different action. R04 Neaticons and R17 Iconoir could label the copy and outbound actions. Keep the written address and copy feedback visible. An icon-only control would make the destination harder to verify. R15 Footer Design adds little to the short path from availability to contact. Reject those changes. [Contact](../../portfolio/contact/)

### Recovery

The missing-page link leads directly to the portfolio. R01 Design Bookmark and R19 LottieFiles offer motion patterns for a recovery screen. Reject a new animation because the single recovery action needs to work immediately on a broken path. Keep the existing skip link and menu access. [Recovery page](../../portfolio/404.html)

### AI review

The contents connect eight examples to their criteria. The in-use and context sections depend on the environment of the work. Specificity and uncertainty ask different questions. Critique and challenge cover action and review. Evidence and provenance identify what the reader can verify. R16 improves access to all eight. Q04 Impeccable can inspect interface consistency, but an automatic verdict would lose the individual example behind each question. Reject generated verdicts. [In use](../../portfolio/judging-ai-output/#in-use) · [Specificity](../../portfolio/judging-ai-output/#specific) · [Uncertainty](../../portfolio/judging-ai-output/#uncertainty) · [Context](../../portfolio/judging-ai-output/#context) · [Critique](../../portfolio/judging-ai-output/#critique) · [Challenge](../../portfolio/judging-ai-output/#challenge) · [Evidence](../../portfolio/judging-ai-output/#evidence) · [Provenance](../../portfolio/judging-ai-output/#provenance)

### Project directory

Five projects span six filter choices including All work. A project can match multiple categories. The current filter updates the pressed state, visible cards and result count. R05 DJECT Studio and R14 Land-book supply layouts for project discovery. Q09 GSAP and Q11 Motion could stagger the card reveals. Reject the redesign and added animation because readers need to see the result count and all matching projects immediately. The existing reveal respects reduced motion. [Project directory](../../portfolio/projects/)

### Review loop

The rubric separates verdict, blockers, priorities and the keep-list. Q01 Excalidraw could diagram the sequence for a workshop, while R06 Shotbase could pair examples for a critique session. The published record needs selectable text and a direct route to the repository. Reject a diagram or external capture library as a substitute for the rubric. [Review loop](../../portfolio/projects/ai-art-direction-review/)

### ColorBreak

The buyer has roughly ten seconds to judge a bid. The seller must plan costs and contents. The screenshot path flags lines below mean OCR confidence 80 for correction before parsing. R09 Realtime Colors is suited to checking uncertainty labels against their surface. Q12 Manim could illustrate a pricing calculation, but a polished animated number could disguise missing prices. Reject an animated calculation on the case page. Keep uncertainty and review independently addressable. [Uncertainty](../../portfolio/projects/colorbreak/#uncertainty) · [Review](../../portfolio/projects/colorbreak/#review)

### Month One

The brief ties each decision to its evidence. The next action depends on whether that evidence supports it. R13 Uiverse offers progress controls and R11 Rive could animate an unlock. Reject both here because an apparent progress bar implies that time alone advances the plan. Preserve the visible distinction between evidence and action. [Month One](../../portfolio/projects/month-one/)

### Overlords & Outlaws

The case connects the physical game brief to the era correction and its in-game review. D01 Face Lab could compare a face at multiple angles. Q07 TRELLIS.2 could model a token for a mockup. Neither establishes the period of a portrait or the usability of a printed card. Reject replacement art and apply the R16 comparison controls. Inspect the detail and full portrait on the same sitter before changing the sitter. [Review](../../portfolio/projects/overlords-and-outlaws/#review) · [Portraits](../../portfolio/projects/overlords-and-outlaws/#portrait-heading)

### Phase-RS

PR 6197 reports 18% divergence in repeated four-player games and stable ordering at nine sites. PR 6777 compares 100 pairs with measurement mode active in both arms. The two timeout-to-win shifts belong to that second experiment. Q12 Manim could animate the counts, but an animated sequence might suggest a shared experiment. Reject that chart. Keep the experiment boundaries and source links visible. [Phase-RS](../../portfolio/projects/phase-rs-ai-measurement/)

### Production credits

Five filters select direction, technical art, characters, environments or all work. Each of the eight tiles opens its own native image dialog with a close button. The gallery also handles clicks outside the dialog. Retain the full image, caption and credit together. R03 Shotreel and Q18 Remotion could create a single presentation, but the visitor would lose independent inspection and associations between the work and its contributors. Reject a replacement reel. [Work](../../portfolio/work/)

| Record | Production fit and decision |
| --- | --- |
| [Falling Fantasy](../../portfolio/work/#falling-fantasy) | L06 instancing explains the 500 cylinder instances. Preserve the shader demonstration and music credit. A new mesh reduction would miss the procedural deformation. |
| [The Rink](../../portfolio/work/#ultimate-rivals-rink) | Q05 Blender could inspect a rig with editable source. The public evidence records a collaborative pipeline. Reject a replacement render that obscures the concept and art-direction credits. |
| [Rapunzel / Pan Flourish](../../portfolio/work/#rapunzel-pan-flourish) | Q13 Animated Drawings could test a flat gesture. The fixed-camera performance uses a model, rig and final animation with separately credited textures. Reject a new puppet. |
| [The Magic Book Shop](../../portfolio/work/#magic-book-shop) | L03 LOD chains suit repeated buildings in a running world. A still of one building among more than 100 supplies no runtime budget. Reject a new LOD demonstration. |
| [Secret Neighbor](../../portfolio/work/#secret-neighbor) | L07 occlusion checks belong in the running game. Selective lighting and streaming choices depend on hiding places. Reject performance claims from the still. |
| [Survive the Obby](../../portfolio/work/#saw-x) | Q17 HyperFrames could lay out a fixed sequence. The dialogue choices drive scene events. Reject a linear reconstruction of the interactive logic. |
| [Summersalts](../../portfolio/work/#summersalts) | R12 Shadergradient could generate a moving backdrop. The artist’s symbols and palette define this visual. Reject a generic backdrop. |
| [Accidental Love](../../portfolio/work/#accidental-love) | L10 profiling suits the original phone and 4K targets. Q20 FFmpeg can check delivery frames when an authorized master is available. Reject a new encode and performance claims from an external viewing link. |
