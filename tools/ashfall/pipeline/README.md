# Rebuild the Ashfall character

See the [character workflow and acceptance tests](../../../docs/realtime-character/SKILL.md) for the film review and [current results](../../../docs/ashfall-take.md).

Run from the repository root with the existing Python environment described by [lock.json](lock.json). The CLI checks each installed version and never installs software or downloads assets. Use one process per private work directory. Allow about 1 GB per build.

~~~powershell
$py = 'C:\Projects\AshEvidence\bake-env\Scripts\python.exe'
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$tool = 'tools/ashfall/pipeline/build.py'
$work = Join-Path $env:TEMP 'Ashfall-Replay-1'
& $py $tool build $work --blender $blender
& $py $tool verify $work --compare .
~~~

The destination must be new, empty or initialized by this tool, outside the repository. The exporter creates the arm and whole suit, including the animation, in the private directory. It copies the JS templates and packers there before executing them. Only the private copies are rewritten. Find the runtime products in `$work/studies/ashfall`. Omit `--blender` when you only need runtime products and editable JSON. A previous Blender file in a reused directory can then be stale. Use the current manifest to identify products.

`verify` checks the input versions and file hashes, validates the chart mappings and runs the existing 201-frame arm and 361-frame full-performance tests. `--compare .` additionally requires exact equality with all nine runtime files in this checkout. Omit it when intentionally revising the character. For an independent replay, use a second empty directory.

~~~powershell
$second = Join-Path $env:TEMP 'Ashfall-Replay-2'
& $py $tool build $second
& $py $tool verify $second --compare $work
~~~

The second comparison also includes numeric relief masters, PNGs, editable JSON, anchors and bake records. Blender validates its evaluated geometry against the same authoritative JSON at 12 poses per file. Saved Blender files can contain path and session differences. Each has a local integrity hash, excluded from comparisons between builds. See [the measured replay](evidence.json). The scope is one pinned environment and checkout. Changing platform, line endings or native codecs may change hashes.

## What changes invalidate

- Each build reconstructs the authored cage and rig from source. The glove uses the [CC0 hand extract](../arm/male-hand.npz) from [the pinned MPFB importer](../arm/import_hand.py). The versioned UV checkpoints hold numeric arrays of chart coordinates, original vertex indices, split triangle indices and part lengths. No pickle or external bake cache is read. Each archive is checked against its SHA-256, the ordered cage at xatlas precision and every triangle's source mapping. Normals, tangents, skinning and motion come from the current code.
- Rerun the same build command after an edit. The arm and body independently reuse their expensive bakes only if the actual rest surfaces, material parameters, bake implementation, locked dependencies and hashes of all cached products agree. Pose changes rebuild animation and assembly while retaining compatible bakes. `--rebake` forces both. The CLI removes elapsed time from bake records so measurements do not change product hashes.
- When changing the cage, make a new candidate with `build.py unwrap $work --part arm` or `--part body` under the same Python interpreter. This invokes xatlas once and writes a candidate NPZ plus its lock entry in the private directory. Chart placement can differ on each unwrap. In a working branch, give the candidate a new versioned filename, copy it here and replace the corresponding `uv` entry in the lock, updating the filename. Rebuild and inspect chart coverage, overlaps, materials and deformation before accepting the new version. Preserve the previous version in source control.

Keep generated work directories private. These checks cover reconstruction and deformation only. Follow the [arm](../../../docs/ashfall-arm.md) and [take](../../../docs/ashfall-take.md) guides for clearance, browser inspection and publication.
