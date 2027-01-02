# Timing guide experiments

Both cases passed local checks in [the timing guide](../../studies/lab/guide.html#post-33). The [source notes](../field-craft.md#post-33) feed the public guide through `python tools/build-field.py`.

## N22 · Compare two attacks

The [one-second example](../../studies/lab/impact-attack.wav) contains two original mono noise bursts starting at 50 and 550 ms. Both peak at 13,525 on a signed 16-bit scale. The first 220 samples have RMS values of 5,850 and 612 respectively. After the first 1,323 samples the two waveforms match exactly. The comparison isolates the onset while preserving the peak and tail.

Render offline with jsfxr 1.4.0. Use the default Params object with noise waveform 3, attack 0.01, sustain 0.18, decay 0.23, base frequency 0.31, low-pass frequency 0.52, volume 0.16 and 16-bit samples. Seed the random stream at 33. For each draw multiply the state by 1,664,525, add 1,013,904,223, keep the low 32 bits and divide by 2³². The resulting buffer has 8,542 samples at 44.1 kHz. [Pinned synthesizer](https://github.com/chr15m/jsfxr/blob/b7b6aa27d62f8f356db267276bf54b451555c49d/sfxr.js)

Apply linear ramps of 44 and 1,323 samples to copies of the same buffer. Multiply each sample by its zero-based index divided by the ramp length, capped at one. Round to the nearest integer and place the results at samples 2,205 and 24,255 in a silent 44,100-sample WAV. The 88,244-byte file and [mute handler](../../studies/lab/impact-attack.js) use native browser controls.

Headless Chrome at 390 and 1,280 CSS pixels opened the lesson from its fragment with no horizontal overflow or page errors. The browser made no WAV request before the first click. Playback started muted with a saved mute preference. Unmuting persisted after reload. Closing the lesson paused playback. These checks cover waveform and browser behavior. Listening on physical speakers remains unverified.

## N32 · Check jump grace against source

The guide now distinguishes the published ground-contact timer from the local fixture that sweeps early and late inputs. The source sets the timer to 0.1 seconds on ground contact, subtracts elapsed time while airborne and consumes the buffered press when jumping. It then clears the timer. Both source links appear in post 33 at both tested widths. The example uses the existing local timing fixture and a source annotation.
