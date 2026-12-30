"""Rebuild suit sidecars from astronaut.glb. Run with Python 3 and NumPy."""
from pathlib import Path
import argparse
import base64
import gzip
import hashlib
import json
import struct
import numpy as np

parser=argparse.ArgumentParser()
parser.add_argument('--source',type=Path,help='alternate GLB for an isolated fixture')
parser.add_argument('--check',action='store_true',help='verify without writing')
args=parser.parse_args()
if not __debug__:raise ValueError("Validation requires Python assertions")
target=Path(__file__).resolve().parents[2]/'studies'/'ashfall'
data=(args.source or target/'astronaut.glb').read_bytes()
size=struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:size+20])
payload=memoryview(data)[size+28:]
def view(idx):
    spec=doc['bufferViews'][idx]
    start=spec.get('byteOffset',0)
    return payload[start:start+spec['byteLength']]
prim=doc['meshes'][0]['primitives'][0]
accessors=[doc['accessors'][i] for i in [*prim['attributes'].values(),prim['indices']]]
raw=[view(a['bufferView']) for a in accessors]
n,count=accessors[0]['count'],accessors[-1]['count']
arrays=[np.frombuffer(value,dtype=np.uint8).reshape(n,-1) for value in raw[:-1]]
ids=np.frombuffer(raw[-1],dtype='<u4')
images=[view(a['bufferView']) for a in doc['images']]
assert struct.unpack_from('<5I',data)==(0x46546c67,2,len(data),size,0x4e4f534a)
assert struct.unpack_from('<2I',data,size+20)==(len(payload),0x004e4942)
assert len(doc['buffers'])==1 and all(not v.get('buffer') for v in doc['bufferViews'])
assert len(doc['images'])==3 and count==len(ids) and n>0
assert len(doc['meshes'])==len(doc['skins'])==len(doc['materials'])==1
assert len(doc['meshes'][0]['primitives'])==1 and prim.get('mode',4)==4
assert list(prim['attributes'])==['POSITION','NORMAL','TANGENT','TEXCOORD_0','JOINTS_0','WEIGHTS_0']
assert [a['componentType'] for a in accessors]==[5126]*4+[5121,5126,5125]
assert [a['type'] for a in accessors]==['VEC3','VEC3','VEC4','VEC2','VEC4','VEC4','SCALAR']
assert all(a['count']==n and not a.get('sparse') and not a.get('byteOffset') and not a.get('normalized') for a in accessors[:-1])
assert not accessors[-1].get('byteOffset') and not accessors[-1].get('sparse')
assert all(not doc['bufferViews'][a['bufferView']].get('byteStride') for a in accessors)
assert [a.shape[1] for a in arrays]==[12,12,16,8,4,16] and count%3==0 and ids.max()<n
assert [a['source'] for a in doc['textures']]==[0,1,2]
mat=doc['materials'][prim['material']]
assert [a['index'] for a in [mat['pbrMetallicRoughness']['baseColorTexture'],mat['normalTexture'],mat['occlusionTexture']]]==[0,1,2]
assert all(a['mimeType']=='image/jpeg' for a in doc['images'])
palette=[doc['nodes'][i]['name'].removesuffix(' stretch') for i in doc['skins'][0]['joints']]
assert 0<len(palette)<=256 and max(arrays[4].ravel())<len(palette)
def lanes(x):
    return x.view('u1').reshape(len(x),-1).T.tobytes()
def distinct(arr):
    keys=arr.view('V'+str(arr.shape[-1])).ravel()
    _,first,inv=np.unique(keys,return_index=True,return_inverse=True)
    order=np.argsort(first)
    dest=np.empty(len(order),np.uint32)
    dest[order]=np.arange(len(order))
    ref=dest[inv.ravel()]
    keep=arr[first[order]]
    frontier=np.maximum.accumulate(ref+1)
    dist=np.r_[np.uint32(0),frontier[:-1]]-ref
    if dist.max()>=65536:return arr,None
    return keep,dist.astype('<u2')
