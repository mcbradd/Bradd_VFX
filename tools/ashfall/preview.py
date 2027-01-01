"""Bake Ashfall posters and a silent 4 s home tile from capture.py output.

Use capture.py FOLDER --views --frames 0 130 181 plus the 96 frame indices
printed by preview.py --frames, or use a full render with --views.
"""
import argparse
from pathlib import Path
import subprocess

from PIL import Image

STUDIES = Path(__file__).resolve().parents[2] / "studies"
# Use all four seconds at the same 24 fps as the interactive shot.
LOOP = list(range(103, 199))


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


def grip(folder):
    """Follow the fingertips in the double resolution render at one third speed."""
    for number in range(66):
        with Image.open(folder / f"{number:03}.png") as image:
            if image.size != (2560, 1408):
                raise ValueError("Use the --double capture folder for the grip review")
    # Follow the lift vertically, then pan with the move to the sill.
    # Preserve each original exposure without blending adjacent poses.
    crop = ("crop=1500:1200:'452+275*cos(PI*clip((n-15)/44,0,1))':"
            "'208-182*exp(-pow((n-35)/12,2))',"
            "scale=1100:880:flags=lanczos:out_color_matrix=bt709,format=yuv420p")
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-framerate", "8", "-start_number", "0",
        "-i", str(folder / "%03d.png"), "-frames:v", "66", "-an", "-vf", crop,
        "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-colorspace", "bt709",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart",
        str(STUDIES / "ashfall" / "grip.mp4"),
    ], check=True)


def mobile(folder):
    """Small silent loading preview. The WebGL transport handles the soundtrack."""
    subprocess.run([
        "ffmpeg", "-v", "error", "-xerror", "-y", "-framerate", "24", "-i", str(folder / "%03d.png"),
        "-an",
        "-vf", "scale=720:396:flags=lanczos:out_color_matrix=bt709,format=yuv420p",
        "-c:v", "libx264", "-threads", "8", "-preset", "slow", "-crf", "22", "-profile:v", "high",
        "-level", "3.1", "-g", "24", "-maxrate", "880k", "-bufsize", "1200k", "-colorspace", "bt709",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart",
        str(STUDIES / "ashfall" / "mobile.mp4"),
    ], check=True)


def bake(folder):
    opening = read(folder, "000")
    poster(opening, "-opening", 1800, 89)
    poster(opening, "-opening-450", 450, 88)
    poster(opening, "-opening-576", 576, 88)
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
        "-video_size", "256x144", "-framerate", "24", "-i", "pipe:0",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt",
        "yuv420p", "-movflags", "+faststart", str(STUDIES / "ashfall-loop.mp4"),
    ], input=tile, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", type=Path)
    parser.add_argument("--frames", action="store_true", help="print capture.py frame arguments")
    parser.add_argument("--grip", action="store_true", help="make a silent 8 fps close-up from a --double capture")
    parser.add_argument("--mobile", action="store_true", help="make the phone loading preview from a complete --double capture")
    args = parser.parse_args()
    if args.frames:
        print(*sorted(set(LOOP + [0, 130, 181])))
    elif args.folder and args.mobile:
        mobile(args.folder)
    elif args.folder and args.grip:
        grip(args.folder)
    elif args.folder:
        bake(args.folder)
    else:
        parser.error("provide a capture directory or --frames")
