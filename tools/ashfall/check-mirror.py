"""Exercise current packer sections in memory. No GLB or release file is written."""
from pathlib import Path
import base64
import gzip
import hashlib
import json
import struct
import subprocess
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = (ROOT / "tools/ashfall/pack-operator.py").read_text()
CODE = SOURCE[SOURCE.index("def lanes("):SOURCE.index("photos=b")]
DECODER = ROOT / "studies/ashfall/operator-buffer.js"


def run(arrays, indices, parts):
    doc = {"extras": {"parts": parts}}
    raw = [arr.tobytes() for arr in arrays] + [indices.tobytes()]
    scope = dict(np=np, struct=struct, gzip=gzip, arrays=arrays, ids=indices, doc=doc,
                 n=len(arrays[0]), count=len(indices), raw=raw)
    exec(CODE, scope)
    payload = scope["decoded"]
    layout = dict(points=scope["n"], corners=scope["count"], counts=scope["counts"])
    if scope["mirror"]:
        layout["mirror"] = scope["mirror"]
    fixture = dict(layout=layout, packet=base64.b64encode(payload).decode(),
                   hashes=[hashlib.sha256(value).hexdigest() for value in raw])
    program = r"""
    import fs from 'node:fs'
    import assert from 'node:assert/strict'
    import {createHash} from 'node:crypto'
    const input=JSON.parse(fs.readFileSync(0,'utf8'))
    const source=fs.readFileSync(process.argv[1],'utf8').replace(/^const layout=.*$/m,
      'const layout='+JSON.stringify(input.layout))+'\nexport {restore,expandSkin}'
    const module=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
    const payload=Buffer.from(input.packet,'base64')
    for(const compact of [false,true]){
      const result=module.restore(payload,compact)
      if(result.tables)module.expandSkin(result)
      const hashes=[...result.vertex,result.indices].map(a=>createHash('sha256').update(a).digest('hex'))
      assert.deepEqual(hashes,input.hashes)
    }
    """
    result = subprocess.run(["node", "--input-type=module", "-e", program, str(DECODER)],
                            input=json.dumps(fixture), capture_output=True, text=True)
    if result.returncode:
        raise AssertionError(result.stderr[:320]+"\n"+result.stderr[-600:])
    return scope


def synthetic(prefix, repeat):
    start, stop = prefix-3, prefix
    n = prefix+3
    words = np.zeros((n, 3), dtype="<u4")
    words[:prefix, 2] = 0x3f000000 + np.arange(prefix, dtype=np.uint32)
    words[start:stop, 0] = [0, 0x80000000, 1]
    if repeat:
        words[prefix-1] = words[0]
    normal = np.zeros_like(words)
    normal[:, 1] = 0x3f800000
    normal[start:stop, 0] = [0, 0x80000000, 1]
    tangent = np.zeros((n, 4), dtype="<u4")
    tangent[:, 0] = 0x3f800000
    tangent[:, 3] = 0x3f800000
    tangent[start:stop, 0] = [0x80000000, 0, 0x80000001]
    tangent[start:stop, 3] = [0xbf800000, 0x3f800000, 0xbf800000]
    for k, vec in enumerate([words, normal, tangent]):
        vec[stop:] = vec[start:stop]
        sign = np.uint32(0x80000000)
        mask = np.ones(3, dtype=bool) if k == 0 else vec[stop:, 0] != 0
        vec[stop:, 0][mask] ^= sign
        if k == 2:
            vec[stop:, 3] ^= sign
    uv = np.zeros((n, 2), dtype="<u4")
    uv[stop:, 0] = [0x80000000, 1, 0x3f800000]
    joints = np.zeros((n, 4), dtype="u1")
    joints[stop:, 0] = [1, 2, 3]
    weights = np.zeros((n, 4), dtype="<u4")
    weights[:, 0] = 0x3f800000
    weights[stop:, 1] = [0x80000000, 0, 0x80000000]
    arrays = [a.view("u1") for a in [words, normal, tangent, uv, joints, weights]]
    parts = [["L_test", 0, 0, 3, start, 3, "left"], ["R_test", 0, 3, 3, stop, 3, "right"]]
    indices = np.array([start, start+1, start+2, stop+2, stop+1, stop], dtype="<u4")
    return arrays, indices, parts


def main():
    for prefix, repeat in [(4, False), (4, True), (65536, True), (65537, True)]:
        arrays, indices, parts = synthetic(prefix, repeat)
        scope = run(arrays, indices, parts)
        assert scope["mirror"] == [prefix-3, prefix, 0, 3]
        assert scope["counts"][0] == (prefix-1 if repeat and prefix <= 65536 else prefix)
        assert scope["decoded"][:4] == b"S40A"
        if prefix > 65536:
            assert scope["distinct"](arrays[0][:prefix])[1] is None
        elif prefix == 65536:
            assert scope["distinct"](arrays[0][:prefix])[1][-1] == 65535
        print("Exact S40A", prefix, "positions", scope["counts"][0])
    arrays, indices, parts = synthetic(4, False)
    for k in [3, 4, 5]:
        changed = [a.copy() for a in arrays]
        # The codec omits geometry prefixes only. A changed right-side UV,
        # joint or weight must still survive unchanged as its own record.
        changed[k][4, 0] ^= 1
        scope = run(changed, indices, parts)
        assert scope["mirror"] == [1, 4, 0, 3]
    for invalid in [[], None, [[]], ["L_bad"], [["L_test", 0, "0", 3, 1, 3, "left"]], parts[:1]]:
        scope = run(arrays, indices, invalid)
        assert scope["mirror"] is None and scope["decoded"][:4] == b"S37A"
    for doc in [{}, {"extras": {}}, {"extras": None}]:
        scope["doc"] = doc
        assert scope["arm_pair"]() is None
    for k in [0, 1, 2]:
        modified = [a.copy() for a in arrays]
        modified[k][4, 3] ^= 128
        scope = run(modified, indices, parts)
        assert scope["mirror"] is None and scope["decoded"][:4] == b"S37A"
    print("Malformed metadata and changed sign bits fall back to S37A")


if __name__ == "__main__":
    if not __debug__:
        raise ValueError("Run with assertions enabled")
    main()
