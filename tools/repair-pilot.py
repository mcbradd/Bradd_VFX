"""Rebuild the Salt Circuit donor experiment. Python + opencv-python + numpy."""
from pathlib import Path
import json, sys, hashlib
import onnxruntime as ort
# Carve/LaMa-ONNX, revision c3c0c9e468934d62e79c329e35d82dd09ff8c444
model = Path(sys.argv[1])
assert hashlib.sha256(model.read_bytes()).hexdigest() == '1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6'
opts = ort.SessionOptions()
opts.intra_op_num_threads = 6
net = ort.InferenceSession(str(model), opts, providers=['CPUExecutionProvider'])
import cv2 as cv
import numpy as np

root = Path(__file__).resolve().parents[1]
out = root / 'studies/field'
video = cv.VideoCapture(str(root / 'atelier/salt-circuit/media/pilot.mp4'))
frames, inputs = [], []
for i in range(56):
    ok, frame = video.read()
    assert ok
    inputs.append(frame[:512,384:896].copy())
    frames.append(frame[40:392, 384:928].copy())
video.release()
y, x = np.indices(frames[0].shape[:2], dtype=np.float32)
r = np.hypot(x-392, y-155)
damage = r < 46
ring = ((r > 51) & (r < 107)).astype('uint8') * 255
alpha = cv.GaussianBlur((r < 53).astype('float32'), (0,0), 3)[...,None]
rows = []
tiles = []
for i in range(12,44):
    ref = frames[i]
    # The injected defect is confined to the ear cup. Exclude it from fitting.
    a = np.maximum(0, 1-r/46)
    bad = cv.remap(ref, x+46*a, y-92*a, cv.INTER_LINEAR)
    prev = frames[i-5]
    grey = lambda f: cv.cvtColor(f, cv.COLOR_BGR2GRAY)
    score, matrix = cv.findTransformECC(grey(bad), grey(prev), np.eye(2,3,dtype='float32'),
        cv.MOTION_EUCLIDEAN, (cv.TERM_CRITERIA_COUNT|cv.TERM_CRITERIA_EPS,60,1e-6), ring)
    aligned = cv.warpAffine(prev, matrix, (544,352), flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
    def merge(patch):
        return np.rint(bad*(1-alpha)+patch*alpha).astype('uint8')
    raw, repaired = merge(prev), merge(aligned)
    mask = np.zeros((512,512),np.float32)
    mask[40:392,:] = (r[:,:512]<48)
    rgb = inputs[i][:,:,::-1].copy()
    rgb[40:392] = bad[:,:512,::-1]
    rgb[mask>0] = 0
    pred = net.run(None,dict(image=rgb.transpose(2,0,1)[None].astype(np.float32)/255,
                             mask=mask[None,None]))[0]
    if i == 12: print('range',pred.min(),pred.max(),flush=True)
    assert pred.max()>1
    filled = bad.copy()
    area = filled[:,:512]
    hole = mask[40:392]>0
    area[hole] = np.rint(pred[0,::-1,40:392,:].transpose(1,2,0)[hole]).clip(0,255).astype('uint8')
    def error(f):
        return round(float(cv.absdiff(f,ref)[damage].mean()),3)
    rows.append(dict(frame=i, damaged=error(bad), direct=error(raw), aligned=error(repaired), lama=error(filled),
                     ecc=round(score,5), transform=matrix.tolist()))
    crop = np.s_[83:227,320:464]
    # Store each full reference separately from the four small interventions.
    tiles.append(np.hstack([ref, np.vstack([np.hstack([bad[crop],raw[crop]]),
        np.hstack([repaired[crop],filled[crop]]),np.zeros((64,288,3),'uint8')])]))
for i in range(4):
    atlas = np.vstack(tiles[i*8:i*8+8])
    path = out / f'pilot-{i}.webp'
    assert cv.imwrite(str(path), atlas, [cv.IMWRITE_WEBP_QUALITY,101])
    assert np.array_equal(cv.imread(str(path)),atlas)
(out/'pilot.json').write_text(json.dumps(rows,indent=2)+'\n')
for key in ('damaged','direct','aligned','lama'):
    print(key,np.mean([v[key] for v in rows]))
print('alignment wins',sum(v['direct']>v['aligned'] for v in rows))
