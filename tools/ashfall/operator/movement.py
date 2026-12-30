"""The Ashfall take in right-handed Y-up millimetres. No animated scale."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'arm'))
import numpy as np
from scipy.spatial.transform import Rotation as R
import model

I=np.eye(3)
X,Y,Z=I
def turn(axis,deg): return R.from_rotvec(np.radians(deg)*axis).as_matrix()
def rx(a):return turn(X,a)
def ry(a):return turn(Y,a)
def rz(a):return turn(Z,a)
def unit(a):return a/np.linalg.norm(a)
def blend(a,b,t):return a+(b-a)*t
def spin(a,b,t):return a@R.from_rotvec(R.from_matrix(a.T@b).as_rotvec()*t).as_matrix()
def smooth(a,b,f):
    t=max(0,min(1,(f-a)/(b-a)))
    return t*t*(3-2*t)
def wave(f,a,b,c,d):return smooth(a,b,f)*(1-smooth(c,d,f))

# In the laboratory basis U points across the pane, N points into the exterior.
U=unit(np.array([.31,0,-.951]))
N=unit(np.array([.951,0,.31]))
LAB=np.array([-1280.,0.,940.])
def lab(u,h,d):return LAB+U*u+Y*h+N*d
def section(p):return (p-LAB)@np.stack([U,Y,N]).T
SIDES={'L':1,'R':-1}
def socket(s):return np.array([239.*s,1506.,0.])
def mirror(s):return np.array([[0.,0.,s],[0,1.,0],[-1.,0,0]])

def skeleton():
    model.joint('hips',None,(0,1020,0))
    model.joint('waist','hips',(0,1220,0))
    model.joint('chest','waist',(0,1470,0))
    model.joint('neck','chest',(0,1610,0))
    model.joint('head','neck',(0,1775,0))
    for suffix,s in SIDES.items():
        model.joint('thigh'+suffix,'hips',(121*s,1000,0))
        model.joint('shin'+suffix,'thigh'+suffix,(135*s,557,18))
        model.joint('knee'+suffix,'thigh'+suffix,(135*s,557,18))
        model.joint('foot'+suffix,'shin'+suffix,(145*s,112,0))
def register(arm):
    for prefix,s in SIDES.items():
        m=mirror(s)
        for k,j in arm.items():
            parent=prefix+j['parent'] if j['parent'] else 'chest'
            model.joint(prefix+k,parent,socket(s)+m@j['origin'],s*m@j['axis'],j['degrees'])
    assert len(model.joints)<256

def walk(f):
    def step(a,b,p,q):
        u=smooth(a,b,f)
        return blend(np.array(p),np.array(q),u)+Y*74*np.sin(u*np.pi)
    l=step(24,54,[-630.,112,1260],[-332.,112,850]) if f<55 else step(55,86,[-332.,112,850],[-30.,112,25])
    r=step(40,71,[-750.,112,820],[-405.,112,490]) if f<74 else step(74,100,[-405.,112,490],[-430.,112,-25])
    return {'L':l,'R':r}

def bend(a,b,pole,l,r):
    d=np.linalg.norm(b-a)
    assert abs(l-r)<d<=l+r+1.e-5,(a,b,d)
    axis=(b-a)/d
    dx=(l*l-r*r+d*d)/(2*d)
    return a+axis*dx+unit(pole-axis*(pole@axis))*np.sqrt(max(0,l*l-dx*dx))

def frame(y,x):
    z=unit(np.cross(x,y))
    return np.stack([np.cross(y,z),y,z],axis=1)

def solve_leg(hip,ankle,yaw,s):
    u=np.array([14.*s,-443,18])
    v=np.array([10.*s,-445,-18])
    knee=bend(hip,ankle,ry(yaw+s*9)@Z,np.linalg.norm(u),np.linalg.norm(v))
    hinge=unit(np.cross(ankle-knee,knee-hip))
    if hinge[0]<0 and abs(yaw)<45:hinge*=-1
    # Cross order points toward local +X when the lower leg folds back.
    hint=ry(yaw+s*9)@X
    if hinge@hint<0:hinge*=-1
    thigh=frame(unit(hip-knee),hinge)@frame(-unit(u),X).T
    shin=frame(unit(knee-ankle),hinge)@frame(-unit(v),X).T
    return thigh,shin

# Two independently oriented hand constraints. The near hand encloses a
# vertical 42.4 mm grip on the metal return, the far hand opens on glass.
BAR=lab(-250,1389,129)
def contact(s):
    if s>0:
        palm=ry(32)@np.stack([-Y,N,-U],axis=1)
        return BAR-palm@np.array([0,-67,-54]),palm
    reach=unit(.71*Y-.705*U)
    palm=np.stack([np.cross(reach,N),-reach,N],axis=1)
    return lab(-13,1600,41.76),palm

def hold(origin,orientation,s):
    m=mirror(s)
    wrist,palm=contact(s)
    pole=np.array([.12,-.91,.28]) if s>0 else np.array([.12,-.36,-1])
    elbow=bend(origin,wrist,pole,328,299)
    upper=m.T@orientation.T@unit(elbow-origin)
    fore=m.T@orientation.T@unit(wrist-elbow)
    angle=np.degrees(np.arccos(np.clip(upper@fore,-1,1)))
    y=-upper
    x=-unit(fore-y*(fore@y))
    rotation=np.stack([x,y,np.cross(x,y)],axis=1)
    hand=(rotation@rz(-angle)).T@m.T@orientation.T@palm
    twist=np.degrees(np.arctan2(hand[0,2]-hand[2,0],hand[0,0]+hand[2,2]))
    return rotation,angle,np.clip(twist,-64,64),hand

def peel(basis,rotation,angle,wrist,shift):
    # Re-solve about the established elbow plane after rolling off the glass.
    # The wrist correction keeps the hand's world orientation unchanged.
    fore=rotation@rz(-angle)
    a=rotation@(-328*Y)
    b=a+fore@(-299*Y)+basis.T@shift
    c=bend(np.zeros(3),b,a,328,299)
    y=-unit(c)
    x=-unit(b-c-y*((b-c)@y))
    r=np.stack([x,y,np.cross(x,y)],axis=1)
    bend_angle=np.degrees(np.arccos(unit(c)@unit(b-c)))
    return r,bend_angle,(r@rz(-bend_angle)).T@fore@wrist

def shoulder(f,s):
    # Upper arm swing, lateral spread, axial turn, elbow bend and wrist roll.
    keys=np.array([
        [0,18,18,0,65,0],[22,14,19,0,50,0],[31,-9,15,6,30,0],
        [39,-16,15,8,23,7],[55,-7,14,3,21,3],[70,-10,17,7,32,6],
        [87,-6,16,9,31,12],[105,-2,18,13,27,17],
        [124,0,19,6,19,11],[147,-7,18,4,13,9],[167,-4,15,6,19,6],
        [179,-9,16,6,30,8],[189,-18,25,9,62,14],[201,-9,22,10,79,18],
        [211,-7,22,12,72,15],[230,-4,18,9,45,8],[253,-6,15,8,28,5],
        [280,-8,16,7,23,7],[307,-6,16,8,24,10],[333,7,16,8,26,8],
        [360,13,15,7,24,7]],float)
    if s<0:
        keys[1,[1,4]]=[19,55]
        keys[:,1]+=np.array([0,5,20,24,12,5,12,10,2,0,3,5,7,3,4,4,3,1,0,-2,-3])
        keys[:,2]*=.93
        keys[:,3]*=.4
    i=np.clip(np.searchsorted(keys[:,0],f),1,len(keys)-1)
    a,b=keys[i-1],keys[i]
    _,swing,spread,axial,flex,roll=blend(a,b,smooth(a[0],b[0],f))
    if s<0:
        flex+=12*wave(f,177,196,215,240)
        roll-=25*wave(f,172,199,219,247)
    spread-=3.7*wave(f,79,105,166,186)
    # Carry the forearms forward under their own weight during the
    # step. The elbow leads the flinch, then the hands fall on the bow.
    flex+=7*wave(f,32,49,76,95)+9*wave(f,170,189,193,210)
    swing+=3*wave(f,35,54,78,98)+25*smooth(310,331,f)
    spread-=5*smooth(310,331,f)
    if s>0:
        # The near elbow comes forward as the wrist clears the belt.
        axial-=10*wave(f,201,225,300,325)
        swing+=6*wave(f,211,232,295,330)
        flex+=6*wave(f,211,235,302,329)
    m=mirror(s)
    # Flexion is forward around -X in body space, -Z on the sleeve pattern.
    return m.T@rz(s*spread)@rx(-swing)@ry(-s*axial)@m,flex,roll

def evaluate(f,arm,drivers=()):
    tracks={};world={}
    for k,j in model.joints.items():
        o=np.array(j['origin'])
        if j['parent']:o-=model.joints[j['parent']]['origin']
        tracks[k]=(o,np.array([0.,0.,0.,1.]))
    def place(k,m,offset=None):
        v=np.eye(4);v[:3,:3]=m;v[:3,3]=tracks[k][0] if offset is None else offset
        parent=model.joints[k]['parent']
        world[k]=world[parent]@v if parent else v
        tracks[k]=(v[:3,3].copy(),R.from_matrix(m).as_quat())
    def locate(k):return world[k][:3,3]
    def axes(k):return world[k][:3,:3]
    turn_body=-74.5+62*smooth(75,110,f)-42*smooth(155,198,f)-3*smooth(240,279,f)+8*smooth(295,329,f)
    turn_body-=15*wave(f,89,107,110,134)-2*wave(f,236,260,288,313)
    # Carry the near shoulder into profile when the astronaut looks
    # back at the hatch. Hold the tilt long enough for the second blast.
    turn_body-=7*wave(f,90,105,119,143)+12*wave(f,201,227,304,334)
    walkback=smooth(24,101,f)
    take=1-smooth(15,41,f)
    recoil=wave(f,174,199,210,259)
    bow=smooth(310,329,f)
    up=wave(f,83,140,158,179)
    gait=np.sin(.19*(f-24))*wave(f,24,37,81,100)
    hip_yaw=turn_body*.77
    pelvis=ry(hip_yaw)
    boots=walk(f)
    root=np.array([-666.+436.*walkback,0.,1070.*(1-walkback)])+pelvis@X*(gait*23)
    # Push the hips back as the shoulders drop, with the boots still planted.
    root[0]+=89*wave(f,230,261,274,301)+66*bow
    root[2]-=44*bow
    lean=8.4*take-12*recoil-4.4*up+38*bow-2.3*(1-take)
    lean-=4.5*wave(f,164,181,192,202)
    lean+=5*wave(f,192,208,223,242)
    waist=ry(blend(hip_yaw,turn_body,.56))@rx(lean)@rz(gait*1.5)
    chest=ry(turn_body)@rx(lean*1.23)@rz(gait*2.1-2.7*recoil)
    # The carrier spans the waist and hip belts. Bow from the hips,
    # limiting lumbar flexion so the hard returns pass over the flaps.
    # Settle the pelvis back over the planted feet during the reach.
    natural=waist
    carried=spin(waist,chest,.82)
    support=spin(pelvis,carried,.94)
    shift=200*(pelvis-support)@Y+250*(natural-carried)@Y
    root+=shift*(take+.71*bow)
    waist=carried
    pelvis=support
    height=1012-11*recoil-29*bow+shift[1]*(take+.71*bow)
    for name,s in SIDES.items():
        delta=(root+pelvis@np.array([121*s,-20,0])-boots[name])[[0,2]]
        height=min(height,132+np.sqrt(883**2-delta@delta))
    root[1]=height
    place('hips',pelvis,root)
    place('waist',pelvis.T@waist)
    place('chest',waist.T@chest)
    glance=-79+72*smooth(82,108,f)+7*smooth(109,135,f)-70*smooth(150,184,f)
    glance+=12*wave(f,38,55,78,90)
    glance+=15*wave(f,201,227,278,303)+26*bow
    limit=37-11*bow
    tilt=16+3*take-29*wave(f,32,81,105,128)-46*up-25*recoil+48*bow
    tilt+=5*wave(f,239,264,287,310)
    # Tuck the chin during the upward glance. Let the returning gaze
    # lead the chest toward the window through the recovery.
    tilt+=8*wave(f,76,103,117,142)-7*wave(f,193,219,292,314)
    glance-=11*wave(f,197,221,285,309)
    glance=np.clip(glance,turn_body-limit,turn_body+limit)
    head=ry(glance)@rx(tilt)@rz(4*recoil-3*bow)
    neck=spin(chest,head,.49)
    place('neck',chest.T@neck)
    place('head',neck.T@head, np.array([0.,151.+up-take,-24.*take]))
    for prefix,s in SIDES.items():
        hip=root+pelvis@tracks['thigh'+prefix][0]
        thigh,shin=solve_leg(hip,boots[prefix],hip_yaw,s)
        place('thigh'+prefix,pelvis.T@thigh)
        place('shin'+prefix,thigh.T@shin)
        place('knee'+prefix,spin(I,thigh.T@shin,.5))
        foot_yaw=(-53 if s>0 else -68)*(1-smooth(55 if s>0 else 74,86 if s>0 else 100,f))+s*8
        place('foot'+prefix,shin.T@ry(foot_yaw))
        assert np.linalg.norm(locate('foot'+prefix)-boots[prefix])<1e-5
        m=mirror(s)
        clav=ry(s*(7*take if s>0 else -6*take+25*wave(f,11,20,23,35)))@rz(s*(3*take+5*recoil))
        # The shoulder girdle slides forward and outward during the hold.
        # Solve each wrist from that displaced socket so the glove stays put.
        reach = 1-smooth(21,36,f)
        slide = np.array([11 if s>0 else -16, 2, 4])*reach
        place(prefix+'clavicle',clav,tracks[prefix+'clavicle'][0]+slide)
        socket=locate(prefix+'clavicle')+chest@clav@tracks[prefix+'upper'][0]
        k=smooth(16 if s>0 else 11,34 if s>0 else 31,f)
        if s>0:
            k+=.11*wave(f,19,25,26,34)
        motion,flex,roll=shoulder(f,s)
        wrist=ry(roll)@rz(-5-5*recoil)
        grip=.26-.11*recoil+.065*gait*s
        if k<1:
            held,angle,twist,hand=hold(socket,chest@clav,s)
            motion=spin(held,motion,k)
            flex=blend(angle,flex,k);roll=blend(twist,roll,k)
            wrist=spin(hand,wrist,k)
            grip=np.interp(f,[15,16,17,18,22],[1.,.8,.55,.48,.4]) if s>0 else 0.
            grip=blend(grip,.26,k)
            if s>0:
                shift=N*132*wave(f,16,21,21,32)-U*54*wave(f,16,18,18,24)-Y*67*wave(f,16,22,22,29)
            else:
                shift=N*211*wave(f,11,20,24,31)-Y*87*wave(f,11,21,23,30)-U*97*wave(f,11,21,23,30)
            if np.linalg.norm(shift)>0:motion,flex,wrist=peel(chest@clav@m,motion,flex,wrist,shift)
        if s<0:
            # Let the forearm carry the roll. Limit wrist deviation as the
            # palm leaves the glass so the liner clears the rigid cuff.
            rotation=R.from_matrix(wrist).as_quat()
            twist=R.from_quat([0,rotation[1],0,rotation[3]]).as_matrix()
            swing=R.from_matrix(twist.T@wrist).as_rotvec()
            limit=blend(.49,.41,smooth(12,16,f))
            wrist=twist@R.from_rotvec(swing*min(1.,limit/max(1e-6,np.linalg.norm(swing)))).as_matrix()
        native=model.pose([flex,0,roll,grip,0,0,0],arm)
        if prefix=='R' and f<27:
            # Independent distal pad closures on a flat pane. The handle
            # pose has a very different thumb opposition and finger arch.
            u=smooth(11,27,f)
            for digit,amt in [('index',.25908),('middle',.23887),('ring',.26004),('little',.318)]:
                for i in '123':
                    key=digit+i
                    p,q=native[key]
                    d=arm[key]['degrees']*amt
                    native[key]=(p,R.from_matrix(spin(rx(d),R.from_quat(q).as_matrix(),u)).as_quat())
            for i,r in enumerate([rz(22)@ry(12.985),rz(8),rx(1)]):
                key='thumb'+str(i+1)
                p,q=native[key]
                native[key]=(p,R.from_matrix(spin(r,R.from_quat(q).as_matrix(),u)).as_quat())
        for name,(offset,rot) in native.items():
            if name=='clavicle':continue
            local=motion if name=='upper' else wrist if name=='hand' else R.from_quat(rot).as_matrix()
            place(prefix+name,m@local@m.T,m@offset)
    for fn in drivers:fn(world,tracks)
    return tracks,world
