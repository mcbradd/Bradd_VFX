# Salt Circuit studio and discharge

The source is the original 1280 × 720 reel at 24 fps. Use the orbit at frames 138–214 and the discharge at 215–252. The turntable rotates the camera around a fixed model. The discharge uses a different clock and a fixed off-axis lens. See the authoring scripts in the local Atelier project under `scripts/studio.py`, `scripts/discharge.py`, `scripts/reel.py` and `scripts/reconstruct/salt-sim/`.

## Robot and stage

- The source Pixal mesh has 41,998 triangles and 31,674 vertices. Its 2048 × 2048 maps contain sRGB base color and linear roughness and metallic values in green and blue. The GLB supplies UVs and indices. Rebuild vertex normals and retain sharp changes in surface direction around the claws, aperture and joints. [glTF metallic-roughness channels](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#material-pbrmetallicroughness-metallicroughnesstexture)
- The original pose has a raised rear shoe. Its lowest point is 28.86 mm above the lowest sole, which sits 0.5 mm above the stage. Lowering every shoe flattened the pose and displaced one foot by roughly 20–30 pixels. Keep the shoes rigid and compute short-range occlusion at the floor from the original mesh. Check the distinct shadow below the raised shoe from the side and rear. This is a static pose with a camera rig. A walking sequence needs a separately articulated model.
- The 59 mm lens orbits at 2.58 m radius and 0.78 m height, looking at y = −0.025 m. The camera steps 3° per frame. Keep the three disk lights fixed in world space. The light control rotates them and recomputes visibility in three depth maps. Use explicit level-zero depth reads inside the shadow search. [Blender area lights](https://docs.blender.org/manual/en/4.4/render/lights/light_object.html)
- The shader approximates the source's indirect illumination with sky and floor contributions. Reflection direction and grazing angle determine how much of the white stage reaches the enamel. Roughness broadens the disk reflection. The darkest aperture and the brightest polished metal still differ locally from the offline path-traced image.
- The camera can view past the flat stage during inspection. A continuous surface of revolution starts curving at 5.6 m radius, turns upward through a 2.4 m quarter circle and reaches 12 m above the stage. Blend the disk light into a soft wall wash before the curvature ends. Use the actual interpolated normal on the curve. The 192-segment profile covers the full turn. Check the left and right edges at several pitches for seams. [Three.js LatheGeometry](https://threejs.org/docs/pages/LatheGeometry.html)

## Discharge

The 30 Hz simulation advances 2,300 sparks through twelve shutter samples per source frame. Preserve the source-frame selection and seeded velocities, birth times, lifetimes and drag. Sparks bounce on the floor and their reflected energy is one tenth of the direct contribution. The ring and column use their own evolving 3D positions and the blue radiance channel. Check the initial ring, the hot core, the collapsing column, the expanding ring and the fading cloud at fixed presentation times. Reverse seek should reconstruct the same exposure.

The source uses a constant-zero exterior for its Gaussian filters. A clamped texture repeats edge pixels and makes stray bright bands where the column exits the top or the ring reaches the lower edge. For a bilinear sample, multiply by the fraction of its footprint inside the 320 × 180 field. This retains the paired taps and lets the broad glow fall off naturally outside the frame. Keep the slight dark offset in dim pixels and ease it out near white so the flash retains its peak. [SciPy Gaussian boundary modes](https://docs.scipy.org/doc/scipy/reference/generated/scipy.ndimage.gaussian_filter.html)

## Local comparison

Chrome 159 on Windows with D3D11, native canvas, full-frame PNG capture at each presentation index. Decode the master through FFmpeg with `scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24`. Average absolute RGB differences and divide by 255. For a second check use source-only masks. The studio mask selects pixels with red greater than green by more than 40 code values. The discharge mask selects pixels with any channel above 30.

| Shot | Frames | Initial mean | Revised mean | Revised maximum | Mask maximum |
| --- | ---: | ---: | ---: | ---: | ---: |
| Robot | 77 | 2.543% | 2.313% | 2.642% | 7.221% |
| Discharge | 38 | 0.308% | 0.284% | 0.443% | 0.734% |

These are calibration measurements of the final display image. The masks omit some features, including the robot's black lens and gray joints. Inspect those regions separately. Check direct and reverse seeks, the clay and mesh passes, the effects pass, split alignment, reset, lighting and zero discharge intensity. The cove was inspected at 0.42 rad yaw and pitches from −0.90 to 1.047 rad. The reference comparison covers the directed camera only.
