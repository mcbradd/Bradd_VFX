"""Check the shipped single-use mineral baker against the original lossless WebP.

Use --build to rebuild with Rust 1.94.1 and the wasm32-unknown-unknown target.
The default checks the committed binary without requiring the Rust toolchain.
"""
import argparse
import hashlib
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

here = Path(__file__).resolve().parent
root = here.parents[1]
lab = root / "studies" / "lab"
binary = lab / "grain.wasm"
parser = argparse.ArgumentParser()
parser.add_argument("--build", action="store_true")
args = parser.parse_args()
with Image.open(lab / "assets/tide/grain.webp") as src:
    if src.size != (768, 768):
        raise ValueError("Unexpected reference dimensions")
    expected = src.convert("RGBA").tobytes()
digest = hashlib.sha256(expected).hexdigest()
if digest not in (lab / "water.js").read_text(encoding="utf-8"):
    raise ValueError("The runtime digest does not match the reference tile")


def verify(path):
    result = subprocess.run(
        ["node", "--input-type=module", "-e", """
import {readFileSync} from 'node:fs'
const {instance:{exports:tile}}=await WebAssembly.instantiate(readFileSync(process.argv[1]),{math:Math})
const offset=tile.bake()
process.stdout.write(Buffer.from(tile.memory.buffer,offset,768*768*4))
""", str(path)], check=True, stdout=subprocess.PIPE
    )
    if result.stdout != expected:
        raise ValueError("Baked bytes differ from the original WebP")
    print("All 589,824 RGBA texels match", digest, path.stat().st_size, "recipe bytes")


if args.build:
    with tempfile.TemporaryDirectory() as work:
        trial = Path(work) / "grain.wasm"
        subprocess.run([
            "rustc", "--target", "wasm32-unknown-unknown", "--crate-type", "cdylib",
            "-C", "opt-level=3", "-C", "panic=abort", "-C", "strip=symbols",
            "tools/tide-mineral/grain.rs", "-o", str(trial)
        ], cwd=root, check=True)
        verify(trial)
        if not binary.exists() or binary.read_bytes() != trial.read_bytes():
            binary.write_bytes(trial.read_bytes())
            print("Binary updated. Refresh the worker and recipe URLs before publishing.")
verify(binary)
