"""Mix the supplied window contacts into the 361-frame Ashfall soundtrack."""
import argparse
import json
from pathlib import Path
import runpy
import subprocess
import wave

import numpy as np
from scipy.signal import resample_poly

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
    mix = np.zeros((2 * RATE, 2))
    # Source times in milliseconds. Overlap the tails across the cuts.
    for start, attack, end, frame, gain in [
        (0, 70, 315, 16, 1.0),
        (288, 320, 592, 26, 1.2),
        (570, 605, 1390, 29, 1.25),
    ]:
        segment = clip[start * 48:end * 48].astype(float)
        fade = 960
        ramp = np.linspace(0, 1, fade)[:, None]
        segment[:fade] *= ramp
        segment[-fade:] *= ramp[::-1]
        offset = frame * 2000 - (attack - start) * 48
        mix[offset:offset + len(segment)] += segment * gain
    return mix


def blend(base, contacts, rate):
    # Keep the original ambient bed and restore full gain before the line.
    time = np.arange(len(contacts)) / rate
    gain = np.interp(time, [0.46, 0.62, 1.52, 1.94], [1, 0.22, 0.22, 1])
    result = base.copy()
    result[:len(contacts)] = base[:len(contacts)] * gain[:, None] + contacts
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
    if not np.array_equal(original[64000:], current[64000:].view("<i2")):
        raise ValueError("Source differs from the gallery after two seconds")
    contacts = opening(decode(args.window, RATE, "f32le"))
    gallery = blend(original / 32768, resample_poly(contacts, 2, 3), 32000)
    samples = np.rint(gallery * 32768).astype("<i2")
    assert np.array_equal(samples[64000:], original[64000:])
    film = blend(resample_poly(original / 32768, 3, 2)[:361 * 2000], contacts, RATE)
    # Allow for intersample peaks in the original recording.
    film *= 0.96 / np.max(np.abs(film))
    assert len(film) == 361 * 2000
    with wave.open(str(args.film), "wb") as output:
        output.setparams((2, 3, RATE, 0, "NONE", ""))
        pcm = np.rint(film * 8388608).astype("<i4")
        output.writeframes(pcm.view("u1").reshape(-1, 4)[:, :3].tobytes())

    (STUDIES / "ashfall.wav").write_bytes(header + samples.tobytes())
    packet, metadata = packer["pack"]("ashfall", 2, 1, "2")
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
