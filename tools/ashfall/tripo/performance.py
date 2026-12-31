"""Retarget the film blocking to the Tripo bind pose without changing the mesh."""
from inputs import HERE, np, Rotation, json
import subprocess
from weights import STATIONS, ramp
from scipy.interpolate import PchipInterpolator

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

def window_pose(frame):
    # Translation and pitch of the carried panel about the centre of the opening.
    pose=np.array([460,270,18])*(1-ramp(frame,0,10))
    pose+=np.array([250,205,10])*(ramp(frame,0,10)-ramp(frame,10,20))
    pose+=np.array([42,65,2])*(ramp(frame,10,20)-ramp(frame,20,26))
    drop,depth,pitch=pose
    return turn(U,pitch),N*depth-Y*drop

def motion(suit,names,parents,joints,bones,weights):
    take=dict(np.load(HERE/'blocking.npz'))
    # Sample the same trajectory as WebGL, converting lab metres to
    # the suit's bind coordinates. The helmet lags behind the impact.
    flight=HERE.parents[2]/'studies/ashfall'
    query="""import {flightPoint} from './flight-world.js'
console.log(JSON.stringify(Array.from({length:361},(_,i)=>flightPoint([0,0,0],i))))"""
    clast=np.array(json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',query],cwd=flight)))*[1000,-1000,-1000]
    idx=names.index
    def loc(name):return joints[idx(name)]
    # Retain the original blocking after the withdrawal. Separate clocks
    # let the far hand leave the glass before the near hand lets go.
    timing=PchipInterpolator([0,16,33,36,43,47,51,56,64,68,72],
        [[0,0,0],[9,10,10],[13,14,11],[16,16,12],[23,23,19],[29,28,24],[35,34,28],[44,44,40],[62,62,62],[68,68,68],[72,72,72]])
    # Four alternating steps, with a short two-foot transfer each time.
    # Sample the original first and final contact frames exactly. The
    # intermediate footholds stay beneath the pelvis during the retreat.
    def footfall(prefix,f):
        stop,via,lift,land=(86,[-368,149,919],37,53) if prefix=='L' else (100,[-585,149,519],54,69)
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
        height=68*4*(a*(1-a)+b*(1-b))
        return p+Y*height,spin(r0,r1,.32*a+.68*b)
    # Move off the working boot and settle between the two new contacts.
    retreat=PchipInterpolator([39,46,53,60,67,72,78,85,90,96,105],
        [[-685,1007,1065],[-680,976,1043],[-568,958,892],[-501,971,749],
         [-485,966,549],[-449,962,420],[-371,923,286],[-269,952,138],
         [-224,960,78],[-252,990,26],[-271,993,47]])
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
        def rot(name):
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
        panel,offset=window_pose(frame)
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
        # Recover over the arches instead of sitting behind the heels.
        root+=ramp(frame,185,207)*np.array([-.52*(root[0]+230),0,-.84*root[2]])
        # Both links must reach their contact without pulling a sole
        # off the ground. Lower the pelvis smoothly at full extension.
        for side in ('Left','Right'):
            ankle,_=footfall(side[0],frame)
            socket=rot('hips')@(loc(side+'UpLeg')-loc('Hips'))
            thigh=loc(side+'Leg')-loc(side+'UpLeg')
            shin=loc(side+'Foot')-loc(side+'Leg')
            reach=np.linalg.norm(thigh)+np.linalg.norm(shin)-2
            gap=ankle-root-socket
            ceiling=ankle[1]-socket[1]+np.sqrt(reach**2-gap[0]**2-gap[2]**2)
            excess=root[1]-ceiling
            if excess>-8:root[1]-=max(excess,0) if excess>=8 else (excess+8)**2/32
        put('Hips',rot('hips'),root)
        # The eruption's first attack is in exposure 111. A fast tuck
        # precedes the turn. Solve the knees from the held pelvis to the original boot contacts.
        tuck=wave(110,112.8,113,119)
        recoil=wave(110.8,114,114,121)
        follow=wave(114,128,158,175)
        settle=wave(118,133,156,176)
        load=wave(114,132,163,178)
        hip=rot('hips')
        put('Spine',spin(hip,rot('waist'),.55)@turn(Y,3.8*settle),point('Hips','Spine'))
        put('Spine1',rot('waist')@turn(Y,10.5*settle),point('Spine','Spine1'))
        chest=rot('chest')@turn(X,-2.2*gasp+.14*breath)
        chest=turn(U,-2.6*pressure+6*carry)@chest@turn(Y,24*follow)@turn(X,2.1*recoil-6.1*load-7.2*wave(155,166,169,177))@turn(Z,-2.1*load)
        put('Spine2',chest,point('Spine1','Spine2')+Y*(breath+5*gasp-5*recoil)+N*(11*hold-19*pressure+52*carry)+X*12*lean)
        # The helmet and the rigid pack lie on opposite ends of the hose.
        # Let the chest absorb the largest share of the turn.
        # Follow the deflection down to the pad. Pick the torn seal
        # back up with the visor before the hands finish dropping.
        down=wave(193,207,216,229)
        back=wave(217,229,254,271)
        # Head leads the shoulders into the final resigned hold.
        nod=wave(289,302,305,322)
        intent=rot('head')@turn(Y,28*down+20*back)
        intent=intent@turn(X,-3*gasp+23*down-14*back+14*nod)
        track=wave(180,194,216,228)
        if track:
            aim=clast[max(181,frame-2)]-point('Spine2','Neck')
            aimed=align(intent@Z,aim)@intent
            intent=spin(intent,aimed,track*.63)
        # Raise the visor to inspect the upper seal, then ease back into
        # the turn. Neck and breathing hose follow this same head target.
        inspect=9*(1-ramp(frame,31,51))+16*wave(35,59,66,104)
        intent=intent@turn(X,-inspect)
        head=spin(chest,intent,.90)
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
                sweep=ramp(frame,157,178)
                # Bridge the singularity toward the known window side.
                # Reacquire its actual azimuth once the rock clears the crown.
                catch=ramp(frame,170,177)
                exitYaw=-23+catch*(np.clip(az,-32,32)+23)
                yaw=(1-sweep)*min(84,az%360)+sweep*exitYaw
                pitch=61*np.tanh(elev/59)+2.6*load+7*wave(149,168,171,179)
                bank=6.5*load-5*wave(157,166,167,178)
                return chest@turn(Y,yaw)@turn(X,-pitch)@turn(Z,bank)
            looking=gaze(pivot+chest@(Y*150))
            for _ in range(2):
                hinge=spin(chest,looking,.38)
                eye=pivot+hinge@(loc('Head')-loc('Neck')-6*Y)+looking@np.array([0,37,14])
                looking=gaze(eye)
            head=spin(head,looking,acquire)
        neck=spin(chest,head,.55-.17*acquire)
        put('Neck',neck,point('Spine2','Neck'))
        put('Head',head,point('Neck','Head')+neck@np.array([0.,-6.,-7*hold]))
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
            a=point('Spine2',side+'Shoulder')
            place('Shoulder',clav,a)
            base=transform(out[k('Shoulder')],p('Arm'))
            off=16 if s>0 else 11
            age=timing(frame)[1 if s>0 else 2] if frame<72 else frame
            seat=1-ramp(age,off,33)
            base+=seat*(np.array([0,9 if s>0 else 0,0])-N*(19 if s>0 else 8))
            u=p('ForeArm')-p('Arm');v=p('Hand')-p('ForeArm')
            pole=pos(prefix+'fore')-pos(prefix+'upper')
            fore=pos(prefix+'hand')-pos(prefix+'fore')
            wrist=base+unit(pole)*np.linalg.norm(u)+unit(fore)*np.linalg.norm(v)
            # Set the hand in the existing seal frame, then follow the
            # filmed withdrawal using the native forearm length.
            # Different grips at the raised seam and the recessed pane.
            gripOffset=(U*8.3-3.2*Y+42.4*N if s>0 else U*10-25*Y+43.4*N)
            if s>0:
                # Rock the wrist down the reveal. Press with the middle
                # pads, then ease away along the surface normal.
                load=1-ramp(age,17,29)
                lower=8.-10*ramp(age,1,12)-9*ramp(age,11,17)-10*ramp(age,17,20)
                clear=26*ramp(age,16,20)*load
                gripOffset+=load*(-8*U+11.7*N+Y*lower)+clear*N
            else:
                # The raised hand rolls off the glass first. Draw the wrist
                # back toward the shoulder before the reaching arm lowers.
                load=1-ramp(age,15,29)
                withdraw=ramp(age,11,19)
                gripOffset+=load*(6.6*U-7*Y+10.3*N+withdraw*(66*N+37*Y))
                gripOffset+=U*64+Y*42+N*(3.6-6*(1-ramp(age,1,10)))
            retreatOffset=(root-pos('hips')-[14*brace,13-11*brace,0]) if 39<frame<65 else 0
            wrist+=(pos(prefix+'hand')+retreatOffset-wrist+gripOffset)*seat
            if frame<26:
                pivot=np.array([-1280.,1597.,940.])
                if s>0:wrist+=Y*138*carry-N*1.8*wave(3,8,11,12)
                wrist=pivot+panel@(wrist-pivot)+offset
            if s<0:pole+=(N*230-Y*185)*(1-ramp(frame,23,38))
            elbow,wrist=bend(base,wrist,pole+chest@(s*X*23-Y*(21+44*seat)),np.linalg.norm(u),np.linalg.norm(v))
            upper=rot(prefix+'upper')@align(u,-Y)
            upper=align(upper@u,elbow-base)@upper
            low=rot(prefix+'guard')@align(v,-Y)
            low=align(low@v,wrist-elbow)@low
            place('Arm',upper,base)
            place('ForeArm',low,elbow)
            place('ElbowSleeve',spin(upper,low,.49),elbow)
            hand=rot(prefix+'hand')@palm(joints,k).T
            twist=[-12.2,1.56,-4.03] if s>0 else [4.21,-1.13,6.71]
            hand=Rotation.from_rotvec(np.radians(twist)*seat).as_matrix()@hand
            if s>0:
                roll=.5*U-.65*Y+.47*N
            else:
                roll=-2.46*U+4.16*Y-5.7*N
            hand=Rotation.from_rotvec(np.radians(roll)*load).as_matrix()@hand
            if s<0:
                hand=turn(U,-1.2*seat)@turn(N,-24*seat)@hand
            if frame<26:hand=panel@turn(N,27*carry if s>0 else 0)@hand
            place('Hand',hand,wrist)
            for digit,rest in zip(['Index','Middle','Ring','Pinky','Thumb'],[4.,7.,10.,15.,5.]):
                grip=ramp(age,off,off+13)*(1-ramp(age,off+20,off+44))+.8*wave(198,226,262,310)
                straighten=1-ramp(age,off-1,off+12)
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
                        r=turn(hand@Z,-s*angle)@r
                        # Cup the middle joints and draw the thumb inward.
                        # The finger spread comes from the knuckles alone.
                        if digit=='Thumb':
                            cup,opposition=(17,11) if s>0 else (24,27)
                            fold=opposition*(.48,.31,.12)[level-1]*load
                            tilt=cup*(.72,.25,.08)[level-1]*load
                            r=turn(hand@X,tilt)@turn(hand@Z,-fold)@r
                        else:
                            curl,fan=(BRACE if s>0 else PRESS)[digit]
                            r=turn(hand@Z,-s*curl*(.45,.58,.37)[level-1]*load)@r
                            if level==1:r=turn(hand@X,fan*load)@r
                    put(name,r,transform(out[parent],loc(name)))
        frames.append(out)
    return np.asarray(frames)
