# BnB Eskate wheel finish and inspection lighting

The Apex R and Ridge X showroom views have dry, stationary assemblies. Their wheel centers sit at ±470 and ±490 mm along the deck. The wheel finish follows each hub’s radial profile and the two faces of its flange. The material receives a narrow indirect-light reduction at the lip and bead, plus a stable circumferential roughness variation. This models the shallow crease around the fitted rim. The product reference has no rider or traction animation. The existing scan now eases the blue rim light to 76% at full power, with the shell and wire following the same signal. The key light, custom finish colors, contact geometry and part picking retain the original product settings.

## Checks

The scene probe passed all 12 measurements with the Local Atelier validator. The seat lost 26% of indirect illumination at its center and 0% beyond 10 mm. Mirrored readings matched. The largest sampled roughness span was 0.053. Returning from either direction produced the same scan lighting, and reduced motion gave zero wire opacity. A negative control with zero seat loss failed the 0.15 minimum. These are measurements of actual attribute values and light parameters, separate from the rendered comparison.

Chrome compared the published baseline at `74e6c74` with the revised local viewer at 1240 × 830 and 390 × 844. Each board was inspected from the wheel preset, turned right and returned left. The pair of captures used the same camera, light and finish. Both models showed a subtler reflected stripe around the wheel seat while keeping the rim color and fasteners readable. The new material is visible at the component scale. Average absolute RGB change across the desktop wheel views was 0.299 and 0.314 out of 255. At the smaller size it was 0.232 and 0.241. The five-pixel crop removes the focus outline.

With reduced motion, both boards returned to identical pixels after resetting the Glacier blue finish. All six part controls accepted Copper and retained the correct selection. A second desktop run with motion enabled entered scan mode and returned to the solid view on both boards. The 390-pixel check used a touch-capable browser context. The screenshots were captured locally with no browser errors.

## Rebuild

From the Pages checkout run `python eskate/build-viewer.py C:/Projects/BnBEskate --check` with Python 3.12 or newer and Node 24. The command verifies a build from the source revision in `eskate/build.json`. It extracts the two viewer sources into a temporary directory, installs their locked dependencies, adds the adapter to those copies and compiles a lazy ES module. The storefront loads the generated viewer and the wheel runtime using content-based query versions. Remove `--check` to refresh the files after editing the runtime. The review used Three.js r187 and Vite 8.4.4. Rebuilding and checking produced matching output.
