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
    j,k=np.floor(64+12.8*np.array([cz+v*np.cos(a)-u*np.sin(a),cx+u*np.cos(a)+v*np.sin(a)])).astype(int)
    d=np.ones_like(x)
    np.minimum.at(d,(j.clip(0,127),k.clip(0,127)),-y-h)
    depth=np.minimum(depth,cv2.morphologyEx(d,cv2.MORPH_CLOSE,np.ones((5,5),'B')))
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
for step in range(3*1080):
    t=step*dt*np.pi/9
    evolve()
    r=x[6]
    h[6]=(.082*np.sin(11*t+.75*r)+.046*np.sin(15*t-1.1*r)+.034*np.sin(8*t+.14*r)+.018*np.sin(23*t+2*r))*(D[6]>0)
    if step%5: continue
    speed=np.hypot(u[:-1],v[:,:-1])
    grad=np.hypot(np.diff(h,axis=0)[:,:-1]*(dz[:,:-1]>0),np.diff(h,axis=1)[:-1]*(dx[:-1]>0))*12.8
    foam[:-1,:-1]=cv2.remap(foam,X[:-1,:-1]-u[:-1]*1.07,Z[:-1,:-1]-v[:,:-1]*1.07,1)*.922
    source=np.maximum(0,grad*.52+speed*.64+.095/(.18+D[:-1,:-1])-.48)
    foam[:-1,:-1]+=source*.28
    assert np.isfinite(h).all() and abs(h).max()<2
    foam=np.minimum(foam,1)*(D>0)
    if step>=2160:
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
(root/'reef.gz').write_bytes(gzip.compress(out.tobytes()+np.array(pulses).tobytes(),mtime=0))

(root/'reef.json').write_text(json.dumps(dict(rocks=rocks,events=events,spray=spray)))
