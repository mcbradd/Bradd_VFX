"""Mix the supplied window and armor contacts into the 361-frame Ashfall soundtrack."""
import argparse
import json
from pathlib import Path
import runpy
import subprocess
import wave

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parents[2]
STUDIES = ROOT / "studies"
RATE = 48000


def decode(path, rate, encoding):
    data = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0",
        "-ac", "2", "-ar", str(rate), "-f", encoding, "-"
    ])
    dtype = "<f4" if encoding == "f32le" else "<i2"
    return np.frombuffer(data, dtype).reshape(-1, 2)


def opening(clip):
    mix = np.zeros((3 * RATE, 2))
    # All sounds here are cut from the supplied Habitat take. Leave
    # the heave intact. Separate the rim landing from the two catches.
    # Source times in ms, destination in frames at 24 Hz.
    for start, attack, end, frame, gain, cutoff in [
        (90, 390, 1475, 10, .64, 66),
        (2655, 2750, 2840, 18, .74, 330),
        (1440, 1490, 1548, 32, .74, 150),
        (1435, 1552, 1834, 37, .67, 32),
        (1814, 1885, 2110, 44, .64, 60),
        (2610, 2750, 2880, 54, .91, 240),
        (648, 785, 960, 62, .56, 310),
    ]:
        segment = clip[start * 48:end * 48].astype(float)
        segment = sosfilt(butter(2, cutoff, btype='high', fs=RATE, output='sos'), segment, axis=0)
        fade = 960
        ramp = np.linspace(0, 1, fade)[:, None]
        segment[:fade] *= ramp
        segment[-fade:] *= ramp[::-1]
        offset = frame * 2000 - (attack - start) * 48
        mix[offset:offset + len(segment)] += segment * gain
    return mix


def bracer(clip):
    # Repitch the two metal transients from Habitat. A bright tick leads
    # a short, hollow knock. Remove the pressure rumble from each layer.
    mix = np.zeros((RATE // 4, 2))
    for attack, offset, up, down, cutoff, weight in [
        (1883, 0, 3, 5, 710, .62), (1552, 6, 4, 5, 110, .48),
        (1883, 47, 7, 9, 1150, .15)
    ]:
        layer = clip[(attack-4)*48:(attack+176)*48].astype(float)
        layer = sosfilt(butter(2, cutoff, btype='high', fs=RATE, output='sos'), layer, axis=0)
        layer = resample_poly(layer, up, down, axis=0)
        t = np.arange(len(layer)) / RATE
        layer *= (np.minimum(1, t*480) * np.exp(-19*t) * np.minimum(1, (t[-1]-t)*50))[:, None]
        i = offset*48
        mix[i:i+len(layer)] += layer * (weight / np.max(abs(layer)))
    return mix * np.array([.91, 1.])


def blend(base, contacts, knock, rate):
    # Keep the original ambient bed and restore full gain before the line.
    time = np.arange(len(contacts)) / rate
    gain = np.interp(time, [0, .32, 1.28, 1.5, 2, 2.62], [1, .56, .57, .31, .43, 1])
    result = base.copy()
    result[:len(contacts)] = base[:len(contacts)] * gain[:, None] + contacts
    # Give the strike some space in the decay of the glass explosion.
    at = round(193 * rate / 24)
    t = np.arange(-rate//32, len(knock)) / rate
    volume = np.interp(t, [-1/32, 0, .049, .18], [1, .63, .66, 1])
    result[at-rate//32:at+len(knock)] *= volume[:, None]
    result[at:at+len(knock)] += knock
    window = result[at:at+len(knock)]
    window /= np.maximum(1, np.max(abs(window), axis=1, keepdims=True) / .98)
    if np.max(np.abs(result[:len(contacts)])) >= 1:
        raise ValueError("Audio peak exceeds full scale")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("window", type=Path)
    parser.add_argument("film", type=Path)
    args = parser.parse_args()
    packer = runpy.run_path(str(ROOT / "tools/pack-gallery-audio.py"))
    header, current = packer["source"]("ashfall")
    original = decode(args.source, 32000, "s16le")[:len(current)]
    unchanged = np.r_[96000:256000, 266000:len(current)]
    if not np.array_equal(original[unchanged], current[unchanged].view("<i2")):
        raise ValueError("Source differs from the gallery outside the edited sections")
    clip = decode(args.window, RATE, "f32le")
    contacts, knock = opening(clip), bracer(clip)
    gallery = blend(original / 32768, resample_poly(contacts, 2, 3), resample_poly(knock, 2, 3), 32000)
    samples = np.rint(gallery * 32768).astype("<i2")
    assert np.array_equal(samples[unchanged], original[unchanged])
    film = blend(resample_poly(original / 32768, 3, 2)[:361 * 2000], contacts, knock, RATE)
    # Allow for intersample peaks in the original recording.
    film *= 0.96 / np.max(np.abs(film))
    assert len(film) == 361 * 2000
    with wave.open(str(args.film), "wb") as output:
        output.setparams((2, 3, RATE, 0, "NONE", ""))
        pcm = np.rint(film * 8388608).astype("<i4")
        output.writeframes(pcm.view("u1").reshape(-1, 4)[:, :3].tobytes())

    (STUDIES / "ashfall.wav").write_bytes(header + samples.tobytes())
    packet, metadata = packer["pack"]("ashfall", *packer["PROFILES"]["ashfall"])
    (STUDIES / "ashfall.wgp").write_bytes(packet)
    runtime = STUDIES / "wave.js"
    line, code = runtime.read_bytes().split(b"\n", 1)
    prefix = b"export const waveAssets="
    manifest = json.loads(line.removeprefix(prefix))
    manifest["ashfall"] = metadata
    runtime.write_bytes(prefix + json.dumps(manifest, separators=(",", ":")).encode() + b"\n" + code)
    print("Gallery and film peaks", np.max(abs(gallery)), np.max(abs(film)))


if __name__ == "__main__":
    main()
