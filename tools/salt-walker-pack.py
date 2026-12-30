"""Fit the Local Atelier A-pose to the station walker and pack its skin."""
import argparse
import gzip
import importlib.util
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'studies/realtime/data/salt-circuit/station/flats/surveyor'


def module(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / (name + '.py'))
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


def blend(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t*t*(3-2*t)


def fit(pos):
    pos -= (pos.min(axis=0)+pos.max(axis=0))/2
    pos *= 1.77/np.ptp(pos[:, 1])
    pos[:, 1] += .885
    pos[:, [0, 2]] *= -1
    x, y, z = pos.T
    side = np.sign(x)
    a = abs(x)
    # Identify sleeves independently of the torso. Rotate both from the
    # measured A-pose into a narrow, relaxed bind pose.
    chest = np.interp(y, [.9, 1.02, 1.14, 1.24, 1.32, 1.37, 1.44],
                      [.23, .19, .187, .20, .217, .22, .23])
    arm = blend(a-chest, -.048, .04)*blend(y, .81, .9)*(1-blend(y, 1.41, 1.48))
    angle = np.deg2rad(47)
    dx, dy = a-.188, y-1.334
    reach = np.sin(angle)*dx-np.cos(angle)*dy
    across = np.cos(angle)*dx+np.sin(angle)*dy
    arm_x = .199+across*.83+.015*blend(reach, .10, .30)
    arm_y = 1.268-reach*.92
    # Bring the angled legs underneath the body while preserving the boot
    # thickness and easing the adjustment across the upper thigh.
    shift = np.interp(y, [0,.17,.35,.48,.63,.75,.83,.96], [.135,.107,.092,.076,.046,.017,.008,0])
    leg_x = a-shift
    leg_x = np.maximum(leg_x, .007*blend(.78-y, 0, .1))
    torso_x = np.where(y<.96, leg_x, a*.94)
    body_y = np.interp(y, [0,.12,.48,.86,1.05,1.32,1.47,1.77],
                       [0,.082,.468,.855,1.05,1.29,1.442,1.77])
    # The source leans forward at the hips. Align the sole, pelvis and
    # helmet centers in depth before weighting the articulated joints.
    zshift = np.interp(y, [0,.13,.45,.74,.98,1.26,1.54,1.77],
                       [.065,.079,.035,-.032,-.029,-.016,-.037,-.035])
    new = np.column_stack([side*((1-arm)*torso_x+arm*arm_x),
                           (1-arm)*body_y+arm*arm_y, z-zshift])
    weights = np.zeros((len(pos), 15))
    leg = (1-blend(y, .754, .934))*(1-arm)
    trunk = 1-arm-leg
    head = blend(y, 1.448, 1.508)
    torso = blend(y, .89, 1.075)
    weights[:, 0] = trunk*(1-torso)
    weights[:, 1] = trunk*torso*(1-head)
    weights[:, 2] = trunk*head
    for s in [-1, 1]:
        i = 3 if s == -1 else 9
        chosen = side == s
        knee = 1-blend(y,.414,.546)
        boot = 1-blend(y,.065,.141)
        elbow = blend(reach,.212,.302)
        wrist = blend(reach,.47,.554)
        weights[chosen, i:i+6] = np.column_stack([
            leg*(1-knee),leg*knee*(1-boot),leg*boot,
            arm*(1-elbow),arm*elbow*(1-wrist),arm*wrist
        ])[chosen]
    return new, weights


def pack(asset):
    source, uv, faces, base, orm = module('salt-walker-inspect').read_glb(asset)
    pos, weights = fit(source)
    # Average duplicated seam vertices before quantizing the influence list.
    _, inverse = np.unique(np.round(source, 5), axis=0, return_inverse=True)
    inverse = inverse.ravel()
    collapsed = np.zeros((inverse.max()+1, weights.shape[1]))
    np.add.at(collapsed, inverse, weights)
    weights = collapsed[inverse]
    ids = np.argsort(-weights, axis=1)[:, :4]
    w = np.take_along_axis(weights, ids, axis=1)
    w /= w.sum(axis=1, keepdims=True)
    quant = np.rint(w*255).astype(np.int16)
    quant[:, 0] += 255-quant.sum(axis=1)
    if not np.isfinite(pos).all() or not np.all(quant.sum(axis=1)==255):
        raise ValueError('Bad skin')
    raw = b''.join([
        np.array([len(pos), faces.size], '<u4').tobytes(),
        pos.astype('<f4').tobytes(), np.rint(uv.clip(0, 1)*65535).astype('<u2').tobytes(),
        ids.astype('u1').tobytes(), quant.astype('u1').tobytes(), faces.astype('<u4').tobytes()
    ])
    header, planes = module('pack-film-data').pack(raw, 3)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'suit.bin').write_bytes(raw)
    (OUT / 'suit.bfx').write_bytes(header+gzip.compress(planes, compresslevel=9, mtime=0))
    base.resize((1024,1024), 1).save(OUT / 'base.webp', quality=92, method=6)
    orm.resize((512,512), 1).save(OUT / 'material.webp', quality=86, method=6)
    print('normalized bounds', pos.min(axis=0), pos.max(axis=0))
    print('output bytes', sum(p.stat().st_size for p in OUT.iterdir()))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('asset')
    pack(parser.parse_args().asset)
