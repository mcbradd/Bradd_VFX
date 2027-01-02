# Salt Circuit · Atelier scout

The two reconstructions share a dry studio. The viewer projects the actual mesh vertices along the warm key onto a plane at each model’s lowest point. The tighter footprint follows clearance above that plane. A broader shadow, a softly lit floor and fixed mineral grain give the shell a reference for scale. The receiving texture is generated once per mesh and reused on orbit. The model retains its baked color and roughness maps. The shaded view uses a stronger key, less environmental fill and anisotropic sampling. Wireframe returns to the original studio settings and suppresses the floor. The underside fades out the receiver as the camera passes through the plane.

The [probe](scenes/atelier-scout.mjs) read both shipped GLBs and evaluated the [contract](scenes/atelier-scout.json) with Local Atelier’s validator. All 12 checks passed. The floor met the lowest vertex on both models. At a clearance of 0.06 model units, contact strength fell from 1 to 0.00674. Reversing the key horizontally changed the normalized mean opacity by at least 0.0661. Repeating the bake produced identical bytes. Grain varied by 0.16 across the floor.

## Matched views

Local Chrome used the same 1280 × 820 viewport, DPR 1 and reduced motion for revision 74e6c74 and the candidate. The canvas measured 1116 × 513. I checked the opening Pixal3D view, six right-arrow steps, reset, wireframe, the TRELLIS.2 reconstruction, a low angle and a lifted view. The shadow followed the legs through orbit. The bright shell stayed readable and the texture faded at the floor boundary. The underside stayed clear. The wireframe matched every pixel and the reset differed by at most one RGB level in the status badge. The material sphere responded to the light control at −40 degrees. Neither run reported a browser exception or failed request.

The model viewer uses static poses. This review checks spatial registration and orbit recovery. Each reconstruction has a single mesh at the origin. A future animated asset would require a moving support and a new shadow update strategy.
