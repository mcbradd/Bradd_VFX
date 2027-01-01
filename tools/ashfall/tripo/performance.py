"""Retarget the film blocking to the Tripo bind pose without changing the mesh."""
from inputs import HERE, np, Rotation, json
import subprocess
from installation import pane as window_pose, ease as quintic
from weights import STATIONS, ramp
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d

I=np.eye(3)
X,Y,Z=I
U=np.array([.31,0,-.951]);U/=np.linalg.norm(U)
N=np.array([.951,0,.31]);N/=np.linalg.norm(N)

def unit(v):
    return v/max(np.linalg.norm(v),1e-8)

def spin(a,b,t):
    return a@Rotation.from_rotvec(Rotation.from_matrix(a.T@b).as_rotvec()*t).as_matrix()

def turn(axis,d):
    return Rotation.from_rotvec(axis*np.deg2rad(d)).as_matrix()

def align(a,b):
    x,y=unit(a),unit(b)
    axis=np.cross(x,y)
    return Rotation.from_rotvec(unit(axis)*np.arctan2(np.linalg.norm(axis),x@y)).as_matrix()

def matrix(r,p,pivot):
    m=np.eye(4)
    m[:3,:3]=r
    m[:3,3]=p-r@pivot
    return m

def transform(m,p):
    return m[:3,:3]@p+m[:3,3]

def bend(a,b,pole,l,r):
    d=np.clip(np.linalg.norm(b-a),abs(l-r)+.1,l+r-.5)
    axis=unit(b-a)
    x=(d*d+l*l-r*r)/(2*d)
    return a+axis*x+unit(pole-axis*(axis@pole))*np.sqrt(max(0,l*l-x*x)),a+axis*d

def palm(j,k):
    up=unit(j[k('Hand')]-j[k('HandMiddle1')])
    index=j[k('HandIndex1')]-j[k('HandPinky1')]
    out=unit(np.cross(up,index))
    return np.stack([out,up,np.cross(out,up)],axis=1)

# Degrees of additional flexion and abduction during the hold.
BRACE={'Index':(7.2,0.22),'Middle':(7.6,0.6),'Ring':(8.4,-0.45),'Pinky':(8.5,-2.24)}
PRESS={'Index':(15.3,1.725),'Middle':(15.3,.575),'Ring':(15.3,-.575),'Pinky':(15.3,-1.725)}

# Additional MCP, PIP, DIP and fan angles fitted to the raised grip shoe.
# The thumb stays on the pane. The other four fingers hook over the land.
SHOE=((-32.406,16.067,9.638,-.661),(-31.187,17.239,10.968,-.583),
      (-27.807,19.452,12.039,-.413),(-31.834,19.8,13.278,-.589))
# Material points in the supplied low poly glove. Each has full distal weight.
PADS={'Left':(12753,12250,12210,12174),'Right':(8038,7167,7111,7047)}

def squeeze(pose,joints,chain,axis,vertex,degrees):
    """Roll the middle hinge under load while keeping the same pad planted.

    Changing PIP flexion fixes a new MCP-to-DIP vector. In the plane normal
    to the hinge axis it forms a triangle with the pad and knuckle. Solve
    the near branch, then close the last link on the original surface point.
    """
    if abs(degrees)<1.e-6:return
    def flat(v):return v-axis*(axis@v)
    def angle(a,b):return np.arctan2(axis@np.cross(a,b),a@b)
    def rotate(indices,about,r):
        pose[indices]=matrix(r,about,about)@pose[indices]
    m,p,d=[transform(pose[i],joints[i]) for i in chain[:3]]
    pad=transform(pose[chain[2]],vertex)
    rotate(chain[1:],p,turn(axis,degrees))
    first=flat(transform(pose[chain[2]],joints[chain[2]])-m)
    last=flat(pad-d)
    line=flat(pad-m)
    cosine=(line@line+first@first-last@last)/(2*np.linalg.norm(line)*np.linalg.norm(first))
    assert abs(cosine)<1.00001,('overextended glove',cosine)
    bend=np.copysign(np.arccos(np.clip(cosine,-1,1)),angle(flat(d-m),line))
    rotate(chain,m,Rotation.from_rotvec(axis*(angle(first,line)-bend)).as_matrix())
    tip=transform(pose[chain[2]],joints[chain[2]])
    now=transform(pose[chain[2]],vertex)
    rotate(chain[2:],tip,Rotation.from_rotvec(axis*angle(flat(now-tip),flat(pad-tip))).as_matrix())

# Lift continuously through the intermediate marks. Only the opening
# hold and latch are stationary. Match paneSeat in fittings.js.
lift_curve=CubicSpline([0,10,20,26],[[215,125,5.5],[132,82,3.4],[24,19,0.8],[0,0,0]],
                       bc_type='clamped')

def template_pose(frame):
    drop,depth,pitch=lift_curve(frame) if frame<26 else (0.,0.,0.)
    return turn(U,pitch),N*depth-Y*drop

