"""Rebuild the Ashfall operator in a private, disposable directory."""
import argparse
from hashlib import sha256
from importlib.metadata import version
import json
from pathlib import Path
import platform
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
TOOLS = HERE.parent
ROOT = TOOLS.parents[1]
SITE = Path("studies/ashfall")
sys.path.insert(0, str(TOOLS / "operator"))

import charts
from charts import digest
import assembly as a

LOCK = json.loads((HERE / "lock.json").read_text())
MAPS = ("base.png", "normal.png", "orm.png")
PRODUCTS = ("arm.glb", "astronaut.glb", "take.bin", "take.atk", "operator.geo",
            "operator.maps", "operator.loops", "performer.js", "operator-buffer.js")


def save(path, data):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, sort_keys=True, indent=2) + "\n", newline="\n")
    temp.replace(path)


def fingerprints(base, names):
    return {str(n): digest(base / n) for n in names}


def environment(blender):
    if not __debug__ or LOCK["schema"] != 1:
        raise ValueError("Use normal Python with schema 1")
    if platform.python_version() != LOCK["python"]:
        raise ValueError(f"Requires Python {LOCK['python']}")
    for k, expected in LOCK["packages"].items():
        if version(k) != expected:
            raise ValueError(f"Requires {k}=={expected}")
    if blender:
        banner = subprocess.check_output([blender, "--version"], text=True)
        if not banner.startswith("Blender " + LOCK["blender"] + "\n") or LOCK["blender_commit"] not in banner:
            raise ValueError("Blender build differs from lock.json")


def bake(name, items, folder, force):
    # Hash precisely the surface inputs. A new performance or skin assignment
    # must not invalidate a relief bake if the rest surfaces are unchanged.
    deps = [LOCK["schema"], LOCK["python"], LOCK["packages"], LOCK["uv"][name]]
    h = sha256(json.dumps(deps, sort_keys=True).encode())
    h.update(digest(TOOLS / "arm/relief.py").encode())
    for p in items:
        h.update(json.dumps([p["name"], p["material"], a.relief.MATERIALS[p["material"]]]).encode())
        for k in ("verts", "normals", "uv", "triangles", "tangents"):
            h.update(p[k].tobytes())
    key = h.hexdigest()
    path = folder / "surfaces.json"
    files = MAPS + ("bake.json", "relief.npz")
    if not force and path.is_file():
        try:
            old = json.loads(path.read_text())
            if old["input"] == key and old["files"] == fingerprints(folder, files):
                print(name, "reused", key, flush=True)
                return
        except (OSError, ValueError, KeyError, TypeError):
            pass
    print(name, "baking", key, flush=True)
    folder.mkdir(parents=True, exist_ok=True)
    stats = a.relief.bake(items, folder)
    print(name, stats.pop("elapsed_seconds"), "seconds", flush=True)
    save(folder / "bake.json", stats)
    save(path, {"input": key, "files": fingerprints(folder, files)})


def surface(name, work, force=False):
    (a.model.build if name == "arm" else a.body)()
    items = charts.restore(a.model, name, LOCK["uv"][name])
    bake(name, items, work / name, force)
    return items


def run(work, *command):
    subprocess.run(command, cwd=work, check=True)


def pack(work):
    """The packers resolve output relative to their scripts. Copy both, never link."""
    dst = work / SITE
    for name in ("operator-buffer.js", "performer.js"):
        shutil.copyfile(ROOT / SITE / name, dst / name)
    scripts = work / "tools/ashfall"
    scripts.mkdir(parents=True, exist_ok=True)
    for name in ("pack_take.py", "pack-operator.py"):
        script = scripts / name
        shutil.copyfile(TOOLS / name, script)
        run(work, sys.executable, "-B", script)
    run(work, sys.executable, "-B", scripts / "pack-operator.py", "--check")


def sources():
    paths = [
        "export_suit.py", "pack_take.py", "pack-operator.py",
        "pipeline/build.py", "pipeline/charts.py", "pipeline/lock.json",
        "arm/model.py", "arm/sleeve.py", "arm/plating.py", "arm/glove.py",
        "arm/male-hand.npz", "arm/relief.py", "arm/export_arm.py", "arm/editable.py",
        "arm/verify.py", "operator/check_take.py",
        "operator/assembly.py", "operator/helmet.py", "operator/legs.py",
        "operator/movement.py", "operator/torso.py"
    ]
    return fingerprints(TOOLS, paths) | fingerprints(ROOT, [
        "studies/ashfall/operator-buffer.js", "studies/ashfall/performer.js"
    ])


