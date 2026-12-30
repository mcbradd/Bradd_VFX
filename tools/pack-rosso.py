"""Lossless Rosso transport. Rebuild or verify directly from the original mesh."""
import argparse, gzip, hashlib, pathlib, struct
import numpy as np

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
args=parser.parse_args()
base=pathlib.Path(__file__).resolve().parents[1]/'studies'
raw=(base/'rosso.mesh').read_bytes()
gzip_base=(base/'rosso.bfx').read_bytes()
data = gzip.decompress(gzip_base)
nv, ni = struct.unpack_from('<II', raw)
vertices = np.frombuffer(raw, '<i2', offset=8+ni*4).reshape(-1, 7)
triangles = np.frombuffer(raw, '<u4', ni, 8).reshape(-1, 3)
digest = hashlib.sha256(raw).hexdigest()
assert digest == 'df3221d2cda08d8c651fcb08498d2fd3952d584dff1e140ede1dd005d7b8d5ed'
assert (nv, ni) == (212280, 630204)

def planes(a):
    return a.T.copy().view('u1').reshape(-1, len(a), a.itemsize).transpose(0, 2, 1).tobytes()

def pack(a, width=2):
    a = a.astype('i'+str(width)).astype('i8')
    return planes(((a << 1) ^ (a >> 63)).astype('<u'+str(width)))

def delta(a, width=2):
    return pack(np.diff(a.astype('i8'), axis=0, prepend=0), width)

def unpack(stream, count, columns, width=2):
    size = count*columns*width
    data = np.frombuffer(stream[:size], 'u1').reshape(columns, width, count)
    codes = data.transpose(0,2,1).copy().view('<u'+str(width)).reshape(columns,count).T.astype('i8')
    return (codes >> 1) ^ -(codes & 1), stream[size:]

def unpack_delta(stream,count,columns,width=2):
    a,rest = unpack(stream,count,columns,width)
    return a.cumsum(axis=0).astype('<i'+str(width)),rest

assert raw[:8]+delta(triangles.ravel(),4)+delta(vertices) == data

# Wheel groups have two separated spans each. The intervening block is
# body geometry. Record both original offsets for every group in the header.
tags = vertices[:,6]//256
groups = []
for group in range(5):
    mask = tags<14 if not group else np.isin(tags,[13+group,17+group])
    face_mask = mask[triangles[:,0]]
    assert mask[triangles[face_mask]].all()
    vi = np.flatnonzero(mask)
    fi = np.flatnonzero(face_mask)
    local = np.searchsorted(vi, triangles[fi]).astype('i4')
    assert np.array_equal(vi[local], triangles[fi])
    groups.append((vi,fi,vertices[vi].copy(),local))

def spans(rows):
    edges = np.r_[0,np.flatnonzero(np.diff(rows)>1)+1,len(rows)]
    bounds = [(int(rows[i]),int(rows[j-1]+1)) for i,j in zip(edges,edges[1:])]
    assert len(bounds)==2
    return sum(bounds,())

def restore_ids(bounds):
    a,b,c,d=bounds
    return np.r_[a:b,c:d]

def wheel(v,k,inverse=False):
    out=v.astype('i4')
    if inverse:
        out[:,0]+=25*(k>=2)
        out[:,2]-=26700*(k>=2)
        out[:,6]+=256*k
    if k%2:
        out[:,0]*=-1
        out[:,3]*=-1
    if not inverse:
        out[:,0]-=25*(k>=2)
        out[:,2]+=26700*(k>=2)
        out[:,6]-=256*k
    assert np.array_equal(out,out.astype('<i2'))
    return out.astype('<i2')

# Choose an exact previous row or its x-reflection. Zero introduces a
# literal. A positive code holds twice the backward distance plus a flag.
body=groups[0][2]
refs=np.zeros(len(body),'<u2')
previous={}
for i,row in enumerate(body):
    key=tuple(int(x) for x in row)
    mirror=(-key[0],key[1],key[2],-key[3],*key[4:])
    back=previous.get(key)
    flip=0
    if back is None:
        back=previous.get(mirror)
        flip=1
    if back is not None and i-back<32768:
        refs[i]=2*(i-back)+flip
    previous[key]=i
