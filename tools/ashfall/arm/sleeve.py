"""Pattern-cut pressure garment. Coordinates in mm, Y up, dorsal side +Z."""
from math import cos, sin, pi, tan, exp
import numpy as np

HINGE=328.
SECTIONS=12
RADII=np.array([[-83,15,13],[-75,36,33],[-52,64,61],[-22,76,74],[0,79,78],
    [70,89,83],[120,81,77],[175,74,72],[220,68,65],[280,63,61],[328,59,58],
    [363,60,58],[400,65,62],[450,63,59],[510,54,51],[550,50,46],[600,45,41],[620,43,39],[642,42,38]])

def mix(a,b,t):
    if t<1e-6:return {a:1.}
    if t>.999999:return {b:1.}
    return {a:1.-t,b:t}

def bend_name(i,j):
    if i<=0:return 'upper'
    if i>=SECTIONS:return 'fore'
    return f'fold_{i:02d}_{j}'

def rig(joint):
    joint('clavicle',None,(0,0,-165))
    joint('upper','clavicle',(0,0,0))
    joint('fore','upper',(0,-HINGE,0))
    joint('cup','upper',(0,-HINGE,0))
    for i in range(1,SECTIONS):
        for k in range(2):joint(bend_name(i,k),'upper',(0,-HINGE,0))
    for k in range(1,5):joint(f'twist{k}','fore',(0,-(454+40*k),0))
    joint('guard','fore',(0,-510,0))
    joint('hand','fore',(0,-627,0))

def bend_transform(i,j,bend):
    # Each fiber follows a circular arc between its tangent stations. The
    # inside needs a longer working length than the outside. Interpolating
    # two equal rotations with different translations preserves section width.
    a=bend*pi/360
    u=i/SECTIONS
    phi=2*a*u
    L=(24,146)[j]
    if abs(a)<1e-7:return (0,0,0),0
    return (L*((cos(phi)-1)/tan(a)+(2*u-1)*sin(phi)),
            L*(1-sin(phi)/tan(a)+(2*u-1)*cos(phi)),0),-bend*u

def skin(s,L):
    if s<=-1:return {'upper':1}
    if s>=1:return {'fore':1}
    f=(1+s)*.5*SECTIONS
    i=int(f)
    t=(L-24)/122
    w={}
    for n,r in ((i,1-f+i),(i+1,f-i)):
        for j,a in enumerate((1-t,t)):
            k=bend_name(n,j)
            if r*a>1e-8:w[k]=w.get(k,0.)+r*a
    return w

def roll(d):
    t=max(0,min(4.,(d-454)/40))
    j=min(3,int(t))
    return mix('fore' if j==0 else f'twist{j}',f'twist{j+1}',t-j)

def rad(d):
    return tuple(float(np.interp(d,RADII[:,0],r)) for r in RADII[:,1:].T)

