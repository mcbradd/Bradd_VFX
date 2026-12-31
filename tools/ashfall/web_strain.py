"""Report edge strain for each delivered liner at every authored pose."""
import argparse
import json
from pathlib import Path
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent / 'operator'))
import check_take


def measure(path):
    check_take.ROOT = path
    doc, read, digest = check_take.read_glb(path / 'astronaut.glb')
    names, matrices = check_take.motion(doc, read)
    primitive, = doc['meshes'][0]['primitives']
    result = {'sha256': digest, 'frames': len(matrices), 'hands': {}}
    for name, _, first, count, start, size, _ in doc['extras']['parts']:
        if name not in ('L_Glove_Liner', 'R_Glove_Liner'):
            continue
        faces = read(primitive['indices'])[first:first+count].reshape(-1, 3)-start
        edges = np.concatenate([faces[:, [k, (k+1) % 3]] for k in range(3)])
        a, b = np.unique(np.sort(edges, axis=1), axis=0).T
        p, joints, weights = (read(primitive['attributes'][k])[start:start+size]
                              for k in ('POSITION', 'JOINTS_0', 'WEIGHTS_0'))
        rest = np.linalg.norm(p[a]-p[b], axis=1)
        if not np.all(rest > 0):
            raise ValueError('Degenerate rest edge')
        h = np.column_stack((p, np.ones(len(p))))
        rows = []
        for f, palette in enumerate(matrices):
            posed = np.einsum('ij,ijkl,il->ik', weights, palette[joints,:3], h)
            ratio = np.linalg.norm(posed[a]-posed[b], axis=1)/rest
            k = ratio.argmax()
            owners = sorted({names[j] for i in (a[k], b[k])
                             for j, w in zip(joints[i], weights[i]) if w > 0})
            rows.append(dict(frame=f, maximum=float(ratio[k]), minimum=float(ratio.min()),
                             p99=float(np.percentile(ratio,99)), over_double=int((ratio>2).sum()),
                             edge=[int(a[k]+start),int(b[k]+start)], influences=owners))
        result['hands'][name] = dict(edges=len(a), frame8=rows[8],
            peak=max(rows, key=lambda r:r['maximum']), trough=min(rows,key=lambda r:r['minimum']),
            frames_over_double=sum(row['over_double']>0 for row in rows))
    if len(result['hands']) != 2:
        raise ValueError('Expected two named glove liners')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('out',type=Path)
    args = parser.parse_args()
    report = measure(args.folder)
    args.out.write_text(json.dumps(report,indent=2,allow_nan=False)+'\n',encoding='utf8',newline='\n')
    for name, hand in report['hands'].items():
        print(name, 'at 8', round(hand['frame8']['maximum'],3),
              'peak', round(hand['peak']['maximum'],3), 'at', hand['peak']['frame'],
              'frames with more than double stretch',hand['frames_over_double'])
