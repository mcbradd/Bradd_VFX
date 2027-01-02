"""Rebuild the board viewer from the pinned storefront source in a temporary directory."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
MODULE = ROOT.parent / "studies/principles/eskate.mjs"


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected one {old!r} in source")
    return text.replace(old, new)


def version(data):
    return hashlib.sha256(data).hexdigest()[:12]


def compile_viewer(source):
    commit = json.loads((ROOT / "build.json").read_text())["commit"]
    archive = subprocess.check_output([
        "git", "-C", str(source), "archive", commit,
        "src/features/catalog/board-model.ts", "src/features/catalog/viewer.ts",
        "package.json", "package-lock.json",
    ])
    with TemporaryDirectory() as temp:
        work = Path(temp)
        with tarfile.open(fileobj=io.BytesIO(archive)) as files:
            files.extractall(work, filter="data")
        model = work / "src/features/catalog/board-model.ts"
        viewer = model.with_name("viewer.ts")
        model.write_text(replace_once(model.read_text(), "    setFinish(colors:", """
    tire: board.tire,
    rim: wheels.rim,
    setFinish(colors:"""), encoding="utf-8")
        script = viewer.read_text()
        hook = f"../../studies/principles/eskate.mjs?v={version(MODULE.read_bytes())}"
        script = f'import {{ installWheelFinish, scanLighting }} from "{hook}"\n' + script
        script = replace_once(script, "  const reduce = matchMedia", """
  installWheelFinish(id, wheels, board.tire, board.rim);
  const rimPower = rim.intensity;
  const reduce = matchMedia""")
        script = replace_once(script, "    power = reduce.matches ? 0 : strength;", """
    const response = scanLighting(strength, reduce.matches, rimPower);
    power = response.power;
    rim.intensity = response.rim;""")
        script = replace_once(script, "    wire.opacity = power * 0.23;", "    wire.opacity = response.wire;")
        viewer.write_text(script, encoding="utf-8")
        (work / "build.mjs").write_text(f"""
import {{ build }} from 'vite'
await build({{
  configFile: false, publicDir: false,
  build: {{
    target: 'es2023', minify: true, reportCompressedSize: false,
    rollupOptions: {{
      input: 'src/features/catalog/viewer.ts',
      preserveEntrySignatures: 'strict',
      external: ['{hook}'],
      output: {{ entryFileNames: 'viewer.js' }}
    }}
  }}
}})
""", encoding="utf-8")
        subprocess.run(["npm.cmd" if os.name == "nt" else "npm",
                        "ci", "--ignore-scripts", "--no-audit", "--no-fund"], cwd=work, check=True)
        subprocess.run(["node", "build.mjs"], cwd=work, check=True)
        output = (work / "dist/viewer.js").read_bytes()
        if hook.encode() not in output or b"as createViewer" not in output:
            raise ValueError("Viewer build did not preserve the public interface")
        return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="BnBEskate repository with the original revision")
    parser.add_argument("--check", action="store_true", help="Compare a rebuild without writing files")
    options = parser.parse_args()
    bundle = compile_viewer(options.source.resolve())
    index, = ASSETS.glob("index-*.js")
    viewer, = ASSETS.glob("viewer-*.js")
    loader = index.read_text(encoding="utf-8")
    url = f"./{viewer.name}?v={version(bundle)}"
    loader, count = re.subn(rf"\./{re.escape(viewer.name)}(?:\?v=[a-f0-9]+)?", url, loader)
    if count != 1:
        raise ValueError("Expected one lazy board viewer URL")
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html, count = re.subn(rf"/{re.escape(index.name)}(?:\?v=[a-f0-9]+)?",
                          f"/{index.name}?v={version(loader.encode())}", html)
    if count != 1:
        raise ValueError("Expected one storefront script URL")
    outputs = [(viewer, bundle), (index, loader.encode()), (ROOT / "index.html", html.encode())]
    for path, data in outputs:
        if path.read_bytes().replace(b"\r\n", b"\n") == data:
            continue
        if options.check:
            raise SystemExit(f"Stale board viewer output {path}")
        if b"\r\n" in path.read_bytes():
            data = data.replace(b"\n", b"\r\n")
        path.write_bytes(data)
    print("Verified wheel finish, viewer and storefront versions")


if __name__ == "__main__":
    main()
