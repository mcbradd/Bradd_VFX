"""Build the editable source and its single-draw runtime copy."""
import argparse, json, pickle
from movement import *
import helmet, torso, legs, relief, export_arm
from PIL import Image

def body():
    model.joints.clear()
    model.parts.clear()
    skeleton()
    for fn in (torso.build,helmet.build,legs.build):
        count=len(model.parts)
        fn(model.mesh,model.joint)
        print(fn.__module__,len(model.parts)-count,'parts',sum(len(p['triangles']) for p in model.parts[count:]),'triangles',flush=True)
    relief.MATERIALS['hood']=(28,26,24,.87,0,2)
    relief.MATERIALS['visor']=(18,23,29,.13,.52,5)

def unpack(directory):
    items=pickle.loads((directory/'split.pkl').read_bytes())
    for p,q in zip(model.parts,items,strict=True):
        assert p['name']==q['name'] and p['material']==q['material'] and np.allclose(p['verts'][q['source']],q['verts']),p['name']
        assert np.array_equal(q['source'][q['triangles']],p['triangles'])
    return items

def remake(directory):
    directory.mkdir(parents=True,exist_ok=True)
    items=model.unwrap()
    (directory/'split.pkl').write_bytes(pickle.dumps(items,protocol=4))
    relief.bake(items,directory)

def double(items,arm):
    # Assemble two anatomical hands. Both share the cut pattern's texels.
    joined=[]
    for prefix,s in SIDES.items():
        m=mirror(s)
        lut=np.arange(len(arm),dtype=np.uint8)+list(model.joints).index(prefix+'clavicle')
        for p in items:
            q={**p,'name':prefix+'_'+p['name'],'verts':p['verts']@m.T+socket(s),
               'normals':p['normals']@m.T,'bones':lut[p['bones']],
               'rigid':prefix+p['rigid'] if p['rigid'] else ''}
            if 'uv' in p:
                q['uv']=p['uv'].copy();q['uv'][:,0]=(q['uv'][:,0]+1)*.5
                t=p['tangents']
                q['tangents']=np.column_stack([t[:,:3]@m.T,t[:,3]*s])
            if s<0:
                q['triangles']=p['triangles'][:,::-1].copy()
                q['masks']=[int((i&2)|((i&1)<<2)|((i&4)>>2)) for i in p['masks']]
                if 'faces' in p:q['faces']=[face[::-1] for face in p['faces']]
            joined.append(q)
    return joined

def editable(parts,items,frames,path):
    source=[]
    for p,q in zip(parts,items,strict=True):
        assert p['name']==q['name']
        tex=[];corners=[];k=0
        for face in p['faces']:
            ii=q['triangles'][k:k+len(face)-2].ravel()
            m={int(q['source'][i]):q['uv'][i].tolist() for i in ii}
            tex.extend(m[j] for j in face)
            if p['rigid']:
                fan={int(q['source'][i]):q['normals'][i].tolist() for i in ii}
                corners.extend(fan[j] for j in face)
            k+=len(face)-2
        assert k==len(q['triangles'])
        source.append(dict(name=p['name'],material=p['material'],verts=(p['verts']/1000).tolist(),
            faces=p['faces'],uv=tex,cornerNormals=corners,bones=p['bones'].tolist(),weights=p['weights'].tolist(),rigid=p['rigid']))
    tracks=[{k:[(x/1000).tolist(),r.tolist()] for k,(x,r) in t.items()} for t in frames]
    path.write_text(json.dumps(dict(parts=source,joints=model.joints,tracks=tracks),separators=(',',':')))

def animation(arm):
    tracks=[];anchors=[];matrices=[]
    for f in range(361):
        t,w=evaluate(f,arm,(helmet.drive,legs.drive))
        tracks.append(t)
        a=model.palette(t)
        a[:,:3,3]*=.001
        axis=np.diag([1.,-1.,-1.,1.])
        matrices.append((axis@a@axis).transpose(0,2,1))
        anchors.append([w[k][:3,3].round(4).tolist() for k in ['hips','chest','head','Lhand','Rhand']])
    return tracks,anchors,np.array(matrices,dtype='<f4')

def combine(args, unpack=unpack):
    model.build()
    arm=model.joints.copy()
    cage=model.parts.copy()
    fabric=unpack(args.arm)
    body()
    if args.bake:remake(args.work/'body')
    items=unpack(args.work/'body')
    for p in items:p['uv'][:,0]*=.5
    register(arm)
    items+=double(fabric,arm)
    source=model.parts+double(cage,arm)
    for key in ['base','normal','orm']:
        pic=Image.new('RGB',(4096,2048))
        for i,d in enumerate([args.work/'body',args.arm]):
            pic.paste(Image.open(d/(key+'.png')),(2048*i,0))
        pic.save(args.work/(key+'.png'),compress_level=2)
    tracks,anchors,mats=animation(arm)
    assert np.isfinite(mats).all()
    print('skeleton',len(model.joints),'parts',len(items),'rigid',sum(bool(q['rigid']) for q in items),
      'quads',sum(len(f)==4 for p in source for f in p['faces']),'triangles',sum(len(p['triangles']) for p in items),flush=True)
    if args.editable:
        editable(source,items,tracks,args.work/'assembly.json')
        model.glove.save_fit(args.work)
    export_arm.glb(args.output/'astronaut.glb',items,args.work,animation=tracks,meta=dict(fps=24,frames=len(tracks)))
    (args.output/'take.bin').write_bytes(mats.tobytes())
    (args.work/'anchors.json').write_text(json.dumps(anchors))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('--arm',type=Path)
    p.add_argument('--output',type=Path,default=Path('studies/ashfall'))
    p.add_argument('--bake',action='store_true')
    p.add_argument('--body-only',action='store_true')
    p.add_argument('--editable',action='store_true')
    args=p.parse_args()
    if args.body_only:
        body()
        if args.bake:remake(args.work/'body')
    elif args.arm is None:p.error('--arm must point to the baked sleeve and glove directory')
    else:combine(args)
