"""Compare the published GLB and browser palette on every native frame."""
from inputs import np, Rotation, HERE, sys, Path, Suit, read_glb
from build import TARGET
import json

def validate(low):
    suit=Suit(low)
    doc,read,digest=read_glb(TARGET/'astronaut.glb')
    prim,=doc['meshes'][0]['primitives']
    data={name:read(k) for name,k in prim['attributes'].items()}
    assert np.array_equal(data['TEXCOORD_0'],suit.uv)
    assert np.array_equal(data['POSITION'],(suit.points*.001).astype('f'))
    faces=read(prim['indices']).reshape(-1,3)
    order=lambda a:a[np.lexsort(a.T)]
    assert np.array_equal(order(faces),order(suit.faces))
    skin,=doc['skins']
    names=[doc['nodes'][key]['name'] for key in skin['joints']]
    assert len(names)==76 and names[:65]==[n['name'] for n in suit.nodes]
    weights=data['WEIGHTS_0']
    ids=data['JOINTS_0']
    assert np.all(weights>=0) and abs(weights.sum(1)-1).max()<1.e-6
    assert ids.max()<len(names)
    assert all(float(weights[ids==names.index('Breather_%02d'%j)].sum())>0 for j in range(1,8))
    for key in ['TANGENT','NORMAL']:
        assert np.max(abs(np.linalg.norm(data[key][:,:3],axis=1)-1))<1.e-6
    assert np.max(abs((data['TANGENT'][:,:3]*data['NORMAL']).sum(1)))<1.e-6
    anim,=doc['animations']
    local=np.tile(np.eye(4),(361,len(names),1,1))
    assert len(anim['channels'])==2*len(names)
    for c in anim['channels']:
        sampler=anim['samplers'][c['sampler']]
        assert abs(24*read(sampler['input'])-np.arange(361)).max()<.0001
        j=c['target']['node']
        v=read(sampler['output'])
        if c['target']['path']=='translation':local[:,j,:3,3]=v
        else:
            assert (v[1:]*v[:-1]).sum(1).min()>0
            local[:,j,:3,:3]=Rotation.from_quat(v).as_matrix()
    for j,node in enumerate(doc['nodes']):
        for child in node.get('children',[]):
            assert child>j
            local[:,child]=local[:,j]@local[:,child]
    binds=read(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    axis=np.diag([1,-1,-1,1])
    raw=np.fromfile(TARGET/'take.bin','<f4').reshape(361,len(names),4,4)
    stream=axis@raw.transpose(0,1,3,2)@axis
    err=abs(local@binds-stream)
    assert err.max()<.00001
    sys.path.insert(0,str(HERE.parent/'operator'))
    from fit import hatch,clearance,section,seat
    h=hatch()
    a,b=np.vstack([faces[:,[i,(i+1)%3]] for i in range(3)]).T
    length=lambda p:np.linalg.norm(p[a]-p[b],axis=1)
    rest=length(suit.points)
    peak=np.zeros(len(rest))
    holds={}
    for frame,matrix in enumerate(stream):
        v=np.einsum('ij,ijkl->ikl',weights,matrix[ids])
        p=np.einsum('ijk,ik->ij',v[:,:3,:3],suit.points)+1000*v[:,:3,3]
        peak=np.maximum(peak,length(p)-rest)
        for hand,off in [('LeftHand',16),('RightHand',11)]:
            if frame>off:continue
            mask=np.array([hand in names[i] for i in ids[:,0]])
            gap,zone=clearance(h,section(p[mask]))
            gap[zone==1]-=seat(frame)
            holds.setdefault(hand,[]).append(float(gap.min()))
    for gaps in holds.values():assert min(gaps)>-3 and max(gaps)<4,gaps
    # Catch broken geodesic assignments such as a holster that follows the hand.
    assert np.percentile(peak,99)<16 and peak.max()<60
    print(json.dumps(dict(sha256=digest,triangles=len(faces),poses=len(stream),
        max_matrix_error=float(err.max()),glove_clearance_mm={k:[min(g),max(g)] for k,g in holds.items()},
        edge_growth_mm_p95_p99_max=np.percentile(peak,[95,99,100]).tolist()),indent=2))

if __name__=='__main__':
    validate(Path(sys.argv[1]))
