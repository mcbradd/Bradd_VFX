# Ashfall glove contact review

**Passed the visual check.** The fingers start opening while the cylinder is still alongside the palm. The hand then clears the cylinder. Neither angle showed a fingertip crossing the cylinder or sliding visibly during the hold. The existing bench measurements supply the clearance evidence. [Review method](poses.md) · [Bench measurements](../ashfall-arm.md)

The C01 motion brief set the expected order of the action. The A01 contact check used the orange cylinder as the fixed reference. The F01 paired views exposed the thumb behind the cylinder. I used the local Pages checkout in Chrome 159.0.8154.113 through Playwright at 1280 × 800 with a device pixel ratio of 1. The viewer reported no page errors or failed HTTP responses during the captures.

| Frame | Initial view | After a 45.8° orbit |
| --- | --- | --- |
| 0 | Four fingertips wrap around the cylinder. The elbow reads 61°. | The thumb appears on the opposite side of the cylinder. |
| 15 | The four pads still line up with the same part of the cylinder. The elbow reads 61°. | The thumb and finger row hold their positions relative to the cylinder. |
| 22 | The hand is open and the cylinder is above the palm in the image. The elbow reads 56°. | A clear gap separates the cylinder from the fingertips. |

I stepped through frames 16–21 from the second angle to see when the grip changed. The fingertips begin to uncurl at 16. By 18 the fingers extend beyond the cylinder while it still overlaps the palm in projection. The gap opens at 21. The viewer follows the hand, so the cylinder moves across the image as the arm withdraws.

To repeat the check, select **Curl test** in the [arm viewer](../../studies/ashfall/arm.html). Leave Final selected, zoom at 100% and key light at 0°. Set the paused timeline to 0, 15 and 22. Focus the canvas and press Right Arrow eight times to change yaw by 0.8 radians. Repeat the same frames. The local captures used an arm GLB with SHA-256 digest `890a1796e1aad92fd152fee8292204d5b9bdf31e5f07da013d20ab7c73f14758`.

The visual check covers the isolated curl. The recorded 0.99–1.75 mm pad gaps and zero tangential slide come from the existing geometric analysis of frames 0–15. The [window installation](../ashfall-habitat.md) uses separate seal and glass contacts.
