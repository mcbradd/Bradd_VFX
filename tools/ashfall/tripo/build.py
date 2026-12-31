"""Build one skinned GLB, the pose stream and matching inspector metadata."""
import base64
from inputs import HERE, Path, Suit, sys, json, struct, Rotation, np
from weights import rig
from performance import motion

TARGET=HERE.parents[2]/'studies/ashfall'

def norm(a):
    return a/np.maximum(1.e-14,np.linalg.norm(a,axis=1,keepdims=True))

def tangents(s,n):
    f=s.faces
    x,y=s.points[f],s.uv[f].astype(float)
    a,b=(x[:,1:]-x[:,:1]).transpose(1,0,2)
    st=y[:,1:]-y[:,:1]
    sign=np.sign(np.linalg.det(st))[:,None]
    def sum_at_corners(c):
        dst=np.zeros_like(n)
        for idx in f.T:np.add.at(dst,idx,norm(c*sign))
        return dst
    t=sum_at_corners(a*st[:,1,1,None]-b*st[:,0,1,None])
    v=sum_at_corners(b*st[:,0,0,None]-a*st[:,1,0,None])
    t-=n*(t*n).sum(1,keepdims=True)
    bad=np.linalg.norm(t,axis=1)<1.e-7
    t[bad]=np.cross(n[bad],np.eye(3)[abs(n[bad]).argmin(1)])
    t=norm(t)
    return np.column_stack((t,np.where((np.cross(n,t)*v).sum(1)<0,-1.,1.)))

def creases(p,f):
    # One bit for the opposite edge, measured across welded UV splits.
    _,keys=np.unique(p.round(3),axis=0,return_inverse=True)
    v=keys.ravel()[f]
    a,b,c=p[f].transpose(1,0,2)
    n=norm(np.cross(b-a,c-a))
    edges={}
    data=np.full(len(f),7,np.uint8)
    for i,t in enumerate(v):
        for k in range(3):
            e=tuple(sorted((t[k-1],t[(k+1)%3])))
            if e not in edges:edges[e]=(i,k)
            else:
                j,l=edges[e]
                if n[i]@n[j]>.94:
                    data[i]&=7^(1<<k)
                    data[j]&=7^(1<<l)
    return base64.b64encode(data.tobytes()).decode()

def anchors(names,p):
    idx=names.index
    d={'chest':[idx('Spine2')],'head':[idx('Head')],'hips':[idx('Hips')]}
    for side in ('Left','Right'):
        def add(key,name,other=None):
            j=idx(side+name)
            v=p[j] if not other else (p[j]+p[idx(side+other)])*.5
            d[side[0]+key]=[j,*(v*[.001,-.001,-.001]).round(7).tolist()]
        add('upper','Arm','ForeArm')
        add('fore','ForeArm')
        add('hand','Hand','HandMiddle1')
        for finger in ('Index','Middle','Ring','Pinky','Thumb'):
            for k in (2,3):
                name='Hand'+finger
                add(finger.lower().replace('pinky','little')+str(k),name+str(k),name+str(k+1))
    return d

