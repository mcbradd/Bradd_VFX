# Iteration 35 · Retained Redline geometry

## Goal and rejected experiment

Keep the detailed car, exact triangle order, inspection edges and rain contacts on both homepage and gallery. The previous asset format stored 212,280 expanded records and 630,204 32-bit indices in two separate CPU buffers after upload. That was 8,464,656 bytes of retained geometry, independent of the browser heap reported by the ordinary probe.

Four spans with aligned vertex bases could represent every corner with 16-bit indices. Reserve 65535 for primitive restart, preserve the vertex ID modulo three and keep the wire pass independent. Geometry checks passed. The scheme would save 1,260,408 bytes each on CPU and GPU but requires four draws per solid car invocation. Over 630 matched 1080p poses the median paired GPU cost rose 3.7% on startup programs and 2.8% in a reversed sweep on settled programs. Reject it and retain one indexed draw per invocation.

## Selected design

The verified 5,492,744-byte source already contains both the 32-bit element order and all seven signed shorts per vertex. Keep both typed views on that one backing store. Use one conversion function for initial staging, context restoration and lazy wire creation. Preserve the small grille offsets, material bits and original float rounding. Release the temporary 5,943,840-byte expanded vertex buffer after both upload and the standard 512 rain contacts finish, in either order. Build wire vertices directly from packed records only when requested. A subsequent context can expand the main geometry from the retained source without another request.

The retained geometry saving is 2,971,912 bytes or 35.1%. Transfer, GPU storage, camera behavior and shader source are unchanged. An interrupted preparation can retain the staging array until the remaining steps complete or the document is released. Context restoration needs a temporary expansion.

## Review and results

Adversarial review identified potential changes to the first Mesh draw, vertex ID, GPU input offsets, rain masks, clearance and context recovery. Check all 630,204 GPU corner fetches and all seven words per record, compare both element and wire hashes, sample five roof-contact counts, check occlusion and wheel clearance, and force context loss. The gallery regression also checks the three retired startup programs before comparing settled frames.

* Four alternating reduced-motion gallery pairs used two forced collections per page after startup. Chrome backing-store measurements were 9.06–9.07 MB for controls and 6.09–6.10 MB for the new layout. These are page totals and exclude graphics memory.
* Startup and settled frame checks matched all 615 poses each at 1080p. Two 240-pose solid and wire comparisons included a duplicate reference, reversed launch order and a restored candidate. No differing frame hashes were found. In the integrated run first Mesh submission took 91.5 ms against 91.5 and 105.8 ms in controls. That single sample does not establish a speed change.
* The integrated release preserves the new Ashfall performer from ef1d591 and its 639ac33 animation update. The homepage and gallery now use one shared stage version. Earlier Ashfall measurements describe different artwork.

Use the preceding Redline checkout as reference. Serve each root with the Bradd_VFX path prefix and pass the loopback URLs to the browser tests.

~~~sh
node studies/tests/redline-clearance.mjs
node tools/performance/roof-contacts.mjs
node tools/performance/rosso-streams.mjs
node tools/performance/rosso-version.mjs
node tools/performance/rosso-wire.mjs http://127.0.0.1:12054/Bradd_VFX/ ../reference-4ea9d0b wire.json --full --reverse
node tools/performance/redline-frames.mjs startup http://127.0.0.1:12051/Bradd_VFX/ http://127.0.0.1:12054/Bradd_VFX/
node tools/performance/redline-frames.mjs settled http://127.0.0.1:12051/Bradd_VFX/ http://127.0.0.1:12054/Bradd_VFX/
~~~

## Pressure after 4ea9d0b

All eight changed files were verified on Pages. The public orbit check observed no 2048² viewport activation on three small movements, one after switching to Clay, another on return to Final and none on the next movement. Both motion settings passed. Desktop Lighthouse scored 87. Three live launches reached rendering at a median 3,808 ms with 9.19 MB transferred by four seconds. Normal playback GPU median was 5.52 ms across 1,170 samples. The earlier 16.3% GPU saving concerns camera inspection only. The whole-scene goals remain open.
