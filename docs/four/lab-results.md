# Effect studies | Home shortcut

K08 uses the existing Reset camera button when the focused canvas receives an unmodified Home press. The shortcut is announced in the canvas label and through `aria-keyshortcuts`. Disabled controls, modified presses and text composition retain browser behavior. Holding Home triggers a single reset. [Viewer](../../studies/lab/lab.js) · [Canvas](../../studies/lab/index.html)

K15 passed on all 12 local routes in Chrome 159.0.8154.113 through Playwright at 960 × 640 with reduced motion. For each of the nine studies, select the second variant, move the timeline one step, orbit, zoom and press Home. Verify one reset click, the same time and intensity, the same selected variant and render pass, and paused playback. Shift+Home did not invoke reset. Home on the timeline returned it to zero without another camera reset. [Routes](labs.txt)

Surveyor retained the Rig pass, exited Route view and closed the Inspect pistons readout on the three separate deep links. Deadbeat returned to the same paused canvas pixels after orbiting. Both comparison captures used the focused canvas so the focus outline matched. A second Deadbeat check confirmed that the timeline continued advancing during playback after reset.

The project camera control check passed for the label, SVG and responsive layout. These results cover local browser behavior. [Camera check](../../tools/check-camera-controls.py)

## Live verification

Chrome 159.0.8154.113 at 960 × 640 loaded the published HTML, viewer, machine loader and both scene modules byte for byte from release `d8bc8cf`. On Long grass and Deadbeat, orbiting changed the paused image and Home restored identical canvas pixels. The selected variant, intensity, pass and time stayed fixed. Timeline Home returned to zero. Deadbeat continued playing through a second reset. [Long grass](../../studies/lab/?study=meadow) · [Deadbeat](../../studies/lab/?study=clock)
