"""Collect measured evidence and check the whole registered VFX portfolio."""

from concurrent.futures import ThreadPoolExecutor
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

import bindings
from principles import PRINCIPLES, read, validate

here = Path(__file__).resolve().parent
root = here.parents[1]
scenes = here / "scenes"
validator_sha = "35e596d1b6923349221cb8b008ab2b3b917c3d3c52c1205c882029205de7883f"


def require(value, message):
    if not value:
        raise ValueError(message)


def inventory():
    with (root / "docs/four/matrix.csv").open(
        encoding="utf-8-sig", newline=""
    ) as stream:
        paths = [r["Path"] for r in csv.DictReader(stream)]
    coverage = read(here / "coverage.json")
    require(
        len(paths) == len(coverage) and set(paths) == coverage.keys(),
        "Route list differs from coverage.json",
    )
    listed = set()
    for route in paths:
        name = urlsplit(route).path
        listed.add(Path(name + "index.html" if name.endswith("/") else name).as_posix())
    tracked = set(
        subprocess.check_output(
            ["git", "ls-files", "*.html"], cwd=root, text=True
        ).splitlines()
    )
    require(
        listed == tracked, f"Unreviewed or retired HTML: {sorted(tracked ^ listed)}"
    )
    subjects = set()
    for route, item in coverage.items():
        require(
            isinstance(item.get("subjects"), list) and item.get("reason", "").strip(),
            route,
        )
        subjects.update(item["subjects"])
    for suffix in ["json", "mjs"]:
        found = {p.stem for p in scenes.glob("*." + suffix)}
        require(
            subjects == found, f"{suffix} subject mismatch: {sorted(subjects ^ found)}"
        )
    contract = {"version": 1, "scenes": []}
    for name in sorted(subjects):
        spec = read(scenes / (name + ".json"))
        require(spec["id"] == name, name + " has wrong ID")
        contract["scenes"].append(spec)
    return contract


def measure(name, folder):
    output = folder / (name + ".json")
    cmd = [
        "node",
        str(here / "measure.mjs"),
        str(scenes / (name + ".mjs")),
        str(output),
    ]
    run = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf8",
        timeout=90,
        cwd=root,
        env={**os.environ, "PYTHON": sys.executable, "PYTHONUTF8": "1"},
    )
    if run.returncode:
        raise RuntimeError(name + " probe failed\n" + run.stdout + run.stderr)
    return read(output)


def mutations(contract, evidence):
    # Each bound must reject a deliberately bad measurement. Isolate each scene.
    count = 0
    for spec in contract["scenes"]:
        name = spec["id"]
        values = evidence["scenes"][name]
        for key, directive in spec["principles"].items():
            for check in directive.get("checks", []):
                metric = check["metric"]
                original = values[key][metric]
                for bound, sign in [("min", -1), ("max", 1)]:
                    if bound not in check:
                        continue
                    limit = check[bound]
                    values[key][metric] = limit + sign * (1 + abs(limit))
                    try:
                        validate(
                            {"version": 1, "scenes": [spec]},
                            {"version": 1, "scenes": {name: values}},
                        )
                    except ValueError as error:
                        require(
                            name + "." + key + "." + metric in str(error), str(error)
                        )
                    else:
                        raise AssertionError(
                            "Undetected " + name + "." + key + "." + metric
                        )
                    finally:
                        values[key][metric] = original
                    count += 1
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--export", type=Path, help="Keep local contract and evidence outside Pages"
    )
    parser.add_argument(
        "--atelier", type=Path, help="Also run the installed Local Atelier launcher"
    )
    parser.add_argument(
        "--live",
        action="store_true",
        help="Compare published responses to this checkout",
    )
    args = parser.parse_args()
    digest = hashlib.sha256(
        (here / "principles.py").read_bytes().replace(b"\r\n", b"\n")
    ).hexdigest()
    require(
        digest == validator_sha,
        "Review Local Atelier validator revision before updating its pin",
    )
    contract = inventory()
    bindings.verify(args.live)
    with TemporaryDirectory() as scratch:
        folder = (args.export or Path(scratch)).resolve()
        require(
            not folder.is_relative_to(root),
            "Choose a private evidence directory outside Pages",
        )
        folder.mkdir(parents=True, exist_ok=True)
        ids = [s["id"] for s in contract["scenes"]]
        errors = []
        data = {}
        with ThreadPoolExecutor(3) as pool:
            jobs = {name: pool.submit(measure, name, Path(scratch)) for name in ids}
            for name, job in jobs.items():
                try:
                    data[name] = job.result()
                except Exception as error:
                    errors.append(str(error))
        if errors:
            raise SystemExit("\n".join(errors))
        evidence = {"version": 1, "scenes": data}
        result = validate(contract, evidence)
        result["active"] = {
            key: sum(key in v for v in data.values()) for key in PRINCIPLES
        }
        result["negative_controls"] = mutations(contract, evidence)
        paths = [folder / "contract.json", folder / "evidence.json"]
        for path, doc in zip(paths, [contract, evidence]):
            path.write_text(
                json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf8"
            )
        if args.atelier:
            subprocess.run(
                [str(args.atelier), "principles", *map(str, paths)], check=True
            )
        print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