def motion(suit,names,parents,joints,bones,weights,targets=None):
    # Filter the free control paths before IK. Never filter baked matrices:
    # a planted ankle or a fingertip on the moving pane must remain fixed.
    draft=targets is None
    if draft:targets={'root':[], 'L':[], 'R':[], 'look':[]}
    take=dict(np.load(HERE/'blocking.npz'))
    # Sample the same trajectory as WebGL, converting lab metres to
    # the suit's bind coordinates. The helmet lags behind the impact.
    flight=HERE.parents[2]/'studies/ashfall'
    query="""import {flightPoint,panePoint} from './flight-world.js'
import {strike} from './spall.js'
console.log(JSON.stringify([strike,panePoint,...Array.from({length:361},(_,i)=>flightPoint([0,0,0],i))]))"""
    strike,*positions=json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',query],cwd=flight))
    samples=np.array(positions)*[1000,-1000,-1000]
    breach,clast=samples[0],samples[1:]
    idx=names.index
    def loc(name):return joints[idx(name)]
    # Retain the original blocking after the withdrawal. Separate clocks
    # let the far hand leave the glass before the near hand lets go.
    timing=PchipInterpolator([0,16,33,36,43,47,51,56,64,68,72],
        [[0,0,0],[9,10,10],[13,14,11],[16,16,12],[23,23,19],[29,28,24],[35,34,28],[44,44,40],[62,62,62],[68,68,68],[72,72,72]])
    # Four alternating steps, with a short two-foot transfer each time.
    # Sample the original first and final contact frames exactly. The
    # intermediate footholds stay beneath the pelvis during the retreat.
    # Millimetre offsets in bind space for the airborne exposures only.
    # Fit ankle travel and two-link knee travel together against peak
    # acceleration and jerk, keeping the original pole targets.
    swing={
        37:[
            (-0.851, 0.212, 1.196),(-2.804, -0.879, 4.375),(-3.538, -2.282, 5.9),
            (-3.0, -3.671, 5.675),(-1.644, -4.89, 4.479),(0.111, -6.324, 3.034),
            (1.722, -7.84, 1.698),(2.89, -9.214, 0.23),(3.731, -10.076, -1.792),
            (4.457, -10.113, -4.205),(5.209, -8.216, -6.879),(5.619, -4.668, -9.026),
            (5.187, -0.691, -9.534),(3.418, 1.516, -6.946),(1.001, 1.222, -2.309),
        ],
        54:[
            (-0.967, 0.298, 1.969),(-3.635, 0.019, 6.902),(-5.638, -1.254, 9.654),
            (-6.039, -3.162, 9.373),(-5.221, -4.933, 7.109),(-3.738, -6.017, 3.938),
            (-1.864, -6.624, 0.529),(0.536, -7.027, -2.883),(3.127, -6.952, -6.162),
            (5.226, -6.242, -8.831),(6.431, -4.882, -10.229),(6.328, -3.23, -9.715),
            (4.502, -1.726, -6.762),(1.279, -0.324, -1.845),
        ],
        70:[
            (-1.636, 0.916, 2.951),(-5.175, 0.237, 10.922),(-7.293, -2.334, 17.472),
            (-6.189, -6.214, 19.484),(-2.72, -10.199, 18.059),(1.812, -13.145, 14.345),
            (6.097, -15.107, 9.062),(8.643, -15.606, 2.37),(9.286, -14.58, -5.182),
            (8.997, -12.411, -12.341),(8.539, -9.161, -17.779),(7.844, -4.932, -20.525),
            (6.28, -0.881, -19.281),(3.543, 0.999, -12.363),(0.865, 0.781, -3.577),
        ],
        87:[
            (1.34, -0.441, 1.081),(0.27, -2.761, 5.902),(-1.446, -6.518, 10.412),
            (-1.863, -10.37, 11.385),(-2.531, -12.631, 9.376),(-3.745, -12.789, 5.647),
            (-3.807, -11.722, 0.503),(-2.656, -9.43, -4.751),(-1.012, -6.534, -8.229),
            (0.505, -3.912, -8.573),(1.321, -1.923, -5.992),(0.59, -0.508, -1.824),
        ],
    }
    # Fit yaw and tread roll through each step. Two additional planted
    # samples at each end include lift-off and touchdown in the penalty.
    # Solve only for airborne poses so the sole cannot skate on contact.
    def boot_curve(length):
        t=ramp(np.arange(-2,length+3),0,length)
        keys=np.column_stack([t,4*t*(1-t)*(13-20*t)])
        d=np.diff(np.eye(len(t)),3,axis=0)
        free=slice(3,-3)
        for column,strength in enumerate((600.,42.)):
            penalty=strength*d.T@d
            keys[free,column]-=np.linalg.solve((np.eye(len(t))+penalty)[free,free],(penalty@keys[:,column])[free])
        return keys[2:-2]
    boot_curves={n:boot_curve(n) for n in (13,15,16)}
    def footfall(prefix,f):
        # Split the retreat between the strides so the rear knee
        # stays loaded while the other boot takes his weight.
        stop,via,lift,land=(86,[-352,149,807],37,53) if prefix=='L' else (100,[-455,149,302],54,69)
        depart=70 if prefix=='L' else 87
        def contact(k):
            m=take['foot'+prefix][k].astype(float)
            return m[:,3]+m[:,:3]@np.array([0,37.2,0]),m[:,:3]
        first,r0=contact(0)
        last,r1=contact(stop)
        if f<=lift:return first,r0
        if f>=stop:return last,r1
        a=ramp(f,lift,land)
        b=ramp(f,depart,stop)
        p=first*(1-a)+np.array(via)*(a-b)+last*b
        if lift<f<land:p+=swing[lift][f-lift-1]
        if depart<f<stop:p+=swing[depart][f-depart-1]
        # Give the final right toe four extra millimetres at mid-swing
        # to clear the deck as the pelvis settles.
        arc=4*(a*(1-a)+b*(1-b))
        lift_mm=51 if prefix=='L' else (45 if f<depart else 49)
        height=lift_mm*arc*(.87+.13*arc)
        if f<=land:
            a,roll=boot_curves[land-lift][f-lift]
        elif f>=depart:
            b,roll=boot_curves[stop-depart][f-depart]
        else:
            roll=0.
        return p+Y*height,spin(r0,r1,.32*a+.68*b)@turn(X,roll)
    # Move off the working boot and settle between the two new contacts.
    # Settle into each contact, rising gently as the trailing boot
    # clears. Millimetre offsets fitted to both knee flexion curves
    # together. Keep the held poses and every ankle target unchanged.
    transfer=CubicSpline([39,44,52,62,69,78,86,88,95,101],
                         [0,4,-9,3,-6,4,-10,-11,4,0],bc_type='clamped')
    retreat=PchipInterpolator([39,46,53,60,67,72,78,85,90,96,105],
        [[-685,1007,1065],[-680,976,1043],[-568,958,892],[-501,971,749],
         [-485,966,549],[-449,962,420],[-371,923,286],[-269,952,138],
         [-224,960,78],[-252,990,26],[-271,993,47]])
    # Ease the noisy source keys in rotation space. The nearest rotation
    # from the polar decomposition avoids Euler seams in the arm swing.
    for name,values in take.items():
        if name.startswith('foot'):continue
        filtered=gaussian_filter1d(values.astype(float),1.65,axis=0,mode='nearest')
        u,_,v=np.linalg.svd(filtered[:,:,:3])
        filtered[:,:,:3]=u@v
        if name in ('Lhand','Rhand','Lguard','Rguard','Lupper','Rupper'):
            q=gaussian_filter1d(filtered[:,:,:3],3.25,axis=0,mode='nearest')
            u,_,v=np.linalg.svd(q)
            filtered[:,:,:3]=u@v
        take[name]=filtered
    frames=[]
    for frame in range(361):
        out=np.tile(np.eye(4),(len(names),1,1))
        # The blocking already carries a broad weight transfer and arm
        # swing. Settle on the last pre-cue pose before distributing the
        # look. Release that constraint only after the glass gives way.
        quiet=ramp(frame,110,114)*(1-ramp(frame,181,197))
        def sample(name):
            if frame>=72 or name.startswith('foot'):
                return take[name][frame].astype(float)
            clock=timing(frame)[1 if name.startswith('L') else 2 if name.startswith('R') else 0]
            i=int(clock)
            a,b=take[name][i:i+2].astype(float)
            result=a+(b-a)*(clock-i)
            result[:,:3]=spin(a[:,:3],b[:,:3],clock-i)
            return result
        def pos(name):
            v=sample(name)[:,3]
            if not quiet or name.startswith('foot'):return v
            return v+(.93 if name=='hips' else .81)*quiet*(take[name][110,:,3]-v)
        # Finish squaring up to the feet on the closing step. The
        # pelvis holds through the flight. Let the shoulders unwind
        # earlier to carry the look back over the broken pane.
        square=ramp(frame,82,109)
        belt=turn(Y,12*square*(1-ramp(frame,181,219)))
        # Lead the retreat with the visor. Let the shoulders follow as
        # the arms come free, then let the planted stance catch up.
        unwind=25*ramp(frame,44,69)*(1-ramp(frame,82,105))
        torso=turn(Y,unwind+21*square*(1-ramp(frame,151,178)))
        # Unwind into the catch more slowly. Keep the pelvis track as
        # the shoulders follow the fragment, then straighten to inspect.
        torso=turn(Y,9*ramp(frame,180,205)*(1-ramp(frame,216,248)))@torso
        catchBend=7*ramp(frame,170,185)*(1-ramp(frame,185,206))
        leanIn=13*ramp(frame,185,210)*(1-ramp(frame,222,257))
        scan=turn(Y,17*square*(1-ramp(frame,130,157)))
        def rot(name):
            basis=belt if name=='hips' else scan if name=='head' else torso
            return basis@local_rotation(name)
        def local_rotation(name):
            r=sample(name)[:,:3]
            if not quiet or name.startswith('foot') or name=='head':return r
            return spin(r,take[name][110,:,:3].astype(float),quiet*(.93 if name in
                        ('hips','waist','chest','thighL','thighR','shinL','shinR') else .81))
        def put(name,r,p):out[idx(name)]=matrix(r,p,loc(name))
        def move(name):return out[idx(name)]
        def point(parent,name):return transform(move(parent),loc(name))
        def wave(a,b,c,d):return ramp(frame,a,b)*(1-ramp(frame,c,d))
        # Keep the planted boot timing. Let the shoulders travel forward
        # into the seal, then lag slightly as he recoils from the strike.
        hold=1-ramp(frame,36,53)
        pressure=wave(12,26,30,45)
        panel,offset=template_pose(frame)
        carry=1-ramp(frame,0,23)
        gasp=wave(177,184,187,198)
        breath=(3+3*wave(197,218,310,342))*np.sin(.153*frame)
        # Keep the helmet clear of the lintel while he leans in. On
        # recovery he transfers his weight over the outside boot.
        brace=1-ramp(frame,36,61)
        lean=wave(189,221,242,279)+.87*ramp(frame,294,319)
        root=pos('hips')+[14*brace+31*lean,13-11*brace+8*lean,0]+carry*(60*N-145*Y)
        if 39<frame<105:
            root+=(retreat(frame)-root)*wave(39,46,95,105)
        root+=carry*(64*U-43*Y)
        # Anticipate each transfer before the loaded boot leaves the
        # ground. Carry the pelvis toward the supporting side of the suit.
        root+=np.array([-32, -12, -65])*wave(24,39,44,55)
        root+=np.array([54, -5, 14])*wave(47,58,62,72)
        root+=np.array([-54,-6,30])*wave(63,74,79,88)
        root+=np.array([62,-10,-12])*wave(79,89,93,105)
        # Soften the supporting knee before the final push. Carry
        # the pelvis through the transfer instead of reaching full
        # extension and compressing in the first airborne exposure.
        root-=Y*13*wave(79,86,88,96)
        # Recover over the arches instead of sitting behind the heels.
        root+=ramp(frame,185,207)*np.array([-.52*(root[0]+230),0,-.84*root[2]])
        if draft:targets['root'].append(root.copy())
        else:root=targets['root'][frame].copy()
        if not draft and 39<frame<101:
            root[1]+=transfer(frame)
        # The sound reaches the helmet first. Load the knees three
        # frames later, solving both legs back to the same tread marks.
        if not draft and 113<frame<132:
            root-=Y*10.5*quintic(frame,113,120)*(1-quintic(frame,120,132))
        # Both links must reach their contact without pulling a sole
        # off the ground. Lower the pelvis smoothly at full extension.
        for side in ('Left','Right'):
            ankle,_=footfall(side[0],frame)
            socket=rot('hips')@(loc(side+'UpLeg')-loc('Hips'))
            thigh=loc(side+'Leg')-loc(side+'UpLeg')
            shin=loc(side+'Foot')-loc(side+'Leg')
            reach=np.linalg.norm(thigh)+np.linalg.norm(shin)-6
            gap=ankle-root-socket
            ceiling=ankle[1]-socket[1]+np.sqrt(reach**2-gap[0]**2-gap[2]**2)
            excess=root[1]-ceiling
            if excess>-26:root[1]-=excess if excess>=26 else (excess+26)**2/104
        put('Hips',rot('hips'),root)
        # The eruption's first attack is in exposure 111. A fast tuck
        # precedes the turn. Solve the knees from the held pelvis to the original boot contacts.
        tuck=wave(110,113.27,113.27,120)
        recoil=wave(110.25,115,115,122)
        follow=wave(114,128,158,175)
        settle=wave(118,133,156,176)
        load=wave(114,132,163,178)
        hip=rot('hips')
        # Look back along the jamb, pause, then let the shoulders sink.
        # Unwind through the waist while the pelvis stays over the boots.
        jamb=wave(197,222,270,304)
        slump=ramp(frame,304,337)
        # Stay turned toward the broken seal. Roll forward through
        # the chest as the head sinks between the raised shoulders.
        resignation=ramp(frame,273,306)
        turnBack=11*jamb+8*slump+13*resignation
        spineBank=wave(116,136,159,174)
        crown=wave(150,165,167,179)
        put('Spine',turn(Z,.43*leanIn)@spin(hip,rot('waist'),.55)@turn(Y,3.8*settle-.3*turnBack)@turn(Z,1.5*spineBank),point('Hips','Spine'))
        put('Spine1',turn(Z,.75*leanIn)@rot('waist')@turn(Y,10.5*settle-.65*turnBack)@turn(Z,7*spineBank)@turn(X,-4*crown),point('Spine','Spine1'))
        # Lead with the near shoulder and lean into the pane, then
        # release the bank as the load transfers to the latch.
        chest=turn(Y,-9*(1-ramp(frame,14,33)))@rot('chest')@turn(X,-2.2*gasp+.14*breath)
        chest=turn(U,-2.6*pressure+3*carry-4.6*wave(1,13,17,28))@chest@turn(Y,24.8*follow)@turn(X,2.1*recoil-6.1*load-7.2*wave(155,166,169,177))@turn(Z,-2.1*load)
        # Let the raised shoulder carry part of the overhead arc.
        # Bank about chest forward. The waist follows one frame later.
        sky=wave(116,136,162,174)
        chest=turn(Y,-turnBack)@chest@turn(Z,15*sky)@turn(X,4*slump-10*crown)
        chest=turn(Z,leanIn)@chest@turn(X,catchBend)
        reach=11*hold-19*pressure+14*carry-14*(1-ramp(frame,14,32))
        put('Spine2',chest,point('Spine1','Spine2')+Y*(breath+5*gasp-5*recoil)+N*reach+X*12*lean)
        # The helmet and the rigid pack lie on opposite ends of the hose.
        # Let the chest absorb the largest share of the turn.
        # Return to the torn seal after the cuff check.
        back=wave(224,241,257,278)
        # Head leads the shoulders into the final resigned hold.
        nod=wave(289,302,305,322)
        intent=turn(Y,-4*jamb-5*slump-12*resignation)@rot('head')@turn(Y,11*back)
        intent=intent@turn(X,-3*gasp-12*back+4*nod-1.5*slump)
        # Raise the visor to inspect the upper seal, then ease back into
        # the turn. Neck and breathing hose follow this same head target.
        inspect=12*(1-ramp(frame,29,51))+5*wave(3,14,25,40)+16*wave(35,59,66,104)
        intent=intent@turn(X,-inspect)
        head=spin(chest,intent,.90)
        # Look up from the sealing rail and turn in one continuous arc.
        # Keep the opening press and the sound cue outside this interval.
        if 37<frame<110:
            lead=ramp(frame,40,69)
            away=ramp(frame,68,104)
            target=turn(Y,-82+65*lead+9*away+18*ramp(frame,97,111))@turn(X,8-6*ramp(frame,41,65)-22*away)
            head=spin(head,target,wave(37,53,104,110))
        # The vent lies almost aft of the suit. Turn over the left
        # shoulder within the collar, with the eyes taking the remainder.
        # Lead the zenith crossing, where atan2 of the azimuth alone
        # would cause a near half-turn in two frames.
        acquire=wave(113,127,182,193)
        head=head@turn(X,13.8*tuck)@turn(Z,-4.1*tuck)
        if acquire:
            target=min(181,frame+.45*wave(160,170,174,180))
            i=int(target)
            rock=clast[i]+(target-i)*(clast[i+1]-clast[i])
            pivot=point('Spine2','Neck')
            def gaze(eye):
                x,y,z=chest.T@(rock-eye)
                az=np.degrees(np.arctan2(x,z))
                elev=np.degrees(np.arctan2(y,np.hypot(x,z)))
                # Transfer the turn into chin lift well before the
                # object crosses the crown. Unwind onto the impact.
                sweep=ramp(frame,157.8,176.7)
                # Bridge the singularity toward the known window side.
                # Reacquire its actual azimuth once the rock clears the crown.
                catch=ramp(frame,170,177)
                exitYaw=-23+catch*(np.clip(az,-32,32)+23)
                # Unwind progressively as elevation takes over. For a
                # constrained yaw the closest line of sight is the
                # projection of the target into the yawed sagittal plane.
                limit=83.25-4.5*ramp(frame,145,160)
                yaw=(1-sweep)*limit+sweep*exitYaw
                pitch=61*np.tanh(elev/59)+2.6*load+7.6*wave(149,166,171,179)+4.9*wave(152,164,166,178)
                along=x*np.sin(np.radians(yaw))+z*np.cos(np.radians(yaw))
                projected=np.degrees(np.arctan2(y,along))
                pitch+=wave(117,132,155,165)*.9*(min(projected,47+15*ramp(frame,126,159))-pitch)
                bank=-16*sky+1.5*load-3*wave(157,166,167,178)
                return chest@turn(Y,yaw)@turn(X,-pitch)@turn(Z,bank)
            looking=gaze(pivot+chest@(Y*150))
            for _ in range(2):
                hinge=spin(chest,looking,.38)
                eye=pivot+hinge@(loc('Head')-loc('Neck')-6*Y)+looking@np.array([0,37,14])
                looking=gaze(eye)
            head=spin(head,looking,acquire)
        # Hold on the hole as the glass goes. The near arm is still being
        # solved here. Its moving inspection target is fitted after the IK.
        head=spin(head,turn(Y,-42)@turn(X,11),wave(182,189,218,240))
        stare=wave(222,243,282,306)
        if stare:
            pivot=point('Spine2','Neck')
            focus=head
            for _ in range(3):
                hinge=spin(chest,focus,.55)
                eye=pivot+hinge@(loc('Head')-loc('Neck')-6*Y)+focus@np.array([0,37,14])
                focus=align(focus@Z,breach-eye)@focus
            head=spin(head,focus,stare)
        # Limit the cervical arc in chest space. Keep the rapid acoustic
        # startle and the pursuit while damping the recovery from impact.
        angles=Rotation.from_matrix(chest.T@head).as_euler('YXZ',degrees=True)
        if draft:targets['look'].append(angles)
        else:
            yaw,pitch,roll=targets['look'][frame]
            head=chest@Rotation.from_euler('YXZ',[yaw,pitch,roll],degrees=True).as_matrix()
            if 111<frame<127:
                # Shield the neck on the first report. Keep the fitted
                # visor direction as the spine curls underneath it.
                brace=quintic(frame,111,119)*(1-quintic(frame,119,127))
                pivot=transform(move('Spine2'),loc('Spine2'))
                chest=chest@turn(X,6*brace)@turn(Z,-2.8*brace)
                put('Spine2',chest,pivot)
        # Stay on the breach through the sigh. One small refusal, a
        # catch on the consonant and then the shoulders give way.
        refusal=7*wave(283,293,294,303)-5.5*wave(294,304,305,315)
        head=head@turn(Y,refusal)@turn(X,4.8*wave(303,310,311,322))@turn(Z,-.47*refusal)
        neck=spin(chest,head,.55-.17*acquire)
        put('Neck',neck,point('Spine2','Neck'))
        # Uncompress the collar while the visor follows the upper seal.
        collar=-6.-13*carry+9*pressure
        put('Head',head,point('Neck','Head')+neck@np.array([0.,collar,-7*hold]))
        out[idx('HeadTop_End')]=move('Head')
        # A bending centreline through the existing ribbed tube. Each
        # station has its own rigid transform. Match both end tangents.
        ha,pa=move('Head'),move('Spine2')
        path=[]
        for k,p in enumerate(STATIONS):
            u=k/8
            blend=ramp(u,.015,.985)
            path.append(transform(ha,p)*(1-blend)+transform(pa,p)*blend)
        for k in range(1,8):
            r=spin(head,chest,k/8)
            aim=align(r@(STATIONS[k+1]-STATIONS[k-1]),path[k+1]-path[k-1])
            put('Breather_%02d'%k,aim@r,path[k])
        for side,prefix,s in [('Left','L',1),('Right','R',-1)]:
            def k(suffix):return idx(side+suffix)
            def p(suffix):return joints[k(suffix)]
            def place(suffix,r,v):put(side+suffix,r,v)
            # Pin the soles in the lab floor frame and solve the knee from
            # the supplied thigh and shin lengths.
            a=point('Hips',side+'UpLeg')
            b,sole=footfall(prefix,frame)
            u=p('Leg')-p('UpLeg');v=p('Foot')-p('Leg')
            foot=sole@turn(Y,-s*8)
            # The boots turn independently during the retreat. Derive
            # each flexion plane from that boot's actual toe line. Let
            # the femur rotate in its socket rather than taking the knee
            # medially with the belt as he looks past his shoulder.
            toe=foot@(p('ToeBase')-p('Foot'))
            forward=unit(toe-Y*(toe@Y))
            outward=np.cross(Y,forward)*s
            heading=unit(.86*forward+.14*(hip@Z)+.11*outward)
            knee,ankle=bend(a,b,heading,np.linalg.norm(u),np.linalg.norm(v))
            # Transport the same hinge axis through both segments so
            # the knee plate and shin don't counter-rotate on a bent leg.
            hinge=unit(np.cross(heading,ankle-a))
            def segment(rest,posed):
                axis=unit(posed)
                r=align(rest,posed)
                x=unit(r@X-axis*(axis@(r@X)))
                return align(x,hinge)@r
            thigh=segment(u,knee-a)
            shin=segment(v,ankle-knee)
            place('UpLeg',thigh,a)
            place('Leg',shin,knee)
            place('KneeGuard',spin(thigh,shin,.56),knee)
            place('Foot',foot,ankle)
            for key in ['ToeBase','Toe_End']:out[k(key)]=out[k('Foot')]
            # The two hands release separately. Shoulder movement follows
            # the reach rather than lengthening the forearm to reach glass.
            clav=rot(prefix+'clavicle')@turn(Z,s*(5.8-.9*s)*recoil)@turn(Y,8*follow)
            clav=turn(Y,-13*resignation)@clav@turn(Z,s*12*slump)
            a=point('Spine2',side+'Shoulder')
            place('Shoulder',clav,a)
            base=transform(out[k('Shoulder')],p('Arm'))
            off=16 if s>0 else 11
            age=timing(frame)[1 if s>0 else 2] if frame<72 else frame
            seat=1-ramp(age,off,33)
            base+=seat*(np.array([0,9 if s>0 else 0,0])-N*(19 if s>0 else 8))
            u=p('ForeArm')-p('Arm');v=p('Hand')-p('ForeArm')
            pole=torso@(pos(prefix+'fore')-pos(prefix+'upper'))
            fore=torso@(pos(prefix+'hand')-pos(prefix+'fore'))
            wrist=base+unit(pole)*np.linalg.norm(u)+unit(fore)*np.linalg.norm(v)
            # First pass supplies unconstrained targets for the arm swing.
            if draft:targets[prefix].append(np.r_[wrist,pole])
            else:wrist,pole=np.split(targets[prefix][frame],2)
            release=36 if s>0 else 33
            free=ramp(frame,release,release+19)
            # Wrist coordinates in the pane frame. The left pads load the
            # proud rail, the right glove presses the recessed view light.
            ux,uy,depth=(-231.67,-152.07,141.7) if s>0 else (-48,6,66.72)
            pivot=np.array([-1280.,1597.,940.])
            palmTarget=pivot+offset+panel@(ux*U+uy*Y+depth*N)
            lift=ramp(frame,release,release+(7 if s>0 else 9))
            # The rail carries the pane while the upper glove lifts,
            # turns and lands again. Keep the arc in the moving pane basis.
            roll=air=0.
            if s<0 and frame<16:
                t=frame/16
                roll=1-t**3*(10-15*t+6*t*t)
                # A symmetric cubic lift joins both holds at zero normal
                # speed and acceleration. Match zero speed at the apex.
                phase=min(frame,16-frame)
                split=8*(1-1/np.sqrt(2))
                air=(phase**3-2*max(0,phase-split)**3)/(512-2*(8-split)**3)
                palmTarget+=panel@(roll*(-27*U-34*Y)+air*(71*N+9*U))
            palmTarget+=N*lift*(86 if s>0 else 107)-Y*lift*34
            wrist=(1-free)*palmTarget+free*wrist
            if s<0:
                # Release the high glove into a downward arc while
                # the other hand still supports the cartridge.
                wrist+=wave(34,45,46,59)*(-35*U+53*N-83*Y)
            if s<0:pole+=(N*230-Y*185)*(1-ramp(frame,23,38))
            # Follow the reaching shoulder a little before the elbow hits
            # extension. Transport the elbow pole without crossing the wrist.
            l,r=np.linalg.norm(u),np.linalg.norm(v)
            excess=np.linalg.norm(wrist-base)-(l+r-7)
            if excess>-18:
                base+=unit(wrist-base)*min(65,excess if excess>18 else (excess+18)**2/72)
            elbow,wrist=bend(base,wrist,pole+chest@(s*X*23-Y*(21+44*seat)),l,r)
            if s<0:
                # Keep the elbow under the hand as it rolls off the glass.
                bendAxis=unit(wrist-base)
                elbow=base+turn(bendAxis,38*wave(34,47,49,62))@(elbow-base)
            # Open the rail elbow around the fixed shoulder-to-wrist axis.
            else:
                # Roll the elbow back as the latch seats. The wrist stays
                # aligned with the lower glove while the fingertips hold.
                poleAngle=8*(1-ramp(frame,33,48))+8*wave(-12,17,24,36)-13*wave(18,33,35,43)
                elbow=base+turn(unit(wrist-base),poleAngle)@(elbow-base)
            upper=rot(prefix+'upper')@align(u,-Y)
            upper=align(upper@u,elbow-base)@upper
            low=rot(prefix+'guard')@align(v,-Y)
            low=align(low@v,wrist-elbow)@low
            place('Arm',upper,base)
            place('ForeArm',low,elbow)
            place('ElbowSleeve',spin(upper,low,.49),elbow)
            hand=rot(prefix+'hand')@palm(joints,k).T
            # Orthonormalize the fitted pressure pose before interpolating.
            gripBasis=([[.573517,.772189,.273499],[-.337081,-.081840,.937912],[.746629,-.630100,.213354]]
                if s>0 else [[-.896617,.422104,.133814],[-.437369,-.891416,-.118687],[.069186,-.164943,.983874]])
            # Brace the rail with the lower cuff and turn the high
            # glove upright against the glass. Both follow panel pitch.
            held=panel@turn(N,23 if s>0 else -17+28*roll)@Rotation.from_matrix(gripBasis).as_matrix()
            # Ease the wrist into the free swing independently of the elbow.
            if s<0 and frame<60:
                # Aim for the relaxed orientation before the elbow unwinds.
                # A moving blend endpoint here caused a single-frame flick.
                sampled=take['Rhand'][55,:,:3]@palm(joints,k).T
                hand=spin(sampled,hand,ramp(frame,50,60))
            hand=spin(held,hand,ramp(frame,release+(0 if s>0 else 3),release+24))
            # After separation the metacarpals follow the trailing elbow.
            # Preserve the twist of the reference by using the shortest swing.
            trail=wave(release+3,release+12,release+19,release+32)
            if trail:
                axis=hand@(p('HandMiddle1')-p('Hand'))
                hand=spin(I,align(axis,wrist-elbow),(.46 if s>0 else .65)*trail)@hand
            place('Hand',hand,wrist)
            for finger,(digit,rest) in enumerate(zip(['Index','Middle','Ring','Pinky','Thumb'],[4.,7.,10.,15.,5.])):
                grip=ramp(age,off,off+13)*(1-ramp(age,off+20,off+44))+.8*wave(198,226,262,310)
                # Fingers release in sequence after the pressure hold.
                # The little finger curls first and the index trails.
                delay=(4,3,1,0,2)[finger]
                load=1-ramp(frame,release+delay,release+13+delay)
                straighten=load
                # The little finger comes off first, the index last.
                # Keep an open interval before the glove springs back into
                # its partly closed rest pose. The thumb folds across later.
                peel=wave(release,release+5+.75*delay,release+6+delay,release+13+delay)
                recover=wave(release+4+delay,release+13+delay,release+18+delay,release+33+delay)
                gather=wave(53+delay,69+delay,103,120)
                curl=(12,19,27,33,11)[finger]*recover+(9,15,20,24,9)[finger]*gather
                curl-=(3,6,11,16,6)[finger]*peel
                for level in range(1,5):
                    name=side+'Hand'+digit+str(level)
                    parent=parents[idx(name)]
                    r=out[parent,:3,:3]
                    if level<4:
                        if digit=='Thumb':
                            angle=(3,7,5)[level-1]*grip-(3,2,1)[level-1]*straighten
                        else:
                            angle=(.45,.55,.28)[level-1]*(rest+11*grip-12*gasp)*(1-straighten)
                            angle-=(4,14,10)[level-1]*straighten
                            if s>0:angle+=(-9,7,-8,-7)[finger]*(.48,.4,.12)[level-1]*ramp(frame,305,329)
                        r=turn(hand@Z,-s*angle)@r
                        # Cup the middle joints and draw the thumb inward.
                        # The finger spread comes from the knuckles alone.
                        if digit=='Thumb':
                            cup,opposition=(17,11) if s>0 else (24,27)
                            fold=opposition*(.48,.31,.12)[level-1]*load
                            tilt=cup*(.72,.25,.08)[level-1]*load
                            r=turn(hand@X,tilt)@turn(hand@Z,-fold)@r
                            if level==1 and s>0:
                                # Oppose the thumb to clear the inner lip on release.
                                r=turn(hand@Z,-22*wave(36,42,43,54))@r
                        else:
                            heldCurl,fan=(BRACE if s>0 else PRESS)[digit]
                            r=turn(hand@Z,-s*heldCurl*(.45,.58,.37)[level-1]*load)@r
                            if level==1:
                                spread=(-11,1,0,3) if s>0 else (0,0,0,3)
                                r=turn(hand@X,fan*load+spread[finger]*ramp(frame,294,314))@r
                        # Flex at the MCP/PIP joints, spread at the MCP only.
                        curlFit=((5.4763,.2574,-6.089,7.1347,9.616) if s>0 else
                                 (5.627,-1.033,-5.005,1.147,5.45))[finger]
                        r=turn(hand@Z,-s*curlFit*(.65,.3,.05)[level-1]*load)@r
                        if level==1:
                            fanFit=(-5,-.75,2.25,5,0) if s>0 else (-8,-2,3,10,-8)
                            r=turn(hand@X,fanFit[finger]*load)@r
                        # Relax the distal pads in flight, most at the little finger.
                        if air:
                            curlAir=(6,10,14,20,7)[finger]*air
                            r=turn(hand@Z,curlAir*(.3,.55,.15)[level-1])@r
                        if s>0 and finger<4:
                            seat=1-ramp(frame,release+1,release+12+delay)
                            fit=SHOE[finger]
                            r=turn(hand@Z,-fit[level-1]*seat)@r
                            if level==1:r=turn(hand@X,fit[3]*seat)@r
                        r=turn(hand@Z,-s*curl*(.34,.48,.18)[level-1])@r
                    put(name,r,transform(out[parent],loc(name)))
                if finger<4:
                    chain=[k('Hand'+digit+str(j)) for j in range(1,5)]
                    # Fan at the knuckles, carrying each shell and its
                    # liner together. Compensate the reach on the rail.
                    relax=ramp(frame,release,release+11)*(1-ramp(frame,283,309))
                    fan=(-9,-1,4,10)[finger]*relax
                    bendFinger=0.
                    if s>0:
                        contact=1-ramp(frame,release,release+11)
                        fan+=(-6,-3,1,9)[finger]*contact
                        bendFinger=(2.9075,1.0888,-.2993,-1.9611)[finger]*contact
                    if fan or bendFinger:
                        at=transform(out[chain[0]],joints[chain[0]])
                        change=hand@turn(Z,-bendFinger)@turn(X,fan)@hand.T
                        out[chain]=matrix(change,at,at)@out[chain]
                    # The little finger takes the weight first. Transfer
                    # pressure to the other hand as its heel comes down.
                    if s>0:
                        force=wave(1+delay,10+delay,14+delay,23+delay)
                        force+=.78*wave(20+delay,27+delay,30,36)
                        flex=-(10+finger*1.6)*force
                    else:
                        flex=-(8+finger)*wave(16,23+.5*delay,26+.5*delay,33)
                    if flex:
                        squeeze(out,joints,chain,-s*(hand@Z),suit.points[PADS[side][finger]],flex)
        frames.append(out)
    if draft:
        for key,sigma in [('root',2.75),('L',3.2),('R',3.2),('look',1.65)]:
            raw=np.array(targets[key])
            if key=='look':
                raw=np.degrees(np.unwrap(np.radians(raw),axis=0))
                raw=np.clip(raw,[-83.25,-64.5,-17],[83,46,17])
            smooth=gaussian_filter1d(raw,sigma,axis=0,mode='nearest')
            if key=='look':
                # Use the unsmoothed cue and end of pursuit as fit targets.
                t=np.arange(len(raw))
                sharp=ramp(t,105,110)*(1-ramp(t,114,119))+ramp(t,166,175)*(1-ramp(t,181,187))
                smooth+=(raw-smooth)*sharp[:,None]
                # Dampen the snap at the bottom of the chin tuck. Fit
                # chest-relative angles at 111–119 only, penalizing their
                # third differences. Three fixed samples on each side
                # preserve the sound onset and the pursuit. Give the
                # second exposure extra weight to keep a sharp flinch.
                cue=smooth[108:123]
                D=np.diff(np.eye(len(cue)),n=3,axis=0)
                penalty=7.5*D.T@D
                fidelity=np.eye(len(cue))
                fidelity[4,4]=8
                free=slice(3,-3)
                cue[free]-=np.linalg.solve((fidelity+penalty)[free,free],(penalty@cue)[free])
                # Chest-space YXZ offsets (degrees), keyed at 24 Hz. Ease
                # into the chin tuck and let the shoulders crest one beat
                # later. Minimize the peak head and neck angular jerk while
                # retaining the first two turns on the sound at 111–112.
                smooth[111:119]+=[
                    [-.168,-.419, .409],[ .748,-.268, .888],
                    [1.684, .680, .964],[1.666,1.671, .482],
                    [ .668,1.934,-.021],[-.478,1.328,-.241],
                    [-.376, .289,-.126],[ .031,-.051, .008]]
                # Ease the yaw through the crown while the rock crosses
                # above the helmet, before fitting the impact transition.
                keys=[153, 157, 160, 163, 166, 169, 172, 175, 178, 179]
                adjust=CubicSpline(keys,[
                    [0, 0, 0],
                    [0.749, -0.419, -0.478],
                    [0.751, -0.618, -0.608],
                    [2.501, 0.26, -1.155],
                    [3.117, -0.378, -1.906],
                    [-0.119, -1.203, 1.14],
                    [-2.21, -1.069, 3.084],
                    [1.036, -0.889, 1.757],
                    [0.036, -0.358, 0.131],
                    [0, 0, 0]],bc_type='clamped')
                smooth[154:179]+=adjust(np.arange(154,179))
                # Let the visor carry through impact and settle. The rock
                # stops in one exposure, the neck cannot brake that fast.
                smooth[182:189,1]+=[4.1,6.1,6.5,5.6,3.9,2.,.6]
                # Spread the braking and recovery across adjacent poses.
                recovery=smooth[179:243]
                D=np.diff(np.eye(len(recovery)),3,axis=0)
                penalty=32.*D.T@D
                recovery[free]-=np.linalg.solve((np.eye(len(recovery))+penalty)[free,free],(penalty@recovery)[free])
                # Feather the catch across impact instead of pinning the
                # incoming and outgoing slopes to different timing curves.
                # Lead with yaw on approach, then begin dropping the chin.
                smooth[153:168,0]+=1.15*np.cos(np.arange(-7,8)*np.pi/16)**2
                smooth[165:180,1]+=1.12*np.cos(np.arange(-7,8)*np.pi/16)**2
                span=smooth[167:215]
                D=np.diff(np.eye(len(span)),3,axis=0)
                penalty=36.*D.T@D
                fidelity=np.eye(len(span))
                fidelity[181-167,181-167]=14
                span[free]-=np.linalg.solve((fidelity+penalty)[free,free],(penalty@span)[free])
            targets[key]=smooth
        return motion(suit,names,parents,joints,bones,weights,targets)
    # Carry the glove through release as one articulated unit. Smooth
    # its world orientation about the moving wrist, retaining every local
    # finger rotation. Leave the planted pads and the impact untouched.
    result=np.asarray(frames)
    for side,release in [('Left',36),('Right',33)]:
        glove=[i for i,n in enumerate(names) if n.startswith(side+'Hand')]
        wrist=idx(side+'Hand')
        # The arm pole unwinds rapidly as the glove leaves the pane.
        # Ease the free swing in rotation space, then forward-solve the
        # links from the shoulder. Never average translations or contacts.
        arm,fore,sleeve=[idx(side+n) for n in ('Arm','ForeArm','ElbowSleeve')]
        links=result[:,[arm,fore],:3,:3]
        left,_,right=np.linalg.svd(gaussian_filter1d(links,3.25,axis=0,mode='nearest'))
        for f,pair in enumerate(left@right):
            weight=ramp(f,release+3,release+10)*(1-ramp(f,93,106))
            if not weight:continue
            upper,lower=[spin(a,b,weight) for a,b in zip(links[f],pair)]
            pose=result[f]
            shoulder=transform(pose[arm],joints[arm])
            elbow=shoulder+upper@(joints[fore]-joints[arm])
            target=elbow+lower@(joints[wrist]-joints[fore])
            pose[arm]=matrix(upper,shoulder,joints[arm])
            pose[fore]=matrix(lower,elbow,joints[fore])
            pose[sleeve]=matrix(spin(upper,lower,.49),elbow,joints[sleeve])
            pose[glove,:3,3]+=target-transform(pose[wrist],joints[wrist])
        # Flinch with open elbows, then let the gloves fall on separate
        # beats. The far wrist clears the belt first. Resolve gravity in
        # world space so the gloves keep hanging as the torso folds.
        sign=1 if side=='Left' else -1
        lag=4 if sign>0 else 0
        # Let the weight of the gauntlets trail the shoulders as the
        # suit sags. Integrate the secondary motion offline at 96 Hz.
        sockets=np.array([transform(pose[arm],joints[arm]) for pose in result])
        path=gaussian_filter1d(sockets,2.2,axis=0,mode='nearest')
        accel=np.gradient(np.gradient(path,axis=0),axis=0)*.001*24**2
        swing=np.zeros(3)
        velocity=np.zeros(3)
        for f in range(183,len(result)):
            pose=result[f]
            chest=pose[idx('Spine2'),:3,:3]
            t=f-lag
            raise_arm=ramp(t,182,196)
            drop=ramp(t,232,276)
            hang=ramp(t,254,282)
            fold=ramp(t,309,332)
            sway=np.sin((t-240)*.17)*np.exp(-max(t-240,0)/22)*drop
            settle_arm=drop*(1-fold)
            outward=chest@X*sign
            forward=unit(np.cross(chest@X,Y))
            up=unit(-Y+outward*(.42+.07*drop-.07*fold-.015*settle_arm)+forward*(.43-.41*drop-.03*fold+.05*sway+.09*settle_arm))
            low=unit(-Y*(.21+1.05*drop)+forward*(1-.67*drop+.14*sway+.22*settle_arm)+outward*(.09+.09*drop-.07*fold+.05*settle_arm))
            shoulder=transform(pose[arm],joints[arm])
            upper,lower=links[f]
            upper=spin(I,align(upper@(joints[fore]-joints[arm]),up),.92*raise_arm)@upper
            follow=spin(I,align(lower@(joints[wrist]-joints[fore]),low),raise_arm*(.83+.12*hang))
            if f>226:
                front=unit(np.cross(chest@X,Y))
                fold=ramp(f,303,334)
                relax=ramp(f,249,280)
                drive=accel[f]*ramp(f,226,245)
                drive-=Y*(drive@Y)
                for _ in range(4):
                    velocity+=(-drive-4.8*velocity-32*swing)/96
                    swing+=velocity/96
                ease=(1.1+1.8*ramp(f,276,302)-1.7*fold if sign>0 else 4.0-.6*fold)*relax
                sweep=turn(front,-sign*ease)
                axis=np.cross(-Y,swing)
                tip=Rotation.from_rotvec(axis*(1.45+.95*fold)).as_matrix()
                upper=tip@sweep@upper
                tuck=(.4+3.6*ramp(f,277,300) if sign>0 else 2.6)+.8*fold
                drift=Rotation.from_rotvec(axis*(2.1+1.2*fold)).as_matrix()@turn(front,-sign*relax*tuck)
                open_arm=turn(unit(np.cross(follow@lower@(joints[wrist]-joints[fore]),-Y)),2*fold)
                follow=drift@open_arm@follow
            lower=follow@lower
            elbow=shoulder+upper@(joints[fore]-joints[arm])
            target=elbow+lower@(joints[wrist]-joints[fore])
            pose[arm]=matrix(upper,shoulder,joints[arm])
            pose[fore]=matrix(lower,elbow,joints[fore])
            pose[sleeve]=matrix(spin(upper,lower,.49),elbow,joints[sleeve])
            pose[glove]=matrix(follow,target,transform(pose[wrist],joints[wrist]))@pose[glove]
        raw=result[:,wrist,:3,:3]
        u,_,v=np.linalg.svd(gaussian_filter1d(raw,4.0,axis=0,mode='nearest'))
        for f,r in enumerate(u@v):
            strength=ramp(f,release+3,release+8)*(1-ramp(f,66,84))
            if strength==0:continue
            at=transform(result[f,wrist],loc(side+'Hand'))
            if side=='Right':
                # The high hand uncurls over the full withdrawal.
                arc=spin(raw[release],raw[64],ramp(f,release,64))
                r=spin(r,arc,.4*(1-ramp(f,54,64)))
            correction=spin(I,r@raw[f].T,strength)
            result[f,glove]=matrix(correction,at,at)@result[f,glove]
        if side=='Right':
            # After separation, ease only the axial roll of the high
            # glove. Rotating around the forearm through the wrist keeps
            # its bend angle and every local finger pose unchanged.
            u,_,v=np.linalg.svd(gaussian_filter1d(raw,4.5,axis=0,mode='nearest'))
            for f in range(40,65):
                pose=result[f]
                at=transform(pose[wrist],joints[wrist])
                axis=unit(at-transform(pose[fore],joints[fore]))
                delta=Rotation.from_matrix(u[f]@v[f]@raw[f].T).as_rotvec()
                weight=ramp(f,39,46)*(1-ramp(f,54,65))
                roll=Rotation.from_rotvec(axis*(axis@delta)*weight).as_matrix()
                pose[glove]=matrix(roll,at,at)@pose[glove]
        # Let the glass hand fall ahead of the bracing hand. Retime
        # the free arm swing while letting the wrist roll lag behind.
        # The three fixed poses at each end protect the hold and recovery.
        times=np.arange(release-2,72)
        # Hold the brace while the glass hand starts moving, then catch up.
        lead,start,peak,fall=(3.,41,52,52) if sign>0 else (3.5,release,47,49)
        sample=times+lead*ramp(times,start,peak)*(1-ramp(times,fall,69))
        axes=[arm,fore,wrist]
        track=result[times[:,None],axes,:3,:3]
        swing=CubicSpline(times,track[:,:2])(sample)
        roll=CubicSpline(times,track[:,2])(times+.28*(sample-times))
        diff=np.diff(np.eye(len(times)),3,axis=0)
        origins=np.array([transform(result[f,arm],joints[arm]) for f in times])
        target=np.c_[swing.reshape(len(times),18),roll.reshape(len(times),9),origins]
        penalty=140.*diff.T@diff
        free=slice(3,-3)
        target[free]-=np.linalg.solve((np.eye(len(times))+penalty)[free,free],(penalty@target)[free])
        u,_,v=np.linalg.svd(target[:,:27].reshape(track.shape))
        for f,(upper,lower,palmRot) in zip(times[free],(u@v)[free]):
            pose=result[f]
            shoulder=target[f-times[0],27:]
            # Sweep the raised cuff past the lower rail before it drops.
            if side=='Right':
                reach=upper@(joints[fore]-joints[arm])+lower@(joints[wrist]-joints[fore])
                arc=turn(unit(np.cross(reach,N)),3.8*ramp(f,33,42)*(1-ramp(f,44,57)))
                upper,lower=arc@upper,arc@lower
            elbow=shoulder+upper@(joints[fore]-joints[arm])
            targetPos=elbow+lower@(joints[wrist]-joints[fore])
            pose[arm]=matrix(upper,shoulder,joints[arm])
            pose[fore]=matrix(lower,elbow,joints[fore])
            pose[sleeve]=matrix(spin(upper,lower,.49),elbow,joints[sleeve])
            delta=palmRot@pose[wrist,:3,:3].T
            pose[glove]=matrix(delta,targetPos,transform(pose[wrist],joints[wrist]))@pose[glove]
        # Clear the belt on the crossing steps. Swing the whole chain
        # about the shoulder so each finger keeps its released pose.
        chain=[arm,fore,sleeve,*glove]
        for f in range(41,197):
            pose=result[f]
            pivot=transform(pose[arm],joints[arm])
            front=pose[idx('Spine2'),:3,2]
            openOut=ramp(f,40,54)*(1-ramp(f,109,129))
            # The raised shoulder rolls the near elbow into the belt.
            # Open that arm before the bank peaks. The opposite glove
            # clears the pouch as the shoulders unwind at the breach.
            if sign>0:
                clearance=19*ramp(f,111,132)*(1-ramp(f,158,180))
                clearance+=5*ramp(f,162,178)*(1-ramp(f,183,196))
            else:
                clearance=6*ramp(f,155,174)*(1-ramp(f,182,194))
            clearance+=1.85*ramp(f,58,71)*(1-ramp(f,99,125))
            arc=turn(front,sign*(openOut*(5.7 if sign>0 else 6.0)+clearance))
            pose[chain]=matrix(arc,pivot,pivot)@pose[chain]
        # Peel outward around the shoulder before the bent elbows pass
        # the rigid chest ports. Each cuff crests separately. The quintic
        # envelope joins the contact and swing with zero speed and acceleration.
        crest,end,angles=(45,58,[-5,12.5,15.5]) if sign>0 else (46.5,62,[-1.5,-6,-22])
        for f in range(release+1,end):
            pose=result[f]
            phase=min((f-release)/(crest-release),(end-f)/(end-crest))
            ease=phase**3*(10+phase*(-15+6*phase))
            pivot=transform(pose[arm],joints[arm])
            axis=pose[idx('Spine2'),:3,:3]@np.radians(angles)
            peel=Rotation.from_rotvec(axis*ease).as_matrix()
            # Carry the lower glove with the elbow. The glass hand
            # needs a separate forearm arc to miss the proud jamb.
            lowerPeel=peel
            if sign<0:
                lowAxis=pose[idx('Spine2'),:3,:3]@np.radians([-4,6.5,-2])
                lowerPeel=Rotation.from_rotvec(lowAxis*ease).as_matrix()
            joint=transform(pose[fore],joints[fore])
            elbow=pivot+peel@(joint-pivot)
            pose[arm]=matrix(peel,pivot,pivot)@pose[arm]
            pose[fore]=matrix(lowerPeel,elbow,joint)@pose[fore]
            pose[glove]=matrix(lowerPeel,elbow,joint)@pose[glove]
            sleeveRot=spin(pose[arm,:3,:3],pose[fore,:3,:3],.49)
            pose[sleeve]=matrix(sleeveRot,elbow,joints[sleeve])
        if side=='Left':
            # Smooth the combined swing and clearance arc after the cuff
            # has peeled away. Preserve the planted samples, bone lengths
            # and all local finger articulation when rebuilding the chain.
            window=result[release-2:72]
            rotations=window[:,[arm,fore,wrist],:3,:3].copy()
            filtered=rotations.reshape(len(window),-1)
            # Penalize isolated spikes more heavily than distributed motion.
            original=filtered.copy()
            for iteration in range(7):
                third=diff@filtered
                accent=1.+np.sum(third*third,axis=1)/.00025
                cost=16.*diff.T@(accent[:,None]*diff)
                residual=filtered-original+cost@filtered
                filtered[free]-=.55*np.linalg.solve((np.eye(len(window))+cost)[free,free],residual[free])
            u,_,v=np.linalg.svd(filtered.reshape(rotations.shape))
            for pose,(upper,lower,palmRot) in zip(window[free],(u@v)[free]):
                pivot=transform(pose[arm],joints[arm])
                elbow=pivot+upper@(joints[fore]-joints[arm])
                dest=elbow+lower@(joints[wrist]-joints[fore])
                pose[arm]=matrix(upper,pivot,joints[arm])
                pose[fore]=matrix(lower,elbow,joints[fore])
                pose[sleeve]=matrix(spin(upper,lower,.49),elbow,joints[sleeve])
                pose[glove]=matrix(palmRot@pose[wrist,:3,:3].T,dest,transform(pose[wrist],joints[wrist]))@pose[glove]
    from installation import install
    installed=install(result,joints,names,suit.points)
    reacted=reactions(installed,joints,names)
    open_stance(reacted,joints,names)
    contact=np.array(strike['contact'])*[1000,-1000,-1000]
    cuff_hit(reacted,joints,names,strike['frame'],contact)
    # Keep the two rigid fittings and each hose pivot fixed. Dampen
    # the rapid change of tangent in the middle of the flexible run.
    for k in range(2,7):
        i=idx('Breather_%02d'%k)
        track=reacted[150:221,i]
        u,_,v=np.linalg.svd(gaussian_filter1d(track[:,:3,:3],1.2,axis=0))
        for frame,pose,r in zip(range(150,221),track,u@v):
            mix=ramp(frame,150,160)*(1-ramp(frame,208,220))
            if mix:
                pivot=transform(pose,STATIONS[k])
                pose[:]=matrix(spin(pose[:3,:3],r,mix),pivot,STATIONS[k])
    return exhale(reacted,joints,names,breach)

