# Ashfall soundtrack

The supplied reference contains 32 kHz stereo AAC. The gallery uses its decoded audio as a 16-bit PCM WAV. The conversion retains 481,333 stereo sample frames, the nearest whole sample to 361 frames at 24 fps. The remaining 971 decoded frames are silent AAC padding. The first sample starts at frame 0, and frame 360 starts at 15 seconds. The loop wraps at 15.04165625 seconds.

The source peaks at 1.027917 in floating point. Nine of 962,666 channel samples exceed full scale. PCM16 saturates those samples, giving a peak absolute error of 0.0279174. The RMS of the sample differences divided by the source RMS is **0.04261837%** across both channels. The track keeps its original gain and timing.

## Draw timing against the audio clock

Run [cadence.py](../tools/ashfall/cadence.py) in Chrome with the gallery's sound enabled. Choose a private output folder outside the checkout. Run each device profile separately.

~~~powershell
python tools/ashfall/cadence.py "$review/clock" --site $site --profile workstation --loops 2
~~~

The probe wraps the stage module in the test browser. It records the time that each draw returns, counts WebGL calls on the film canvas and estimates the audio phase from the active loop and getOutputTimestamp. It ignores the initial loop. Each subsequent loop should submit all 361 exposures, with the audio phase at the return of frame 181 within one frame of 181/24 seconds. Positive phase means the audio clock is ahead. Inspect the maximum gap as well as mean rate. Report skipped exposures separately from timing jitter.

The result measures CPU submissions and an estimated clock. It cannot verify display scanout, acoustic output or the onset of a specific sound in the recording. Phone and tablet profiles emulate viewport size and input in desktop Chrome.

## Local verification

Run the following from the project root with FFmpeg, NumPy and Playwright Chromium installed and the local site serving port 8264.

```sh
python tools/check-ashfall-audio.py /path/to/target.mp4
```

The script verifies the reference hash and compares both decodes. The browser test uses the packed gallery and real audio files with empty scene modules to isolate playback from GPU performance. It simulates a pending first autoplay request and checks that a click starts audio. It verifies signal through a Web Audio analyser, one active source, pause, seeking to frame 360, looping, mute persistence, the enable-sound badge, pagehide, switching to Redline and entering silent Orrery.

The packed local gallery passed the transport test. A separate run with the Ashfall renderer also passed pause, seek, loop, mute, reload and badge activation before the Redline transition slowed under software rendering. Browser audio analysis confirms a signal before device output. Direct local WAV playback was blocked by Chrome, so speaker output and native iOS playback remain unverified.

## Cue and compatibility review

The voice near 3.5 seconds and the exasperated line near 12.7 seconds share the original stereo bed. Avoid a music bed or a replacement hit that would mask either cue. The sharp contact aligns with frame 181 at 7.542 seconds. A WebKit-on-Windows native-media check exposed a pause at zero after playing from the last sample interval. The transport attempts one restart only at that boundary, while the shot is running and visible. Run tools/ashfall/native.py to check both films. This test emulates the iPhone user agent and does not certify iOS output.
