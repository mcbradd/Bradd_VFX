---
name: realtime-character
description: Rebuild and validate an editable rigged realtime character from film evidence. Use for Ashfall character, rig, material, camera, performance and export reviews.
---

# Realtime character creation

Start with the [current measurements](../ashfall-take.md), [research register](../character-search-audit.md) and [GF007 audit](../character-source-audit.md). Use the source film and its marked stills as the only evidence for this character’s design. The public examples inform process. A third-party skill or asset needs its own license and compatibility review. No extension, service or remote generation is required for this workflow.

## Establish the comparison

1. Use the private original, indexed from zero at 24 fps. Keep its 361 native 1280 × 704 frames, aligned depth estimates and visual comparisons outside the repository. Record a local content digest. Refuse a resized, interpolated or offset sequence. Keep any generated reverse angles labeled as hypotheses.
2. Fit one perspective camera to the fixed casement first. Check its near and far rails, fasteners and receding edges. Mark visor crown, chin, ear center, fan, shoulder apex, elbow, wrist lock and four tips. Record signed offsets in pixels in the original image coordinates. Check a second exposure before editing anatomy. Never stretch the render or align each crop separately.
3. Freeze the lens for character comparisons. Begin at 8. Review 0, 11, 16, 19–21, 41, 83, 103, 180–181, 192, 275 and 320 to separate contact, release, silhouette, expression through posture and recoil. Use identical time, light, exposure and camera for previous and candidate models. Compare an unlit silhouette, clay, cage, weights, delivery triangles and final materials. Check both profiles, low three-quarter, overhead and rear views. A repeated pose should render the same after a random seek.
4. Record what is visible, partly occluded and inferred. Here the visor hides face and hair. Match the shell, interior occlusion and reflection. No facial likeness can be verified. If a future shot reveals a face, first fit skull, jaw, orbit, eyelid, lip and ear landmarks in front, profile and oblique views. Test blink closure, teeth, speech and jaw motion in clay. Check the scalp line and hair masses before splitting into cards or strands. Inspect transparency, shadowing, collision and lower detail levels under motion.

## Build and keep the last useful result

| Checkpoint | Construction | Decision |
|---|---|---|
| Proportions | Model in millimetres, Y up, +Z forward. Export glTF in metres. Fit a simple pelvis, rib cage, clavicles and limbs around the window constraints. | Solve elbow plane and wrist reach with fixed lengths. Validate both hand targets at once. Keep rear hardware provisional. |
| Anatomy | Use [the extracted hand](../hands.md) for joint centers, webs and thumb saddle. Fit a continuous inner hand, then expand the liner for insulation. Preserve different knuckle heights, longitudinal strips, fold rows and a descending resting curl. | Check palm and dorsal sides. Inspect thumb opposition before flexing MCP and IP. Avoid adding a third visible phalanx. Preserve separate controls for independent contact. |
| Costume | Build hard pieces individually with flat faces, narrow bevels, wall thickness, inset seams, clips and return edges. Form soft cloth over the fitted volume. Use separate forearm lock, wrist seal and dorsal plate. Keep the shoulder cap clear of the ribbed sleeve and the pack supported by straps. | Test with materials disabled. If a silhouette or functional break disappears, return to geometry. One breathing hose connects to life support. The short jaw lead stays on the helmet. The window has no handle. |
| Topology and motion | Route quad loops along folds. Move extraordinary vertices away from compression. Assign rigid pieces to one owner, soft skins to at most four normalized influences. Distribute forearm twist and guide the elbow cup. | Test each joint in isolation, the loaded contact and deepest bend. Compare weights alone first, then connectivity, keeping each trial separately. Inspect compressed underside folds and exposed web tension independently. |
| Materials | Preserve the authored cage and UV order. Match high and delivery parts by name, freeze triangulation and tangent convention. Keep base color in sRGB, normals and packed ORM linear. | Compare under a moving key. Reject smooth shading across plate boundaries, projection across adjacent parts or unresolved visible seams. The current high-resolution relief is a surface bake. Independent sculpt projection remains outstanding. |
| Delivery | Build the private candidate. Check Blender source, fresh GLB import and actual WebGL. Preserve edge flags and part names for review while batching compatible geometry. | Inspect the delivered GLB in a clean scene. Test orbit, lighting, random seeks, touch, cancellation, full playback and fallback loads. One visible operator. No projected footage. |

## Reproduce

From the Pages repository set the variables in the [locked build instructions](../../tools/ashfall/pipeline/README.md). Use a separate empty work directory per candidate. The build hashes rest geometry, dependency versions and chart data. Motion edits can reuse the verified bakes. Changed connectivity requires new versioned UV checkpoints. Compare against a prior private work directory to reproduce a full build. Keep the original candidate and measurements when a new trial fails.

