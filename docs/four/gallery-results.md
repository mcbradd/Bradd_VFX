# Camera reset across the gallery

K08 uses the existing Reset camera action. When the scene is ready, Tab can reach the artwork and a drag gives it keyboard focus. Press Home there or on the reset button. The button tooltip and accessible instructions name the shortcut. Camera reset clears orbit and pointer offsets while retaining the selected shot, frame, playback state and effect values. The shortcut uses the existing viewer controls without a new package. [Gallery](../../studies/index.html) · [Keyboard handling](../../studies/site.js)

## Local browser checks

K15 ran in Chrome through Playwright against a local HTTP server at 960 × 600 with reduced motion. All eight shots reached a live renderer. Home on the focused view invoked the reset handler once. Shift, Control, Alt and Meta with Home left the reset count unchanged. Home on the focused frame or intensity slider moved that slider to zero. The playback label and sampled slider values stayed fixed through the camera reset. No page errors appeared.

| Scene | Sampled interaction |
| --- | --- |
| Redline | Paused at frame 80. Drag and Home each changed the view. The resulting canvas matched the reset button capture. |
| Ashfall | Paused at frame 80. Home kept the frame and playback state. |
| Undertow | Paused at frame 80. Home kept the frame and playback state. |
| Flux | Intensity 73%. Orbit changed the image. Home restored the initial canvas pixel for pixel. |
| Monolith | Intensity 73%. Home preserved the setting and paused state. |
| Eclipse | Intensity 73%. Home preserved the setting and paused state. |
| Bloom | Intensity 73%. Home preserved the setting and paused state. |
| Orrery | Paused at frame 80. Drag followed by D changed the orbit. Home and the reset button produced identical canvas captures. |

The initial and restored desktop images differed in Redline and Orrery. The post-reset captures matched the button in both cases. A second Redline run at 390 × 844 with emulated touch confirmed drag, focus and reset. The restored image matched the initial canvas and the button capture. The gallery pack check passed locally. [Shot decisions](shots.md)

## Published Redline check

Chrome 159.0.8154.113 at 960 × 600 played the homepage video preview and switched to Live 3D. Pausing showed Paused · 3D. Resuming and following Open scene loaded the interactive Redline shot. A second tab opened the shot directly with reduced motion. The live gallery HTML matched commit `d8bc8cf` byte for byte. [Homepage](https://mcbradd.github.io/Bradd_VFX/) · [Redline](https://mcbradd.github.io/Bradd_VFX/studies/?shot=redline)

Both routes reached the live renderer. Dragging focused the artwork. Home changed the camera and kept the shot paused at frame 80. The canvas matched the Reset camera button capture pixel for pixel in both runs. Home on the focused timeline moved it to frame zero. Neither run reported a page error.
