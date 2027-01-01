"""Check support and knee tracking in the delivered stream against GLB pivots."""
from inputs import Path, np, read_glb
import json
import subprocess
import sys

def gesture_spacing(sternum,knuckle):
    """Horizontal separation in the 1280-wide film, before refraction."""
    query="""import {stageSpace} from './stage-space.js'
const path=Array.from({length:12},(_,i)=>
    stageSpace({frame:244+i,yaw:0,pitch:0,pivot:3.91}))
console.log(JSON.stringify(path))"""
    folder=Path(__file__).resolve().parents[3]/'studies/ashfall'
    views=json.loads(subprocess.check_output(['node','--input-type=module','-e',query],cwd=folder))
    def horizontal(p,view):
        x,y,z=p+np.array(view['anchor'])-view['focus']
        a,b=view['yaw'],view['pitch']
        x,z=x*np.cos(a)+z*np.sin(a),z*np.cos(a)-x*np.sin(a)
        return 1152*x/(z*np.cos(b)+y*np.sin(b)+view['distance'])
    return min(float(horizontal(sternum[f],v)-horizontal(knuckle[f],v))
               for f,v in enumerate(views,244))

def evaluate(path):
    doc,read,_=read_glb(Path(__file__).resolve().parents[3]/'studies/ashfall/astronaut.glb')
    skin,=doc['skins']
    names=[doc['nodes'][n]['name'].split(':')[-1] for n in skin['joints']]
    matrices=np.fromfile(path,'<f4').reshape(361,len(names),4,4).transpose(0,1,3,2)
    binds=read(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float)
    rest=np.linalg.inv(binds)[:,:,3]*[1,-1,-1,1]
    def point(name):
        i=names.index(name)
        return (matrices[:,i]@rest[i])[:,:3]
    def unit(v):
        return v/np.linalg.norm(v,axis=1,keepdims=True)
    def angle(a,b):
        return np.degrees(np.arccos(np.clip((unit(a)*unit(b)).sum(1),-1,1)))
    # Record speed and change in speed per 24 Hz exposure. All angles
    # are from the delivered palette rather than authored control keys.
    def bend_stats(curve):
        return dict(min_deg=float(curve.min()),max_deg=float(curve.max()),
                    peak_step=float(abs(np.diff(curve)).max()),
                    peak_change=float(abs(np.diff(curve,2)).max()))
    contact=[]
    metrics={}
    # In lab space Y runs downwards. The hit should travel from
    # shoulder to hips, with a brief dip and a recovery over two boots.
    hip_track=point('Hips')
    drift=(hip_track[193:221]-hip_track[193])*1000
    metrics['ImpactShift']=drift[10].tolist()
    metrics['ShoulderLead']=float((point('LeftArm')[197,0]-point('LeftArm')[193,0])*1000-drift[4,0])
    assert metrics['ShoulderLead']>10
    across,down,back=metrics['ImpactShift']
    assert 75<across<105 and 15<down<35 and 30<back<55
    assert abs(drift[-1,1])<5
    for side in ['Left','Right']:
        hip,knee,ankle,toe=[point(side+n) for n in ('UpLeg','Leg','Foot','ToeBase')]
        axis=unit(ankle-hip)
        def plane(v):
            return v-axis*(axis*v).sum(1,keepdims=True)
        aim=toe-ankle
        aim[:,1]=0
        if side=='Right':
            # Lab +Z points away from the lens. His right toes go toward -X.
            yaw=np.degrees(np.arctan2(-aim[107:,0],-aim[107:,2]))
            metrics['RightTurnout']=float(yaw.mean())
            assert np.ptp(yaw)<.01 and 29<yaw.mean()<34
        # Compare directions in the plane perpendicular to the leg.
        pole=plane(knee-hip)
        error=angle(pole,plane(aim))
        flex=angle(knee-hip,ankle-knee)
        step=angle(pole[1:],pole[:-1])
        upper,elbow,hand=[point(side+n) for n in ('Arm','ForeArm','Hand')]
        # Measure the pickup and two relocations in the final frame
        # rate. Affected intervals now include the unweighted toss.
        held=np.r_[0:20,32:41,53:57] if side=='Left' else np.r_[0:5,18:43,55:59]
        thumb=point(side+'HandThumb4')-point(side+'HandThumb1')
        reach=point(side+'HandMiddle4')-hand
        span=point(side+'HandPinky4')-point(side+'HandIndex4')
        metrics[side+'Opposition']=bend_stats(angle(thumb,reach)[held])
        metrics[side+'Fan']=float(np.linalg.norm(span[held],axis=1).min()*1000)
        # Measure the flinch in the chest frame so turning towards the
        # rock cannot be mistaken for opening the elbows. The exported
        # rig has positive Y down and mirrored left/right palm bases.
        sign=1 if side=='Left' else -1
        outward=sign*matrices[:,names.index('Spine2'),:3,0]
        width=1000*((elbow-point('Spine2'))*outward).sum(axis=1)
        metrics[side+'Flare']=float(width[118:128].max()-width[111])
        if side=='Left':
            across=point('LeftHandIndex1')-point('LeftHandPinky1')
            palm=-unit(np.cross(point('LeftHandMiddle1')-hand,across))[:,1]
            metrics['PalmUp']=[float(palm[t]) for t in (224,250,280)]
            metrics['ShrugHeight']=[float(y) for y in 1000*(elbow-hand)[[224,250,280],1]]
            metrics['PickupWidth']=float(width[:41].min())
        metrics[side+'Rise']=float(1000*(hand[0,1]-hand[29,1]))
        metrics[side+'Set']=float(1000*(hand[55,1]-hand[39,1]))
        for label,joint in [('Wrist',hand),('Elbow',elbow)]:
            jerk=np.linalg.norm(np.diff(joint[:85]*1000,3,axis=0),axis=1)
            metrics[side+label+'LiftJerk']=float(jerk[:37].max())
            metrics[side+label+'PeelJerk']=float(jerk[37:].max())
        # Once the gloves brace, shoulders can still sink. Measure wrist
        # travel in the thigh frame through the last exhale.
        leg=matrices[334:,names.index(side+'UpLeg')].astype(float)
        local=np.einsum('fij,fj->fi',np.linalg.inv(leg),np.c_[hand[334:],np.ones(len(leg))])
        metrics[side+'SupportDrift']=float(np.linalg.norm(local-local[0],axis=1).max()*1000)
        offset=(hand-upper)[:,[0,2]]*1000
        for label,lo,hi in [('Follow',332,348),('Settle',352,360)]:
            path=offset[lo:hi+1]
            metrics[side+label]=float(np.linalg.norm(np.diff(path,axis=0),axis=1).sum())
        armFlex=angle(elbow-upper,hand-elbow)
        metrics[side+'Elbow']=bend_stats(armFlex)
        metrics[side+'PressFlexion']=armFlex[[0,12,24,39]].tolist()
        metrics[side+'Knee']=bend_stats(flex)
        # Include planted samples around each swing so an abrupt
        # transition to a stationary contact cannot hide at a cut.
        for joint,path in [('Knee',knee),('Ankle',ankle)]:
            jerk=np.linalg.norm(np.diff(path*1000,3,axis=0),axis=1)
            metrics[side+joint+'Jerk']=float(jerk.max())
        # The angle from forearm to middle metacarpal exposes wrist
        # kinks even with good pad clearance and an acceptable elbow arc.
        middle=point(side+'HandMiddle1')
        # Seated pane at frame 39. Project the hand into the plane of
        # the glass. Positive angles turn from the left rail toward up.
        tip=point(side+'HandMiddle4')
        ray=tip[39]-hand[39]
        tangent=unit(np.array([[.31,0.,.951]]))[0]
        metrics[side+'PaneAngle']=float(np.degrees(np.arctan2(-ray[1],-ray@tangent)))
        if side=='Right':
            # Rotate the fingertip ray back into the tilted pane basis.
            from performance import window_pose
            ray0=window_pose(0)[0].T@((tip[0]-hand[0])*[1,-1,-1])
            metrics['InitialPressAngle']=float(np.degrees(np.arctan2(ray0[1],-ray0@(tangent*[1,-1,-1]))))
        wrist=angle(hand-elbow,middle-hand)
        if side=='Left':
            # The palm must line up with the forearm within eight
            # frames of releasing the latch, even through the backswing.
            assert wrist[:57].max()<52 and wrist[56]<43 and wrist[64:86].max()<11
        metrics[side+'Wrist']=bend_stats(wrist)
        metrics[side+'Release']=bend_stats(wrist[56:85])
        rotations=matrices[:,names.index(side+'Hand'),:3,:3].astype(float)
        trace=(rotations[1:]*rotations[:-1]).sum((1,2))
        metrics[side+'GloveStep']=float(np.degrees(np.arccos(np.clip((trace-1)/2,-1,1))).max())
        boot=matrices[:,names.index(side+'Foot')]
        planted=np.max(np.abs(np.diff(boot,axis=0)),axis=(1,2))<1.e-6
        contact.append(planted)
        metrics[side]=dict(max_bend_to_toe_deg=error.max(),peak_frame=error.argmax(),
                           flex_min_deg=flex.min(),flex_max_deg=flex.max(),
                           largest_pole_step_deg=step.max(),last_moving_frame=np.where(~planted)[0][-1]+1)
    metrics['unsupported_intervals']=int(np.sum(~np.logical_or(*contact)))
    # A correct knee hinge can still hide a sideways fold. Measure the
    # finished bow in the common boot frame, independent of orbit angle.
    end=slice(320,361)
    feet=(point('LeftFoot')+point('RightFoot'))*.5
    toes=(point('LeftToeBase')+point('RightToeBase'))*.5
    def horizontal(v):
        return unit(v*np.array([1,0,1]))
    def lateral(name):
        return horizontal(matrices[end,names.index(name),:3,0])
    def project(v,axis):return (v*axis).sum(axis=1)*1000
    forward=horizontal((toes-feet)[end])
    across=np.cross(forward,[0,1,0])
    hinge=point('Hips')[end]
    bow=point('Head')[end]-hinge
    metrics['ClosingBow']={
        'max_hip_offset_mm':float(abs(project(hinge-feet[end],across)).max()),
        'max_side_mm':float(abs(project(bow,across)).max()),
        'min_forward_mm':float(project(bow,forward).min()),
        'max_twist_deg':float(angle(lateral('Hips'),lateral('Spine2')).max()),
        'max_thigh_yaw_deg':float(max(angle(lateral('Hips'),lateral(side+'UpLeg')).max()
                                     for side in ('Left','Right')))}
    chest=matrices[:,names.index('Spine2'),:3,:3]
    head=matrices[:,names.index('Head'),:3,:3]
    from scipy.spatial.transform import Rotation
    # Check the delivered acting beats independently of the control curves.
    # Pitch is positive down. In lab space yaw increases toward the pane.
    yaw,pitch,_=Rotation.from_matrix(head).as_euler('YXZ',degrees=True).T
    thorax=Rotation.from_matrix(chest).as_euler('YXZ',degrees=True)
    metrics['Dialogue']={
        'first_lift_deg':float(pitch[82]-pitch[96]),
        'turn_accel_deg_per_frame2':float(abs(np.diff(thorax[84:111,0],2)).max()),
        'flinch_deg':float(thorax[118,1]-thorax[110,1]),
        'hip_dip_mm':float(1000*(hip_track[121,1]-hip_track[110,1])),
        'min_palm_spacing_px':gesture_spacing(point('Spine2'),point('LeftHandIndex1')),
        'wrist_apex_frames':[230+int(point(side+'Hand')[230:260,1].argmin())
                             for side in ('Right','Left')],
        'look_back_deg':float(yaw[300]-yaw[293]),
        'last_nod_deg':float(pitch[337]-pitch[329]),
        'recovery_mm':float(1000*(point('Head')[343,1]-point('Head')[360,1]))}
    # Elbow flexion alone misses axial roll. Compare angular velocity
    # vectors in a common world basis so a direction reversal counts too.
    for name in ('LeftArm','RightArm','LeftForeArm','RightForeArm','Head','Neck','LeftFoot','RightFoot'):
        r=Rotation.from_matrix(matrices[:,names.index(name),:3,:3].astype(float))
        v=(r[1:]*r[:-1].inv()).as_rotvec(degrees=True)
        metrics[name+'Motion']={key:float(np.linalg.norm(np.diff(v,n=i,axis=0),axis=1).max())
                                 for i,key in enumerate(('step','change','jerk'))}
    # Isolate the overhead pass and the recoil from the intentionally
    # faster startle. Include the centre of the flexible breathing hose.
    for segment,start,stop in [('Overhead',153,181),('Deflection',181,216)]:
        for name in ('Head','Neck','Breather_04'):
            r=Rotation.from_matrix(matrices[start:stop+1,names.index(name),:3,:3].astype(float))
            v=(r[1:]*r[:-1].inv()).as_rotvec(degrees=True)
            metrics[segment+name]=float(np.linalg.norm(np.diff(v,2,axis=0),axis=1).max())
    # Measure the turn in the lab, independently of camera movement.
    # World yaw falls as the visor leaves the rail. Count any turn back.
    for name,track in [('Visor',head),('Chest',chest)]:
        yaw=Rotation.from_matrix(track[45:107]).as_euler('YXZ',degrees=True)[:,0]
        metrics[name+'ReverseDeg']=float(np.maximum(np.diff(yaw),0).sum())
        crossing=np.flatnonzero(yaw<40)
        metrics[name+'Cross40']=int(45+crossing[0]) if len(crossing) else None
    rel=chest.transpose(0,2,1)@head
    # Measure true relative angular speed through the catch. A change
    # of axis at constant bend would escape a scalar arc derivative.
    pursuit=Rotation.from_matrix(rel[153:217])
    metrics['CatchStep']=float(np.degrees((pursuit[1:]*pursuit[:-1].inv()).magnitude()).max())
    # A neck can exceed its intended arc even if each Euler
    # component passes separately. Measure the combined turn too.
    metrics['LandingArc']=float(np.degrees(Rotation.from_matrix(rel[195:217]).magnitude()).max())
    metrics['CollarArc']=bend_stats(Rotation.from_matrix(rel).magnitude()*180/np.pi)
    for axis,values in zip(('Yaw','Pitch','Roll'),Rotation.from_matrix(rel).as_euler('YXZ',degrees=True).T):
        metrics['Visor'+axis]=bend_stats(values)
    return metrics

