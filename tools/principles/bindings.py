"""Tie reviewed contracts and probes to their renderer consumers."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import time
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LOCK = HERE / "reviewed.json"
IMPORT = re.compile(
    r"""from\s*['"][^'"\n]*?/principles/([\w-]+)\.mjs(?:\?[^'"]*)?['"]"""
)
ENTRY = """index.html home.js studies/index.html studies/site.js studies/stage.js
studies/lab/index.html studies/lab/lab.js studies/lab/machines.js studies/realtime/player.js
studies/field/index.html studies/ashfall/arm.html game/index.html classroom/index.html
terrain/index.html terrain/app.js eskate/index.html atelier/salt-circuit/index.html
atelier/salt-circuit/main.js atelier/salt-circuit/js/view.js studies/lab/guide.html""".split()


def norm(data):
    return data.replace(b"\r\n", b"\n")


def signature(path):
    data = path.read_bytes() if path.suffix == ".mp4" else norm(path.read_bytes())
    if path.suffix in {".js", ".mjs", ".html"}:
        data = re.sub(rb"(\.m?js\?v=)[\w.-]+", rb"\1", data)
    return sha256(data).hexdigest()


def collect():
    result = {}
    for spec in sorted((HERE / "scenes").glob("*.json")):
        name = spec.stem
        files = [spec, spec.with_suffix(".mjs")]
        if name.startswith("reel-"):
            film = name.removeprefix("reel-")
            files.extend(
                [
                    HERE / "reels.mjs",
                    ROOT
                    / "atelier"
                    / film
                    / ("media/reel.mp4" if film == "salt-circuit" else "film.mp4"),
                ]
            )
        else:
            files.append(ROOT / "studies/principles" / f"{name}.mjs")
        result[name] = {p.relative_to(ROOT).as_posix(): signature(p) for p in files}
    paths = subprocess.check_output(
        [
            "git",
            "ls-files",
            "-co",
            "--exclude-standard",
            "--",
            "*.js",
            "*.mjs",
            "*.html",
        ],
        cwd=ROOT,
        text=True,
    ).splitlines()
    used = set()
    for path in sorted(set(paths)):
        if path.startswith(("tools/", "studies/principles/")) or "/vendor/" in path:
            continue
        file = ROOT / path
        if not file.exists():
            continue
        for name in set(IMPORT.findall(file.read_text(encoding="utf8"))):
            result[name][path] = signature(file)
            used.add(name)
    expected = {n for n in result if not n.startswith("reel-")}
    runtime = {p.stem for p in (ROOT / "studies/principles").glob("*.mjs")}
    if expected != used or expected != runtime:
        raise ValueError(
            f"Missing or unregistered renderer bindings: {(expected ^ used) | (expected ^ runtime)}"
        )
    return result


def verify(live=False):
    actual = collect()
    approved = json.loads(LOCK.read_text(encoding="utf8"))
    changed = sorted(
        k for k in actual.keys() | approved.keys() if actual.get(k) != approved.get(k)
    )
    if changed:
        raise ValueError(
            "Review changed bindings, specs or probes: " + ", ".join(changed)
        )
    if live:
        paths = set(ENTRY)
        paths.update(
            p for group in actual.values() for p in group if not p.startswith("tools/")
        )
        paths.update(
            f"studies/{s[5:]}/index.html" for s in actual if s.startswith("reel-")
        )

        def fetch(path):
            normalize = bytes if path.endswith(".mp4") else norm
            local = normalize((ROOT / path).read_bytes())
            url = (
                "https://mcbradd.github.io/Bradd_VFX/"
                + path
                + "?review="
                + sha256(local).hexdigest()[:12]
            )
            for attempt in range(3):
                try:
                    with urlopen(url, timeout=45) as response:
                        if normalize(response.read()) != local:
                            raise ValueError("Published content mismatch: " + path)
                    return
                except OSError:
                    if attempt == 2:
                        raise
                    time.sleep(2**attempt)

        with ThreadPoolExecutor(4) as pool:
            list(pool.map(fetch, sorted(paths)))
        print("Verified deployed files:", len(paths))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", nargs="+", required=True, metavar="REVIEWED_ID")
    args = parser.parse_args()
    actual = collect()
    approved = json.loads(LOCK.read_text(encoding="utf8")) if LOCK.exists() else {}
    for key in args.record:
        approved[key] = actual[key]
    LOCK.write_text(
        json.dumps(approved, sort_keys=True, indent=2) + "\n",
        encoding="utf8",
        newline="\n",
    )