def predict(arr,mode):
    words=arr.view('<u4')
    if mode=='raw':return lanes(words)
    prev=np.roll(words,1,axis=0)
    prev[0]=0
    if mode=='xor':return lanes(words^prev)
    d=words-prev
    return lanes((d<<1)^(0-(d>>31)))
def compress(parts):
    block=bytearray(gzip.compress(b''.join(parts),compresslevel=6,mtime=0))
    block[9]=255
    return block

# Keep every original index and attribute record in its original order.
# A zero code appends the next record to the table. A positive distance
# selects a previously appended record, counted back from the frontier.
blocks=[]
counts=[]
for k,arr in enumerate(arrays+[ids.view('u1').reshape(-1,4)]):
    if k in (0,1,4,5):
        unique,dist=distinct(arr)
        if len(unique)<n:
            arr=unique
            blocks.append(lanes(dist))
    mode='zig' if k in (0,3) else 'xor' if k==6 else 'raw'
    blocks.append(predict(arr,mode))
    counts.append(len(arr))
header=struct.pack('<4sII7I',b'S32A',n,count,*counts)
encoded=compress([header,*blocks])
decoded=gzip.decompress(encoded)
assert decoded[:40]==header
offset=40
for k,(rows,width) in enumerate(zip(counts,[3,3,4,2,1,4,1])):
    if rows!=n and k!=6:
        codes=np.frombuffer(decoded,dtype='u1',count=n*2,offset=offset).reshape(2,n).T.copy().view('<u2').ravel()
        offset+=n*2
        seen=np.cumsum(codes==0,dtype=np.int64)
        indices=seen-(codes==0)-codes
        assert seen[-1]==rows and np.all(indices>=0)
    values=np.frombuffer(decoded,dtype='u1',count=rows*width*4,offset=offset).reshape(width*4,rows).T.copy().view('<u4')
    offset+=rows*width*4
    if k in (0,3):
        delta=(values>>1)^(0-(values&1))
        values=np.cumsum(delta,axis=0,dtype='<u4')
    if k==6:values=np.bitwise_xor.accumulate(values,axis=0)
    if rows!=n and k!=6:values=values[indices]
    assert values.tobytes()==raw[k],k
assert offset==len(decoded)
photos=b''.join(images)
def sha(data):
    return hashlib.sha256(data).hexdigest()
meta=dict(file=len(data),source=sha(data),palette=palette,points=n,corners=count,counts=counts,
          bytes=len(decoded),sizes=list(map(len,images)),mesh=sha(decoded),images=sha(photos))
runtime=target/'operator-buffer.js'
script=runtime.read_text(encoding='utf-8')
assert script.startswith('const layout=')
assert "const widths=[3,3,4,2,4,4]" in script and "const types=[5126,5126,5126,5126,5121,5126]" in script
assert "download('./operator.geo?v=3'" in script and "download('./operator.maps?v=3'" in script
line='const layout='+json.dumps(meta,separators=(',',':'))
outputs=[('operator.geo',encoded),('operator.maps',photos)]
if 'edges' in doc.get('extras',{}):
    edges=base64.b64decode(doc['extras']['edges'],validate=True)
    assert len(edges)==count//3 and max(edges)<=7
    outputs.append(('operator.loops',edges))
for name,blob in outputs:
    path=target/name
    if args.check:
        if path.read_bytes()!=blob:raise ValueError('Outdated '+name)
    else:path.write_bytes(blob)
if args.check:
    if script.splitlines()[0]!=line:raise ValueError('Runtime constants differ from astronaut.glb')
else:
    runtime.write_text(line+'\n'+script.split('\n',1)[1],encoding='utf-8',newline='\n')
print('Suit',len(data),'geometry',len(encoded),'maps',len(photos),'total',len(encoded)+len(photos),'points',n,'corners',count)
