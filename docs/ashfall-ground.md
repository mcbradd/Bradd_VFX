# Ashfall ground and inspection views

The ground uses the actor's floor as its origin. It covers a radius of 22 m with a radial mesh, a closed center and a rising outer bank. Its height flattens at both boot positions and at the lab foundation. The uneven basalt, ash and hot channel use the same spatial noise field as the valley. The new ground samples stone from the existing basalt material, without a second texture download.

A fixed seed places clinker fragments around the site. The fragments shrink within the boot clearance zone and near the lens to avoid cutting through soles or blocking low viewpoints. Directional shading and contact darkening follow both boot positions. The foundation consists of two stepped solids beneath the lab footprint, aligned with the hatch's right and forward axes.

The original valley remains active for the tracked shot. As inspection increases, a full angular basin and spherical sky take over. A short overlapping apron bridges the lower bank and the floor during the transition. The high ridge blends into procedural rock, reducing the thin bright strip that appeared at the edge of the captured terrain.

## Checks

I ran the shared capture script with frames 0, 181 and 280, all views and profiling. I reviewed the five orbit positions at each frame and additional shallow, overhead and low angles, including frame 280 at yaw +0.17 and +0.60 radians. The lower edge remained covered after restoring the apron. The new footing and boot shadows were visible from both sides. The tracked camera RGB error against the supplied PNGs averaged 2.65%, 2.22% and 1.46% respectively, normalized to full scale.

Chrome with ANGLE D3D11 on an RTX 4090 completed 361 synchronized draws at 1280 × 704. The median was 1.50 ms, 95th percentile 2.30 ms and maximum 5.30 ms. A second pass with coarse-pointer assets and a sweeping orbit measured 1.50, 2.00 and 2.90 ms respectively. These timings include synchronous readback on the desktop GPU. A physical mobile device and the live site remain untested.

The camera transition changes the distant terrain shape and sky shading to maintain continuous coverage outside the measured view. Boot shadows are approximate and do not model the moving sole's full shape.