def profile(theta,row):
    # Rings facing the inside of the elbow depart the regular grid earlier.
    x,z=cos(theta),sin(theta)
    L=82-48*x
    kind,n=row
    if kind=='B':
        s=n
        d=HINGE+s*L
        weights=skin(s,L)
    elif kind=='U':
        d=152+n*(HINGE-L-152)
        weights={'upper':1}
    elif kind=='F':
        d=HINGE+L+n*(510-HINGE-L)
        weights=roll(d)
    else:
        d=n
        weights=roll(d) if d>510 else {'upper':1}
    rx,rz=rad(d)
    # Bias the forearm extensor mass toward the dorsal side, hollow the
    # crook, and tuck the axillary gusset behind the raised deltoid.
    tuck=exp(-((d-40)/56)**2)*max(0,-z)**3
    a=exp(-((d-333)/87)**2)
    h=sin(theta*3+.022*d)*.86+cos(theta*5-.04*d)*.53
    h+=a*(2.45*sin((d-310)*.192+sin(theta*3))+1.55*cos(.12*d+5*theta))
    # Crescent folds fan out from the inside crease, tapering off on the
    # lightly stretched side. Their troughs are narrower than their crowns.
    fold=sin((d-303)*.173 + 3.1*cos(theta-.66)+.62*sin(.086*d-2*theta))
    h-=4.5*a*(.75-.32*x)*exp(-((fold+1)*2.45)**2)
    # Bias the broad ridges across the visible compression wedge.
    if kind=='B':
        crease=cos((n+.075*sin(theta*4))*pi*5.4+theta*1.7)
        h+=4.1*crease*exp(-(n/.84)**4)*max(0,z)**2*(1-x*.35)
    h+=exp(-((d-262)/50)**2)*1.45*sin(.23*d+theta*2)
    h+=exp(-((d-391)/26)**2)*1.3*cos(.31*d-3*theta)
    h-=a*max(-x,0)**3*5
    # Quilted compression channels run into the armpit. Pinch the valleys
    # at the seams and soften the ribs where the cap bears on the fabric.
    if -55 < d < 100:
        envelope=min(1., (d+55)/24, (100-d)/18)
        phase=2*pi*(d+2.6*sin(3*theta+.017*d))/16
        h+=envelope*(.9-.5*z)*(1.9*cos(phase)-.6*cos(2*phase))
    # Recess two pattern seams. Periodic difference avoids a seam at 2 pi.
    for ang in (1.15,2.51,4.25,5.58):
        h-=1.0*exp(-(1-cos(theta-ang-.06*sin(d*.038)))*410)
    return ((x*(rx+h)-3*exp(-((d-370)/52)**2),-d,
             z*(rz+h)+7*tuck+1.4*exp(-((d-415)/78)**2)),weights)

def connect(n,m,close=False):
    return [(i*n+j,i*n+(j+1)%n,((i+1)%m)*n+(j+1)%n,((i+1)%m)*n+j)
            for i in range(m if close else m-1) for j in range(n)]

def band(mesh,name,material,stations,bone,count=36):
    p=[];w=[]
    for d,rx,rz in stations:
        for i in range(count):
            t=2*pi*i/count
            p.append([rx*cos(t),-d,rz*sin(t)])
            w.append(roll(d))
    mesh(name,material,p,connect(count,len(stations),True),bone or w)

def build(mesh):
    rows=[('T',d) for d in (-83,-80,-75,-67,-58,*range(-52,100,4),100,110,124,139,152)]
    rows += [('U',k/9) for k in range(1,9)]
    rows += [('B',k/18) for k in range(-18,19)]
    rows += [('F',k/10) for k in range(1,11)]
    rows += [('T',d) for d in (525,539,548,555,563,571,580,591,602,612,619,624,630,636,642)]
    N=40
    p,w=zip(*(profile(2*pi*i/N,row) for row in rows for i in range(N)))
    mesh('Pressure_Sleeve','fabric',p,connect(N,len(rows)),w)
    # Longitudinal felled seams follow the same four-weight mapping as the cloth.
    for j,t in enumerate((1.15,2.51,4.25,5.58)):
        v=[];wt=[]
        for row in rows[rows.index(('T',-36)):-14]:
            for dt,r in ((-.036,-.7),(-.029,.85),(-.018,1.65),(.017,1.65),(.031,.6),(.034,-.8)):
                (x,y,z),a=profile(t+dt,row)
                v.append([x+r*cos(t),y,z+r*sin(t)]);wt.append(a)
        mesh(f'Felled_{j}','leather',v,[(i,i+1,i+7,i+6) for i in range(len(v)-6) if i%6<5],wt)
    for j,d in enumerate((181,191,559,568,613,622,630)):
        x,z=rad(d)
        band(mesh,'Seal_%02d'%j,'rubber',[(d+t,x+h,z+h) for t,h in
             [(-4,-3),(-3,2),(-1,3.5),(1,3.5),(3,2),(4,-3)]],('upper' if d<200 else None))
    # The twin rolled edges above enclose a dark tension band.
    band(mesh,'Arm_Web','graphite',[(178,71,69),(180,76,74),(191,75,73),
                                   (194,70,68)],'upper')
    # Pressure boot at the shoulder attachment, closed by the inner pad.
    for j,(d,h) in enumerate(((102,4),(111,3))):
        x,z=rad(d)
        band(mesh,f'Flange_{j}','graphite',[(d+t,x+r,z+r) for t,r in
             [(-4,-4),(-4,h-2),(-2,h),(2,h),(4,h-2),(4,-4)]],'upper')
    # Round the hidden ends back onto their backing discs.
    for j,row in enumerate((rows[0],rows[-1])):
        points=[profile(2*pi*i/N,row)[0] for i in range(N)]
        points.append((0,points[0][1],0))
        fs=[(i,(i+1)%N,N) if j else ((i+1)%N,i,N) for i in range(N)]
        mesh(f'Backing_{j}','rubber',points,fs,'upper' if j==0 else 'twist4')
    cup(mesh)

