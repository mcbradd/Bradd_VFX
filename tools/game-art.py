"""Produce lossless browser copies from the supplied game art with Pillow."""
from pathlib import Path
from PIL import Image

art = Path(__file__).resolve().parents[1] / 'game/art'
for src in [art / 'v3-chamber.png', *sorted(art.glob('frames/*-v3.png'))]:
    dst = src.with_suffix('.webp')
    image = Image.open(src).convert('RGBA')
    image.save(dst, lossless=True, exact=True, method=5)
    if Image.open(dst).convert('RGBA').tobytes() != image.tobytes():
        raise ValueError(src.name)
    print(src.name, src.stat().st_size - dst.stat().st_size)