if __name__=='__main__':
    report=evaluate(Path(__file__).resolve().parents[3]/'studies/ashfall/take.bin')
    if len(sys.argv)>1:print('Comparison',evaluate(sys.argv[1]))
    print('Delivered',report)
    beats=report['Dialogue']
    assert 26<beats['first_lift_deg']<38 and beats['turn_accel_deg_per_frame2']<.85,beats
    assert 4<beats['flinch_deg']<10 and 4<beats['hip_dip_mm']<12,beats
    far,near=beats['wrist_apex_frames']
    assert 234<=far<near<=248 and near-far>=4 and beats['min_palm_spacing_px']>135,beats
    assert 8<beats['look_back_deg']<18 and 8<beats['last_nod_deg']<16,beats
    assert 15<beats['recovery_mm']<40,beats
    assert not report['unsupported_intervals']
    bow=report['ClosingBow']
    assert bow['max_hip_offset_mm']<20 and bow['max_side_mm']<55,bow
    assert bow['min_forward_mm']>280 and bow['max_twist_deg']<6,bow
    assert bow['max_thigh_yaw_deg']<18,bow
    assert report['VisorReverseDeg']<.1 and report['ChestReverseDeg']<.5
    assert 62<=report['VisorCross40']<=69 and 80<=report['ChestCross40']<=93
    # Keep a bend in reserve while lifting, absorb the load and let
    # the arm begin to straighten as the pane reaches the seal.
    start,mid,press,seat=report['LeftPressFlexion']
    assert 32<start<mid<82 and 86<press<100 and 48<seat<press
    assert 38<report['InitialPressAngle']<45
    assert -6<report['LeftPaneAngle']<6
    assert 76<report['RightPaneAngle']<83
    assert report['PickupWidth']>225
    assert report['LeftFlare']>45 and report['RightFlare']>10
    wait,ask,drop=report['PalmUp']
    assert wait<-.5 and ask>.6 and drop<0
    wait,ask,drop=report['ShrugHeight']
    assert wait<0 and ask>35 and drop<-175
    for side in ['Left','Right']:
        m=report[side]
        assert m['max_bend_to_toe_deg']<16
        assert 5<m['flex_min_deg']<m['flex_max_deg']<85
        assert m['largest_pole_step_deg']<10
        assert m['last_moving_frame']<=107
        assert 78<report[side+'Opposition']['min_deg']<=report[side+'Opposition']['max_deg']<95
        assert 132<report[side+'Fan']<160
        assert 480<report[side+'Rise']<690
        assert 105<report[side+'Set']<205
        for joint in ('Elbow','Wrist'):
            assert report[side+joint+'LiftJerk']<8
            assert report[side+joint+'PeelJerk']<8
        knee=report[side+'Knee']
        assert knee['peak_step']<4.1 and knee['peak_change']<1.8,(side,knee)
        assert report[side+'KneeJerk'] < (8.5 if side=='Left' else 6.5),side
        assert report[side+'AnkleJerk'] < (7.1 if side=='Left' else 6.2),side
        # Include the two stationary samples either side of each swing.
        # A steady ankle position can still conceal a snap in the sole.
        assert report[side+'FootMotion']['jerk']<(.6 if side=='Left' else .9),side
        assert report[side+'Wrist']['max_deg']<70
        assert report[side+'Release']['max_deg']<62
        assert report[side+'GloveStep']<11
        assert report[side+'SupportDrift']<3
        assert report[side+'Settle']<9

        for joint,limit in [('Elbow',115),('Knee',85)]:
            bend=report[side+joint]
            assert 10 < bend['min_deg'] < bend['max_deg'] < limit
            assert bend['peak_step'] < 11 and bend['peak_change'] < 6
    for axis,limit in [('Yaw',84),('Pitch',65),('Roll',18)]:
        visor=report['Visor'+axis]
        assert max(abs(visor['min_deg']),abs(visor['max_deg'])) < limit
        assert visor['peak_step'] < 10 and visor['peak_change'] < 5

    # All values are per exposure at the 24 Hz authoring rate.
    for name in ('LeftArm','RightArm','LeftForeArm','RightForeArm'):
        turn=report[name+'Motion']
        assert turn['step']<12.5 and turn['change']<2.5 and turn['jerk']<2.5,(name,turn)
    assert report['CatchStep']<8.7 and report['LandingArc']<74
    assert report['OverheadHead']<.72 and report['DeflectionHead']<.67
    assert report['CollarArc']['max_deg']<91,report['CollarArc']
    assert report['RightForeArmMotion']['jerk']<1.2
    assert report['HeadMotion']['change']<3.4 and report['NeckMotion']['change']<2.2
    assert report['HeadMotion']['jerk']<2.55
    assert report['NeckMotion']['jerk']<1.55

    for segment,limits in [('Overhead',(1.05,.65,2.1)),('Deflection',(.85,.5,1.1))]:
        for name,limit in zip(('Head','Neck','Breather_04'),limits):
            assert report[segment+name]<limit,(segment,name,report[segment+name])
