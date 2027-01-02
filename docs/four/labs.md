# Effect studies | suitability and trial criteria

The nine studies share a viewer, but their variants change different parts of the scene. The following decisions use the shipped code and the 36 named variants. The comparisons describe proposed checks. [Study definitions](../../studies/lab/studies.js) · [Viewer](../../studies/lab/lab.js)

## Camera reset across nine studies

Trial K08 with the existing reset handler. Once the scene is ready, an unmodified Home key on the focused canvas should invoke the enabled Reset camera button. Add the shortcut to the accessible instructions and expose it through `aria-keyshortcuts`. Leave native Home behavior intact on the timeline and other ranges. The existing viewer already has arrow orbit and keyboard zoom. A new camera controller would duplicate its pitch limits, distance rules and Surveyor view transitions. [Camera controls](interaction.md#k08--camera-controls) · [Canvas](../../studies/lab/index.html)

Use K15 to pause each study, choose a variant, orbit and zoom, then press Home. Check the restored framing against the button result. Verify the time, intensity, variant and pass remain selected. Check the timeline separately with Home. For Surveyor, test all three deep links. Route view should clear its overhead flag, Inspect pistons should close the readout, and Rig should retain the diagnostic pass. [Route view](../../studies/lab/?study=walker&view=route) · [Inspect pistons](../../studies/lab/?study=walker&view=pistons) · [Rig](../../studies/lab/?study=walker&view=rig)

## Tide pools

**Swell** establishes the base wave and wet rock. **Breakers** raises the initial amplitude multiplier from 1.35 to 2.2. **Rain** activates the ripple map. **Impact** schedules individual stones and samples the wave at each entry. Compare the left slab immediately before and after 5.72 seconds, then reverse the seek. The reflective film should recede ahead of the darkening in the pores. [Water state and drainage](../../studies/lab/water.js) · [Shower](../../studies/lab/shower.js)

Reject W20 as a replacement. Its live height field would need a replay path for wetness, foam and delayed stone contacts on a backward seek. K03 can vary fine ripples but cannot supply those histories. Reject N06 on the source rock until the reduced silhouette and contact heights match at the same angle. The working gap between the rocks determines where the crest curls. [Water comparison](simulation.md#w20-webgl-water)

## Pressure

**Sequence** couples the gauges, jets and shell failure to the soundtrack. **Steam** suppresses the fire and flash. **Firebox** keeps heat without triggering the rupture pulse. **Rupture** exposes the split, with the viewer advancing an early active selection to 13.35 seconds. Compare the chimney at 11.8 seconds and the seam between 13.3 and 14.2 seconds. The 361-sample cue tracks use a 24 fps clock. [Cues](../../studies/lab/boiler-cues.js) · [Light and shell](../../studies/lab/boiler.js)

Reject K12 for a second audio clock and N18 for a separate emitter timeline. Neither would preserve the existing gauge and flash timing automatically. K02 bloom could hide the opening seam at peak brightness. Inspect Split before changing the flash envelope. H04’s contact review fits the seam and lift, with the existing time slider supplying the comparison.

## Flash point

**Open flame** establishes the orange light. **Gas jet** shifts the lamp and bounce toward blue and suppresses glowing coals. **Wind** moves the lamp and tips the flecks. **Smolder** lowers the source, shortens fleck travel and increases coal emission. At one paused time, compare the steel rim and the first visible flame layer from a low angle. [Flame volume and light](../../studies/lab/plume.js)

Reject a K04 particle replacement or N19 fixed-view export for the main flame. A camera-facing layer would hide the change in occlusion as the viewer crosses the rim. K03 alone would change the noise pattern without solving a depth or lighting error. Retain the existing coupled flicker until a visible mismatch appears.

## Spool up

**Idle** and **Throttle** use two and sixteen nominal turns at unit intensity. The shader-independent stage motion alternates direction and closes over 18 seconds. **Explode** separates the stages and extends the shaft. **Inspect** opens the shell over the cycle. Pause on the separation and orbit past the intake to compare the blade highlights, shaft center and stage spacing. [Turbine construction and animation](../../studies/lab/engine.js)

Reject K09 independent tweens because the same phase controls rotation, shell opening and separation. Reject N06 and L01 automatic reduction on the blade profile. The moving highlight reveals the twist, so even a small change to the tip or normal field changes the lesson. Q05 can inspect a static export but adds no evidence about the animated assembly.

## Mantle

**Satin** sets the baseline sheen. **Silk** turns the anisotropy direction by a quarter turn. **Linen** switches weave maps, strengthens bump and reduces wind. **Gust** multiplies wind by 1.65. Match the moving crown across the four variants and compare the free hem in Split. The surface follows the analytic sphere, with normals rebuilt from the deformed mesh. [Fabric and contact](../../studies/lab/silk.js)

Reject K10 rigid bodies and N11 secondary bone motion for this drape. Neither supplies the existing continuous sheet or a history-independent seek. X03 can guide a separate animation bake, but that would lock the live wind control. N20 can author a weave sample if the linen pattern fails close inspection. The existing material already changes weave and sheen together.

## Surveyor

**Walk** sets a 0.64 speed and 1.26-second cycle. **Scurry** raises speed to 1.25 and shortens the cycle to 0.74 seconds. **Crouch** reduces clearance to 0.88 and lift to 0.16. **Wide stance** increases radius to 2.64 and pulls the camera back. Check the loaded tripod when switching variants, then lower Grip and compare the red slip marks. [Gait parameters](../../studies/lab/surveyor-gait.js) · [Diagnostic rendering](../../studies/lab/surveyor.js)

**Rig** exposes the knee poles, landing targets and load bars. A01’s contact review fits the planted foot, while X04 automatic rerigging risks changing the piston attachment points. **Route view** exposes the path around the boulder. W02 and W06 would introduce geographic coordinates into a local procedural surface. **Inspect pistons** links the visible stroke to the distance readout. Preserve the pin positions and full-view reset. Reject K10 and K11 replacement until a missed landing or measured terrain query cost warrants changing the existing foot solver.

Trial N19 on the translucent haze only. Export an original expanding puff with a transparent border and non-looping timing. Select its frame from existing age, preserving the seeded landing and bouncing chips. Compare a single contact in Final, orbit, and seek back to the same step. Check the edge against a dark rock and the bright slope. Record the added bytes. Reject a square edge, a detached puff, temporal popping or a download with no visible improvement. Effects and Rig should still expose their diagnostic geometry. [Haze and chips](../../studies/lab/surveyor-dust.js) · [Export criteria](world.md#n19--tsubunova)

## Long grass

**Breeze** carries a traveling wave. **Still air** removes the bend. **Gale** raises the gust amplitude. **Ripples** uses distance from the origin. The 56,000 blades share a tapered mesh and root-based deformation. Preserve the single beauty draw and the same wind in depth, Clay, Mesh and Split. Reject W07 tree geometry for the grass and a second L06 instancing pass. [Grass and fence](../../studies/lab/meadow.js)

Trial K01 on the thirteen fence posts. Use a separate deterministic stream keyed by post index to vary timber width, height and grain offset. Keep both wire runs attached at the existing heights, with every post extending beyond the upper wire. Preserve the existing grass random sequence. Reuse the wood texture with per-post UV offsets and inspect the end grain at a grazing angle. Compare the same paused Still air and Gale frames at the fence, then turn toward the hillside. Reject any floating wire, visible grain seam or changed grass placement. [Shared seed](../../studies/lab/common.js) · [Dock reference](light.md)

## Deadbeat

**Sweep** follows continuous elapsed time. **Tick** quantizes the driver to five steps per second before applying the ratios. **Reverse** changes the sign of the phase. **Explode** offsets the assemblies and bearing bridges. Compare the smallest and largest wheels at the same slider position, including either side of a tick boundary. [Clock train](../../studies/lab/clock.js)

Reject K09 and Q10 per-wheel easing because independent interpolation can drift across a seek. Q12 could explain the ratios in a diagram but would duplicate the cutaway without showing the actual tooth engagement. H04’s timing check fits the existing shared clock.

## Breakdown

**Arc** advances five patterns per second. **Slow** advances one. **Cascade** adds five paths between the same endpoints. **Hot wire** turns the channel and lights orange. Pause at a flash and orbit to check the depth between branches. Return to the same time and verify the electrode contacts, copper reflections and ceramic highlights. [Channel generation and lighting](../../studies/lab/arc.js)

Reject K04 free particles and N18 or N19 baked discharge layers. The seeded curve has fixed endpoints, and the middle light follows a point on the path. A separate emitter or texture could drift away from that light. K03 noise would need the same endpoint constraints and repeatable seed to preserve the current scrub behavior.
