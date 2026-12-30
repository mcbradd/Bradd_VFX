"""Fit the Local Atelier retopology to the Ashfall animation, then package PBR GLB.
Inputs are the UV'd mesh, the output of surface-bake.py, and the rig in skin.mjs.
Run with Python 3.12, trimesh, scipy, numpy, Pillow and numba.
"""
import argparse, json, io, subprocess, tempfile, runpy
from pathlib import Path
from PIL import Image, ImageFilter
from fittings import fittings
from pack import pack
from cleanup import clean, collar
import trimesh
import numpy as np
from scipy import sparse
from export_suit import BinaryScene, animate, AXES

def fade(l,r,v):
    w=np.clip((v-l)/(r-l),0,1)
    return w*w*(3-2*w)

def bind(p,f,rig,opts):
    # All fittings are in the original sculpt frame. Smooth at welded
    # points so UV chart splits cannot pull apart when the skin bends.
    unique,inv=np.unique(p,axis=0,return_inverse=True)
    inv=inv.ravel()
    x,h,z=unique.T
    s=np.sign(x)
    a=np.abs(x)
    k=rig['names']
    weight=np.zeros((len(h),len(k)))
    def put(key,w):
        weight[:,k.index(key)]+=w
    u=inv[f].ravel()
    v=inv[f[:,[1,2,0]]].ravel()
    graph=sparse.csr_matrix((np.ones(len(u)),(u,v)),shape=(len(x),len(x)))
    graph=graph+graph.T+sparse.eye(len(x))*10
    graph=sparse.diags(1/np.asarray(graph.sum(axis=1)).ravel())@graph
    def soften(w,n):
        for _ in range(n):w=graph@w
        return w
    # Isolate the cuffs and fingers by connected cross sections. At
    # the deltoid the side plates merge into the black pressure garment.
    boundary=np.interp(h,[.12,.16,.20,.24,.29,.326],
                        [.122,.117,.108,.098,.098,.095])
    arm=fade(boundary-.008,boundary+.009,a)*fade(.328,.299,h)
    arm*=(1-fade(-.052,-.087,z))*(1-fade(.031,.069,z))
    mask=h<.157
    _,cc=sparse.csgraph.connected_components(graph[mask][:,mask],directed=False)
    glove=np.unique(cc[a[mask]>.216])
    assert len(glove)==2
    arm[mask]=np.isin(cc,glove)
    skull=fade(.338,.371,h)
    neck=fade(.299,.348,h)*fade(.105,.059,a)
    # The single breather snakes from the left of the shell into
    # the pack at the shoulder, moving between casque and harness.
    port=fade(.025,.062,x)*fade(-.05,-.08,z)
    skull*=1-port*fade(.378,.333,h)
    neck*=1-port*fade(.367,.319,h)
    arm=soften(arm,12)
    arm=fade(.12,.88,arm)
    trunk=1-arm
    leg=fade(.022,-.076,h)*trunk*fade(.004,.05,a)
    spine=trunk-leg
    for side in (-1,1):
        part=arm*(s==side)
        suffix=str(side)
        elbow=fade(.209,.165,h)
        lower=fade(.165,.113,h)
        hand=fade(.052,.024,h)
        finger=fade(-.004,-.027,h)
        thumb=fade(.195,.18,a)*fade(.013,-.016,h)*fade(.045,.08,z)
        put('upper'+suffix,part*(1-elbow))
        put('bend'+suffix,part*(elbow-lower))
        put('fore'+suffix,part*(lower-hand))
        put('palm'+suffix,part*hand*(1-finger)*(1-thumb))
        put('thumb'+suffix,part*hand*thumb)
        distal=fade(-.035,-.066,h)
        put('fingers'+suffix,part*hand*finger*(1-thumb)*(1-distal))
        span=np.clip((.096-z)*50+.14,0,3)
        for i in range(4):
            put('tip'+str(i)+':'+suffix,part*hand*finger*(1-thumb)*distal*np.maximum(0,1-abs(i-span)))
        w=leg*(s==side)
        calf=fade(-.154,-.249,h)
        boot=fade(-.39,-.456,h)
        put('thigh'+suffix,w*(1-calf))
        put('shin'+suffix,w*(calf-boot))
        put('ankle'+suffix,w*boot)
    chest=fade(.112,.212,h)
    waist=np.maximum(chest,fade(-.002,.097,h))
    neck=np.maximum(neck,skull)
    put('head',spine*skull)
    put('neck',spine*(neck-skull))
    put('chest',spine*(chest-neck))
    put('waist',spine*(waist-chest))
    put('hips',spine*(1-waist))
    weight=soften(np.maximum(0,weight),20)
    ids=np.argsort(-weight,axis=1)[:,:4]
    w=np.take_along_axis(weight,ids,axis=1)
    w/=w.sum(1,keepdims=True)
    # Map the A pose to the existing joint pivots before applying the
    # sampled clip. Arm and leg centres are fitted independently of the
    # camera, and both boots share the surveyed floor.
    y=np.interp(h,[-.50094831,-.437,-.195,-.04,.00,.101,.27,.332,.412,.501],
                    [0,.113,.55,.922,1.02,1.217,1.48,1.592,1.785,1.965])
    ay=np.interp(h,[-.09,-.075,-.022,.037,.167,.27,.32,.36],
                     [.636,.651,.751,.856,1.155,1.483,1.57,1.653])
    ax=np.interp(h,[-.1,-.064,-.02,.033,.11,.166,.216,.267,.31,.34],
                    [.202,.207,.212,.20,.176,.154,.141,.132,.121,.115])
    az=np.interp(h,[-.106,-.065,.009,.047,.13,.169,.26,.36],[.069,.066,.049,.035,-.001,-.009,-.012,-.011])
    legx=np.interp(h,[-.51,-.43,-.34,-.209,-.115,-.042],[.102,.097,.091,.077,.068,.062])
    tz=np.interp(h,[-.501,-.434,-.32,-.21,-.06,.03,.185,.31,.41,.5],
                    [-.021,-.017,-.017,.002,.006,.002,-.004,-.006,.003,.001])
    axw=soften(arm,10)
    lw=soften(leg,10)
    X=x*1.94+s*(.238-ax*1.94)*axw+s*(.121-legx*1.94)*lw
    Y=y*(1-axw)+ay*axw
    Z=1.88*(z-tz*(1-axw)-az*axw)
    X+=.147*x*skull
    Z+=.16*z*skull
    # Roll the breather over the shoulder pad to the pack socket.
    hose=port*fade(.251,.294,h)*fade(.146,.111,a)*fade(.373,.35,h)
    Z-=.032*hose
    X-=.018*hose
    out=np.stack([X,Y,Z],axis=1)
    if opts.relax:
        frames=np.array(rig['frames'])
        rest=np.stack([rig['rest'][j] for j in k])
        basis=frames[:,:,3:].reshape(len(frames),-1,3,3).swapaxes(-2,-1)
        offset=frames[:,:,:3]-np.einsum('fnij,nj->fni',basis,rest)
        with tempfile.TemporaryDirectory() as d:
            src=Path(d)/'pose.npz'
            np.savez(src,p=(out*AXES).astype('f4'),f=inv[f].astype('i8'),w=w.astype('f4'),
                     ids=ids.astype('i8'),m=np.concatenate([basis,offset[...,None]],axis=3).astype('f4'))
            subprocess.run([opts.relax,Path(__file__).with_name('relax-skin.py'),src,opts.weights,*([opts.training] if opts.training else [])],check=True)
    if opts.weights:
        data=np.load(opts.weights)
        if isinstance(data,np.lib.npyio.NpzFile):
            out+=data['delta']*AXES
            w=data['w']
        else:w=data
    w[w<.0000001]=0
    w/=w.sum(1,keepdims=True)
    ids[w==0]=0
    return out[inv],ids[inv],w[inv]

