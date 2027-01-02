# Portfolio route check

On 2027-01-01, 104 matrix entries resolved against the [published site](https://mcbradd.github.io/Bradd_VFX/). The baseline excludes the unpublished tools page.

- 50 distinct HTML responses returned HTTP 200 with a title and page content. Both explicit recovery pages were included.
- 14 fragments matched element IDs. 40 scripted destinations matched the published shot list, study definitions, viewer handlers, terrain configuration or catalog. These checks inspect source and do not load every 3D scene.
- Playwright in Chrome 159.0.8154.113 at 1280 × 880 with reduced motion opened and dismissed four collections. All 18 scene destinations and nine other collection links matched the matrix. Five film links matched their named interactive pages.
- The board build button, classroom walk control and game Play button appeared. No page exceptions or HTTP errors were observed during the browser smoke check.

Run `python tools/check-portfolio-routes.py` from the Pages checkout. The optional `--before-tools-release` flag reproduces the baseline scope.