def fingerprints_for_run(work, blender):
    outputs = PRODUCTS + (("arm.blend", "operator.blend") if blender else ())
    names = [SITE / name for name in outputs]
    for prefix in ("arm", "body"):
        names.extend(Path(prefix) / n for n in MAPS + ("surfaces.json", "relief.npz", "bake.json"))
    for prefix in ("arm", "."):
        names.extend(Path(prefix) / n for n in ("assembly.json", "hand-fit.json"))
    return fingerprints(work, [p.as_posix() for p in names] + [*MAPS, "anchors.json"])


def build(work, blender, force):
    inputs = sources()
    dst = work / SITE
    dst.mkdir(parents=True, exist_ok=True)
    arm = work / "arm"
    fabric = surface("arm", work, force)
    a.export_arm.glb(dst / "arm.glb", fabric, arm)
    a.model.glove.save_fit(arm)
    tracks = [a.model.pose(a.model.control(i)) for i in range(201)]
    a.editable(a.model.parts, fabric, tracks, arm / "assembly.json")
    body = surface("body", work, force)
    args = argparse.Namespace(arm=arm, work=work, output=dst, bake=False, editable=True)
    surfaces = {arm: fabric, work / "body": body}
    a.combine(args, unpack=surfaces.__getitem__)
    pack(work)
    if blender:
        for src, output in ((arm, "arm.blend"), (work, "operator.blend")):
            run(work, blender, "--background", "--factory-startup", "--python-exit-code", "1",
                "--python", TOOLS / "arm/editable.py", "--", src, dst / output)
    if inputs != sources():
        raise ValueError("Build inputs changed during the run. Repeat the build.")
    save(work / "manifest.json", dict(inputs=inputs, lock=LOCK, blender=bool(blender),
                                      files=fingerprints_for_run(work, blender)))


def verify(work, compare):
    import verify as verify_arm
    manifest = json.loads((work / "manifest.json").read_text())
    if manifest["inputs"] != sources() or manifest["lock"] != LOCK:
        raise ValueError("Source or lock changed. Rebuild first.")
    if fingerprints_for_run(work, manifest["blender"]) != manifest["files"]:
        raise ValueError("Artifact checksum mismatch")
    if compare:
        expected = fingerprints(compare / SITE, PRODUCTS)
        actual = fingerprints(work / SITE, PRODUCTS)
        diff = [k for k in PRODUCTS if expected[k] != actual[k]]
        if diff:
            raise ValueError(f"Delivery mismatch: {diff}")
        print("Matched all", len(PRODUCTS), "runtime files", flush=True)
        if (compare / ".ashfall-private-v1").exists():
            for name, checksum in manifest["files"].items():
                if not name.endswith(".blend") and checksum != digest(compare / name):
                    raise ValueError(f"Checkpoint mismatch: {name}")
            print("Matched numeric masters, images and editable inputs", flush=True)
    a.body()
    charts.restore(a.model, "body", LOCK["uv"]["body"])
    a.model.build()
    split = charts.restore(a.model, "arm", LOCK["uv"]["arm"])
    verify_arm.verify(work / SITE / "arm.glb", work / "arm", split)
    run(work, sys.executable, "-B", TOOLS / "operator/check_take.py")


def candidate(work, name):
    (a.model.build if name == "arm" else a.body)()
    path = work / (name + "-candidate.npz")
    charts.freeze(a.model.unwrap(), path)
    lock = dict(file=path.name, sha256=digest(path), cage=charts.cage(a.model.parts))
    charts.restore(a.model, name, lock, work)
    save(path.with_suffix(".json"), lock)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["build", "verify", "unwrap"])
    parser.add_argument("work", type=Path, help="empty or previously initialized private directory")
    parser.add_argument("--blender", type=Path, help="also generate and validate both editable sources")
    parser.add_argument("--rebake", action="store_true", help="force both surface bakes")
    parser.add_argument("--compare", type=Path, help="compare runtime files to another work or repo root")
    parser.add_argument("--part", choices=["arm", "body"], help="new UV candidate for unwrap")
    args = parser.parse_args()
    work = args.work.resolve()
    marker = work / ".ashfall-private-v1"
    if work.is_relative_to(ROOT) or ROOT.is_relative_to(work):
        parser.error("work directory must be separate from the repository")
    if args.action != "build" and (args.rebake or args.blender):
        parser.error("--rebake and --blender apply to build only")
    if args.compare and args.action != "verify":
        parser.error("--compare applies to verify only")
    if (args.action == "unwrap") != bool(args.part):
        parser.error("unwrap requires --part, other commands do not accept it")
    environment(args.blender)
    if not marker.is_file():
        if args.action == "verify" or (work.exists() and any(work.iterdir())):
            parser.error("use a new or previously initialized private directory")
        work.mkdir(parents=True, exist_ok=True)
        marker.touch()
    if args.action == "build":
        build(work, args.blender.resolve() if args.blender else None, args.rebake)
    elif args.action == "verify":
        verify(work, args.compare)
    else:
        candidate(work, args.part)


if __name__ == "__main__":
    main()
