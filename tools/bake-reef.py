"""Bake periodic linear shallow-water fluxes and advected foam for the lab."""
from pathlib import Path
import json, numpy as np, cv2, gzip
from scipy.ndimage import distance_transform_edt
root=Path(__file__).resolve().parents[1]/'studies/lab'
# scan, x, z, length, bottom, yaw
rocks=[[7,-2.15,0,3,-.55,-.13],[9,2.6,-1.8,3.2,-.7,1.5],[7,-3.55,-4,5,-1.43,1.2],
       [9,2.35,1.7,2.65,-.8,2.8],[7,-1.86,2.14,1.78,-.62,1.39],[9,.79,-1.48,1.22,-.47,.4],
       [7,-1.08,-1.82,1.99,-.74,1.88],[7,1.39,-.08,1.15,-.43,2.7],
       [9,-1.14,.62,.8,-.4,1.8],[9,.87,2.58,.78,-.43,2.4],[7,3,-4.6,3.6,-.98,.8]]

N=128
Z,X=np.mgrid[:N,:N].astype('f')
x,z=(X+.5-N/2)/12.8,(Z+.5-N/2)/12.8
depth=(.64+.07*np.sin(x*3+z)+.06*np.cos(z*4-x)).astype('f')
# Rasterize the upper envelope at 4x linear resolution. Sort by face
# height and include submerged ledges rather than closing holes between vertices.
bed=np.full((512,512),-.8,np.float32)
for i,cx,cz,size,y,a in rocks:
    path=root/f'assets/rock_{i:02}'
    g=json.loads(path.with_suffix('.gltf').read_text())
    acc=g['accessors'][g['meshes'][0]['primitives'][0]['attributes']['POSITION']]
    p=np.fromfile(path.with_suffix('.bin'),'<f',count=3*acc['count'],offset=g['bufferViews'][acc['bufferView']].get('byteOffset',0)).reshape(-1,3)
    lo,hi=p.min(0),p.max(0)
    p-=(lo+hi)/2
    p[:,1]+=(hi-lo)[1]/2
    u,h,v=p.T*size/max(hi-lo)
    if i==9: h*=1.95
    uv=np.stack([cx+u*np.cos(a)+v*np.sin(a),cz+v*np.cos(a)-u*np.sin(a)],axis=-1)
    index=g['accessors'][g['meshes'][0]['primitives'][0]['indices']]
    tri=np.fromfile(path.with_suffix('.bin'),'<u2',count=index['count'],offset=g['bufferViews'][index['bufferView']]['byteOffset']).reshape(-1,3)
    heights=(y+h[tri]).mean(1)
    points=np.rint(255.5+51.2*uv[tri]).astype('i')
    layer=np.full_like(bed,-.8)
    for face in heights.argsort():
        cv2.fillConvexPoly(layer,points[face],float(heights[face]))
    np.maximum(bed,layer,out=bed)
depth=np.minimum(depth,-cv2.resize(bed,(128,128),interpolation=cv2.INTER_AREA))
# Directional occlusion at the surface, including the height at which
# a crest emerges from shade. Blue stores projected height in metres.
horizon=np.full_like(bed,-1)
for step in range(1,90):
    rise=step/51.2
    offset=np.float32([[1,0,step*3.4/6],[0,1,-step*7/6]])
    sample=cv2.warpAffine(bed,offset,bed.shape,flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderValue=-1)
    np.maximum(horizon,sample-rise,out=horizon)
ao=np.maximum(0,cv2.GaussianBlur(np.maximum(bed,-.1),(0,0),11)-np.maximum(bed,-.1))
atlas=np.stack([horizon*.5+.5,ao*4,(bed+.8)/2],axis=-1)
cv2.imwrite(str(root/'shore.png'),np.rint(atlas.clip(0,1)*255).astype('B'))
dry=depth<-.015
D=np.where(dry,0,np.maximum(.13,depth))
nearest=tuple(distance_transform_edt(dry,return_indices=True,return_distances=False))
dt=1/60
s=dt*12.8
damp=.997-.21*np.maximum(0,(np.maximum(abs(x),abs(z))-4)/1.0)**2
dx=np.minimum(D[:,1:],D[:,:-1])
dz=np.minimum(D[1:],D[:-1])
h=np.zeros_like(x)
u,v=np.zeros_like(dx),np.zeros_like(dz)
foam=h.copy()
def evolve():
    global h,u,v
    u=(u-9.81*s*np.diff(h,axis=1))*damp[:,1:]*(dx>0)
    v=(v-9.81*s*np.diff(h,axis=0))*damp[1:]*(dz>0)
    q=u*dx*s
    h[:,1:]+=q
    h[:,:-1]-=q
    q=v*dz*s
    h[1:]+=q
    h[:-1]-=q
    h*=damp

