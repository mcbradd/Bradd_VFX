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


def reflected(source,k):
    value=source.copy()
    sign=np.uint32(0x80000000)
    if k==0:
        value[:,0]^=sign
    else:
        value[:,0]^=np.where(value[:,0]==0,np.uint32(0),sign)
    if k==2:value[:,3]^=sign
    return value

def arm_pair():
    extras=doc.get('extras')
    if not isinstance(extras,dict):return None
    parts=extras.get('parts')
    if not isinstance(parts,list) or not all(
        isinstance(part,list) and len(part)==7 and isinstance(part[0],str)
        and all(type(part[k]) is int for k in (2,3,4,5)) for part in parts
    ):return None
    left=[part for part in parts if part[0].startswith('L_')]
    right=[part for part in parts if part[0].startswith('R_')]
    if not left or len(left)!=len(right) or parts[-2*len(left):]!=left+right:return None
    a,b=left[0][4],right[0][4]
    c,d=left[0][2],right[0][2]
    if not (0<=a<b<n and 0<=c<d<count and c%3==d%3==0):return None
    if n-b!=b-a or count-d!=d-c:return None
    for la,ra in zip(left,right):
        if la[0][2:]!=ra[0][2:] or la[3]!=ra[3] or la[5]!=ra[5]:return None
        if ra[4]-la[4]!=b-a or ra[2]-la[2]!=d-c:return None
    if ids[:d].max()>=b or ids[c:d].min()<a:return None
    for k in range(3):
        words=arrays[k].view('<u4')
        if not np.array_equal(reflected(words[a:b],k),words[b:]):return None
    tri=ids[c:d].reshape(-1,3)
    if not np.array_equal((tri[:,::-1]+(b-a)).ravel(),ids[d:]):return None
    return [a,b,c,d]

mirror=arm_pair()
points=mirror[1] if mirror else n
corners=mirror[3] if mirror else count

# Keep all 23 bits. Only the transport representation changes.
def prediction(data):
    # Use original word order for the stable tie break. Keep the same two
    # subtractions and five rounded divisions in the JS inverse.
    rows=np.arange(len(data))
    axis=((data>>23)&255).argmax(axis=1)
    coords=data.view('<f4').astype('<f8')
    assert np.isfinite(coords).all()
    x=coords[rows,(axis+1)%3]
    y=coords[rows,(axis+2)%3]
    rest=np.clip((1.0-x*x)-y*y,0.,1.)
    p=np.ones(len(data))
    for _ in range(5):
        p=.5*(p+rest/p)
    return rows,axis,p.astype('<f4').view('<u4')&0x7fffff

def residual(data):
    rows,axis,guess=prediction(data)
    low=data&0x7fffff
    d=(low[rows,axis]-guess)&0x7fffff
    low[rows,axis]=((d<<1)^(0-(d>>22)))&0x7fffff
    return low

def inverse(data):
    rows,axis,guess=prediction(data)
    item=data[rows,axis]
    code=item&0x7fffff
    delta=(code>>1)^(0-(code&1))
    data[rows,axis]=(item&0xff800000)|((guess+delta)&0x7fffff)
    return data

def vector(arr,k):
    w=arr.view('<u4')
    xyz=w[:,:3].copy()
    top=xyz>>23
    # Put residuals together without a sort. Ties choose the first axis.
    axis=(top&255).argmax(axis=1)
    low=residual(xyz)[np.arange(len(xyz))[:,None],(axis[:,None]+np.arange(3))%3]
    low=low.astype('<u4',copy=False)
    yield lanes(top.astype('<u2'))
    yield low.view('u1').reshape(len(arr),3,4)[:,:,:3].transpose(1,2,0).tobytes()
    if k==2:
        assert np.all((w[:,3]&0x7fffffff)==0x3f800000)
        yield np.packbits(w[:,3]>>31,bitorder='little').tobytes()

