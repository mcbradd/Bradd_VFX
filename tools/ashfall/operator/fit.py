"""Check both hands against the sealed window and its raised perimeter."""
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
    pads={}
    offset=0
    for part in gloves:
        end=offset+len(part['verts'])
        if part['name'].endswith('Pad'):pads[part['name'][6:]]=slice(offset,end)
        offset=end
    h=hatch()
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
            # The pane seats over the first ten exposures. Its edge stays
            # below the gasket, so the frontmost surface stays the same.
            d[zone==1]-=seat(f)
            assert d.min()>=0,(prefix,f,d.min(),v[d.argmin()])
            if f<=(16 if s>0 else 11):
                assert 0<d.min()<2,(prefix,f,d.min())
                # The fixed perimeter only supports four fingers. All five
                # contact pads on the raised hand seat on the moving pane.
                digits=('Index','Middle','Ring','Little')
                if s<0:
                    digits+=('Thumb',)
                for digit in digits:
                    pad=pads[digit+'Pad']
                    gap=d[pad].min()
                    surface=zone[pad][d[pad].argmin()]
                    assert 0<gap<2 and surface==(0 if s>0 else 1),(prefix,digit,f,gap,surface)
                if s<0 and f==8:
                    # Measure pad separation in the plane, independently of
                    # the aim of the camera and the 6 mm seating motion.
                    a,b=(v[pads[k+'Pad'],:2].mean(0) for k in ('Thumb','Index'))
                    print('Far thumb to index (in-plane mm)', round(float(np.linalg.norm(a-b)),2))
                if f==0:
                    print(prefix,'pad gaps (mm)',{k:round(float(d[pad].min()),2) for k,pad in pads.items()})
            j=np.argmin(d)
            line.append([round(float(d[j]),2),int(zone[j]),v[j].round().tolist()])
        results.append(line)
        if f in (0,10,11,12) or f>=15:print(f,*line)
    return results
if __name__=='__main__':run()