def reactions(poses,joints,names):
    """Secondary arm, wrist and finger action in the actor's chest frame."""
    from installation import ease
    for sign,side in [(1,'Left'),(-1,'Right')]:
        near=sign>0
        def index(suffix):return names.index(side+suffix)
        arm,fore,wrist,sleeve=[index(n) for n in ('Arm','ForeArm','Hand','ElbowSleeve')]
        glove=[i for i,n in enumerate(names) if n.startswith(side+'Hand')]
        thumb=[index('HandThumb'+str(i)) for i in range(1,5)]
        for frame in range(111,296):
            def arc(a,b,c,d):return ease(frame,a,b)*(1-ease(frame,c,d))
            jolt=arc(111,121,122,139)
            recoil=arc(179,192,195,219)
            # The far arm starts the shrug and settles while the near
            # elbow is still carrying the question towards the breach.
            shrug=arc(223,245,250,280) if near else arc(222,239,242,263)
            reach=arc(224,246,252,277) if near else shrug
            roll=arc(221,255,256,288) if near else arc(222,241,243,268)
            raise_hand=15*arc(113,125,127,147)+7*arc(182,195,195,216)
            if jolt+recoil+shrug+roll+raise_hand==0:continue
            pose=poses[frame]
            chest=pose[names.index('Spine2'),:3,:3]
            front=unit(np.cross(chest@X,Y))
            def get(j):return transform(pose[j],joints[j])
            shoulder,elbow,at=[get(j) for j in (arm,fore,wrist)]
            # The elbow starts the flinch. The cuff follows two
            # exposures later and falls back under its own weight.
            flare=(13 if near else 7)*jolt+6*recoil+shrug*(5 if near else 6)
            swing=turn(Z,(-39 if near else -2)*shrug)@turn(front,sign*flare)
            upper=swing@pose[arm,:3,:3]
            e=shoulder+swing@(elbow-shoulder)
            direction=unit(at-elbow)
            hinge=unit(np.cross(direction,Y))
            angle=raise_hand+reach*(37 if near else 12)
            if near:
                # Keep the hand readable as the elbow starts to fall.
                angle+=11*arc(242,255,257,271)
            lift=turn(Y,(-29 if near else -6)*reach)@turn(hinge,angle)
            low=lift@direction
            # Show the very hand he just used. Distribute the turn of
            # the palm up the sleeve. Keep the wrist bend intact.
            twist=roll*(-168 if near else 48)
            hand_rotation=turn(low,twist)@lift
            if near:
                hand_rotation=turn(hinge,7*arc(237,251,256,264)-9*arc(257,265,268,278))@hand_rotation
            fore_rotation=turn(low,twist*(.77 if near else .69))@lift@pose[fore,:3,:3]
            w=e+lift@(at-elbow)
            pose[arm]=matrix(upper,shoulder,joints[arm])
            pose[fore]=matrix(fore_rotation,e,joints[fore])
            pose[sleeve]=matrix(spin(upper,fore_rotation,.49),e,joints[fore])
            pose[glove]=matrix(hand_rotation,w,at)@pose[glove]
            loose=.65*jolt+.7*recoil+(arc(230,249,259,280) if near else shrug)
            if loose:
                pivot=get(thumb[0])
                across=unit(get(index('HandIndex1'))-get(index('HandPinky1')))
                up=unit(get(index('HandMiddle1'))-w)
                normal=unit(np.cross(up,across))
                oppose=turn(normal,36*loose-(10*arc(230,244,259,279) if near else 0))
                pose[thumb]=matrix(oppose,pivot,pivot)@pose[thumb]
                for k,digit in enumerate(('Index','Middle','Ring','Pinky')):
                    chain=[index('Hand'+digit+str(i)) for i in range(1,5)]
                    pivot=get(chain[0])
                    fan=turn(normal,(5,1,-2,-6)[k]*loose)
                    pose[chain]=matrix(fan,pivot,pivot)@pose[chain]
                    if near:
                        # Open the index first. Reverse the order as
                        # gravity catches the wrist on the way down.
                        extend=arc(230+k,249+k,259-k,270-k)
                        fold=arc(261-k,270-k,271,280)
                        curl=turn(across,(19,18,12,9)[k]*extend-(5+k)*fold)
                        pose[chain]=matrix(curl,pivot,pivot)@pose[chain]
    return poses

