# Pressure camera and optics

[Play the study](../studies/lab/?study=smoke) · [Camera path](../studies/lab/boiler-camera.js) · [Optical passes](../studies/lab/boiler-post.js) · [Capture script](../tools/render-lab.py)

## Staging the shot

The 361-frame take uses a single moving perspective camera. The film and interactive stage share a 118∶67 gate. Controls sit below the picture, so the foreground manifold, top vents and floor reflection stay in frame on a phone. The supplied reference and side-by-side review sheets stay private.

The camera path was fit against manually read gauge centres, projected bezel radii, lamp positions, the firebox and the top of the drum. A least-squares fit penalized changes in rail velocity. A second fit used the rendered shot, with a penalty for abrupt changes in camera speed. The updated bank and tighter lens reduce the rapid shrinkage of the gauges in the pullback. At 3.5 seconds the horizontal field of view changed from 87.35° to 78.28°. The camera moves farther around the firebox during the reveal to keep the rear shoulder in view. The gauge bank had to turn nearly perpendicular to the boiler face to reproduce the receding ellipses while keeping the pan continuous. The lens widens during the pan and tightens as the camera drops toward the floor. The rail includes the turn around the firebox and the change in height. Some valve locations, lamp spacing and the length of the exposed shell differ from the reference.

The editable source is the rail array and the adjustments in `pose()`. Each row gives shot time, XYZ position in metres, yaw, pitch, roll in radians and focal length in pixels at 354 pixels of image width. Time-aware cubic Hermite interpolation joins the marks. The measured framing constrains the design, while the gate, world scale, lens and aperture are estimates. Replaying the shot needs no external tracking data.

| Time | Camera and focus |
| --- | --- |
| 0–1.4 s | Hold on the first needle from about 2.09 m above the floor. The lens starts near 44 mm at f/3.57. |
| 1.4–3.2 s | Pull focus across the next two glass faces while a moving amber reflection crosses the fittings. |
| 3.1–5.8 s | Track past the bank, open to f/1.34 and rack from the relief outlet to the firebox. |
| 6.6–9.6 s | Tilt up the crown vent and chimney as the camera descends. |
| 9.6–13.8 s | Pull back along the drum, rack to the glowing longitudinal joint and settle close to the floor. |
| 13.90–15 s | Add a short damped angular impulse. Follow the expanding front of the cloud with the lens near 51 mm at f/1.78. |

Manual orbit and zoom pivot around a point on the current focus plane. Reset restores the directed view. All animation and optical noise depend on shot time, so a seek to the same time reconstructs the same image.

## Camera calibration

