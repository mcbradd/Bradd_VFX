# Pressure • BoilerBoom shot specification

[Play the study](https://mcbradd.github.io/Bradd_VFX/studies/lab/?study=smoke) · [Watch with the original soundtrack](../studies/lab/smoke.mp4) · [Inspect the rig](../studies/lab/boiler.js) · [Inspect the shaders](../studies/lab/boiler-fx.js)

![Rendered relief jets and firebox](../studies/lab/smoke-stage.webp)

Pause at 6.5 seconds and drag around the two vents. Switch between Steam and Firebox to trace each source. For the failure, compare the intact drum at 13.8 seconds and the exposed core at 14.2 in Split. Reset the camera to return to the directed shot.

| Build notes | What to inspect |
| --- | --- |
| [Film comparison and performance](pressure-fidelity.md) | Prioritized gaps, research, acceptance criteria and measured differences |
| [Camera and optics](pressure-optics.md) | Camera fit, focus marks, light placement, exposure, capture settings |
| [Foundry construction](pressure-foundry.md) | Dial motion, jacket sections, room cutaways, surface maps and provenance |
| [Steam, smoke and fire](pressure-effects.md) | Turbulence bake, ray integration, cinder trajectories and cost measurements |

## Reading the reference

The supplied BoilerBoom clip contains 361 progressive frames at 24 fps, 1888 × 1072, BT.709, and stereo AAC at 32 kHz. The final frame begins at 15.000 s. Use frame zero as the origin and loop at 361/24. Review samples every half second, then every eighth second during the final two seconds. Timing below is approximate. The preview uses the supplied stereo audio and freshly rendered 3D frames. The source video, embedded cover, and review sheets remain private.

| Source time | Visible cue | Direction for the realtime take |
|---|---|---|
| 0–1.5 s | Three ivory gauges recede into the room. The left one dominates. Needles swing clockwise and the warning region becomes conspicuous. | Keep the scale fixed. Animate the warning sector and give each hand its own pivot, a slight lag and a rebound. |
| 1.5–3.5 s | A white stream enters from the right. A warm reflection runs along the gauge rims. | Move right and back past the brass manifold. Uncover the lateral outlet before the firebox dominates. |
| 3.5–6 s | Open furnace appears under the pale stream. Short orange puffs travel almost horizontally. | Delay the darker exhaust until the grate is readable. Light the inside of the open hatch and let the initial momentum carry the smoke forward. |
| 6–8 s | Low three-quarter view exposes bands around a long shell, upper vents and ceiling pipework. | Separate the front and crown plumes in depth. Keep the crown outlet in view during the tilt. |
| 8–10.5 s | The horizontal jet dwindles. Dark smoke curls upward and pools overhead. | Pulse dark exhaust through the stack, turn the column under the roof and keep the soot there after the horizontal stream subsides. |
| 10.5–13.8 s | A narrow orange seam appears along the side. The far wall warms. Gauge bank remains at left. | Propagate heat toward the back. Rock the drum over its supports. Lower the viewpoint, hold the horizon slightly canted and reserve headroom for the flash. |
| 13.8–14.2 s | A very fast room-wide flash, multiple bright lobes, dark airborne fragments. | Start the release at 13.90 s between frames 333 and 334. Lift the drum off the saddle and peel the flexible jacket away in sections. Kick the camera as the flash arrives. |
| 14.2–15.04 s | Cooler outer clouds occlude the bright center. Large debris passes close to the lens. | Decay the light faster than the cloud. Preserve dark silhouettes against the warm interior. Hard cut back to the gauges. |

## Sound and motion

Play Sequence with the speaker enabled. The browser may require a click before sound starts. The other modes isolate visual contributions while the same mix plays. Muting preserves all motion cues. A seek pauses the take. Resume and the audio follows the new time.

| Seconds | Check against the soundtrack |
| --- | --- |
| 0.10 | Initial clack, short damped needle kick |
| 1.53 | Hiss rises during needle recoil. Moisture becomes visible downstream of the lateral relief seat. |
| 3.94 and 7.49 | Furnace surges. The hot exhaust travels away from the grate, then coasts while the next column rises. |
| 9.75 | The top cloud lingers as the seam and rear bounce warm. |
| 13.57–13.90 | Rising hiss, pressure flex and lens vibration precede the flash. |
| 13.90–15.04 | Light breaks through the seam. The pressure wave moves the camera, panels peel and the floor surge overtakes the lens. |

[Audio analysis](../tools/pressure_audio.py) folds a copy to mono and samples a 64 ms Hann window at each of the 361 frame times. The 40–240 Hz and 3.2–12 kHz bands are independently scaled in decibels between their 12th and 97th percentiles. [Cue evaluation](../studies/lab/boiler-cues.js) interpolates those two envelopes. Authored windows select the physical event so a bass hit cannot trigger the wrong valve. These bands mix many sound sources and cannot recover individual stems.

[Playback](../studies/lab/boiler-player.js) keeps the original media element through the handoff to the canvas. When sound is on, the scene samples the media position every animation frame. A stall skips ahead to the audible timeline. The slider only displays time. This approach follows the [W3C guidance on synchronizing media events](https://www.w3.org/TR/media-timed-events/). When muted, the live view can pause the decoder. Free orbit, pass switching and intensity never restart the mix.

## Matching the move

The receding dials constrain the first camera pose much more tightly than the walls. Start by fitting the three projected rims and the spacing between their centres. Use the lamp housings, grate and drum to constrain the retreat once the bank leaves the foreground. The [camera rail](../studies/lab/boiler-camera.js) stores position in metres, yaw, pitch, roll and focal length. A smooth change of velocity between marks keeps the close-up from juddering. The working coordinates use +Y up and +Z out through the grate.

An assumed 65 mm gate gives an effective lens range of about 36–50 mm. Neither lens metadata nor absolute scene scale can be recovered from the supplied framing alone. Keep the 118∶67 picture intact across breakpoints. The directed focus plane passes from instrument to instrument, across the relief outlet and grate, then up to the crown and back down the seam. Orbit around the point where that plane meets the optical axis. Use the same near and far distances (0.05 and 120 m) when reconstructing depth in every pass.

## Constructing a seekable shot

1. **Fit the metal to the camera.** The three dials sit about 0.51 m apart. Give the glass, hand, rim and face distinct depths so their overlaps change in an oblique view. Cut a real opening through the boiler front and model the grate and door interior. Carry each strip of banding and its fasteners with its own jacket section. Check the construction in Clay and Mesh.
2. **Separate the finishes.** Read the dial and casting artwork in sRGB. Keep the tooling normals and packed occlusion, roughness and metalness linear. Let a moving warm highlight reach the gauge cases before it reaches the drum. The [Three.js metallic-roughness model](https://threejs.org/docs/pages/MeshStandardMaterial.html) makes the foundry reflection respond to both viewing angle and surface finish.
3. **Evaluate the shot clock.** Compute the hands, lights, seam opening, plate rotations, flying metal and cinders from absolute time. Set blast age to shot time minus 13.90 seconds in Sequence and Rupture. This makes frame 334 the first sampled frame of the blast. Use a common time and camera on both sides of the comparison wipe. A backward seek must restore every attached part.
4. **Shade solid surfaces first.** Use the workshop environment, cool overhead key, practical lights and local furnace and flash sources. Collect linear colour and readable depth, with half floats where available. Depth limits the travel of rays through the gas. This keeps a valve on the near side of its own plume visible when the camera moves around it.
5. **Integrate each plume.** Model the extent and travel of the jets, exhaust and blast lobes separately. Deform them with a periodic curl field. The field gives a repeatable swirl on reverse seeks, following [Bridson, Hourihan and Nordenstam](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf). The separation of large-scale form from finer volumetric structure draws on [Nubis³](https://www.guerrilla-games.com/read/nubis-cubed). At each ray step use the surviving light fraction times `1 − exp(−optical depth)` as the contribution weight. [PBRT describes the transmittance model](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance).
6. **Focus the combined image.** Apply short-range contact shading to solid surfaces. Composite premultiplied gas in linear light and use its opacity to blend between solid and gas depth for focus. Keep near blur separate from far blur to reduce background colour bleeding over the gauge rims. The [depth-of-field survey](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-23-depth-field-survey-techniques) explains the limitations of a single depth per pixel. Evaluate camera motion over 1/48 second. Spread bright light through six reduced resolutions before compressing highlights and converting to display colour.

The result is an authored failure sequence. Flow, sheet motion and debris are deterministic approximations. Flame colour and brightness have no calibrated temperature or pressure scale. The shutter accounts for camera movement and the translation of the four closest pieces. Smaller fragments and spin use no additional velocity buffer. Thin objects and overlapping gas layers can share one representative depth, and camera cutaways expose areas outside the reference view.

## Rebuild and verify

Run these from the Pages repository with the site served at the indicated mount. Use an HTTP server with byte-range support so media seeking works. The render script reads the existing preview’s stereo track by default. For the initial capture, point the BOILER_SOURCE environment variable at the supplied file. The encoder copies only AAC, omits source metadata and replaces the preview after a successful encode. The first two optional commands regenerate the four 1024² surface maps and the 64³ flow texture. For dependencies and the retained enamel normal see the [construction notes](pressure-foundry.md) and [credits](../studies/lab/credits.md).

```powershell
python tools/pressure-iron.py
python tools/pressure-media.py
python tools/render-lab.py http://127.0.0.1:8791/Bradd_VFX smoke
python -B tools/check-pressure-media.py
python -B tools/compare-pressure.py $env:BOILER_SOURCE studies/lab/smoke.mp4 --strict
python tools/check-pressure.py http://127.0.0.1:8791/Bradd_VFX
```

The media check verifies packet identity against the supplied mix, regenerates the timing curves and measures the light rise at frames 334–340. The preview samples all 361 frames at 1888 × 1072, including the last frame at 15 seconds. The 6.5-second frame also supplies the full poster and 288-pixel menu thumbnail. The interactive renderer caps the initial drawing buffer at about 1.24 million pixels and the gas pass at about 336,000. After sustained frames over 39 ms the player reduces the drawing resolution. It restores detail gradually after 200 fast frames. Capture uses a fixed resolution and finer sampling, so fine edges can differ from the live canvas.

Follow the [lab release checks](effects-lab.md) locally and on the public URL. Verify that pausing the preview and entering 3D preserves the time. Inspect the two outlets at 6.50 seconds, the glowing joint at 11.80, the flash at 14.05 and the cooling cloud at 14.80. Rewind through the break to 6.50 and compare pixels in the same browser at a fixed resolution. Exercise all four variants, five passes, both intensity limits, split drag, camera reset and reduced motion. Mobile browser emulation checks layout and controls. Measure physical devices separately before quoting mobile performance.