def open_stance(poses,joints,names):
    """Turn the trailing boot during flight and carry the knee on the same arc."""
    from installation import ease
    idx=names.index
    boot=idx('RightFoot')
    leg=[idx('Right'+name) for name in ('UpLeg','Leg','KneeGuard')]
    tread=[idx('Right'+name) for name in ('Foot','ToeBase','Toe_End')]
    for f in range(95,len(poses)):
        pose=poses[f]
        hip=transform(pose[leg[0]],joints[leg[0]])
        ankle=transform(pose[boot],joints[boot])
        u=ease(f,94,107)
        pose[tread]=matrix(turn(Y,-22*u),ankle,ankle)@pose[tread]
        # Same hinge through both plates. Keep the ankle and socket pinned.
        pose[leg]=matrix(turn(unit(hip-ankle),-8*u),hip,hip)@pose[leg]
    return poses

def cuff_hit(poses,joints,names,hit,contact):
    """Brace against the pane burst, take a glancing blow, inspect the cuff."""
    from installation import ease
    idx=names.index
    def get(n):return transform(pose[idx(n)],joints[idx(n)])
    def put(n,r,v):pose[idx(n)]=matrix(r,v,joints[idx(n)])
    def orient(n):return pose[idx(n),:3,:3]
    def pulse(a,b,c,d):
        return ease(t,a,b)*(1-ease(t,c,d))
    def impulse(a,b,end):
        # Enter the ease with nonzero speed on the frame after contact.
        start=ease(0,a,b)
        return max(0.,ease(t,a,b)-start)/(1-start)*(1-ease(t,b,end))
    upper=[i for i,n in enumerate(names) if any(n.startswith(k) for k in
           ('LeftArm','RightArm','LeftShoulder','RightShoulder','LeftForeArm','RightForeArm',
            'LeftHand','RightHand','LeftElbow','RightElbow'))]
    glove=[i for i,n in enumerate(names) if n.startswith('LeftHand')]
    left=[j for j in upper if names[j].startswith('Left') and j!=idx('LeftShoulder')]
    lower=[idx('LeftForeArm')]+glove
    # Stick to a point on the sleeve, even when the wrist comes up for inspection.
    cuff=poses[hit,idx('LeftForeArm')]
    mark=cuff[:3,:3].T@(contact-cuff[:3,3])
    look=[]
    for f in range(179,244):
        pose=poses[f]
        t=f-hit
        # The blow passes through the belt a couple of exposures late.
        # Sink onto the far heel, then push back up without sliding a sole.
        shift=pulse(1,10,10,28)-.095*pulse(18,28,28,40)
        load=pulse(1,11,12,30)
        if shift or load:
            fall=np.array([59*shift,-26*load,-38*shift])
            carried=[j for j,n in enumerate(names) if not any(k in n for k in ('Leg','Knee','Foot','Toe'))]
            pose[carried,:3,3]+=fall
            for side in ('Left','Right'):
                thigh,calf,foot=[side+n for n in ('UpLeg','Leg','Foot')]
                hip,knee,sole=[get(n) for n in (thigh,calf,foot)]
                axis=unit(sole-hip)
                pole=knee-hip-axis*(axis@(knee-hip))
                joint,_=bend(hip+fall,sole,pole,np.linalg.norm(knee-hip),np.linalg.norm(sole-knee))
                high=align(knee-hip,joint-hip-fall)@orient(thigh)
                low=align(sole-knee,sole-joint)@orient(calf)
                put(thigh,high,hip+fall)
                put(calf,low,joint)
                put(side+'KneeGuard',spin(high,low,.56),joint)
        # A short compression of the near shoulder. The chest and pack
        # absorb the impulse a beat after the elbow, above the hip shift.
        knock=impulse(-.54,7.15,19)-.16*pulse(11,19,19,28)
        check=pulse(5,18.5,27,43)
        twist=turn(Y,4*knock+10*check)@turn(X,-5.4*knock)@turn(Z,-10*knock)

        carry=np.eye(4)
        last=0
        for n,u in [('Spine',.42),('Spine1',.82),('Spine2',1.)]:
            pivot=transform(carry,get(n))
            carry=matrix(spin(I,twist,u-last),pivot,pivot)@carry
            pose[idx(n)]=carry@pose[idx(n)]
            last=u
        # Carry the clavicles and both hands from the displaced chest.
        # Keep each cuff and its fingers together.
        pose[upper]=carry@pose[upper]
        shock=impulse(-.68,7.8,16)-.17*pulse(8,15,15,23)
        swing=turn(Y,10*shock-6*check)@turn(Z,4*shock)@turn(X,9*shock)
        shoulder=get('LeftArm')
        pose[left]=matrix(swing,shoulder,shoulder)@pose[left]
        elbow=get('LeftForeArm')
        whip=impulse(-.96,9.,18.5)-.16*pulse(10,18.5,18.5,26)
        flex=turn(Z,15.5*whip-10*check)@turn(X,11*whip)
        pose[lower]=matrix(flex,elbow,elbow)@pose[lower]
        put('LeftElbowSleeve',spin(orient('LeftArm'),orient('LeftForeArm'),.49),elbow)
        # Hold on the torn seal. The helmet lags the shoulder before
        # deliberately coming down to the mark on the moving bracer.
        head=orient('Head')
        still=turn(Y,-42+3*knock)@turn(X,11-4*knock)@turn(Z,-3*knock)
        head=spin(head,still,pulse(-11,-5,26,45))
        target=transform(pose[idx('LeftForeArm')],mark)
        focus=turn(Y,-6)@turn(X,44)@turn(Z,8)
        for _ in range(4):
            neck=spin(orient('Spine2'),focus,.55)
            eye=transform(pose[idx('Spine2')],joints[idx('Neck')])+neck@(joints[idx('Head')]-joints[idx('Neck')]-Y*6)+focus@np.array([0,37,14])
            focus=align(focus@Z,target-eye)@focus
        look.append(spin(head,focus,pulse(5.7,17,27,43)))
    # Ease angular acceleration around the catch, in lab space.
    values=Rotation.from_matrix(look).as_euler('YXZ',degrees=True)
    d=np.diff(np.eye(len(look)),3,axis=0)
    penalty=50*d.T@d
    free=slice(3,-3)
    values[free]-=np.linalg.solve((np.eye(len(look))+penalty)[free,free],(penalty@values)[free])
    for f,head in enumerate(Rotation.from_euler('YXZ',values,degrees=True).as_matrix(),179):
        if f<182 or f>240:continue
        pose=poses[f]
        chest=orient('Spine2')
        neck=spin(chest,head,.55-.17*(1-ramp(f,182,193)))
        put('Neck',neck,transform(pose[idx('Spine2')],joints[idx('Neck')]))
        put('Head',head,transform(pose[idx('Neck')],joints[idx('Head')])-neck@Y*6)
        pose[idx('HeadTop_End')]=pose[idx('Head')]
        path=[]
        for k,p in enumerate(STATIONS):
            a,b=[transform(pose[idx(n)],p) for n in ['Head','Spine2']]
            path.append(a+(b-a)*ramp(k/8,.015,.985))
        for k in range(1,8):
            r=spin(head,chest,k/8)
            aim=align(r@(STATIONS[k+1]-STATIONS[k-1]),path[k+1]-path[k-1])
            put('Breather_%02d'%k,aim@r,path[k])
    return poses