def build(low,orm):
    s=Suit(low)
    args=rig(s)
    names,parents,joints,b,w=args
    moves=motion(s,*args)
    from strain import condition
    b,w=condition(s,args,moves)
    count=len(names)
    bind=np.tile(np.eye(4),(count,1,1))
    bind[:len(s.names)]=s.bind
    bind[:,:3,3]=joints*.001
    moves[:,:,:3,3]*=.001
    axis=np.diag([1,-1,-1,1])
    stream=(axis@moves@axis).transpose(0,1,3,2).astype('<f4')
    world=moves@bind
    assert np.isfinite(world).all() and np.allclose(np.linalg.det(world[:,:,:3,:3]),1,atol=2e-5)
    blob=bytearray()
    views,access,nodes=[],[],[]
    def align():
        blob.extend(bytes(-len(blob)%4))
    def write(data):
        align()
        views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data)))
        blob.extend(data)
        return len(views)-1
    def attr(a,kind,fmt=5126,bounds=False):
        v=np.ascontiguousarray(a,dtype={5126:'<f4',5121:'u1',5125:'<u4'}[fmt])
        spec=dict(bufferView=write(v.tobytes()),type=kind,componentType=fmt,count=len(v))
        if bounds:
            spec.update(min=v.reshape(len(v),-1).min(0).tolist(),max=v.reshape(len(v),-1).max(0).tolist())
        access.append(spec)
        return len(access)-1
    n=norm(s.normals)
    attrs=dict(POSITION=attr(s.points*.001,'VEC3',bounds=True),NORMAL=attr(n,'VEC3'),
            TANGENT=attr(tangents(s,n),'VEC4'),TEXCOORD_0=attr(s.uv,'VEC2'),
            JOINTS_0=attr(b,'VEC4',5121),WEIGHTS_0=attr(w,'VEC4'))
    x,y,z=s.points[s.faces].mean(1).T
    head=(y>1660-.32*z)&(abs(x)<154)&~((x>113)&(z<-89))
    f=np.vstack([s.faces[head],s.faces[~head]])
    mesh=dict(name='Pressure suit',primitives=[dict(attributes=attrs,indices=attr(f.ravel(),'SCALAR',5125),material=0)])
    split=int(head.sum()*3)
    extra=dict(parts=[['Helmet_Shell','suit',0,split,0,len(n),'head'],
             ['Suit','suit',split,f.size-split,0,len(n),'']],anchors=anchors(names,joints),edges=creases(s.points,f))
    skin=dict(joints=list(range(count)),skeleton=0,inverseBindMatrices=attr(np.linalg.inv(bind).transpose(0,2,1),'MAT4'))
    anim=dict(name='Ashfall',channels=[],samplers=[])
    times=attr(np.arange(len(world))/24,'SCALAR',bounds=True)
    for i,name in enumerate(names):
        parent=parents[i]
        assert parent<i
        rest=bind[i] if parent<0 else np.linalg.inv(bind[parent])@bind[i]
        local=world[:,i] if parent<0 else np.linalg.inv(world[:,parent])@world[:,i]
        node=dict(name=s.nodes[i]['name'] if i<len(s.nodes) else name,translation=rest[:3,3].tolist(),
                  rotation=Rotation.from_matrix(rest[:3,:3]).as_quat().tolist())
        children=[k for k,j in enumerate(parents) if j==i]
        if children:node['children']=children
        nodes.append(node)
        q=Rotation.from_matrix(local[:,:3,:3]).as_quat()
        q[1:]*=np.cumprod(np.where((q[:-1]*q[1:]).sum(1)<0,-1,1))[:,None]
        for key,a,k in [('rotation',q,'VEC4'),('translation',local[:,:3,3],'VEC3')]:
            anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=i,path=key)))
            anim['samplers'].append(dict(input=times,output=attr(a,k),interpolation='LINEAR'))
    nodes.append(dict(name='Operator',mesh=0,skin=0))
    images=[dict(name=k,bufferView=write(data),mimeType='image/jpeg') for k,data in
            [('Base color',s.image(1)),('Tangent normal',s.image(0)),('AO roughness metallic',orm.read_bytes())]]
    material=dict(name='EVA',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),
           metallicRoughnessTexture=dict(index=2)),normalTexture=dict(index=1,scale=.8),occlusionTexture=dict(index=2))
    align()
    doc=dict(asset=dict(version='2.0',generator='Ashfall | Tripo suit cleanup'),scene=0,
        scenes=[dict(nodes=[0,count])],nodes=nodes,skins=[skin],animations=[anim],meshes=[mesh],images=images,
        textures=[dict(source=i) for i in range(3)],materials=[material],buffers=[dict(byteLength=len(blob))],
        bufferViews=views,accessors=access,extras=extra)
    data=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
    data+=b' '*(-len(data)%4)
    (TARGET/'astronaut.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,len(data)+len(blob)+28,len(data),0x4e4f534a)+
          data+struct.pack('<II',len(blob),0x4e4942)+blob)
    stream.tofile(TARGET/'take.bin')
    print(len(f),'triangles',count,'joints',len(world),'poses')

if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
