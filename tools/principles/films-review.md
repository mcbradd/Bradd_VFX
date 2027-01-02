# Five interactive films · matched browser review

Compare the original published frames with the revised scenes using the actual film player. Chrome 159.0.8154.113 ran WebGL 2 on an NVIDIA RTX 4090 through ANGLE Direct3D 11. Each film opened in its own 760 × 480 viewport at device scale 1 with reduced motion. The player supplied lossless PNGs at the native render size. The first view uses the directed camera. The second uses yaw 0.14 and pitch −0.10 radians. Both use the Final pass with unit intensity and zero light offset.

| Film | Directed frame | Follow-up and recovery | Front change | Oblique change | Observation |
| --- | ---: | --- | ---: | ---: | --- |
| Still Water | 140 | 148, 155, 160 | 0.064% | 0.094% | Broken light ridges meet the trailing toes inside the broader rings. The release fades at 155. The flock cut at 160 matches the original exactly. |
| Last Orders | 108 | 116, 197 | 11.718% | 12.305% | Rain marks and gold reflections move around the lit boat. The blue kitten approaches the dock. The close shot shows both cats seated beside the noodles. |
| Forest Delivery | 96 | 209, 237 | 0.470% | 0.461% | Localized wet highlights break up the bark alongside the courier. The snail turns its eyes toward the fruit at 209 and relaxes as the final shot fades. |
| Contour | 136 | 95, 52 | 0.155% | 3.131% | The ring stays aligned with the palm through closure. The angled view reveals the contact change along the shank. Green light reaches the open palm at 95. |
| Salt Circuit | 31 | 332, 300 | 0.301% | 0.326% | The wet edge shifts along the brine below the surveyor. The rover's lower panels and wheels carry a subtle change at the seam. Frame 300 retains the dry finish. |

The percentages count pixels with a shift greater than three levels in any RGB channel. They locate visual changes. The paired captures and magnified crops show which surfaces changed. A small area can represent the intended effect, especially at foot contact. These observations describe the sampled views.

All five local candidates passed the frame, camera, content and shader checks. After switching cuts, lighting or intensity and returning to the directed frame, each candidate reproduced its original RGB values exactly. The test also sampled fish wakes at frames 32 and 44, bark impacts at 125, feeler motion at 180 and 220, the closing hand at 115, the heel at 40 and the walker at 45. It checked opposite light directions in Still Water and a relit orbit in Salt Circuit. Forest Delivery at zero intensity matched the original dry view. No WebGL errors, failed asset requests or page exceptions appeared in the final runs.

The first review caught two fragment compilation errors. Forest Delivery used a reserved identifier for wet coverage. Salt Circuit read the roughness factor before its declaration. The follow-up captures used the corrected shaders. Widening the Still Water pressure ridge increased the changed pixels at frame 140 from 41 to 333, concentrated near the toes.

## Repeat the check

Run from the Pages checkout with Python, Chrome, Playwright, Pillow and NumPy. The default command compares the current published release with the loopback checkout. For this release the original captures are retained outside the checkout in the sibling Bradd_VFX_Audits/principles/film directory. Run the second command after deploying the verified local candidate. The last check also compares the published frames with that candidate.

    python tools/principles/review-films.py --reuse-reference
    python tools/principles/review-films.py --base https://mcbradd.github.io/Bradd_VFX/ --reuse-reference --match-local

Use a fresh output directory with --output when starting another comparison. Use --reference-only before a revision to collect the original frames. Use --film with one or more slugs to repeat specific checks. The exported comparison sheets show the paired views and a fivefold absolute difference image. Review the full-resolution PNGs for fine contact details.