~~~powershell
& $py $tool build $work --blender $blender
& $py $tool verify $work --compare .
& $blender --background --factory-startup --python-exit-code 1 --python tools/ashfall/pipeline/reopen.py -- "$work/studies/ashfall"
& $blender --background --factory-startup --python-exit-code 1 --python tools/ashfall/arm/clearance.py -- "$work/arm"
& $blender --background --factory-startup --python-exit-code 1 --python tools/ashfall/arm/clearance.py -- $work
& $py tools/ashfall/operator/fit.py
& $py tools/ashfall/web_strain.py "$work/studies/ashfall" "$work/strain.json"
node tools/ashfall/check-take.mjs
node tools/ashfall/check-skin.mjs
node tools/ashfall/check-wire.mjs
node tools/ashfall/orbit-clearance.mjs
~~~

Use the first comparison only when the candidate is expected to match the checkout. Review and stage a changed candidate in an isolated checkout before pointing the viewer at it. Set `$site` to the reviewed site root with a trailing slash. Set `$frames` and `$depth` to the private source directories. The image tests ran separately under Python 3.14.6, NumPy 2.4.6, OpenCV 4.13.0, Playwright 1.60.0, Chrome 159 and FFmpeg revision 9c63742425. The capture records the browser and renderer. The proof records the tool versions, lens file hash, paired hashes and crop rectangles.

~~~powershell
python tools/ashfall/capture.py "$work/render" --site $site --views --profile
python tools/ashfall/assess.py $frames $depth "$work/render" "$work/proof"
python tools/ashfall/validation.py $frames "$work/render" "$work/hand-proof" --release
python tools/ashfall/arm/review.py $site "$work/arm-review"
python tools/ashfall/operator/review.py $site "$work/suit-review"
python tools/ashfall/operator/review_touch.py $site "$work/touch-review"
python tools/ashfall/player.py "$work/player" --site $site
~~~

Read `proof/index.html` for side-by-side, wipe and opacity review. The script checks each pair against both inputs and every overlay against the RGB average to half a code value. `assessment.json` lists failed measures and unverified domains. Review the individual failures even if the full-frame mean improves. The existing foreground masks estimate depth and include scenery. Inspect the film and the rendered outline independently. Run the same tests for coarse-pointer rendering with `--touch` on capture and a separate destination.

Use the raised-hand views in `hand-proof/index.html` to follow each exposure through frame 20. Compare `raised_hand_rgb_mae_percent` in the two proof files from before and after a motion change. Keep the camera and crop path fixed for both runs. Score the five-pad hold (0-11) separately from the wrist roll (12-20). The moving crop includes some glass and cuff. Verify pad gaps, thumb spacing and the wrist silhouette alongside its color error. Then inspect the fastest fingertip interval in the take log at normal speed and one frame at a time. A good contact pose can still snap on release.

## Acceptance and publication

* **Rebuild.** Match all nine runtime files in the pinned environment. Check 29 products between identical private builds. Validate Blender files by their evaluated geometry. Reimported vertex difference must stay below 0.01 mm. Keep one armature with expected tracks, no limb scaling and exact rigid ownership.
* **Glove volume.** Run `python tools/ashfall/arm/thickness.py` before and after a cage edit. Compare [the 14 transverse sections](../hands.md#measuring-insulation) with the fitted hand inside. Reject a section with no added width. Check the initial grip against the fixed fixture before baking and repeat on the exported animation. Inspect the web, thumb base, fingertip gaps, cuff opening and guard from both sides. A span cannot prove containment. Refit the grip, check the first unloaded frames and repeat both clearance sweeps before accepting new UV charts.
* **Fit.** Require all four tested near pads on the seal through 16 and all five far pads, including the thumb, on moving glass through 11. Each gap must be between 0 and 2 mm. Require zero unapproved rigid collisions and zero sampled plane crossings. Report uncovered pairs, edge extremes, pinching and slips separately. Test the closed glove and the release for nonadjacent liner intersections. A pad can reach its intended surface while the web folds into the palm. Review any visible collapse even if a numerical test passes.
* **Appearance.** Require all four event offsets to be zero and all 61 wake tip detections present. Require every measured regional error and mean mask disagreement below 8%. A shot outside those limits remains a WIP. Review actual silhouette, material boundaries, finger volume and hidden views separately. Do not infer geometric accuracy from RGB error.
* **Playback.** Check 24 fps against 41.67 ms per exposure. Record warm and cold starts, missed exposures, resident textures, geometry and animation transfers. Run on physical phone, tablet, laptop and workstation. Emulated viewports cover interaction only. Reduce texture size, overdraw and hidden geometry first, then compare any LOD change against the same projected outline and bend tests.
* **Release.** Follow repository publication instructions. Use the packed gallery checks and verify the deployed URLs, hashes, viewer and controls. Publish the approved deliverables or a clearly labeled review build. Keep private proofs off Pages. Report regressions, inferred features and untested devices explicitly.