def cup(mesh):
    # Flattened dome on the outside of the hinge. Its carrier translates along
    # the bisector as the soft joint rolls under it.
    def pad(name,material,profile,ang0,span,half,shift=0):
        n=16 if name.startswith(('Lug','Stud','Cap')) else 32
        v=[]
        # Fill each side of the curved pressing independently. A tube
        # joining the two face centres would leave a radial slit in the pad.
        outside,inside=profile[-1][1],profile[0][1]
        profile=[(.13,inside),(.38,inside),(.68,inside)]+profile[1:-1]+[(.53,outside-.4),(.32,outside),(.12,outside)]
        for f,r in profile:
            for i in range(n):
                a=i*2*pi/n
                u=np.sign(cos(a))*abs(cos(a))**.58
                v0=np.sign(sin(a))*abs(sin(a))**.64
                g=ang0+span*u*f
                d=half*v0*f+shift
                rad=r+(6.0 if name!='Boot' else 0)-3*(d/max(half,50))**2
                v.append([rad*cos(g),-HINGE-d,rad*sin(g)])
        fs=connect(n,len(profile))
        for offset,r,reverse in [(0,inside,True),((len(profile)-1)*n,outside,False)]:
            c=len(v)
            rr=r+(6. if name!='Boot' else 0)-3*(shift/max(half,50))**2
            v.append([rr*cos(ang0),-HINGE-shift,rr*sin(ang0)])
            for i in range(n):
                a,b=offset+i,offset+(i+1)%n
                fs.append((a,b,c) if reverse else (b,a,c))
        mesh('Cup_'+name,material,v,fs,'cup')
    pad('Boot','rubber',[(.02,57),(.92,58),(1,63),(.98,68),(.89,71),(.05,72)],.29,1.47,67)
    pad('Bezel','edge',[(.03,69),(.91,68),(1,70),(.99,74),(.91,77),(.04,78)],.35,1.4,62)
    pad('Shell','edge',[(.03,76),(.92,76),(1,78),(.91,82),(.71,84),(.04,85)],.35,1.31,56)
    pad('Impact','graphite',[(.04,83),(.91,82),(1,85),(.92,88),(.71,89),(.04,90)],.35,1.02,45)
    for i in range(-2,3):
        pad('Lug_%02d'%(i+2),'rubber',[(.09,87),(.94,88),(1,90),(.78,92),(.06,92)],.39,.79,4,i*10)
    for j,a in enumerate((-.68,1.38)):
        for k,d in enumerate((-26,26)):
            key=str(2*j+k)
            pad('Stud_'+key,'steel',[(.1,83),(.84,83),(1,84),(.76,86),(.3,86)],a,.059,5,d)
            pad('Cap_'+key,'slot',[(.1,85),(.88,85),(1,86),(.76,86.3),(.3,86.3)],a,.027,2,d)
