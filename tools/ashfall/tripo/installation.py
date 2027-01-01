"""Installation blocking in the moving window frame, millimetres and degrees."""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

# Measured against the opening of Habitat at 24 Hz. The window rises
# through the change of grip. Its bottom edge falls back onto the sill.
MARKS=np.array([
 [0,745,309,-16], [5,705,303,-16], [10,602,296,-15],
 [15,442,285,-11], [20,222,265,-5], [24,58,249,1],
 [27,-26,214,4], [29,-39,182,4], [32,-18,116,2.4],
 [36,1,22,.4],[39,0,0,0]
],float)
LIFT=CubicSpline(MARKS[:,0],MARKS[:,1:],bc_type='clamped')

def pane(frame):
    from performance import turn,U,N,Y
    drop,depth,pitch=LIFT(min(39,frame))
    return turn(U,pitch),N*depth-Y*drop

def ease(frame,a,b):
    x=np.clip((frame-a)/(b-a),0.,1.)
    return x*x*x*(10+x*(-15+6*x))

def handle(angle=12):
    """Cant the shoe and opposing rest together about the outer lip."""
    from performance import turn,U,Y,N
    return turn(Y,-angle),-441*U+51*N

def free_wrist(poses,joints,names):
    """Transfer the load through the forearm, then relax the free glove."""
    from performance import turn,align,unit,matrix,transform,spin,bend,N
    idx=names.index
    arm,fore,wrist,sleeve=[idx('Left'+n) for n in ('Arm','ForeArm','Hand','ElbowSleeve')]
    glove=[i for i,n in enumerate(names) if n.startswith('LeftHand')]
    # Use his relaxed hand in the forearm's frame of reference.
    neutral=poses[84,fore,:3,:3].T@poses[84,wrist,:3,:3]
    tilt,hinge=handle()
    for f,pose in enumerate(poses[:83]):
        a,e,w=[transform(pose[j],joints[j]) for j in (arm,fore,wrist)]
        panel,offset=pane(f)
        pivot=np.array([-1280.,1597.,940.])+offset+panel@hinge
        carry=1-ease(f,56,75)
        seat=spin(np.eye(3),panel@tilt@panel.T,carry)
        free=np.sin(np.pi*np.clip((f-19)/13,0.,1.))**3
        goal=pivot+seat@(w-pivot)+10*free*unit(w-a)
        # Open the elbow around the shoulder-to-wrist axis while the
        # thumb and the four pads remain glued to the angled grip.
        angle=(-14-4*ease(f,12,24)+9*ease(f,29,51))*carry
        pole=e-a-unit(w-a)*(unit(w-a)@(e-a))
        pole=turn(unit(goal-a),angle)@pole
        elbow,tip=bend(a,goal,pole,np.linalg.norm(e-a),np.linalg.norm(w-e))
        upper=align(e-a,elbow-a)@pose[arm,:3,:3]
        lower=align(w-e,tip-elbow)@pose[fore,:3,:3]
        pose[arm]=matrix(upper,a,joints[arm])
        pose[fore]=matrix(lower,elbow,joints[fore])
        pose[sleeve]=matrix(spin(upper,lower,.49),elbow,joints[fore])
        release=ease(f,56,67)*(1-ease(f,71,83))
        current=pose[wrist,:3,:3]
        # Roll the fingers up during the weightless interval. The
        # opposing thumb closes again as the lower grip takes the load.
        raised=turn(seat@panel@N,-12*free)@seat@current
        relaxed=spin(raised,lower@neutral,release)
        pose[glove]=matrix(relaxed@current.T,tip,w)@pose[glove]

