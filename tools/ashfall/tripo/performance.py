"""Retarget the film blocking to the Tripo bind pose without changing the mesh."""
from inputs import HERE, np, Rotation, json
import subprocess
from weights import STATIONS, ramp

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
    frames=[]
    for frame in range(361):
        out=np.tile(np.eye(4),(len(names),1,1))
        # The blocking already carries a broad weight transfer and arm
        # swing. Settle on the last pre-cue pose before distributing the
        # look. Release that constraint only after the glass gives way.
        quiet=ramp(frame,110,114)*(1-ramp(frame,181,197))
        def pos(name):
            v=take[name][frame,:,3].astype(float)
            if not quiet or name.startswith('foot'):return v
            return v+(.93 if name=='hips' else .81)*quiet*(take[name][110,:,3]-v)
        def rot(name):
            r=take[name][frame,:,:3].astype(float)
            if not quiet or name.startswith('foot') or name=='head':return r
            return spin(r,take[name][110,:,:3].astype(float),quiet*(.93 if name in
                        ('hips','waist','chest','thighL','thighR','shinL','shinR') else .81))
        def put(name,r,p):out[idx(name)]=matrix(r,p,loc(name))
        def move(name):return out[idx(name)]
        def point(parent,name):return transform(move(parent),loc(name))
        def wave(a,b,c,d):return ramp(frame,a,b)*(1-ramp(frame,c,d))
        # Keep the planted boot timing. Let the shoulders travel forward
        # into the seal, then lag slightly as he recoils from the strike.
        hold=1-ramp(frame,17,37)
        gasp=wave(177,184,187,198)
        breath=(3+3*wave(197,218,310,342))*np.sin(.153*frame)
        # Keep the helmet clear of the lintel while he leans in. On
        # recovery he transfers his weight over the outside boot.
        brace=1-ramp(frame,24,58)
        lean=wave(189,221,242,279)+.87*ramp(frame,294,319)
        put('Hips',rot('hips'),pos('hips')+[14*brace+31*lean,13-11*brace+8*lean,0])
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
        chest=chest@turn(Y,24*follow)@turn(X,2.1*recoil-6.1*load-7.2*wave(155,166,169,177))@turn(Z,-2.1*load)
        put('Spine2',chest,point('Spine1','Spine2')+Y*(breath+5*gasp-5*recoil)+N*11*hold+X*12*lean)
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
        inspect=9*(1-ramp(frame,12,38))+16*wave(23,55,66,104)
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
            b=pos('foot'+prefix)+rot('foot'+prefix)@np.array([0,37.2,0])
            u=p('Leg')-p('UpLeg');v=p('Foot')-p('Leg')
            knee,ankle=bend(a,b,rot('hips')@(Z+s*.14*X),np.linalg.norm(u),np.linalg.norm(v))
            thigh=rot('thigh'+prefix)
            thigh=align(thigh@u,knee-a)@thigh
            shin=rot('shin'+prefix)
            shin=align(shin@v,ankle-knee)@shin
            foot=rot('foot'+prefix)@turn(Y,-s*8)
            # Share the turn with the knee, preserving the shin axis.
            turnIn=spin(shin,foot,.43)
            shin=align(turnIn@v,ankle-knee)@turnIn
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
            seat=1-ramp(frame,off,33)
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
                load=1-ramp(frame,17,29)
                lower=8.-10*ramp(frame,1,12)-9*ramp(frame,11,17)-10*ramp(frame,17,20)
                clear=26*ramp(frame,16,20)*load
                gripOffset+=load*(-8*U+11.7*N+Y*lower)+clear*N
            else:
                # The raised hand rolls off the glass first. Draw the wrist
                # back toward the shoulder before the reaching arm lowers.
                load=1-ramp(frame,15,29)
                lift=ramp(frame,11,19)
                gripOffset+=load*(6.6*U-7*Y+10.3*N+lift*(66*N+37*Y))
            wrist+=(pos(prefix+'hand')-wrist+gripOffset)*seat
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
            place('Hand',hand,wrist)
            for digit,rest in zip(['Index','Middle','Ring','Pinky','Thumb'],[4.,7.,10.,15.,5.]):
                grip=wave(off,off+13,off+20,off+44)+.8*wave(198,226,262,310)
                straighten=1-ramp(frame,off-1,off+12)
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
