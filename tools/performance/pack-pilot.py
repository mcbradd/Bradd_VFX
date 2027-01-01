"""Split the first lossless atlas without changing its decoded pixels."""
from pathlib import Path

from PIL import Image

field = Path(__file__).resolve().parents[2] / "studies" / "field"
with Image.open(field / "pilot-0.webp") as atlas:
    if atlas.mode != "RGB" or atlas.size != (832, 352 * 8):
        raise ValueError("Unexpected first atlas layout")
    for name, top, bottom in [("opening", 0, 352), ("rest", 352, atlas.height)]:
        path = field / f"pilot-{name}.webp"
        tile = atlas.crop((0, top, atlas.width, bottom))
        tile.save(path, lossless=True, method=6)
        with Image.open(path) as decoded:
            if decoded.size != tile.size or decoded.tobytes() != tile.tobytes():
                raise ValueError(f"Pixel mismatch in {path}")
        print(path.name, path.stat().st_size)
