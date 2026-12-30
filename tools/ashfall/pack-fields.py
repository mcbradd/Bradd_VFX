from pathlib import Path
import gzip,hashlib,struct
import numpy as np
from PIL import Image
import argparse

parser=argparse.ArgumentParser(description="Pack the two sampled channels of Ashfall's RGB8 data maps.")
parser.add_argument('--check',action='store_true')
check=parser.parse_args().check
base=Path(__file__).resolve().parents[2]/'studies'/'ashfall'
runtime=(base/'runtime.js').read_text(encoding='utf8')
spec=[('advection',1520,1368,0),('relief',512,1824,1),('hatch-uv',779,1305,2)]
errors=[]
for name,width,height,mode in spec:
    im=Image.open(base/(name+'.png'))
    if im.mode!='RGB' or im.size!=(width,height):
        raise ValueError(f'Unexpected image layout for {name}')
    pixels=np.asarray(im)
    if pixels[:,:,2].any():
        raise ValueError(f'Blue data would be lost in {name}')
    rg=pixels[:,:,:2].copy()
    delta=rg.copy()
    if mode==1:
        delta[:,1:]-=rg[:,:-1]
    else:
        delta[1:]-=rg[:-1]
    planes=delta.transpose(2,1,0) if mode else delta.transpose(2,0,1)
    prefix=struct.pack('<4sHHBB',b'AFRG',width,height,mode,1)
    payload=prefix+planes.tobytes()
    data=gzip.compress(payload,9,mtime=0)
    path=base/(name+'.rg')
    if check:
        data=path.read_bytes()
    reconstructed=gzip.decompress(data)
    if reconstructed!=payload:
        raise ValueError(f'Packed data differs from {name}.png')
    assert reconstructed[:10]==prefix
    planes=np.frombuffer(reconstructed[10:],dtype=np.uint8).reshape(planes.shape)
    restored=planes.transpose(2,1,0) if mode else planes.transpose(1,2,0)
    restored=np.cumsum(restored,axis=1 if mode==1 else 0,dtype=np.uint8)
    assert np.array_equal(restored,rg)
    digest=hashlib.sha256(rg.tobytes()).hexdigest()
    print(name,len(data),digest)
    if not check:
        path.write_bytes(data)
    if digest not in runtime:
        errors.append(name)
if errors:
    raise ValueError(f'Update runtime.js digests and asset versions for {errors}')