def embed(scene,image,quality):
    buf=io.BytesIO()
    image.save(buf,format='JPEG',quality=quality,subsampling=0,optimize=True)
    scene.data.extend(bytes(-len(scene.data)%4))
    item=dict(buffer=0,byteOffset=len(scene.data),byteLength=buf.tell())
    scene.views.append(item)
    scene.data.extend(buf.getvalue())
    return dict(mimeType='image/jpeg',bufferView=len(scene.views)-1)

def maps(mesh,folder,size):
    mat=mesh.visual.material
    def res(im):
        return im.convert('RGB').resize((size,size),Image.Resampling.LANCZOS)
    def chart(name):
        return Image.open(folder/(name+'.png')).convert('L').resize((size,size),Image.Resampling.LANCZOS)
    paint=folder/'paint.png'
    color=res(Image.open(paint) if paint.exists() else mat.baseColorTexture)
    _,rough,metal=res(mat.metallicRoughnessTexture).split()
    normal=res(Image.open(folder/'normal.png'))
    # Reject isolated deviations caused by reversed shells on the sculpt.
    filtered=normal.filter(ImageFilter.MedianFilter(3))
    normal=Image.blend(normal,filtered,.76)
    color=Image.blend(color,color.filter(ImageFilter.MedianFilter(3)),.31)
    # Keep contact occlusion independent from the base color. Apply
    # fine cavity to roughness only so it can respond to moving light.
    pit=np.asarray(chart('cavity'),dtype='f')/255-.5
    r=np.asarray(rough,dtype='f')/255
    r=np.clip(.08+.86*r-.31*pit,.14,.94)
    r=Image.fromarray((r*255).astype('u1'))
    ao=chart('ao')
    orm=Image.merge('RGB',(ao,r,metal))
    paints=[(44,45,48),(25,24,24),(205,190,168),(139,34,21),(127,129,132),(238,96,34),(198,207,212),(89,69,49)]
    orm_tabs=[(230,101,152),(216,178,5),(241,106,15),(239,81,31),(235,91,236),(246,106,24),(245,68,224),(220,155,37)]
    for im,palette in zip((color,normal,orm),(paints,[(128,128,255)]*8,orm_tabs)):
        atlas=Image.new('RGB',(size,size))
        h=size-size//32
        atlas.paste(im.resize((size,h),Image.Resampling.LANCZOS),(0,0))
        for i,rgb in enumerate(palette):
            atlas.paste(rgb,(i*size//8,h,(i+1)*size//8,size))
        yield atlas

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mesh',type=Path)
    parser.add_argument('maps',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--size',type=int,default=2048)
    parser.add_argument('--relax',help='Path to Python with PyTorch')
    parser.add_argument('--weights',type=Path)
    parser.add_argument('--training',type=Path,help='Store rest and movement arrays for inspection')
    args=parser.parse_args()
    helpers=runpy.run_path(str(Path(__file__).with_name('surface-bake.py')))
    with tempfile.TemporaryDirectory() as d:
        prefix=Path(d)/'clip'
        subprocess.run(['node','tools/ashfall/skin.mjs',prefix,'--motion-only'],check=True)
        rig=json.loads(prefix.with_suffix('.json').read_text())
    mesh=trimesh.load(args.mesh,process=False,force='mesh')
    source,n,f,uv=helpers['load'](args.mesh,True)
    f=clean(source,f)
    p,bones,weights=bind(source,f,rig,args)
    f=collar(f)
    # Recompute smooth normals on the deformed cage after welding only
    # for the differential. Preserve chart boundaries on the actual skin.
    verts,links=np.unique(p,axis=0,return_inverse=True)
    links=links.ravel()
    weld=trimesh.Trimesh(verts,links[f],process=False)
    n=weld.vertex_normals[links]
    T,groups,sign=helpers['tangents'](p,n,f,uv)
    group,index=np.unique(groups,return_inverse=True)
    idx=index.reshape(-1,3)
    use=group%len(p)
    tangents=np.column_stack((T[group],np.where(group>=len(p),-1.,1.)))
    lengths=np.linalg.norm(tangents[:,:3],axis=1)
    invalid=abs(lengths-1)>.001
    if np.any(invalid):
        ni=n[use][invalid]
        tangents[invalid,:3]=helpers['unit'](np.cross(ni,np.eye(3)[np.argmin(abs(ni),axis=1)]))
    scene=BinaryScene()
    nodes,skin,animation=animate(scene,rig)
    def attr(values,kind,dtype='f4',bounds=False):
        return scene.accessor(values.astype(dtype),kind,34962,bounds=bounds)
    p,n,bones,weights=p[use],n[use],bones[use],weights[use]
    coords=uv[use].copy()
    coords[:,1]=(1-coords[:,1])*31/32
    # Put each fitting triangle entirely inside one metal/rubber/paint
    # swatch, sharing its position and skin weights across UV boundaries.
    equipment=fittings(rig)
    plss=pack(rig)
    plss[2][:]+=len(equipment[0])
    pos,nor,fac,joint,weight,paint=(np.concatenate(pair) for pair in zip(equipment,plss))
    shade=np.median(paint[fac],axis=1).astype(int)
    keys,inv=np.unique(fac*8+shade[:,None],return_inverse=True)
    part=keys//8
    idx=np.vstack((idx,len(p)+inv.reshape(-1,3)))
    p=np.vstack((p,pos[part]))
    nor=nor[part]
    n=np.vstack((n,nor))
    bones=np.vstack((bones,joint[part]))
    weights=np.vstack((weights,weight[part]))
    bones[weights==0]=0
    t=helpers['unit'](np.cross(nor,np.eye(3)[np.argmin(abs(nor),axis=1)]))
    tangents=np.vstack((tangents,np.column_stack((t,np.ones(len(t))))))
    coords=np.vstack((coords,np.column_stack(((keys%8+.5)/8,np.full(len(keys),63/64)))))
    attrs=dict(POSITION=attr(p,'VEC3',bounds=True), NORMAL=attr(n,'VEC3'),
               TANGENT=scene.accessor(tangents.astype('f4'),'VEC4',34962),
               TEXCOORD_0=attr(coords,'VEC2'),JOINTS_0=attr(bones,'VEC4','u1'),
               WEIGHTS_0=attr(weights,'VEC4'))
    ind=scene.accessor(idx.ravel().astype('u4'),'SCALAR',34963)
    images=[embed(scene,img,q) for img,q in zip(maps(mesh,args.maps,args.size),[94,96,91])]
    mat=dict(name='Ashfall - pressure garment',doubleSided=True,
             pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2)),
             normalTexture=dict(index=1),occlusionTexture=dict(index=2,strength=.88))
    prim=dict(attributes=attrs,indices=ind,material=0)
    roots=[skin['skeleton'],len(nodes)]
    nodes.append(dict(name='Field operator',mesh=0,skin=0))
    doc=dict(asset=dict(version='2.0',generator='Ashfall / Local Atelier'),
        scene=0,scenes=[dict(nodes=roots)],nodes=nodes,meshes=[dict(name='Survival suit',primitives=[prim])],
        images=images,textures=[dict(source=i) for i in range(3)],materials=[mat],
        skins=[skin],animations=[animation])
    scene.write(args.out,doc)
    print(len(p),'vertices,',len(idx),'triangles,',args.out.stat().st_size,'bytes',np.min(p,axis=0),np.max(p,axis=0))
    print('weighted vertices',dict(zip(rig['names'],(np.bincount(bones[weights>.01],minlength=len(rig['names']))).tolist())))
if __name__=='__main__':
    main()