The working gate for landmark measurements is 424 × 241 pixels. The shot runs at 24 fps with frame zero at the first exposure. A reference point expressed in camera space as (X, Y, −Z) projects to (212 + fX/Z, 120.5 − fY/Z). Here f is the focal length in pixels at the working gate. The rail stores f at 354 pixels of width. Convert back to vertical field of view for playback. [Three.js PerspectiveCamera](https://threejs.org/docs/pages/PerspectiveCamera.html) · [OpenCV camera projection](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html)

Fit the three glass centres and their projected diameters first. Keep the gauge bank rigid during the traverse. Track the firebox, front rim, rear silhouette, lamps and foreground post separately as they enter. Penalize changes in camera velocity between marks. The top of the drum should move from about y = 30 at frame 120 to y = 105 at frame 240 before rising to y = 80 near frame 330. At frame 330 the opening is near (159, 165) and the right post occupies the last 35 pixels. The left gauges return as the camera retreats. Keep the low viewpoint through the flash and test the impact against the frame-to-frame movement of the post.

Compare held-out frames as well as the fitted marks. Measure horizontal and vertical position errors against the corresponding gate dimensions. Compare diameter and width errors against the reference feature itself. For the dials, check the needle tip and counterweight separately and measure the angle from twelve clockwise. Check the rack on the glass, relief outlet, firebox and seam at full capture size. Repeat the comparison after any change to the vessel or the focus plane.

## Instrument timing

The gauge centres are 0.56 and 0.50 m apart. Each barrel has its own yaw, so the rims project to different ellipses during the pan. The glass, printed face, central spindle and counterweight sit at different depths. The valve axes diverge in plan. Each shaft stays horizontal through its seal and meets the wheel at a right angle. The [face generator](../tools/pressure-iron.py) draws the graduations, lettering and edge stains. The red arc fills clockwise as the hands rise.

The [instrument assembly](../studies/lab/boiler-dials.js) uses 56 frame-by-frame poses on the first hand, blending into the longer movement over seven frames. The other two movements sample their own delayed positions at tenth-second intervals. The first hand reaches its stop near frame 34, swings back through twelve around frame 45 and decelerates toward the left side of the dial. The other two hands lag by a small fraction of a frame. The angle and warning arc both come from shot time, allowing repeated seeks.

## Lens and light

The camera uses an assumed 65 mm wide gate. With focal length *f*, f-number *N*, focus distance *S* and linear camera-space depth *z*, the signed blur diameter in metres is `f² × (S/z − 1) / (N × (S − f))`. Multiplication by image width divided by twice the gate width converts that diameter to pixel radius. Focus uses axial distance to the subject. Both the solid surface and the opacity-weighted depth of the vapor use the same camera near and far planes. [Physically Based Rendering, projective cameras](https://pbr-book.org/4ed/Cameras_and_Film/Projective_Camera_Models)

A 2048² shadow map carries the overhead key. The foundry environment, cooler sky fill and rim light shape the metal. Local lights approximate the gauge reflection, furnace, lamps, rear-wall bounce and failure flash. A wide spotlight rises over 55 ms and throws light away from the front plate to retain the dark silhouette. The short-range contact term samples ten neighbouring points in view space during capture, seven in desktop playback and five on coarse pointers. The lights are art-directed and contact shading sees only surfaces in the current view.

The compositor combines premultiplied vapor with shaded geometry in linear light. A four-tap upsample rejects gas behind the visible surface and preserves its opacity-weighted depth near edges. Six progressively smaller images carry light diffusion and foreground radius information. A spiral gather separates near coverage from far blur, rejects samples outside their blur discs and mixes the foreground over the background. A moving foreground edge can expose missing background samples, so the approximation is least reliable around thin wires and nearly opaque steam. [AMD FidelityFX depth of field](https://gpuopen.com/manuals/fidelityfx_sdk/techniques/depth-of-field/)

The shutter evaluates the camera 1/96 second before and after the displayed time. It uses the resulting projected displacement for a centered 1/48 second exposure. Free orbit closes to f/16 and disables the directed shutter smear. Depth limits hot-air refraction to surfaces seen through the plume. A short metering lag holds the first flash before the image darkens and recovers. The four iron pieces passing nearest the lens use independent projected velocities from their ballistic paths. Smaller fragments use camera motion alone. Broad warm halation surrounds intense light sources before the display curve compresses highlights. Angle-dependent falloff, a cooler shadow tint and slight image grain finish the image. [GPU Gems 3, motion blur](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect) · [GPU Gems, real-time glow](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-21-real-time-glow)

Clay and Mesh bypass the optical passes for direct geometry inspection. Split renders Clay and the processed image with a common camera, then limits their visible regions with the wipe. Effects keeps the volumetric pass and flying debris.

## Capture and checks

Serve the Pages checkout at the project mount. For the local test server on port 8791, run these commands from the Pages root.

```powershell
python tools/render-lab.py http://127.0.0.1:8791/Bradd_VFX smoke
python tools/check-pressure.py http://127.0.0.1:8791/Bradd_VFX
python tools/check-lab.py http://127.0.0.1:8791/Bradd_VFX
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,avg_frame_rate,nb_frames,duration,color_space studies/lab/smoke.mp4
```

The capture script uses Chrome, Playwright and FFmpeg. The capture switch fixes the canvas at 1888 × 1072 and allows sub-centisecond slider input. It samples `n / 24` for frames 0 through 360. The H.264 preview with the original stereo AAC mix is `studies/lab/smoke.mp4`, 24 fps, BT.709, 15.041667 seconds. The same command creates `smoke-stage.webp` from the 6.5 s frame and `smoke.webp` as a 288-pixel-wide thumbnail.

Interactive rendering starts at up to 1.24 million pixels and adapts to sustained frame time. The player uses at least a 1.25× initial pixel ratio when the pixel budget permits. Reserving 4× multisampling for capture avoids an intermittent one-code-value variation at glass edges on the test GPU. Half-float color and 4× multisampling depend on device support. The byte fallback loses bright highlight detail. The optical gather uses 40 taps for capture, 20 on desktop and 14 for coarse pointers. Mobile-sized browser checks cover layout and input only.
