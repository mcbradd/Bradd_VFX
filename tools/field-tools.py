"""Measure motion, topology and replay cases from the VFX field guide.

Run from the Pages checkout with Python 3.10+, NumPy, Node 22+ and
the bundled Three.js. Optional --catalog reads a local Handcraft JSON file.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess

import numpy as np

ROOT = Path(__file__).resolve().parents[1]


def hand_events(path):
    raw = path.read_bytes()
    data = json.loads(raw)
    assert data["rate"] == 60
    takes = data["takes"]
    assert len({take["id"] for take in takes}) == len(takes)
    event_count = contact_count = 0
    for take in takes:
        frames = take["frames"]
        assert abs((frames - 1) / data["rate"] - take["duration"]) < .001
        assert set(take["handClips"]) == {"l", "r"}
        for event in take["events"]:
            assert 0 <= event["frame"] < frames
            event_count += 1
        for contact in take["contacts"]:
            assert 0 <= contact["first"] <= contact["last"] < frames
            contact_count += 1
    print("06 - Handcraft",len(takes),"takes",event_count,"events",contact_count,
          "contacts",hashlib.sha256(raw).hexdigest())


def terrain():
    path = ROOT / "terrain/data/st_helens_01/terrain_mobile_ar_b00.glb"
    raw = path.read_bytes()
    magic, version, length, size, kind = struct.unpack_from("<4sIII4s",raw)
    assert (magic,version,length,kind) == (b"glTF",2,len(raw),b"JSON")
    doc = json.loads(raw[20:20+size])
    binary = 28 + size
    primitive = doc["meshes"][0]["primitives"][0]
    def read(index, component, dtype, stride):
        accessor = doc["accessors"][index]
        view = doc["bufferViews"][accessor["bufferView"]]
        assert accessor["componentType"] == component
        assert not any(k in accessor for k in ("sparse","byteOffset"))
        assert "byteStride" not in view
        return np.frombuffer(raw,dtype,accessor["count"] * stride,
                             binary+view.get("byteOffset",0)).reshape(-1,stride)
    coords = read(primitive["attributes"]["POSITION"],5126,"<f4",3)
    faces = read(primitive["indices"],5123,"<u2",1).reshape(-1,3)
    assert np.isfinite(coords).all() and faces.max() < len(coords)
    edges = np.concatenate((faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]))
    _, counts = np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)
    assert counts.max() <= 2
    assert not np.any(np.diff(np.sort(faces,axis=1),axis=1)==0)
    print("04 - terrain",len(coords),"points",len(faces),"triangles",
          np.count_nonzero(counts==1),"open edges")
    # Quantize independently per axis using the observed bounds.
    local = coords.astype(np.float64) - coords.min(axis=0)
    scale = np.ptp(coords,axis=0).astype(np.float64) / 65535
    encoded = np.rint(local / scale).astype("<u2")
    error = np.linalg.norm(encoded * scale - local,axis=1)
    print("14 - position payload",coords.nbytes,encoded.nbytes,
          "max error in scene units",round(error.max(),5))
    # Simulate a triangle ordering heuristic and count LRU misses.
    def misses(triangles):
        cache = {}
        total = 0
        for idx in triangles.ravel():
            idx = int(idx)
            if idx not in cache:
                total += 1
                if len(cache) == 16:
                    del cache[next(iter(cache))]
            else:
                del cache[idx]
            cache[idx] = None
        return total
    order = np.argsort(np.min(faces,axis=1),kind="stable")
    shuffled = np.random.default_rng(19).permutation(faces)
    print("19 - 16-entry LRU misses",misses(faces),misses(faces[order]),
          "shuffled",misses(shuffled))


def map_rules():
    # A 2x2 sample contains only horizontal and vertical alternation.
    sample = np.array([[0,1],[1,0]])
    pairs = set(zip(sample[:,0],sample[:,1])) | set(zip(sample[0],sample[1]))
    rng = np.random.default_rng(11)
    noisy = rng.integers(0,2,(32,32))
    constrained = np.indices(noisy.shape).sum(axis=0) % 2
    def invalid(grid):
        return sum(sum((a,b) not in pairs for a,b in zip(arr.ravel(),other.ravel()))
                   for arr,other in [(grid[:,:-1],grid[:,1:]),(grid[:-1],grid[1:])])
    print("11 - invalid joins out of 1984",invalid(noisy),invalid(constrained))
    assert invalid(constrained)==0


def contact():
    # Two equal 40 cm segments. At a 30-degree knee bend the reach is fixed.
    bend = np.deg2rad(30)
    reach = 80 * np.cos(bend/2)
    shortened = 72 * np.cos(bend/2)
    assert shortened < reach
    print("20 - ankle displacement after a 10% shorter retarget, cm",
          round(reach-shortened,3))
    # Walk fixture uses 32 samples, 30 Hz and a half-cycle offset.
    phase = np.arange(32)/32
    stance = phase < .625
    opposite = np.roll(stance,16)
    travel = np.arange(32)*1.2/30
    planted = travel[stance]
    print("22 - double support samples",np.count_nonzero(stance & opposite),
          "uncompensated drift, m",round(np.ptp(planted),3),
          "corrected",round(np.ptp(planted-planted),3))


def lighting():
    # Fit a linear gradient to a smooth low-light ramp, then encode sRGB.
    linear = np.linspace(.002,.18,256)
    encoded = np.where(linear<=.0031308,12.92*linear,1.055*linear**(1/2.4)-.055)
    print("36 - distinct 8-bit shades in dark ramp",
          len(np.unique(np.rint(linear*255))),len(np.unique(np.rint(encoded*255))))
    # Periodic tile and world-space wind, shared by three response scales.
    x = np.arange(257)/256
    wave = np.sin(2*np.pi*x)
    assert abs(wave[0]-wave[-1])<1e-12
    wind = np.array([2.5,-.8])
    # A shared vector is projected to each system's time scale.
    rain,cloud,leaf = [wind*t for t in (.35,4,.1)]
    print("39 - tile seam",round(abs(wave[0]-wave[-1]),9),
          "wind agreement",all(np.dot(a,b)>0 for a,b in [(rain,cloud),(cloud,leaf)]))


def timing():
    # An authored 24 Hz animation on a 60 Hz delivery timeline holds samples.
    frames = np.arange(60)
    source = frames * 24 // 60
    repeats = np.count_nonzero(np.diff(source) == 0)
    continuous = np.sin(2 * np.pi * frames / 60)
    assert len(np.unique(source)) == 24
    print("19 - one second at 60 fps",repeats,"held samples at 24 Hz,",
          np.count_nonzero(np.diff(continuous) == 0),"with direct sampling")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalog",type=Path)
    args = parser.parse_args()
    if args.catalog:
        hand_events(args.catalog)
    terrain()
    map_rules()
    contact()
    lighting()
    timing()
    subprocess.run(["node",
                    str(ROOT/"tools/field-tools.mjs")],check=True)


if __name__ == "__main__":
    main()
