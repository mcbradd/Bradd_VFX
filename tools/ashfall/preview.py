"""Bake Ashfall posters and a silent 4 s home tile from capture.py output.

Use capture.py FOLDER --views --frames 130 181 plus the 64 frame indices
printed by preview.py --frames, or use a full render with --views.
"""
import argparse
from pathlib import Path
import subprocess

from PIL import Image

STUDIES = Path(__file__).resolve().parents[2] / "studies"
# 16 fps samples of a 24 fps timeline, rounded to the nearest source exposure.
LOOP = [103 + (3*i + 1)//2 for i in range(64)]


def read(folder, name):
    path = folder / (name + ".png")
    with Image.open(path) as frame:
        if frame.size != (1280, 704):
            raise ValueError(f"{path}: expected 1280x704")
        if "A" in frame.getbands() and frame.getchannel("A").getextrema() != (255, 255):
            raise ValueError(f"{path}: transparent pixels")
        return frame.convert("RGB")


def poster(image, name, width, quality):
    resized = image.resize((width, round(width*11/20)), Image.Resampling.LANCZOS)
    resized.save(STUDIES / f"ashfall{name}.webp", quality=quality, method=6)


def bake(folder):
    cover = read(folder, "130")
    impact = read(folder, "181")
    clay = read(folder, "pass-181-1")
    effects = read(folder, "pass-181-2")
    frames = [read(folder, f"{frame:03d}") for frame in LOOP]
    poster(cover, "", 1280, 90)
    thumb = cover.crop((0, 22, 1280, 591)).resize((360, 160), Image.Resampling.LANCZOS)
    thumb.save(STUDIES / "ashfall-sm.webp", quality=85, method=6)
    poster(impact, "-pass0", 1800, 89)
    poster(impact, "-pass0-450", 450, 88)
    poster(impact, "-pass0-576", 576, 88)
    poster(clay, "-pass1", 1800, 89)
    poster(effects, "-pass2", 1800, 89)
    # Match the existing home grid. Crop 14 pixels from either side of a
    # 1280x704 render before reducing it to the 256x144 tile.
    tile = b"".join(frame.crop((14, 0, 1266, 704)).resize(
        (256, 144), Image.Resampling.LANCZOS).tobytes() for frame in frames)
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
        "-video_size", "256x144", "-framerate", "16", "-i", "pipe:0",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt",
        "yuv420p", "-movflags", "+faststart", str(STUDIES / "ashfall-loop.mp4"),
    ], input=tile, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", type=Path)
    parser.add_argument("--frames", action="store_true", help="print capture.py frame arguments")
    args = parser.parse_args()
    if args.frames:
        print(*sorted(set(LOOP + [130, 181])))
    elif args.folder:
        bake(args.folder)
    else:
        parser.error("provide a capture directory or --frames")
