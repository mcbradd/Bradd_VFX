# Ashfall | Ground contact

[Interactive shot](https://mcbradd.github.io/Bradd_VFX/studies/?shot=ashfall) · [Air and timing](ashfall-air.md) · [GPU fields](../studies/ashfall/contact.js) · [World-space test](../tools/ashfall/ash/contacts.py)

## Observations and remediation plan

The original low-angle review showed a detached cloud, an unchanged apron and a crest that continued through occluders. A depth test could hide grains inside an object while letting their paths reappear immediately on the far side. The density shader measured height from a plane even where the rock rose above it.

[PELE experiments with heated volcanic particles](https://www.sciencedirect.com/science/article/pii/S0377027325002057) report blockage of the dense lower flow, compression on the approach to a ridge and separation downstream. [The experimental study at Massey University](https://mro.massey.ac.nz/items/1d9a82d3-d118-46dc-a2f3-d9eb68521fb0) describes the head, body and overlying cloud in [figure 4.3](https://mro.massey.ac.nz/server/api/core/bitstreams/c3995aef-0873-4149-9a56-dae80655fca7/content#page=74) and a rotating wake in [figure 6.2](https://mro.massey.ac.nz/server/api/core/bitstreams/c3995aef-0873-4149-9a56-dae80655fca7/content#page=141).

| Observed behavior | Scene change | Failure to look for |
|---|---|---|
| A dense leading edge travels below a more diffuse cloud | Measure clearance from the displaced rock surface. Let the lower edge run ahead and lift over rough ground. | A horizontal line through a ridge, or daylight between the toe and the apron |
| Obstructed flow builds up while the rest accelerates past | Divert the low current around the shoes and wall, lift the upper layer and redirect the grit. | A crest keeps the same speed, shape and arrival time behind a solid |
| The detached flow shelters a turbulent pocket | Delay the material reaching the far side. Let the displaced streamlines close behind the obstacle. | No change to the wake when disabling the obstacle |
| Sediment varies across an obstacle | Hold streaks of fine residue in protected areas and sweep the exposed faces. | The ground looks identical after a surge, or the residue slides with the camera |

These are qualitative cues for a dramatic, slowed shot. The experiments used terrain obstacles. Applying their behavior to a moving suit is an artistic extrapolation. Neither the 2.04 m/s pacing nor the simulated density predicts a real eruption.

## Implementation and review

1. Rasterize the actual apron, clinker, footing and ridge triangles from overhead with the same displacement shader. A 14 m square covers the near set, with 512 samples across on desktop and 320 on touch. Uppermost surfaces win. Compare local horizons in both wind directions for the bank and shadow.
2. Sweep the animated skin contacts in a 256 × 144 wind-relative cross-section. Trace the bottom layer backwards for 18 ticks on a 9 m square, redirecting the flow at the shelter and each moving shoe. Use the mapped displacement in the volume and on the surface. The view can orbit or seek without having to warm up a running simulation.
3. Exclude samples below the relief, within the pressure hull, moving suit envelope or incoming rock. Redirect the spray at film-tick intervals. The ash tint records an estimate of passage and shelter. It does not add geometric thickness.
4. Watch the first step at frames 62–86 from boot height. Widen the directed camera for the second surge, then check the top, side and downstream views over frames 291–338. The revised pass removed a conspicuous dither pattern and softened the rectangular wake around the lower legs.

The terrain map cannot represent rock overhangs. The lab uses a rotated hull, including the window opening, and the articulated suit uses a conservative interval through joint capsules. Small gaps may close between overlapping projections. The contact fields are local. The far valley retains the coarser wind model.

## Regression checks

Run from the Pages checkout with the same tools and server as the [air tests](ashfall-air.md#reproduce-and-test).

~~~powershell
python tools/ashfall/ash/contacts.py "$review/contact" --site $site
python tools/ashfall/ash/contacts.py "$review/contact-touch" --site $site --touch
python tools/ashfall/ash/drift.py "$review/fines-touch" --site $site --touch --full
~~~

The probe substitutes a world-space grid for the camera ray and reads the production density branch. Its plates show compressed density in red, shelter in green and buildup in blue. It checks a layer 4 cm below the terrain, points in the lab, boot and chest interiors, both steering extremes, and a control with the suit removed from the new fields. Compare the same coordinates outside the silhouette, where an ordinary depth test could never create a difference.

The short touch test initially reported 0.238% fine coverage at frame 332 against a 0.25% floor. Both reviewers challenged the proposed 8% radius increase. They requested the smallest passing change across the full take, plus a check for lost spark detail and distracting flicker. The expanded sweep found 0.200% at frame 298. In trials, 4%, 8% and 12% radius increases still failed. The 13% touch-only adjustment passed all 361 frames with a 0.253% minimum and unchanged point count. Both reviewers approved after checking matched portrait frames of the window, impact and second surge. The touch results use desktop emulation.