literal=body[refs==0]
idx=groups[0][3]
tri=np.column_stack([np.diff(idx[:,0],prepend=0),idx[:,1]-idx[:,0],idx[:,2]-idx[:,0]])
assert np.max(np.abs(tri))<32768
header=struct.pack('<4sIII',b'R10A',nv,ni,len(literal))
for vi,fi,_,_ in groups:
    header+=struct.pack('<8I',*spans(vi),*spans(fi))

vs=[wheel(g[2],i) for i,g in enumerate(groups[1:])]
ix=[g[3].ravel() for g in groups[1:]]
combined=lambda rows:np.concatenate(rows,axis=0)
blocks={
    'header':header,
    'body_refs':planes(refs),
    'body_literal':delta(literal),
    'body_indices':pack(tri),
    'wheel_vertices':delta(combined(vs[:2])),
    'wheel_indices':delta(combined(ix[:2]),4),
    'rear_vertices':pack(combined([vs[2]-vs[0],vs[3]-vs[1]])),
    'rear_indices':pack(combined([ix[2]-ix[0],ix[3]-ix[1]]),4)
}
payload=b''.join(blocks.values())

def reconstruct(stream):
    magic,n,m,literals=struct.unpack_from('<4sIII',stream)
    assert magic==b'R10A'
    outv=np.empty((n,7),'<i2')
    outi=np.empty((m//3,3),'<u4')
    parts=[]
    for group in range(5):
        offsets=struct.unpack_from('<8I',stream,16+32*group)
        parts.append((restore_ids(offsets[:4]),restore_ids(offsets[4:])))
    stream=stream[176:]
    body_ids,face_ids=parts[0]
    count=len(body_ids)
    words=np.frombuffer(stream[:2*count],'u1').reshape(2,count)
    codes=words[0].astype('u2')+words[1].astype('u2')*256
    stream=stream[count*2:]
    seeds,stream=unpack_delta(stream,literals,7)
    records=np.empty((count,7),'<i2')
    used=0
    for i,code in enumerate(codes):
        if code==0:
            records[i]=seeds[used]
            used+=1
        else:
            distance=int(code)>>1
            assert 0<distance<=i
            records[i]=records[i-distance]
            if code&1:
                records[i,0]*=-1
                records[i,3]*=-1
    assert used==literals
    outv[body_ids]=records
    tri,stream=unpack(stream,len(face_ids),3)
    tri[:,0]=tri[:,0].cumsum()
    tri[:,1:]+=tri[:,0,None]
    assert tri.min()>=0 and tri.max()<count
    outi[face_ids]=body_ids[tri]
    n0,n1=[len(v) for v,_ in parts[1:3]]
    m0,m1=[len(f)*3 for _,f in parts[1:3]]
    front,stream=unpack_delta(stream,n0+n1,7)
    fidx,stream=unpack_delta(stream,m0+m1,1,4)
    rear,stream=unpack(stream,n0+n1,7)
    ridx,stream=unpack(stream,m0+m1,1,4)
    assert not stream
    wheels=[front[:n0],front[n0:],front[:n0]+rear[:n0],front[n0:]+rear[n0:]]
    indices=[fidx[:m0],fidx[m0:],fidx[:m0]+ridx[:m0],fidx[m0:]+ridx[m0:]]
    for k,(vi,fi) in enumerate(parts[1:]):
        outv[vi]=wheel(wheels[k],k,True)
        loc=indices[k].reshape(-1,3)
        assert loc.min()>=0 and loc.max()<len(vi)
        outi[fi]=vi[loc]
    return struct.pack('<II',n,m)+outi.tobytes()+outv.tobytes()

packed=gzip.compress(payload,compresslevel=9,mtime=0)
target=base/'rosso.r10'
if args.check:
    # Gzip metadata and deflate encoding may vary across zlib versions.
    if gzip.decompress(target.read_bytes())!=payload:
        raise SystemExit('Regenerate studies/rosso.r10')
else:
    target.write_bytes(packed)
assert reconstruct(gzip.decompress(target.read_bytes()))==raw
print('Source',digest,'original gzip',len(gzip_base),'candidate',len(packed),'payload',len(payload))
print('Body records',len(body),'literals',len(literal),'mirrors',int((refs&1).sum()))
