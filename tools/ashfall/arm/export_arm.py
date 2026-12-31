"""Bake the editable part collection to one skinned draw with named index ranges."""
import argparse, io, pickle
from PIL import Image
from model import *

def glb(path,items,images=None,*,animation=None,meta=None):
    full=animation is not None
    scene=BinaryScene()
    acc=scene.accessor
    data={}
    mask=[]
    ix=[]
    ranges=[]
    total=0;first=0
    keys=list(joints)
    for p in items:
        start=total
        t=p['triangles']
        ix.append(t.astype(np.uint32)+start)
        total+=len(p['verts'])
        count=t.size
        ranges.append([p['name'],p['material'],first,count,start,len(p['verts']),p['rigid']])
        first+=count
        mask.extend(p['masks'])
    def field(k):return np.concatenate([q[k] for q in items])
    data['POSITION']=acc((field('verts')/1000).astype('f'),'VEC3',34962,True)
    data['NORMAL']=acc(field('normals').astype('f'),'VEC3',34962)
    uv=field('uv').copy()
    uv[:,1]=1-uv[:,1]
    tangent=field('tangents').copy()
    # The glTF sampler takes its image origin at the top. Tangent-space
    # +Y still follows the sculpt's positive bitangent, see surface test.
    data['TANGENT']=acc(tangent.astype('f'),'VEC4',34962)
    data['TEXCOORD_0']=acc(uv.astype('f'),'VEC2',34962)
    data['JOINTS_0']=acc(field('bones'),'VEC4',34962)
    data['WEIGHTS_0']=acc(field('weights').astype('f'),'VEC4',34962)
    primitive=dict(attributes=data,indices=acc(np.concatenate(ix).ravel().astype('H' if total<65536 else 'I'),'SCALAR',34963),material=0)
    ibm=np.tile(np.eye(4),(len(keys),1,1))
    nodes=[]
    for i,(key,j) in enumerate(joints.items()):
        pt=np.array(j['origin'])/1000
        ibm[i,3,:3]=-pt
        parent=j['parent']
        pos=pt-np.array(joints[parent]['origin'])/1000 if parent else pt
        node=dict(name=key,translation=pos.tolist())
        children=[keys.index(k) for k,b in joints.items() if b['parent']==key]
        if children:node['children']=children
        nodes.append(node)
    nodes.append(dict(name='Operator' if full else 'Operator_Left',mesh=0,skin=0))
    rig=dict(name='EVA' if full else 'EVA arm',joints=list(range(len(keys))),skeleton=0,
             inverseBindMatrices=acc(ibm.astype('f'),'MAT4'))
    frameset=animation if full else [pose(control(i)) for i in range(int(CUES[-1,0])+1)]
    frames=len(frameset)
    times=acc(np.arange(frames,dtype='f')/24,'SCALAR',bounds=True)
    samplers=[];channels=[]
    for k,key in enumerate(keys):
        for i,prop,kind in [(0,'translation','VEC3'),(1,'rotation','VEC4')]:
            v=np.array([t[key][i] for t in frameset]).astype('f')
            if full:
                if i:
                    signs=np.where((v[1:]*v[:-1]).sum(1)<0,-1.,1.)
                    v[1:]*=np.cumprod(signs)[:,None]
                # A hold may differ from the rest pose for an entire take.
                if not np.any(np.ptp(v,axis=0)>1e-7):
                    nodes[k][prop]=(v[0] if i else v[0]/1000).tolist()
                    continue
            elif not np.any(np.ptp(v,axis=0)>1e-7):continue
            if not i:v/=1000
            channels.append(dict(sampler=len(samplers),target=dict(node=k,path=prop)))
            samplers.append(dict(input=times,output=acc(v,kind)))
    a=dict(name='Ashfall' if full else 'Contact and range of motion',channels=channels,samplers=samplers)
    pbr=dict(metallicFactor=0,roughnessFactor=.6)
    mat=dict(name='Ashfall | pressure suit',pbrMetallicRoughness=pbr)
    extras=dict(parts=ranges,edges=base64.b64encode(bytes(mask)).decode(),joints=joints,poses=meta if full else CUES.tolist())
    if not full:
        # The two inspection layers use one skinned topology. Store
        # the fitted hand in the same order as the UV-split outer layer.
        under=glove.fit()[0]
        index=next(p['source'] for p in items if p['name']=='Glove_Liner')
        extras['fittedHand']=(under[index]/1000).round(7).ravel().tolist()
    doc=dict(asset=dict(version='2.0',generator='Ashfall' if full else 'Ashfall arm production'),nodes=nodes,meshes=[dict(primitives=[primitive])],
             skins=[rig],scene=0,scenes=[dict(nodes=[0,len(keys)])],animations=[a],materials=[mat],extras=extras)
    if images:
        doc['images']=[];doc['textures']=[]
        for i,name in enumerate(('base','normal','orm')):
            source=Image.open(images/(name+'.png'))
            buf=io.BytesIO()
            source.save(buf,'JPEG',quality=[89,93,86][i],subsampling=0,optimize=True)
            raw=buf.getvalue()
            scene.data.extend(bytes(-len(scene.data)%4))
            doc['images'].append(dict(mimeType='image/jpeg',bufferView=len(scene.views)))
            doc['textures'].append(dict(source=i))
            scene.views.append(dict(buffer=0,byteOffset=len(scene.data),byteLength=len(raw)))
            scene.data.extend(raw)
        pbr.clear()
        pbr.update(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2))
        mat.update(normalTexture=dict(index=1),occlusionTexture=dict(index=2))
    scene.write(path,doc)
    print(path,path.stat().st_size,'bytes',total,'render vertices')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('work',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--bake',action='store_true')
    parser.add_argument('--finish',action='store_true')
    parser.add_argument('--repose',action='store_true',help='Refresh animation without unwrapping the same mesh again')
    a=parser.parse_args()
    a.work.mkdir(exist_ok=True,parents=True)
    build()
    glove.save_fit(a.work)
    if a.finish or a.repose:
        items=pickle.loads((a.work/'split.pkl').read_bytes())
        for p,q in zip(parts,items,strict=True):
            assert p['name']==q['name'] and np.allclose(p['verts'][q['source']],q['verts'])
    else:
        items=unwrap()
        (a.work/'split.pkl').write_bytes(pickle.dumps(items,protocol=4))
    if not a.finish or a.repose:
        source=[]
        for p,q in zip(parts,items):
            # Preserve the UV coordinate at each original face corner.
            tex=[];corners=[];k=0
            for face in p['faces']:
                indices=q['triangles'][k:k+len(face)-2].ravel()
                m={int(q['source'][i]):q['uv'][i].tolist() for i in indices}
                tex.extend(m[j] for j in face)
                if p['rigid']:
                    fan={int(q['source'][i]):q['normals'][i].tolist() for i in indices}
                    corners.extend(fan[j] for j in face)
                k+=len(face)-2
            source.append(dict(name=p['name'],material=p['material'],verts=(p['verts']/1000).tolist(),
              faces=p['faces'],uv=tex,cornerNormals=corners,bones=p['bones'].tolist(),weights=p['weights'].tolist(),rigid=p['rigid']))
        tracks=[{k:[(x/1000).tolist(),r.tolist()] for k,(x,r) in pose(control(i)).items()} for i in range(201)]
        (a.work/'assembly.json').write_text(json.dumps(dict(parts=source,joints=joints,tracks=tracks),separators=(',',':')))
    if a.bake:
        import relief
        relief.bake(items,a.work)
    glb(a.output,items,a.work if a.bake or a.finish or a.repose else None)

if __name__=='__main__':main()