frames=[]
currents=[]
silt=np.zeros_like(h)
air=np.zeros_like(h)
transport_layers=[]
candidates=[]
# Relative porosity of the loose substrate at the bottom.
porosity=np.clip(.59+.22*np.sin(4*x+1.7*z)+.24*np.sin(3*z-1.3*x),.1,1.)
ledge=distance_transform_edt(~dry)/12.8
for step in range(3*1080):
    t=step*dt*np.pi/9
    evolve()
    r=x[6]
    h[6]=(.082*np.sin(11*t+.75*r)+.046*np.sin(15*t-1.1*r)+.034*np.sin(8*t+.14*r)+.018*np.sin(23*t+2*r))*(D[6]>0)
    if step%5: continue
    speed=np.hypot(u[:-1],v[:,:-1])
    grad=np.hypot(np.diff(h,axis=0)[:,:-1]*(dz[:,:-1]>0),np.diff(h,axis=1)[:-1]*(dx[:-1]>0))*12.8
    foam[:-1,:-1]=cv2.remap(foam,X[:-1,:-1]-u[:-1]*1.07,Z[:-1,:-1]-v[:,:-1]*1.07,1)*.922
    compression=np.maximum(0,-np.diff(u,axis=1)[1:-1]-np.diff(v,axis=0)[:,1:-1])
    source=np.maximum(0,grad*.43+speed*.52+.085/(.18+D[:-1,:-1])-.43)
    source[1:,1:]+=np.minimum(.9,compression)*np.minimum(1.,speed[1:,1:]*2.1)
    foam[:-1,:-1]+=source*.28
    assert np.isfinite(h).all() and abs(h).max()<2
    foam=np.minimum(foam,1)*(D>0)
    # A depth-averaged speed is a proxy for bed shear. Keep material near
    # mobile substrate. Settling is slower than entrained-air escape.
    water=(D>0).astype('f')
    vx=np.pad(u,((0,0),(0,1)))
    vz=np.pad(v,((0,1),(0,0)))
    speed2=vx*vx+vz*vz
    pickup=np.maximum(0,speed2-.003)*porosity*(depth>.34)
    silt=cv2.remap(silt,X-.58*vx,Z-.58*vz,1)*.957+.096*pickup
    silt=cv2.GaussianBlur(np.minimum(silt,1)*water,(3,3),.45)*water
    air=cv2.remap(air,X-1.05*vx,Z-1.05*vz,1)*.883+.32*np.pad(source,((0,1),(0,1)))
    air=np.minimum(air,1)*water
    if step>=2160:
        drift=np.stack([vx,vz],axis=-1)
        record=np.dstack([np.rint(drift*36).clip(-48,48)+128,np.sqrt(air)*255,np.sqrt(silt)*255])
        transport_layers.append(np.rint(cv2.resize(record,(64,64),interpolation=cv2.INTER_AREA)).astype('B'))
        # Favor moving crests over standing high water. Local maxima supply
        # possible fold roots. Check the swept footprint below before launch.
        gx,gz=np.gradient(h,axis=1)*12.8,np.gradient(h,axis=0)*12.8
        flux=np.maximum(0,-gx*vx-gz*vz)
        score=(flux*.59+np.sqrt(speed2)*.18+np.pad(compression,1)*.32+np.maximum(0,h)*.42)
        score*=((h>0)&(abs(x)<1.75)&(z> -3.05)&(z<1.25)&(ledge>.115)&(ledge<1.65))
        for row,col in np.argwhere((score>.042)&(score==cv2.dilate(score,np.ones((9,9),'B')))):
            candidates.append((float(score[row,col]),(step-2160)//5,row,col,float(vx[row,col]),float(vz[row,col])))
        velocity=np.stack([np.pad(u,((0,0),(0,1))),np.pad(v,((0,1),(0,0)))],axis=-1)
        currents.append(cv2.resize(velocity,(64,64),interpolation=cv2.INTER_AREA))
        frames.append(np.stack([cv2.GaussianBlur(h[nearest],(5,5),.88)*450+128,foam[nearest]*255],-1).clip(0,255).astype('B'))
out=np.array(frames)
print('height, foam percentiles',np.percentile(out[:,40:90,40:90],[5,50,90,99],axis=(0,1,2)))

# Superpose isolated disturbances. Zero face flux is shared with the swell.
events=[[2.28,.07,.42,.15,.29],[5.72,-.53,1.31,.11,.71],[8.16,.65,.87,.16,.52],
        [12.48,-.38,-.32,.13,.03],[15.7,.35,1.65,.095,.86]]

# Find local run-up maxima on the water side of a cliff.
heights=out[:,:,:,0].astype(float)
near=cv2.dilate(dry.astype('B'),np.ones((5,5),'B')).astype(bool)&~dry&(abs(x)<3.7)&(abs(z)<3.7)
spray=[]
for f in range(216):
    rise=heights[f]-heights[f-2]
    strength=(rise+.35*(heights[f]-128))*near
    peaks=np.argwhere((strength>29)&(strength==cv2.dilate(strength,np.ones((9,9),'B'))))
    for row,col in sorted(peaks,key=lambda ij:-strength[tuple(ij)])[:3]:
        spray.append([f,float(x[row,col]),float(z[row,col]),int(heights[f,row,col])-128,int(strength[row,col])])
print(len(spray),'spray bursts')
pulses=[]
for at,cx,cz,r,seed in events:
    angle=seed*2*np.pi
    X1,Z1=x-cx,z-cz
    along=X1*np.cos(angle)+Z1*np.sin(angle)
    dist=np.hypot(X1,Z1+.035*np.sin(X1*18+angle))
    assert depth[int(64+cz*12.8),int(64+cx*12.8)]>.45
    u.fill(0)
    v.fill(0)
    h.fill(0)
    for k in range(121):
        if k in (1,7,13):
            sign={1:1,7:-.68,13:.42}[k]
            h+=sign*r*(1.05*np.exp(-((dist-r*1.24)/.09)**2)*(1+.6*along/(dist+.02))-1.75*np.exp(-(dist/r)**2))
        if k%5==0:
            pulses.append(np.rint(cv2.GaussianBlur(h[nearest],(3,3),.61)*450*(1-k/120)).clip(-127,127).astype('b'))
        evolve()
        u*=.988
        v*=.988
# Integrate two staggered material maps backwards from each frame.
# Reset one under the other to avoid indefinite stretching in recirculation.
def trace(frame,steps):
    grid=np.indices((64,64),dtype='f')[::-1].transpose(1,2,0).copy()
    seed=grid.copy()
    for k in range(steps):
        seed-=cv2.remap(currents[(frame-k)%216],seed,None,cv2.INTER_LINEAR)*(6.4/12.)
    return np.rint((seed-grid)*19).clip(-127,127).astype('b')
transport=np.array([[trace(f,(f+shift)%18) for shift in (0,9)] for f in range(216)])
(root/'reef.gz').write_bytes(gzip.compress(out.tobytes()+np.array(pulses).tobytes()+transport.tobytes(),mtime=0))



# Periodic bubble packing. Thin menisci catch a highlight along one edge.
rng=np.random.default_rng(713)
mask=np.zeros((1024,1024),np.uint8)
film=np.zeros_like(mask)
glint=np.zeros_like(mask)
for radius,count in [(21,60),(13,230),(8,800),(5,2800),(3,11000),(2,20000)]:
    for i,j in rng.integers(0,1024,(count,2)):
        if mask[j,i]: continue
        for xx in [int(i),int(i)+(1024 if i<512 else -1024)]:
            for yy in [int(j),int(j)+(1024 if j<512 else -1024)]:
                if not (-32<xx<1056 and -32<yy<1056): continue
                cv2.circle(mask,(xx,yy),int(radius*1.45),255,-1)
                cv2.circle(film,(xx,yy),radius,220,-1,cv2.LINE_AA)
                cv2.circle(film,(xx,yy),radius-1,42 if radius>6 else 98,-1,cv2.LINE_AA)
                cv2.ellipse(glint,(xx,yy),(radius-1,radius-1),-54,0,83,255,1,cv2.LINE_AA)
def grain(n):
    s=rng.random((n,n)).astype('f')
    y,x=np.indices((1024,1024),dtype='f')*n/1024.
    return cv2.remap(s,x,y,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
strand=np.clip(1.-np.abs(.54*grain(6)+.24*grain(16)+.14*grain(34)+.08*grain(85)-.5)*4,0,1)
cv2.imwrite(str(root/'spume.png'),np.stack([glint,film,np.uint8(strand*255)],axis=-1))

# Time-distance thinning permits several spatially distinct simultaneous folds.
folds=[]
for score,f,row,col,vx,vz in sorted(candidates,reverse=True):
    cx,cz=float(x[row,col]),float(z[row,col])
    if any(min(abs(f-m),216-abs(f-m))<8 and (cx-a)**2+(cz-b)**2<.69 for m,a,b,*_ in folds): continue
    angle=np.arctan2(vx,vz)
    span=.43+min(1.15,score*3.45)
    dx,dz=np.sin(angle),np.cos(angle)
    def clear(width):
        for forward in np.linspace(-.08,.51,8):
            for side in np.linspace(-width/2,width/2,23):
                ix=int(64+12.8*(cx+dx*forward+dz*side))
                iz=int(64+12.8*(cz+dz*forward-dx*side))
                if depth[iz,ix]<.005: return False
        return True
    while span>.22 and not clear(span): span*=.8
    if span>.22: folds.append([f,cx,cz,round(float(angle),4),round(span,3),round(min(1,score*2.1),3)])
layers=np.array(transport_layers)
print('fold count',len(folds),'air, sand',np.percentile(layers[:,40:90,20:44,2:],[50,95],axis=(0,1,2)))
(root/'drift.gz').write_bytes(gzip.compress(layers.tobytes(),mtime=0))
(root/'reef.json').write_text(json.dumps(dict(rocks=rocks,events=events,spray=spray,folds=sorted(folds))))
