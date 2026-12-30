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
source=args.source or target/'astronaut.glb'
data=source.read_bytes()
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
    d=words-prev
    return lanes((d<<1)^(0-(d>>31)))
def compress(parts):
    block=bytearray(gzip.compress(b''.join(parts),compresslevel=6,mtime=0))
    block[9]=255
    return block


# Reorder only the encoded mantissas. Stable LSD radix sort in the browser
# restores the same prefix order, including ties and signed zeros.
def vector(arr,k):
    w=arr.view('<u4')
    xyz=w[:,:3].copy()
    top=xyz>>23
    order=np.lexsort(top.T)
    low=xyz[order]&0x7fffff
    yield lanes(top.astype('<u2'))
    yield low.view('u1').reshape(n,3,4)[:,:,:3].transpose(1,2,0).tobytes()
    if k==2:
        assert np.all((w[:,3]&0x7fffffff)==0x3f800000)
        yield np.packbits(w[:,3]>>31,bitorder='little').tobytes()

def elements():
    tri=ids.reshape(-1,3)
    prev=np.roll(tri,1,axis=0)
    matches=tri[:,:,None]==prev[:,None,:]
    flags=np.where(matches.any(axis=2),np.argmax(matches,axis=2)+1,0)
    flags[0]=0
    d=ids-np.r_[np.uint32(0),ids[:-1]]
    compact=d[flags.ravel()==0]
    code=(flags[:,0]+flags[:,1]*4+flags[:,2]*16).astype('u1')
    return code.tobytes(),lanes((compact<<1)^(0-(compact>>31))),len(compact)

blocks=[]
counts=[]
for k,arr in enumerate(arrays):
    if k in (0,3,4,5):
        table,dist=distinct(arr)
        if len(table)<n:
            blocks.append(lanes(dist))
            arr=table
    if k in (1,2):
        blocks.extend(vector(arr,k))
    else:
        blocks.append(predict(arr,'zig' if k in (0,3) else 'raw'))
    counts.append(len(arr))
code,delta,num=elements()
blocks.extend([code,delta])
counts.append(num)
header=struct.pack('<4sII7I',b'S37A',n,count,*counts)
encoded=compress([header,*blocks])
decoded=gzip.decompress(encoded)
assert decoded[:40]==header
offset=40

def read(size):
    global offset
    value=decoded[offset:offset+size]
    assert len(value)==size
    offset+=size
    return value

def restore_vector(k):
    prefix=np.frombuffer(read(n*6),'u1').reshape(6,n).T.copy().view('<u2').astype('<u4')
    assert np.all(prefix<=511)
    low=np.frombuffer(read(n*9),'u1').reshape(3,3,n).astype('<u4')
    mantissa=(low[:,0]|(low[:,1]<<8)|(low[:,2]<<16)).T
    assert np.all(mantissa<0x800000)
    order=np.arange(n)
    for axis in range(3):
        order=order[np.argsort(prefix[order,axis],kind='stable')]
    vec=prefix<<23
    vec[order]|=mantissa
    if k==2:
        sign=np.unpackbits(np.frombuffer(read((n+7)//8),'u1'),bitorder='little')[:n].astype('<u4')
        vec=np.column_stack((vec,0x3f800000|(sign<<31)))
    return vec

for k,(rows,width) in enumerate(zip(counts,[3,3,4,2,1,4])):
    if k in (1,2):
        values=restore_vector(k)
    else:
        if rows!=n:
            codes=np.frombuffer(read(n*2),dtype='u1').reshape(2,n).T.copy().view('<u2').ravel()
            seen=np.cumsum(codes==0,dtype=np.int64)
            indices=seen-(codes==0)-codes
            assert seen[-1]==rows and np.all(indices>=0)
        values=np.frombuffer(read(rows*width*4),dtype='u1').reshape(width*4,rows).T.copy().view('<u4')
        if k in (0,3):
            delta=(values>>1)^(0-(values&1))
            values=np.cumsum(delta,axis=0,dtype='<u4')
        if rows!=n:values=values[indices]
    assert values.tobytes()==raw[k],k

flags=np.frombuffer(read(count//3),'u1')
assert flags[0]==0 and np.all(flags<64)
selectors=np.stack([(flags>>s)&3 for s in (0,2,4)],axis=1).ravel()
assert np.count_nonzero(selectors==0)==num
zig=np.frombuffer(read(num*4),'u1').reshape(4,num).T.copy().view('<u4').ravel()
delta=(zig>>1)^(0-(zig&1))
output=np.empty(count,dtype='<u4')
last=cursor=0
for i,ref in enumerate(selectors.tolist()):
    if ref:
        last=int(output[i-i%3-4+ref])
    else:
        last=(last+int(delta[cursor]))&0xffffffff
        cursor+=1
    assert last<n
    output[i]=last
assert output.tobytes()==raw[-1] and offset==len(decoded)
photos=b''.join(images)
def sha(data):
    return hashlib.sha256(data).hexdigest()
meta=dict(file=len(data),source=sha(data),palette=palette,points=n,corners=count,counts=counts,
          bytes=len(decoded),sizes=list(map(len,images)),mesh=sha(decoded),images=sha(photos))
# Keep the same index buffer for the complete actor and the isolated helmet.
# Exclude the flexible hoses and the fixed collar at the neck disconnect.
helmet=[]
for name,material,first,length,start,size,owner in doc['extras']['parts']:
    if not name.startswith('Helmet_') or owner!='head':continue
    if helmet and sum(helmet[-1])==first:
        helmet[-1][1]+=length
    else:
        helmet.append([first,length])
assert helmet and all(0<=first<first+length<=count for first,length in helmet)
meta['helmet']=helmet
runtime=target/'operator-buffer.js'
script=runtime.read_text(encoding='utf-8')
assert script.startswith('const layout=')
assert "const widths=[3,3,4,2,4,4]" in script and "const types=[5126,5126,5126,5126,5121,5126]" in script
assert "download('./operator.geo?v=6381'" in script and "download('./operator.maps?v=6381'" in script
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
    runtime.write_text(line+'\n'+script.split('\n',1)[1],encoding='utf-8',newline='\r\n' if b'\r\n' in runtime.read_bytes() else '\n')
print('Suit',len(data),'geometry',len(encoded),'maps',len(photos),'total',len(encoded)+len(photos),'points',n,'corners',count)