def exhale(poses,joints,names,breach):
    """Square up to the planted boots before compressing the spine."""
    from installation import ease
    idx=names.index
    length=np.linalg.norm
    def joint(n):return joints[idx(n)]
    def euler(y,x,z=0):return turn(Y,y)@turn(X,x)@turn(Z,z)
    for f in range(254,len(poses)):
        pose=poses[f]
        src=pose.copy()
        def at(n,arr=pose):return transform(arr[idx(n)],joint(n))
        def orient(n):return src[idx(n),:3,:3]
        def place(n,r,q):pose[idx(n)]=matrix(r,q,joint(n))
        def follow(n,parent,r):
            place(n,r,transform(pose[idx(parent)],joint(n)))
        def phase(start,end):return ease(f,start,end)
        def blend(a,b,t):return a+(b-a)*t
        def wave(a,b,c,d):return phase(a,b)*(1-phase(c,d))
        # Finish unwinding the pelvis as the question hangs in the air.
        # Let the ribcage follow, keeping the look on the hole until 282.
        unwind=phase(253,299)
        square=phase(266,308)
        # The chest folds first. His knees catch the pack a beat later,
        # then the weight runs through the arms into the thigh plates.
        give=phase(304,336)
        sink=phase(309,337)
        lift=phase(340,360)
        settle=wave(331,342,343,360)
        breath=-4*settle+1.5*phase(345,360)
        pelvis=blend(at('Hips'),np.array([-230+6*give,1013-36*sink+3*lift,-17-83*give+5*lift]),unwind)
        hip=spin(orient('Hips'),euler(-7+3*give,-2+20*give-lift),unwind)
        place('Hips',hip,pelvis)
        low=spin(orient('Spine'),euler(-9+5*give,-2+25*give-1.3*lift),phase(258,302))
        mid=spin(orient('Spine1'),euler(-11+6*give,-2+32*give-1.5*lift),phase(262,306))
        sigh=phase(298,334)
        fold=42*sigh+3.5*wave(292,306,311,329)+1.4*settle-1.4*lift
        chest=spin(orient('Spine2'),euler(-13+8*give,-1.2+fold,-1.1*wave(298,314,317,335)),square)
        follow('Spine','Hips',low)
        follow('Spine1','Spine',mid)
        mount=pose[idx('Spine1')]
        gap=at('Spine2',src)-transform(src[idx('Spine1')],joint('Spine2'))
        place('Spine2',chest,transform(mount,joint('Spine2'))+blend(gap,Y*(breath-6*sigh),square))
        # A small refusal against the turn. Let the visor lead, then
        # glance back at the hole before the weight of the pack wins.
        shake=7*wave(282,292,292,301)-10*wave(292,300,301,314)
        # Lift just enough to make space for the words. Catch the first
        # stress with the chin and let the helmet follow through on "it".
        chin=-8.5*wave(316,328,329,337)+3*wave(329,336,339,355)
        pitch=13+47*phase(294,328)+chin-1.5*lift
        head=spin(orient('Head'),euler(-14+9*phase(300,333),pitch),phase(282,317))
        # Moving his hips changes the eye position even while he is
        # looking at a stationary point. Keep the turn of the head last.
        if f<292:
            pivot=transform(pose[idx('Spine2')],joint('Neck'))
            focus=head
            for _ in range(3):
                hinge=spin(chest,focus,.55)
                eye=pivot+hinge@(joint('Head')-joint('Neck')-6*Y)+focus@np.array([0,37,14])
                focus=align(focus@Z,breach-eye)@focus
            head=spin(head,focus,wave(253,265,282,292))
        head=euler(shake,0,-.24*shake)@head
        neck=spin(chest,head,.55)
        follow('Neck','Spine2',neck)
        place('Head',head,transform(pose[idx('Neck')],joint('Head'))-neck@Y*6)
        pose[idx('HeadTop_End')]=pose[idx('Head')]
        path=[]
        for k,p in enumerate(STATIONS):
            path.append(blend(transform(pose[idx('Head')],p),transform(pose[idx('Spine2')],p),ramp(k/8,.015,.985)))
        for k in range(1,8):
            r=spin(head,chest,k/8)
            aim=align(r@(STATIONS[k+1]-STATIONS[k-1]),path[k+1]-path[k-1])
            place('Breather_%02d'%k,aim@r,path[k])
        for side,s in [('Left',1),('Right',-1)]:
            thigh,shin,boot=[side+n for n in ['UpLeg','Leg','Foot']]
            a=transform(pose[idx('Hips')],joint(thigh))
            b=at(boot)
            toe=at(side+'ToeBase')-b
            u,v=joint(shin)-joint(thigh),joint(boot)-joint(shin)
            front=unit(toe-Y*toe[1])
            # Retain the right toe turnout as he folds, sharing the load
            # between hip and ankle. Both gloves solve onto these plates.
            if s<0:front=turn(Y,12.7)@front
            heading=unit(.86*front+.14*(hip@Z)+(.11-.065*unwind)*s*np.cross(Y,front))
            knee,_=bend(a,b,heading,length(u),length(v))
            hinge=unit(np.cross(heading,b-a))
            def segment(rest,posed):
                axis=unit(posed)
                r=align(rest,posed)
                x=unit(r@X-axis*(axis@(r@X)))
                return align(x,hinge)@r
            top=segment(u,knee-a)
            calf=segment(v,b-knee)
            place(thigh,top,a)
            place(shin,calf,knee)
            place(side+'KneeGuard',spin(top,calf,.56),knee)
            shoulder,arm,fore,wrist=[side+n for n in ('Shoulder','Arm','ForeArm','Hand')]
            glove=[i for i,n in enumerate(names) if n.startswith(wrist)]
            release=phase(292+(2 if s>0 else 0),334)
            clav=spin(orient(shoulder),chest@euler(-s*(4+9*release),0,-s*(2+6*release)),square)
            follow(shoulder,'Spine2',clav)
            base=transform(pose[idx(shoulder)],joint(arm))
            # Sweep the loose hands with the turn, trailing the shoulders.
            yaw=Rotation.from_matrix(chest@orient('Spine2').T).as_euler('YXZ',degrees=True)[0]
            # The right cuff clears the hip pocket on the way in.
            liftArm=-4.2*wave(279,301,306,323) if s<0 else 0.
            sweep=turn(Z,liftArm)@turn(Y,yaw)
            elbow=base+sweep@(at(fore,src)-at(arm,src))
            dest=base+sweep@(at(wrist,src)-at(arm,src))
            upper=sweep@orient(arm)
            lower=sweep@orient(fore)
            gloveRot=sweep
            # Local wrist pivots and YXZ orientations fitted to the front
            # faces of the two thigh plates. Right hand lands first.
            anchor,angles=(([78.461,-193.665,213.899],[-9.439,34.67,.576]) if s>0 else
                           ([-55.492,-158.004,213.441],[58.221,32.486,19.328]))
            press=phase(301,334) if s>0 else phase(298,330)
            # Retain slack as the two hand targets pull together.
            # Remove the reach adjustment before either glove plants.
            if f>288:
                line=unit(dest-base)
                pole=unit(elbow-base-line*((elbow-base)@line))
                pole=blend(pole,unit(top@np.array([1.18*s,0.,-.86])),press)
                target=blend(dest,a+top@anchor,press)
                target+=4*press*(1-press)*(Y*24+X*s*14+Z*30)
                distance=length(target-base)
                target-=unit(target-base)*np.logaddexp(0,(distance-510)/10)*10*wave(288,305,318,330)
                middle,end=bend(base,target,pole,length(joint(fore)-joint(arm)),length(joint(wrist)-joint(fore)))
                upper=align(elbow-base,middle-base)@upper
                lower=align(dest-elbow,end-middle)@lower
                gloveRot=spin(sweep@orient(wrist),top@euler(*angles),press)@orient(wrist).T
                elbow,dest=middle,end
            place(arm,upper,base)
            place(fore,lower,elbow)
            place(side+'ElbowSleeve',spin(upper,lower,.49),elbow)
            pose[glove]=matrix(gloveRot,dest,at(wrist,src))@src[glove]
    return poses
