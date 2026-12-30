"""Measure moving contact against intact hatch triangles and the mounted rail."""
from movement import *


def hatch():
    raw=np.fromfile(Path(__file__).resolve().parents[3]/'studies/ashfall/hatch.bin','<i2').reshape(-1,3,4).astype(float)
    raw=raw[np.isin(raw[:,0,3],[0,1,3,4,6,7,8,13])]
    q=raw[:,:,0]/16-178
    v=np.stack([q*3.85-176,1597-(raw[:,:,1]/16-414-.2*q)*(2.43+.0034*q),38-raw[:,:,2]],axis=-1)
    a=v[:,0];b=v[:,1]-a;c=v[:,2]-a
    det=b[:,0]*c[:,1]-b[:,1]*c[:,0]
    ok=np.abs(det)>1.e-9
    return a[ok],b[ok],c[ok],det[ok],v[ok].min(1),v[ok].max(1),raw[ok,0,3]

def clearance(h,p):
    a,b,c,det,lo,hi,part=h
    front=np.full(len(p),-np.inf)
    zone=np.full(len(p),-1)
    for i in np.where(((p.min(0)[:2]<=hi[:,:2])&(p.max(0)[:2]>=lo[:,:2])).all(1))[0]:
        x=p[:,0]-a[i,0];y=p[:,1]-a[i,1]
        u=(x*c[i,1]-y*c[i,0])/det[i]
        v=(b[i,0]*y-b[i,1]*x)/det[i]
        d=a[i,2]+b[i,2]*u+c[i,2]*v
        keep=(u>=0)&(v>=0)&(u+v<=1)&(d>front)
        front[keep]=d[keep];zone[keep]=part[i]
    return p[:,2]-front,zone

def run():
    model.build()
    arm=model.joints.copy()
    gloves=[p for p in model.parts if p['name'].startswith('Glove_')]
    model.joints.clear();skeleton();register(arm)
    def field(k):return np.concatenate([p[k] for p in gloves])
    h=hatch();bar=section(BAR)
    results=[]
    for f in range(35):
        t,w=evaluate(f,arm)
        maps=model.palette(t)
        line=[]
        for prefix,s in SIDES.items():
            m=mirror(s)
            p=dict(verts=field('verts')@m.T+socket(s),bones=field('bones')+list(model.joints).index(prefix+'clavicle'),weights=field('weights'))
            v=section(model.skin(p,maps))
            d,zone=clearance(h,v)
            # Signed distance to the finite barrel, including its end faces.
            # Follow the hydraulic slide in habitat.js. The barrel contracts
            # along the pane normal as it draws back into its receiver.
            release=smooth(21,34,f)
            center=bar+np.array([-232.*smooth(17,22,f),0.,release*(12.-.76*bar[2])])
            radius=21.2
            depth=radius*(1-.76*release)
            delta=(v-center)[:,[0,2]]
            r=np.linalg.norm(delta/[radius,depth],axis=1)*depth-depth
            y=np.abs(v[:,1]-1351.5)-86.5
            gap=np.minimum(0,np.maximum(r,y))+np.hypot(np.maximum(r,0),np.maximum(y,0))
            assert d.min()>=0 and gap.min()>=0,(prefix,f,d.min(),gap.min())
            if prefix=='R' and f<=11:assert 0<d.min()<2
            if prefix=='L' and f<=15:assert 0<gap.min()<2
            j=np.argmin(d)
            line.append([round(float(d[j]),2),int(zone[j]),v[j].round().tolist(),round(float(gap.min()),2)])
        results.append(line)
        if f in (0,10,11,12) or f>=15:print(f,*line)
    return results
if __name__=='__main__':run()
