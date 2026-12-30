# Iteration 41 · Exact vector and stereo transport

## Evidence before implementation

The six-page desktop audit of 6b92779 finished before the next artwork appeared on Pages. Timings below are medians of three fresh Chrome launches on an RTX 4090 at a 1920 × 1080 viewport. The byte window ends four seconds after the live draw marker. GPU intervals are measured in a separate playback. Changes are relative to the initial project audit.

### Public measurements on 6b92779

Page|Score|Live ms|Change|MB|Change|Startup tasks ms|Change|GPU ms|Change
---|---|---|---|---|---|---|---|---|---
Homepage|100|2,918|-40.4%|2.26|-51.6%|258|-3.9%|5.22|+9.0%
Redline|100|2,671|-26.8%|2.95|-6.0%|310|+4.1%|4.54|+5.0%
Tide Pools|99|1,446|-39.8%|8.79|-56.0%|509|-6.4%|4.13|+24.3%
Pressure|89|4,249|-19.7%|9.41|-47.7%|850|-13.7%|5.25|+16.8%
Ashfall|88|910|-51.3%|17.11|+607.5%|752|+44.7%|4.71|+5.7%
Surveyor|84|1,634|-26.2%|4.23|-11.1%|682|-54.2%|4.24|-10.4%

The original Ashfall budget predates both astronaut revisions. The newer dfde222 introduced a different suit, camera environment and take. Its standalone retest measured Lighthouse 84, 916 ms ready and 17.50 MB, with 4.78 ms median GPU interval. Use dfde222 for isolated implementation comparisons. No page has cleared all 90% targets.

## Ashfall vectors

### Spec

Predict the mantissa of one component from the other two. Keep all sign and exponent fields. Choose the first component with the greatest unsigned exponent, preserve the other two components in cyclic order and place the residuals together. This also removes both browser radix sorts. The residual carries all 23 bits of correction, so even an inaccurate estimate returns the original float. Tangent handedness, mirrored triangle order, skin data and image maps retain their existing paths.

Compute (1 − x²) − y² in that order, clamp to [0,1], then apply five Newton steps starting at one. Use separate binary64 operations and round once into a float32 slot. The decoder adds the signed modular residual without carrying into the prefix. Fixed arithmetic avoids depending on an implementation-specific estimate. Consult [ECMAScript numeric operations](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-numeric-types-number-divide) and [glTF accessors](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#accessors).

### Adversarial review and decision

Reject nonfinite input. Preserve subnormals, signed zero, exponent ties and independent tangent signs. The pilot round-tripped 200,000 extra finite triples, including ties and modular extremes, through Python and Node. Test both the S41A paired layout and S41B full layout. Reject any change to a decoded attribute, draw order or pixel. Invalid files retain the GLB recovery path.

The latest suit packet shrank from 4,497,913 to 3,772,958 bytes. The decoded packet size is unchanged. Chrome, WebKit and Firefox reproduced all 17,077,456 bytes of six vertex streams plus 796,128 indices, both directly and through compact skinning. Hardware feedback matched every caster, solid and wire corner. All 616 gallery images and 75 inspector views matched. Missing, truncated and modified but valid gzip packets recovered the original model and passed the same inspector test.

Six local starts per version gave 873 to 882 ms. Under 65 ms latency and 5 MB/s they gave 3819 to 3668 ms. Main-thread tasks through two additional callbacks rose from 843 to 853 ms locally and from 600 to 677 ms under shaping. These snapshots include other concurrent work. The measured benefit is bandwidth and constrained startup. No claim of a general CPU or GPU reduction follows.

### Reproduction

Run `python -B tools/ashfall/pack-operator.py --check`, `python -B tools/ashfall/check-mirror.py`, `node tools/ashfall/check-skin.mjs` and `node tools/ashfall/check-wire.mjs`. On a local copy run `node tools/ashfall/check-packed-browser.mjs ROOT ENGINE` with chrome, firefox and webkit. ROOT is the local Pages URL under 127.0.0.1 with a trailing slash. Use `node tools/ashfall/check-skin-gl.mjs ROOT` for hardware feedback.

## Stereo sound

The source WAVs include 481,333 frames of stereo at 32 kHz. Both tracks start after the visual loading stage. [FLAC](https://www.rfc-editor.org/rfc/rfc9639.html) round-tripped the offline PCM, but Firefox produced different floating-point samples when asked to decode the two formats. Even Chrome's original WAV conversion did not always equal division by 32,768. Compare against the actual WAV decoder in each engine. [Web Audio decoding](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData) also resamples to the output context rate.

### Spec and review

For Web Audio keep the exact WAV headers. Encode modular mid and side words with first differences for Redline or second differences with zigzag coding for Ashfall. Separate byte planes before gzip. Stream into a bounded array, restore the original WAV bytes, check SHA-256 and use the existing decoder. The reconstructed files are 1,925,602 and 1,925,376 bytes. The respective wire packets are 1,120,127 and 1,675,686 bytes before server encoding. The small inline loader adds work even when no audio plays.

The original media-element path stays intact for mobile gestures. Retain the WAV URL directly without stream or verification support. With the packet path, reject missing, wrong, corrupt, oversized and stalled responses. Cancel outstanding work on a shot change. Allow one sequential WAV fallback on failure. A failed download can consume both transfers. The 7.5 s packet timer fits inside the existing 15 s sound budget. Preserve blocked autoplay, late catch-up, explicit mute state, pause and seek.

Chrome and Firefox reproduced all decoded float words at 32, 44.1 and 48 kHz relative to their own WAV decoders. WebKit reproduced the file bytes. The installed WebKit runtime did not expose an audio context for decoded comparisons. The player test exercised blocked autoplay, sound activation, pause and transitions to another soundtrack and a silent shot.

Four constrained Chrome launches per version and shot at 65 ms and 5 MB/s produced medians from live marker to source start of 472 to 310 ms on Ashfall and 472 to 423 ms on Redline. All 16 started at offset zero. This measures the Web Audio start call, not speaker latency.

Use `python -B tools/pack-gallery-audio.py --check`, `node tools/check-gallery-wave.mjs`, and `node tools/check-gallery-wave-browser.mjs ROOT ENGINE`. For new WAVs rerun the packer and gallery refresh. Confirm packet and fallback hashes and rerun the transport tests.

## Rejected GPU work

Moving Pressure's literal smoothstep expressions into a 35-column floating-point row still changed the gas. In 19 targeted poses, two controls agreed on all hashes. The candidate differed on 13 color, 15 depth, 11 alpha and 10 roof results. Steam alone matched. Stop before timing promotion.

No atlas omission was certified safe. Bilinear footprint and mip ancestry can propagate a texel change across visible surfaces. Surveyor cluster culling also lacks a demonstrated multi-millisecond opportunity. Its measured main pass was 1.896 ms at the median before subtracting work already rejected by existing bounds.
