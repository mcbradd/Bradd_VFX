"""Round trip nine donor crops and measure a synthetic RGB cast on held-out pixels."""
import cv2 as cv
import numpy as np
from pathlib import Path
import json
import tempfile

root = Path(__file__).resolve().parents[1]
cap = cv.VideoCapture(str(root / "atelier/salt-circuit/media/pilot.mp4"))
sheet = np.zeros((432,432,3),np.uint8)
index, original = [], []
for i in range(21):
    ok, frame = cap.read()
    assert ok
    if i < 12:
        continue
    v,u = divmod(i-12,3)
    x,y = u*144,v*144
    patch = frame[123:267,704:848]
    original.append(patch.copy())
    sheet[y:y+144,x:x+144] = patch
    index.append(dict(frame=i, source=[704,123], cell=[x,y], size=144))
cap.release()
with tempfile.TemporaryDirectory() as folder:
    out = Path(folder)
    cv.imwrite(str(out/'grid.png'),sheet)
    (out/'index.json').write_text(json.dumps(index))
    grid = cv.imread(str(out/'grid.png'))
    for entry in json.loads((out/'index.json').read_text()):
        x,y = entry['cell']
        s = entry['size']
        assert np.array_equal(original[entry['frame']-12], grid[y:y+s,x:x+s])
print("9/9 crops restored exactly")

rgb = grid[:,:,::-1].reshape(-1,3).astype(float)/255
cast = np.round(np.clip(rgb * [.92,.96,1.03] + [.04,.015,.01],0,1)*255)/255
design = np.column_stack([cast,np.ones(len(rgb))])
train = np.arange(len(rgb))%5 != 0
bands = (cast @ [.2126,.7152,.0722]*8).astype(int)
weights = 1/np.sqrt(np.bincount(bands[train],minlength=9)[bands[train]])
X = design[train]*weights[:,None]
Y = rgb[train]*weights[:,None]
fit = np.linalg.solve(X.T@X+1e-5*np.diag([1,1,1,0]), X.T@Y)
for version in (cast, np.clip(design @ fit,0,1)):
    print("held-out MAE",np.abs(rgb[~train]-version[~train]).mean()*255)
