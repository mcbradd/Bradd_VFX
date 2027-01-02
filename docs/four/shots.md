# Gallery shots and camera review

The eight links below use the homepage destinations. The gallery accepts both a query and a hash. Its shared camera reset clears orbit, pointer offsets and drag state, then redraws. Reset all also changes the clock and effect settings. The renderer uses the current shot, exposure and pass to decide whether to draw a new frame. [Home collection](../../index.html) · [Gallery controls](../../studies/site.js)

## Shared keyboard trial

Apply K08 through the existing Reset camera handler. Give the interactive view a focus target and expose Home in its accessible instructions. Limit the shortcut to the focused view and an enabled reset control. Preserve browser behavior on sliders and links, and keep the Orrery’s existing movement keys. Use K15 to pause, record the frame and pass, drag to orbit, press Home and compare the resulting view with the reset button. Check a slider separately with Home and verify that only its value moves to the minimum. Test direct entry and the Redline homepage handoff. [Camera and browser research](interaction.md) · [Gallery markup](../../studies/index.html)

## Redline

The road and airborne rain share lamp positions. The road shader broadens distant crests according to their projected footprint. A K03 noise field could vary wetness, but an independent pattern would make the road response drift away from the rain. N20 and X11 could supply a static paint mask for the car. Reject a full material bake because the red neon must move across the body as the camera orbits. W16 traffic simulation adds a driving environment to a directed drift with its own timing. Check the reflected lamp streaks at the same steering position before and after reset. [Redline](https://mcbradd.github.io/Bradd_VFX/studies/?shot=redline) · [Rain field](../../studies/redline-rain.js) · [Car lighting](../../studies/redline-light.js)

## Ashfall

At 24 frames per second, a free-view launch starts at frame 111 and advances the performer, recoil and bow together. The cinematic path selects a frame independently of the inspection camera. Use A01, C01 and F01 to inspect the hand against the hatch immediately before release and follow the recoil through the window. The standalone arm’s cylinder measures grip calibration. A separate shot review must establish actual contact with the hatch. Reject replacing the take with a generic motion clip because its finger timing would change the release. N07 belongs in an offline asset comparison with named parts and pose data intact. [Ashfall](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Shot clock](../../studies/ashfall.js) · [Contact review](poses.md)

## Undertow

K01 targets the narrow specular contribution in the Three.js ceiling shader. The existing facet calculation combines grazing angle, swell, ripple and chop. Estimate the pixel footprint from the screen derivatives of that final facet, broaden the Gaussian and normalize its amplitude. Use X12’s blind comparison at a fixed camera, intensity and exposure, then repeat at a smaller viewport and on adjacent frames. Look for steadier glints with the same broad reflection and readable diver. Reject the change if the ceiling loses definition or the highlight moves. K02 would duplicate the existing depth-based focus and glow. W20 would need a seekable history of its evolving surface. [Undertow](https://mcbradd.github.io/Bradd_VFX/studies/?shot=undertow) · [Water lighting](../../studies/undertow/water-light.js) · [Shader trial](light.md)

## Flux

The renderer uses 192 segments below a 600-pixel short edge and 320 otherwise. A tap samples a small depth-tested buffer to pick the front strand. K04 could supply sparks, but a second particle system would need to agree with the selected strand and trail phase. N19’s fixed-view atlas would lose the intervening depth when the ribbons cross. Reject both additions. Use L10 to compare the same overlap at either side of the segment threshold and verify that orbit and reset preserve the strike. [Flux](https://mcbradd.github.io/Bradd_VFX/studies/#flux) · [Strand renderer](../../studies/flux.js)

## Monolith

The portal reveals a second river valley. The lake samples a reflection texture while the traveler’s cloth bends with the wind control. W20 could add propagating ripples, but it would require a reproducible surface state for each exposure. A K10 rigid-body simulation would need a separate cloth model and collision geometry. K03 noise could vary local gusts at the cost of the shared wind rhythm. Reject these substitutions. Check the cape silhouette and the position of the reflected portal at a low orbit with the wind slider held fixed. [Monolith](https://mcbradd.github.io/Bradd_VFX/studies/#monolith) · [Portal and cloth](../../studies/monolith.js)

## Eclipse

The shader shortens its ray steps near periapsis and tests each segment against the disc plane. Two flows exchange weight to avoid a visible texture restart. W08 could supply a catalog of stars for an observational scene. Here the projected disc and its pulse establish the composition. An R12 background gradient would bypass the bending path, and a K03 replacement field could alter the flow handoff. Reject those changes. Inspect the far arc at a grazing view, then reset and confirm that the disc retains its phase. [Eclipse](https://mcbradd.github.io/Bradd_VFX/studies/#eclipse) · [Ray integration](../../studies/eclipse.js)

## Bloom

The flower grows in object coordinates. Its canopy shadow sampler follows the changing silhouette, and the water cap shifts the visible ribs underneath. W07 branches suit woody plants. N20 could supply static surface maps, but those maps would need to follow each unfolding petal. K02 glow could veil the fine ribs behind the water cap. Reject all three changes. Check the overlap of the stamens and the displacement under a droplet before and after camera reset at the same growth stage. [Bloom](https://mcbradd.github.io/Bradd_VFX/studies/#bloom) · [Petal shading](../../studies/bloom.js)

## Orrery

The 15-second camera cycle couples distance, elevation and lens. Directed and inspection framing use different radii, and the compact layout reserves room for controls. K09 easing would need to reproduce those relationships in both directions. W08 astronomical data would change the decorative instrument’s transit. K02 would add a second defocus pass to the existing sample resolve. Reject these integrations. Apply H04’s timing review at the approach, closest view and return. Confirm that Home clears manual offsets without restarting the transit or changing the selected comparison pass. [Orrery](https://mcbradd.github.io/Bradd_VFX/studies/#orrery) · [Camera and exposure](../../studies/orrery.js)
