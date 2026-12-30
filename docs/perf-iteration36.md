# Ashfall animation transport · Iteration 36

## Baseline and design

The 153-joint take at aa40c97 replaced an earlier 31-joint model. Live Chrome measured a median 878 ms to ready and 18.59 MB transferred four seconds into playback. Lighthouse scored 83 and observed about 9.26 MB of operator maps, 4.79 MB of geometry and 1.57 MB of animation. The model changed independently of this experiment. Comparing its total cost with the original film conflates art and code changes.

Use the existing GPU palette with exactly the same matrices. The take holds 361 frames of 153 matrices in palette order, each with 16 binary32 components. Deduplicate identical frames and component histories using their unsigned word representations. Store 350 unique rows and 1,228 unique histories, fourth differences modulo 2^32, zigzag coding and 64-row byte planes. Gzip the result. Expand into the same contiguous 3,534,912 bytes before any skeleton draw or inspector lookup. No quaternion conversion, joint pruning, new camera limits or changes to lighting, shadow, mesh or shader arithmetic.

The [Compression Standard](https://compression.spec.whatwg.org/) defines the gzip stream format. Verify both the packed response and the expanded take. [Web Crypto digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) requires complete input, so this design adds temporary allocations. The [abort API](https://developer.mozilla.org/en-US/docs/Web/API/AbortController/abort) covers response consumption. Treat a lost WebGL generation separately from a cancelled fetch.

## Adversarial review and gates

The original prototype coupled request abort to texture ownership. A failed sibling request could prevent cleanup in a valid context. A delayed bitmap could also cross a context reset. Separate invalidation from ordinary cancellation, guard the bitmap upload and edge preparation, close bitmaps in finally, and recheck after the asynchronous join. Apply a 12-second network idle deadline to both downloads, reset on progress. Bound all input and expansion lengths. Reject invalid indices, header, digests and incomplete data. On packet failure load the original once. Without decompression or Web Crypto go directly to the original, which is length checked and digest checked where available. A context reset cancels the attempt.

After replacing take.bin run `python tools/ashfall/pack_take.py` and bump both imports of performer.js, the scene and shared stage versions, and the homepage module. The two asset URLs use their own digests. The gallery packer refuses inconsistent assets. Run `node tools/ashfall/check-take.mjs`, refresh and check the gallery, then compare camera frames and verify the inspector and public handoff.

## Evidence

* The decoder recovered every one of 883,728 words and passed 12 loader scenarios including idle stalls. Chrome used only the packet in both the directed scene and suit viewer. Corrupt data fetched the original. Missing decompression skipped the packet. A forced context loss while starting the request rejected the old stage and a fresh stage rendered successfully after restoration.
* On an RTX 4090, all 361 directed frames, 240 camera samples and 15 additional pass and interaction cases matched byte for byte at 1920 × 1080. The input equality also covers unsampled poses because the renderer consumes the same matrix buffer.
* The original public gzip response measured 1,566,922 bytes. The packet is 777,457 bytes before HTTP framing. Compare actual deployed response lengths separately.
* Four cold Chrome launches per arm per condition, alternating order, used identical local servers. At 5 MB/s with 65 ms latency median ready fell from 4,036 to 3,869 ms and main tasks rose from 718 to 722 ms. Unthrottled median ready rose from 769 to 774 ms and main tasks from 745 to 749 ms. Local transfer decreased by about 734 KB with the local server's encoding. No sustained GPU or resident memory saving is attributed to this change. This is a smaller transfer with a modest CPU cost.
