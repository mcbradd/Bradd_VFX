"""The Ashfall take in right-handed Y-up millimetres. No animated scale."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'arm'))
import numpy as np
from scipy.spatial.transform import Rotation as R
import model
from scipy.interpolate import PchipInterpolator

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

# The far hand drives the last six millimetres of window travel. The
# near fingers brace the raised edge of the stationary metal surround.
def seat(f):return 6*(1-smooth(1,10,f))

def contact(s,f):
    if s>0:
        palm=turn(N,-15.96)@ry(73.889)@np.stack([-Y,N,-U],axis=1)
        return lab(-297.159,1380.752,170.738),palm@rx(25.529)@ry(6.982)
    reach=unit(.575*Y-.818*U)
    palm=np.stack([np.cross(reach,N),-reach,N],axis=1)
    return lab(-104,1602,40.04+seat(f)),turn(N,-1)@palm@rx(-1.18)

def hold(origin,orientation,s,f):
    m=mirror(s)
    wrist,palm=contact(s,f)
    pole=np.array([.27,-.75,.61]) if s>0 else np.array([.12,-.36,-1])
    if s>0:pole=turn(unit(wrist-origin),-80)@pole
    else:pole=turn(unit(wrist-origin),blend(-11,4,smooth(16,23,f)))@pole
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


# Transfer weight onto the retreating boot, then carry the chin up.
# Frame, heading, hip X/Z (mm), gaze, tilt, chest pitch, arm swings,
# elbow flexion and lateral spread. Paired channels are left/right.
_RETREAT=np.array([
    [ 22,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0],
    [ 24,   0,   0,   0,   0,  -1,   0,   4,   0,   4,   0,   0,   0],
    [ 26,   1,  -1,   3,  -1,  -3,   0,  12,   6,  13,   6,   0,  -1],
    [ 30,   3,  -4,   6,  -3,  -5,   1,   2,   2,   3,   1,  -1,   0],
    [ 36,   2,   7,   0,  -6,  -9,   4,   7,  -6,   4,  -5,  -2,   0],
    [ 42,   4,   9,   6,  -5,  -9,   3,   4,  -3,   6,  -1,  -2,   1],
    [ 48,   2,   1,   2,  -5,  -9,   2,   0,   0,   1,   0,   0,   1],
    [ 57,   3,  22,  34,  -3,  -7,   3,  -1,  -1,   4,  -1,  -1,   2],
    [ 62,   4,  23,  37,  -3,  -5,   3,  -2,  -1,   1,  -1,  -1,   2],
    [ 70,   1,  -4,  14,  -3,  -4,   1,   0,   0,   1,  -2,  -1,   0],
    [ 78,   0, -18,   8,  -3,  -2,   1,   0,   1,   1,   0,   0,   0],
    [ 87,  -5, -60,  28,  -7,  -3,   1,   1,   1,   2,  -1,  -1,  -1],
    [ 93,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0],
],float)
# Both end tangents flatten into the existing bracing and turn curves.
_retreat=PchipInterpolator(np.r_[21,_RETREAT[:,0],94],
                           np.pad(_RETREAT[:,1:],((1,1),(0,0))),axis=0)

# The rising glance, recoil and bow share the existing planted-foot solve.
# Each row adds heading, hip X/Z, gaze, tilt, torso pitch and the
# left/right upper-arm swing, elbow flexion and shoulder spread.
_STANCE = np.array([
    [-10, -48,  48, -17,  -1,   0,  -3,  -5,  -2,   0,   0,  -3],
    [ 10,  34, 140,  10,  -1,  -1,   1,   1,   0,   0,   1,   1],
    [-10, -31,  92, -14, -13,   3,   4,  -5,   4,  -2,  -1,  -5],
    [ -7, -23,   0, -10,  -3,   2,  -4,   3,   5,   4,   4,  -2],
    [ -6,  30,   8,   2,   3,  -1,  -3,  -6,  -6,  -4,   0,  -1],
    [  0,  10,  13,   0,   0,   0,   1,   1,   2,   1,   2,   1],
],float)
def stance(f):
    if 22<f<93:return _retreat(f)
    return (wave(f,92,101,103,110)*_STANCE[0] +
            wave(f,124,143,146,162)*_STANCE[1] +
            wave(f,164,180,182,192)*_STANCE[2] +
            wave(f,182,192,195,207)*_STANCE[3] +
            wave(f,260,273,276,292)*_STANCE[4] +
            smooth(308,331,f)*_STANCE[5])

# Recovery and bow at 24 Hz. The ear hub, visor, deltoid, pack fan, elbow
# cup and glove backs are the registration points. Angles are in degrees,
# hip positions in mm. The feet remain constrained to the end of the walk.
# Frame, heading, chest pitch and bank, hip X and Z, gaze yaw and tilt.
_RECOVERY = np.array([
    [195,-62,-16, 2,-218,  15,-80, -2],
    [202,-65,-12, 2,-200,   5,-83,  7],
    [211,-68, -9, 2,-200,   6,-85, 19],
    [221,-64, -6, 1,-172, -20,-81, 23],
    [230,-59, -6, 1,-165, -30,-77, 20],
    [242,-57, -6, 0,-197, -40,-71, 17],
    [251,-55, -5, 0,-197, -50,-68, 11],
    [265,-54, -6, 0,-165, -35,-66,  6],
    [280,-47, -4, 0,-188, -50,-50, 11],
    [295,-40, -2, 0,-216, -55,-43, 15],
    [305,-38, -2, 1,-219, -66,-42, 18],
    [315,-36,  8, 3,-201, -73,-36, 32],
    [320,-35, 18, 6,-155,-112,-32, 44],
    [325,-34, 27, 7,-118,-178,-31, 54],
    [331,-34, 32, 8, -97,-213,-31, 57],
    [344,-34, 32, 8,-102,-220,-31, 57],
    [360,-34, 31, 8, -98,-207,-31, 55],
],float)
# Left and right arm swing, spread, axial rotation and flexion.
_RELEASE = np.array([
    [195,-7,27, 5,76,  -7,25, -6,94],
    [203,-4,29, 7,70, -14,25, -6,97],
    [211,-3,29, 9,64, -21,24, -7,98],
    [220, 4,30,12,58, -30,23,-12,81],
    [231,11,31,16,51, -32,24,-16,56],
    [241,10,31, 9,43, -30,26,-18,60],
    [251, 8,31, 6,39, -26,25,-16,54],
    [265,12,30,11,31, -22,22,-10,32],
    [280,16,28,14,22, -13,20, -7,17],
    [295,15,26,12,32, -10,17, -3,12],
    [305,19,23,15,34,  -6,15,  5,13],
    [315,29,19,17,18,   1,14, 16,16],
    [320,35,16,16,19,   6,13, 27,19],
    [326,40,17,14,21,   9,12, 32,24],
    [334,42,18,12,25,   9,12, 38,28],
    [347,42,18,12,25,   9,12, 38,28],
    [360,42,17,13,26,   9,12, 37,27],
],float)

def _curve(keys):
    return PchipInterpolator(keys[:,0],keys[:,1:],axis=0)

_recover=_curve(_RECOVERY)
_release=_curve(_RELEASE)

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
    if f>194:
        roll+=smooth(194,212,f)*(-37 if s>0 else -18)
        angles=_release(f).reshape(2,4)[0 if s>0 else 1]
        swing,spread,axial,flex=blend(np.array([swing,spread,axial,flex]),angles,smooth(194,205,f))
    i=6 if s>0 else 7
    adjustment=stance(f)
    swing+=adjustment[i]
    flex+=adjustment[i+2]
    spread+=adjustment[i+4]
    m=mirror(s)
    # Flexion is forward around -X in body space, -Z on the sleeve pattern.
    return m.T@rz(s*spread)@rx(-swing)@ry(-s*axial)@m,flex,roll

# In each row the knuckle, middle hinge and end joint are in degrees.
# The long fingers seat on different surfaces with independent pad angles.
LOADED = {
    1: ((14.766,18.344,10.814),(0.0,21.647,15.409),(2.34,23.851,17.166),(25.738,14.821,8.63)),
    -1: ((14.307,13,6),(12.677,15,7),(13.485,15,8),(13.425,19,9))
}

def articulate(native,s,f,recoil,gait):
    def set_joint(key,r):
        native[key]=(native[key][0],R.from_matrix(r).as_quat())
    # The thumb leaves the moving pane before the brace releases. Follow
    # the drop with a widening, then a settle into a partial fist.
    off = 16 if s>0 else 11
    for i,key in enumerate(('index','middle','ring','little')):
        lag=(3-i)*.74
        peel=smooth(off+lag,off+8+lag,f)
        follow=wave(f,off+1+lag,off+10+lag,off+12+lag,off+24+lag)
        rest=(1-.47*recoil+.16*follow + .16*smooth(205,226,f) +
              .16*s*gait + .047*np.sin(.088*f+.8*i+s))
        # Roll the ulnar edge in under the hand plate as the palm unloads.
        if key!='middle':
            cup=peel*rest
            set_joint('palm_'+key,ry((-5,0,5,12)[i]*cup)@rx((1,0,3,7)[i]*cup))
        # Delay finger flexion until the raised hand rolls away.
        if s<0:rest*=1-.35*wave(f,11,16,18,24)
        flex=np.array([(13,22,10),(19,27,13),(25,34,16),(31,38,19)][i])*rest
        spread=(-3.4,-.4,1.85,4.1)[i]*(1+.85*recoil)
        for j,bend in enumerate(flex):
            t=smooth(off+lag+j*.74,off+9+lag+j*1.2,f)
            r=rx(blend(LOADED[s][i][j],bend,t))
            if j==0:r=rz(spread*t)@r
            set_joint(key+str(j+1),r)
    opening=smooth(off,off+12,f) if s>0 else smooth(11,20,f)
    # Opposition starts inside the hand. Both exposed segments curl on
    # the thumb's own oblique axis. No additional kink at the web.
    # The far thumb draws in toward the index as the pads approach the
    # glass. The bracing hand keeps its own opposed thumb off the jamb.
    seated=ry(-32)@rx(1)@rz(6) if s>0 else rx(-24)@ry(4)@rz(-1)
    free=ry(-26)@rx(1-3*recoil+2*s*gait)@rz(2)
    opposition=spin(seated,free,opening)
    if s<0:
        # Keep the distal pad following the index while the palm rolls.
        close=wave(f,11,16,19,26)
        opposition=opposition@rz(4*close)@ry(-3*close)
    set_joint('thumb1',opposition)
    for j,key in enumerate(('thumb2','thumb3')):
        t=smooth(off+j,off+9+j*3,f)
        curl=blend((9,6)[j] if s>0 else (10,7)[j],(11,8)[j]-4*recoil+2*gait*s,t)
        if s<0:curl+=(10,7)[j]*wave(f,11,16,19,25)
        set_joint(key,turn(model.glove.THUMB_HINGE,curl))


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
    recover=smooth(194,205,f)
    if recover:
        heading,pitch,bank,hip_x,hip_z,look,drop=_recover(f)
        turn_body=blend(turn_body,heading,recover)
    # Turn into the step, then square the shoulder plates toward the valley.
    turn_body-=5*wave(f,21,41,63,86)
    turn_body+=14*wave(f,88,107,120,146)
    turn_body-=4*(1-smooth(16,60,f))
    adjustment=stance(f)
    turn_body+=adjustment[0]
    hip_yaw=turn_body*.77
    pelvis=ry(hip_yaw)
    boots=walk(f)
    root=np.array([-666.+436.*walkback,0.,1070.*(1-walkback)])+pelvis@X*(gait*23)
    # Keep the feet planted as the upper body leans toward the pane.
    root[0]-=70*(1-smooth(80,107,f))+48*wave(f,38,72,86,102)
    # Push the hips back as the shoulders drop, with the boots still planted.
    root[0]+=89*wave(f,230,261,274,301)+66*bow
    root[2]-=44*bow
    lean=8.9*take-12*recoil-4.4*up+38*bow-2.3*(1-take)
    lean-=4.5*wave(f,164,181,192,202)
    lean+=5*wave(f,192,208,223,242)
    waist=ry(blend(hip_yaw,turn_body,.56))@rx(lean)@rz(gait*1.5)
    chest=ry(turn_body)@rx(lean*1.23)@rz(gait*2.1-2.7*recoil)
    if recover:
        waist=spin(waist,ry(turn_body*.90)@rx(.82*pitch)@rz(.7*bank),recover)
        chest=spin(chest,ry(turn_body)@rx(pitch)@rz(bank),recover)
    # The carrier spans the waist and hip belts. Bow from the hips,
    # limiting lumbar flexion so the hard returns pass over the flaps.
    # Settle the pelvis back over the planted feet during the reach.
    if adjustment[5]:
        waist=waist@rx(adjustment[5])
        chest=chest@rx(adjustment[5])
    natural=waist
    carried=spin(waist,chest,.82)
    support=spin(pelvis,carried,.94)
    shift=200*(pelvis-support)@Y+250*(natural-carried)@Y
    root+=shift*(take+.71*bow)
    waist=carried
    pelvis=support
    height=1012-11*recoil-29*bow+shift[1]*(take+.71*bow)
    if recover:
        root[[0,2]]=blend(root[[0,2]],np.array([hip_x,hip_z]),recover)
        height=blend(height,1018.,recover)
    root[[0,2]]+=adjustment[1:3]
    for name,s in SIDES.items():
        socket_offset=pelvis@np.array([121*s,-20,0])
        delta=(root+socket_offset-boots[name])[[0,2]]
        # Include the raised hip when banking over the fixed boots.
        limit=132
        if recover:
            limit=blend(132,boots[name][1]-socket_offset[1],recover)
        # Both legs have 889 mm of reach. Leave a little bend at
        # the knee even on the more extended side of the recovery.
        reach=883+4.6*recover
        height=min(height,limit+np.sqrt(reach**2-delta@delta))
    root[1]=height
    place('hips',pelvis,root)
    place('waist',pelvis.T@waist)
    place('chest',waist.T@chest)
    # Lead the release with the eyes and chin before the feet step back.
    press=1-smooth(10,18,f)
    glance=-79-6*press+72*smooth(82,108,f)+7*smooth(109,135,f)-70*smooth(150,184,f)
    glance+=12*wave(f,38,55,78,90)
    glance+=15*wave(f,201,227,278,303)+26*bow
    limit=37-11*bow
    tilt=16+5*take-11*press-29*wave(f,32,81,105,128)-46*up-25*recoil+48*bow
    tilt+=5*wave(f,239,264,287,310)
    # Tuck the chin during the upward glance. Let the returning gaze
    # lead the chest toward the window through the recovery.
    tilt+=8*wave(f,76,103,117,142)-7*wave(f,193,219,292,314)
    glance-=11*wave(f,197,221,285,309)
    if recover:
        glance=blend(glance,look,recover)
        tilt=blend(tilt,drop,recover)
    glance+=adjustment[3]
    tilt+=adjustment[4]
    glance=np.clip(glance,turn_body-limit,turn_body+limit)
    head=ry(glance)@rx(tilt)@rz(4*recoil-3*bow)
    neck=spin(chest,head,.49)
    place('neck',chest.T@neck)
    # Extend the neck into the reach. The head plate, hose and bellows
    # follow the same translation while the fitted camera stays fixed.
    place('head',neck.T@head, np.array([0.,151.+up-19*take-press,28.*press-2.*take]))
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
        lift=smooth(197,218,f)*(5 if s>0 else 3)
        clav=ry(s*(7*take if s>0 else -6*take+25*wave(f,11,20,23,35)))@rz(s*(3*take+5*recoil+lift))
        # The shoulder girdle slides forward and outward during the hold.
        # Solve each wrist from that displaced socket so the glove stays put.
        reach = 1-smooth(21,36,f)
        slide = np.array([11 if s>0 else -25, 28 if s>0 else 2, 14])*reach
        place(prefix+'clavicle',clav,tracks[prefix+'clavicle'][0]+slide)
        socket=locate(prefix+'clavicle')+chest@clav@tracks[prefix+'upper'][0]
        # The near hand maintains contact longer. Ease back to the body clock
        # by frame 25. Start the vertical slide while the four pads
        # still bear on the raised jamb, before pulling away along N.
        release=f-.92*wave(f,16,18,20,25) if s>0 else f
        k=smooth(16 if s>0 else 11,34 if s>0 else 32,release)
        if s>0:
            k+=.11*wave(release,19,25,26,34)
        motion,flex,roll=shoulder(f,s)
        wrist=ry(roll)@rz(-5-5*recoil+smooth(194,211,f)*(8 if s>0 else 15))
        if k<1:
            held,angle,twist,hand=hold(socket,chest@clav,s,f)
            motion=spin(held,motion,k)
            flex=blend(angle,flex,k);roll=blend(twist,roll,k)
            wrist=spin(hand,wrist,k)
            if s>0:
                shift=N*114*wave(release,16,21,21,32)-U*24*wave(release,16,18,18,24)-Y*40*wave(f,14,19,20,27)
            else:
                # Roll the raised forearm as its pads clear the glass.
                # Unwind before the elbow drops beside the cargo belt.
                supination=39*wave(f,11,15,16,24)
                wrist=wrist@ry(supination)
                roll+=supination
                shift=N*227*wave(f,11,20,26,32)-Y*38*wave(f,11,21,23,30)-U*97*wave(f,11,21,23,30)
                shift+=Y*24*wave(f,11,15,16,21)-U*40*wave(f,11,16,18,24)+N*18*wave(f,11,15,17,23)
            if np.linalg.norm(shift)>0:motion,flex,wrist=peel(chest@clav@m,motion,flex,wrist,shift)
        if k<1:
            # Let the forearm carry the roll. Limit wrist deviation as the
            # palm leaves the glass so the liner clears the rigid cuff.
            rotation=R.from_matrix(wrist).as_quat()
            twist=R.from_quat([0,rotation[1],0,rotation[3]]).as_matrix()
            swing=R.from_matrix(twist.T@wrist).as_rotvec()
            limit=blend(.56,.39,smooth(16,21,f)) if s>0 else blend(.49,.41,smooth(12,16,f))
            wrist=twist@R.from_rotvec(swing*min(1.,limit/max(1e-6,np.linalg.norm(swing)))).as_matrix()
        native=model.pose([flex,0,roll,0,0,0,0],arm)
        articulate(native,s,release,recoil,gait)
        for name,(offset,rot) in native.items():
            if name=='clavicle':continue
            local=motion if name=='upper' else wrist if name=='hand' else R.from_quat(rot).as_matrix()
            if name=='cup' and s>0:
                # Roll the guard out of the bracer cheek as the elbow braces.
                brace=1-smooth(18,34,f)
                local=local@ry(-55*brace)
                offset=offset+local@np.array([16,0,6])*brace
            place(prefix+name,m@local@m.T,m@offset)
    for fn in drivers:fn(world,tracks)
    return tracks,world