def install(original,joints,names,vertices):
    from performance import turn,align,bend,spin,unit,matrix,transform,X,Y,Z,U,N,PADS,squeeze
    from weights import STATIONS,ramp
    idx=names.index
    # Retime the step transfers as whole poses, then rebuild the arm chains.
    keys=[0,10,19,27,37,44,60,103,110]
    sample=PchipInterpolator(keys,[0,4,12,20,26,37,53,96,103])
    frames=np.arange(111)
    step=sample(frames)
    step[44:]=frames[44:]-7
    clock=step+(frames-step)*ease(frames,91,110)
    src=original.copy()
    pose=original.copy()
    def point(m,j):return transform(m[j],joints[j])
    # Spline pivot positions independently of the orientation matrices.
    # A projection to SO(3) restores orthogonality without Euler seams.
    def resample(values):return CubicSpline(np.arange(112),values[:112])(clock)
    pivot=np.einsum('fjik,jk->fji',src[:,:,:3,:3],joints)+src[:,:,:3,3]
    u,_,v=np.linalg.svd(resample(src[:,:,:3,:3]))
    pose[:111,:,:3,:3]=u@v
    pose[:111,:,:3,3]=resample(pivot)-np.einsum('fjik,jk->fji',u@v,joints)
    bodytime=clock+(frames-clock)*ease(frames,69,104)
    for j,n in enumerate(names):
        if 'Foot' in n or 'Toe' in n:
            pose[44:111,j]=src[37:104,j]
            continue
        if any(k in n for k in ('Leg','Knee','Hips','Spine')):continue
        u,_,v=np.linalg.svd(CubicSpline(np.arange(112),src[:112,j,:3,:3])(bodytime))
        pose[:111,j,:3,:3]=u@v
        at=CubicSpline(np.arange(112),pivot[:112,j]-pivot[:112,idx('Spine2')])(bodytime)
        pose[:111,j,:3,3]=at+resample(pivot[:,idx('Spine2')])-(u@v)@joints[j]
    # Lock every planted interval exactly, including the one-frame
    # transfers. This prevents interpolated toe movement on the floor.
    for side,spans in [('Left',[(0,44,0),(60,77,55),(93,110,90)]),
                       ('Right',[(0,61,0),(76,94,75),(107,110,100)])]:
        for a,b,reference in spans:
            for part in ('Foot','ToeBase','Toe_End'):
                j=idx(side+part)
                pose[a:b+1,j]=src[reference,j]
    # Set the window down through the toe of its arc, still in the grip.
    origin=np.array([-1280.,1597.,940.])
    # Millimetre adjustments to pelvis travel at toe-off and landing.
    # Fitted against bilateral knee acceleration with fixed sole targets.
    settle=np.zeros((110,3))
    settle[40:54]=[
        [.02,-.27,.06],[.05,-.75,.18],[.09,-1.38,.34],[.12,-2.06,.53],
        [.13,-2.62,.72],[.1,-2.84,.84],[0,-2.33,.81],[-.19,-.61,.5],
        [-.32,.82,.2],[-.34,1.38,.03],[-.28,1.38,-.06],[-.2,1.07,-.08],
        [-.11,.65,-.06],[-.04,.25,-.03]]
    settle[90:110]=[
        [-.02,-.24,-.06],[-.03,-.67,-.14],[-.08,-1.02,-.18],[-.13,-1.23,-.21],
        [-.43,-.77,-.13],[-.44,-.8,.06],[-.43,-.81,.27],[-.4,-.83,.46],
        [-.33,-.85,.57],[-.17,-.84,.53],[.06,.03,.31],[.39,2,-.14],
        [.67,3.45,-.63],[.61,1.95,-.85],[.33,-.6,-.8],[.07,-3.32,-.75],
        [-.08,-4.34,-.61],[-.12,-3.76,-.42],[-.1,-2.42,-.23],[-.04,-.98,-.08]]
    # The last stride accelerates the retimed chest twice. Carry the
    # turn through that hitch, but keep both the planted hips and the
    # acoustic startle on the original clock.
    from scipy.spatial.transform import Rotation
    chestYaw=Rotation.from_matrix(pose[:111,idx('Spine2'),:3,:3]).as_euler('YXZ',degrees=True)[:,0]
    follow=CubicSpline([84,91,98,104,110], [chestYaw[84],-43,-26,-9,chestYaw[110]],
                       bc_type=((1,chestYaw[84]-chestYaw[83]),(1,0.)))
    for f in range(110):
        m=pose[f]
        def wave(a,b,c,d):return ease(f,a,b)*(1-ease(f,c,d))
        extra=settle[f]+N*(115*(1-ease(f,22,44))+32*wave(3,21,22,36)-25*wave(49,57,59,67))+U*(50*(1-ease(f,10,22))+93*wave(10,24,39,54))
        # Flex both knees under the pickup, leaving the boot soles fixed.
        # The hip crosses the arches as the load moves away from the belt.
        upperBody=[i for i,n in enumerate(names) if not any(k in n for k in ('Leg','Foot','Toe','Knee'))]
        if np.any(extra) or f>90:
            m[upperBody,:3,3]+=extra
            for side in ('Left','Right'):
                thigh,shin,guard,boot=[idx(side+n) for n in ('UpLeg','Leg','KneeGuard','Foot')]
                old,knee,sole=[point(m,j) for j in [thigh,shin,boot]]
                socket=old+extra
                front=unit(m[boot,:3,:3]@(joints[idx(side+'ToeBase')]-joints[boot]))
                front=unit(front-Y*(front@Y))
                heading=unit(.86*front+.14*m[idx('Hips'),:3,2]+.11*np.cross(Y,front)*(1 if side=='Left' else -1))
                joint,_=bend(socket,sole,heading,np.linalg.norm(joints[shin]-joints[thigh]),np.linalg.norm(joints[boot]-joints[shin]))
                hinge=unit(np.cross(heading,sole-socket))
                def link_rotation(rest,posed):
                    axis=unit(posed)
                    r=align(rest,posed)
                    x=unit(r[:,0]-axis*(axis@r[:,0]))
                    return align(x,hinge)@r
                high=link_rotation(joints[shin]-joints[thigh],joint-socket)
                low=link_rotation(joints[boot]-joints[shin],sole-joint)
                m[thigh]=matrix(high,socket,joints[thigh])
                m[shin]=matrix(low,joint,joints[shin])
                m[guard]=matrix(spin(high,low,.56),joint,joints[shin])
        body=[j for j in upperBody if names[j]!='Hips']
        lean=1-ease(f,2,24)
        chest=point(m,idx('Spine'))
        square=turn(Y,-12*(1-ease(f,11,35))-11*wave(15,32,41,56))
        press=wave(49,59,61,73)
        seat=wave(26,36,39,47)
        across=turn(N,14*press+5*seat)@turn(U,-11*press-3*seat)
        m[body]=matrix(across@turn(U,-6*lean)@square,chest,chest)@m[body]
        delta=0.
        if f>84:
            # Move both shoulder sockets with the chest. Let the heavy
            # sleeves carry only part of the turn past the hips.
            delta=follow(f)-chestYaw[f]
            m[body]=matrix(turn(Y,delta),chest,chest)@m[body]
            for side,drag in (('Left',.48),('Right',.65)):
                chain=[i for i,n in enumerate(names) if n.startswith(side) and n[len(side):].startswith(('Arm','ForeArm','Elbow','Hand'))]
                pivot=point(m,idx(side+'Arm'))
                m[chain]=matrix(turn(Y,-drag*delta),pivot,pivot)@m[chain]
        look=point(m,idx('Neck'))
        # A small downbeat on "there", lift on "go", then let the
        # helmet settle into the collar before the eruption cuts him off.
        proud=13*wave(74,83,84,93)-6*wave(86,94,95,103)+4*wave(95,102,103,110)
        glance=square.T@across.T@turn(U,-21*lean+5*wave(12,22,29,40)-7*wave(41,52,54,65))
        glance=glance@turn(X,proud)@turn(Z,-6*wave(72,84,88,103))@turn(Y,-delta)
        for part in ('Neck','Head','HeadTop_End'):
            m[idx(part)]=matrix(glance,look,look)@m[idx(part)]
        head,chest=m[idx('Head')],m[idx('Spine2')]
        path=[]
        for k,p in enumerate(STATIONS):
            t=ramp(k/8,.015,.985)
            path.append(transform(head,p)*(1-t)+transform(chest,p)*t)
        for k in range(1,8):
            r=spin(head[:3,:3],chest[:3,:3],k/8)
            aim=align(r@(STATIONS[k+1]-STATIONS[k-1]),path[k+1]-path[k-1])
            m[idx('Breather_%02d'%k)]=matrix(aim@r,path[k],STATIONS[k])
        panel,offset=pane(f)
        for side,sign in [('Left',1),('Right',-1)]:
            left=sign==1
            arm,elbow,wrist,sleeve=[idx(side+n) for n in ('Arm','ForeArm','Hand','ElbowSleeve')]
            glove=[i for i,n in enumerate(names) if n.startswith(side+'Hand')]
            base=point(m,arm)
            at=point(m,wrist)
            joint=point(m,elbow)
            # Transport the planted glove as a whole, including the
            # separately articulated fingers from the pressure pose.
            contact=src[26]
            rot=contact[wrist,:3,:3]
            offsetHand=point(contact,wrist)-origin
            if left:
                # Lift with the high grip, pop the hand clear, and re-catch
                # lower while the carrier still has upward momentum.
                up=166*(1-ease(f,19,32))
                release=wave(19,25.5,25.5,32)
                down=ease(f,40,53)
                peel=wave(40,46.5,46.5,53)
                offsetHand+=Y*(up-135*down)+N*(44*release+34*peel)+U*(8*release+10*peel)
                twist=turn(N,-3-7*ease(f,19,32)+4*down-5*peel+3*release)
                thumbTip=14.15828-4.70541*ease(f,19,32)+2.58543*down
                air=release+peel
                pin=U*(-398)+Y*(-188+up-135*down)
                offsetHand=pin+twist@(offsetHand-pin)
                start,end=56,81
            else:
                down=ease(f,42,55)
                release=wave(42,48.5,48.5,55)
                extend=1-ease(f,6,18)
                air=release+wave(4,11,11,18)
                offsetHand+=U*(-2+7*down+14*extend)+Y*(-188*down+231*extend)+N*(39*release+27*wave(4,11,11,18))
                twist=turn(N,37*extend+31*down)
                start,end=58,84
            goal=origin+offset+panel@offsetHand
            target=panel@twist@rot
            # Lift the thumb before the rail goes past and pull the
            # wrist in first, with the fingers trailing the cuff.
            t=.5-.5*np.cos(np.pi*np.clip((f-start)/(end-start),0,1))
            out=wave(start,start+10,start+10,end)
            dest=goal*(1-t)+at*t+out*(N*(104 if left else 121)+Y*50)
            wristRot=spin(target,m[wrist,:3,:3],t)
            if f>=end:continue
            reach=dest-base
            u=joints[elbow]-joints[arm]
            v=joints[wrist]-joints[elbow]
            a,b=np.linalg.norm(u),np.linalg.norm(v)
            excess=np.linalg.norm(reach)-(a+b-25.)
            base+=unit(reach)*np.logaddexp(0,excess/17)*17
            # Keep the elbow below the wrist as the suit rotates and
            # blend to the arm swing without changing link lengths.
            pole=joint-point(m,arm)
            active=U*(15 if left else 55)-Y*216+N*66
            e,w=bend(base,dest,active*(1-t)+pole*t,a,b)
            angle=(32-32*ease(f,7,20)+13*ease(f,25,35)+4*wave(38,47,48,58)-8*wave(48,56,59,66)) if left else -51+34*ease(f,10,22)-6*wave(6,11,13,17)-41*wave(56,66,71,78)-13*wave(40,48,50,56)
            e=base+turn(unit(w-base),angle*(1-t))@(e-base)
            upper=align(m[arm,:3,:3]@u,e-base)@m[arm,:3,:3]
            fore=align(m[elbow,:3,:3]@v,w-e)@m[elbow,:3,:3]
            m[arm]=matrix(upper,base,joints[arm])
            m[elbow]=matrix(fore,e,joints[elbow])
            m[sleeve]=matrix(spin(upper,fore,.49),e,joints[elbow])
            # Thumb opposition and finger spread are solved in the local
            # frame of the glass. No dependence on the actor's world yaw.
            before=src[36 if left else 33]
            planted=matrix(wristRot@before[wrist,:3,:3].T,w,point(before,wrist))@before[glove]
            free=matrix(wristRot@m[wrist,:3,:3].T,w,at)@m[glove]
            m[glove]=planted
            thumb=[idx(side+'HandThumb'+str(j)) for j in range(1,5)]
            about=point(m,thumb[0])
            basis=wristRot@rot.T
            oppose=turn(N,-56-7*air if left else 84+4*air)
            if left:oppose=turn(U,thumbTip+10*air)@oppose
            m[thumb]=matrix(basis@oppose@basis.T,about,about)@m[thumb]
            for k,digit in enumerate(('Index','Middle','Ring','Pinky')):
                chain=[idx(side+'Hand'+digit+str(j)) for j in range(1,5)]
                atJoint=point(m,chain[0])
                fan=((-4,-1,2,6) if left else (8,2,-4,-10))[k]
                m[chain]=matrix(turn(basis@N,fan*(1+.6*air)),atJoint,atJoint)@m[chain]
                lag=(3,2,1,0)[k]
                force=(wave(lag,9+lag,13+lag,21) + wave(25+lag,34+lag,38,44+lag) +
                       .69*wave(46+lag,53+lag,56+lag,65))*(1-air)
                squeeze(m,joints,chain,-sign*wristRot[:,2],vertices[PADS[side][k]],-(8+1.6*k)*force)
                # Let each pad uncurl off the shoe before resetting.
                for j in range(3):
                    atJoint=point(m,chain[j])
                    arc=turn(wristRot[:,2],sign*(10+2*k)*(.27,.52,.21)[j]*air)
                    m[chain[j:]]=matrix(arc,atJoint,atJoint)@m[chain[j:]]
            planted=m[glove].copy()
            if t:
                for j,bone in enumerate(glove):
                    curl=ease(f,start+(3 if 'Index' in names[bone] else 1),end-2)
                    planted[j]=matrix(spin(planted[j,:3,:3],free[j,:3,:3],curl),
                       transform(planted[j],joints[bone])*(1-curl)+transform(free[j],joints[bone])*curl,joints[bone])
            m[glove]=planted
    # Use the glove as a hard boundary condition. Ease the two link
    # rotations in SO(3), then solve backward to the floating shoulder.
    for side,off in [('Left',56),('Right',58)]:
        arm,elbow,wrist,sleeve=[idx(side+n) for n in ('Arm','ForeArm','Hand','ElbowSleeve')]
        glove=[i for i,n in enumerate(names) if n.startswith(side+'Hand')]
        stop=94
        def fair(t,weight):
            D=np.diff(np.eye(len(t)),3,axis=0)
            A=weight*D.T@D
            return np.linalg.solve(np.eye(len(t))+A,t.reshape(len(t),-1)).reshape(t.shape)
        u,_,v=np.linalg.svd(fair(pose[:stop,[arm,elbow],:3,:3],260))
        h,_,k=np.linalg.svd(fair(pose[:stop,wrist,:3,:3],115))
        shoulders=fair(np.array([point(m,arm) for m in pose[:stop]]),420)
        for f,(upper,fore) in enumerate(u@v):
            m=pose[f]
            t=ease(f,off,off+10)
            weight=1-ease(f,stop-12,stop-1)
            upper=spin(m[arm,:3,:3],upper,weight)
            fore=spin(m[elbow,:3,:3],fore,weight)
            link=upper@(joints[elbow]-joints[arm])
            forearm=fore@(joints[wrist]-joints[elbow])
            w=point(m,wrist)
            socket=(1-t)*(w-link-forearm)+t*shoulders[f]
            socket=socket*weight+point(m,arm)*(1-weight)
            e=socket+link
            m[arm]=matrix(upper,socket,joints[arm])
            m[elbow]=matrix(fore,e,joints[elbow])
            m[sleeve]=matrix(spin(upper,fore,.49),e,joints[elbow])
            r=spin(m[wrist,:3,:3],h[f]@k[f],t*weight)
            m[glove]=matrix(r@m[wrist,:3,:3].T,e+forearm,w)@m[glove]
    free_wrist(pose,joints,names)
    return pose
