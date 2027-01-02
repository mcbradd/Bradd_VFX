# Terrain Workbench

The [contract](scenes/terrain.json) applies to the desktop relief view of both mapped places. The [runtime](../../studies/principles/terrain.mjs) uses table-space distance and the existing northwest light to mix linear haze before cartographic overlays. The 0.8–3.2 m falloff spans a close inspection and the distant edge of the model. Grain follows tile coordinates and slopes, with a screen-footprint filter that fades it by 24 m per pixel. The stream shader uses the existing moving crest and channel mask. Reduced motion keeps the glint off. The added light is a display treatment for the mapped stream, with no claim about actual flow or wetness.

## Evidence

Chrome on the workstation rendered the local Pages checkout at 1280 × 820 with the integrated-laptop profile, reduced motion and the original content security policy. The comparison used the original terrain bundle from commit `74e6c74` and the replacement with identical local data. Both views settled at their default cameras, then moved to a close perspective at table coordinates (.39, .52, .53). I inspected the near ridges and stream beds with contours, grid and radar disabled. The distant slopes picked up a cooler cast. Fine variation held to the surface at the closer angle. Switching to slope restored identical pixels in the two versions.

| Place | Triangles before and after | Resident textures | Overview mean absolute RGB change out of 255 | Near view change | Slope change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Anza-Borrego | 659,032 | 26 | 0.991 | 0.460 | 0 |
| Mount St. Helens | 647,612 | 26 | 0.630 | 0.445 | 0 |

The [browser test](review-terrain.py) captured three consecutive stream phases at fixed camera and scene time by overriding the clock for one render. The 1280 × 629 linear target changed 277,101 half-float components in Anza-Borrego and 209,699 on Mount St. Helens between phases 0 and π. Returning to phase 0 restored every component on both maps. The original stream shader already animates the crest. These counts describe the combined result. No shader errors appeared. The numerical probe also measured zero additional light on dry or still samples and a maximum seam variation of 0.000000061 across opposite sides of the three internal chunk boundaries.

## Reproduction

Run `python tools/principles/review-terrain.py` from Pages for the local replay or append `https://mcbradd.github.io/Bradd_VFX/` to test the deployed site. The review reads existing shader uniforms and restores them in the same frame. Physical phones, XR sessions and performance budgets require their own measurements.

After staging a new terrain export, run `python terrain/port-relief.py` to reapply the hooks. The [installer](../../terrain/port-relief.py) checks the readable GLSL anchors and can run repeatedly. The root workbench loads [relief.mjs](../../terrain/relief.mjs) before the app. Diagnostic routes and direct library and evidence pages use the ordinary shader. Surface classes, aerial imagery, slope, additive displays and XR bypass the new tint. When the runtime changes, update the query on its import and the root entry. When the bundle changes, update the query on its import too. Re-run the numerical and browser checks after every export.
