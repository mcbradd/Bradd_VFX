"""Run the portfolio creation checks from any working directory."""

import argparse
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = "https://mcbradd.github.io/Bradd_VFX/"


def run(*args):
    print(">", *args, flush=True)
    subprocess.run(
        args,
        cwd=ROOT,
        check=True,
        env={**os.environ, "PYTHONUTF8": "1", "PYTHONDONTWRITEBYTECODE": "1"},
    )


def python(name, *args):
    run(sys.executable, "tools/" + name + ".py", *args)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "mode",
        choices=["prepare", "check", "live", "assets", "guide"],
        nargs="?",
        default="check",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Exercise all gallery shots and labs in live mode",
    )
    args = parser.parse_args()
    if args.all and args.mode != "live":
        parser.error("--all applies to live only")
    if args.mode == "live":
        python("principles/check", "--live")
        python("check-portfolio-routes", PUBLIC)
        python("check-creation-guide", PUBLIC)
        python("check-viewer-home", PUBLIC, *(["--all"] if args.all else []))
        python("check-inspector-home", PUBLIC)
        python("check-autoplay", PUBLIC, "--previews")
        python("check-atelier-films", "--live")
        return
    if args.mode == "assets":
        python("check-vfx-layouts")
        python(
            "check-portfolio-assets", "--transform-dir", "tools/creation", "--separate"
        )
        return
    if args.mode == "prepare":
        python("principles/refresh-imports", "--base", "HEAD")
        python("build-field")
        python("portfolio-matrix")
    python("principles/check")
    python("build-field", "--check")
    python("portfolio-matrix", "--check")
    run("node", "tools/creation/impact.cjs", "--check")
    python("check-vfx-layouts")
    if args.mode != "guide":
        python("pack-gallery", "--check")
        python("check-camera-controls")
        python("check-atelier-films")
    print("Creation checks passed.")


if __name__ == "__main__":
    main()