def elements():
    tri=ids[:corners].reshape(-1,3)
    prev=np.roll(tri,1,axis=0)
    matches=tri[:,:,None]==prev[:,None,:]
    flags=np.where(matches.any(axis=2),np.argmax(matches,axis=2)+1,0)
    flags[0]=0
    d=ids[:corners]-np.r_[np.uint32(0),ids[:corners-1]]
    compact=d[flags.ravel()==0]
    code=(flags[:,0]+flags[:,1]*4+flags[:,2]*16).astype('u1')
    return code.tobytes(),lanes((compact<<1)^(0-(compact>>31))),len(compact)

blocks=[]
counts=[]
for k,arr in enumerate(arrays):
    if k<3:arr=arr[:points]
    if k in (0,3,4,5):
        table,dist=distinct(arr)
        if len(table)<len(arr):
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
header=struct.pack('<4sII7I',b'S41A' if mirror else b'S41B',n,count,*counts)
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
    n=points
    prefix=np.frombuffer(read(n*6),'u1').reshape(6,n).T.copy().view('<u2').astype('<u4')
    assert np.all(prefix<=511)
    low=np.frombuffer(read(n*9),'u1').reshape(3,3,n).astype('<u4')
    mantissa=(low[:,0]|(low[:,1]<<8)|(low[:,2]<<16)).T
    assert np.all(mantissa<0x800000)
    axis=(prefix&255).argmax(axis=1)
    vec=prefix<<23
    vec[np.arange(n)[:,None],(axis[:,None]+np.arange(3))%3]|=mantissa
    inverse(vec)
    if k==2:
        sign=np.unpackbits(np.frombuffer(read((n+7)//8),'u1'),bitorder='little')[:n].astype('<u4')
        vec=np.column_stack((vec,0x3f800000|(sign<<31)))
    return vec

for k,(rows,width) in enumerate(zip(counts,[3,3,4,2,1,4])):
    length=points if k<3 else n
    if k in (1,2):
        values=restore_vector(k)
    else:
        if rows!=length:
            codes=np.frombuffer(read(length*2),dtype='u1').reshape(2,length).T.copy().view('<u2').ravel()
            seen=np.cumsum(codes==0,dtype=np.int64)
            indices=seen-(codes==0)-codes
            assert seen[-1]==rows and np.all(indices>=0)
        values=np.frombuffer(read(rows*width*4),dtype='u1').reshape(width*4,rows).T.copy().view('<u4')
        if k in (0,3):
            delta=(values>>1)^(0-(values&1))
            values=np.cumsum(delta,axis=0,dtype='<u4')
        if rows!=length:values=values[indices]
    if mirror and k<3:values=np.concatenate((values,reflected(values[mirror[0]:points],k)))
    assert values.tobytes()==raw[k],k

flags=np.frombuffer(read(corners//3),'u1')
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
if mirror:
    output[corners:]=(output[mirror[2]:corners].reshape(-1,3)[:,::-1]+(points-mirror[0])).ravel()
assert output.tobytes()==raw[-1] and offset==len(decoded)
photos=b''.join(images)
def sha(data):
    return hashlib.sha256(data).hexdigest()
meta=dict(file=len(data),source=sha(data),palette=palette,points=n,corners=count,counts=counts,
          bytes=len(decoded),sizes=list(map(len,images)),mesh=sha(decoded),images=sha(photos))
# Keep the same index buffer for the complete actor and the isolated helmet.
# Exclude the flexible hose and the fixed collar at the neck disconnect.
helmet=[]
for name,material,first,length,start,size,owner in doc['extras']['parts']:
    if not name.startswith('Helmet_') or owner!='head':continue
    if helmet and sum(helmet[-1])==first:
        helmet[-1][1]+=length
    else:
        helmet.append([first,length])
assert helmet and all(0<=first<first+length<=count for first,length in helmet)
meta['helmet']=helmet
if 'anchors' in doc['extras']:meta['anchors']=doc['extras']['anchors']
if mirror:meta['mirror']=mirror
runtime=target/'operator-buffer.js'
script=runtime.read_text(encoding='utf-8')
assert script.startswith('const layout=')
assert "const widths=[3,3,4,2,4,4]" in script and "const types=[5126,5126,5126,5126,5121,5126]" in script
assert "download('./operator.geo?v=64532'" in script and "download('./operator.maps?v=64501'" in script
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
