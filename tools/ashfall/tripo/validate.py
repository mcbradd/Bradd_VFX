"""Compare the published GLB and browser palette on every native frame."""
from inputs import np, Rotation, HERE, sys, Path, Suit, read_glb
from build import TARGET
import json,subprocess

def projectiles():
    """Use actual launch and fragment paths, in lab metres, positive Y down."""
    query="""import {flightPoint,radius,gravity,impactPoint} from './flight-world.js'
import {pieces,position,orientation,strike} from './spall.js'
const fragments=pieces()
const radii=fragments.map(p=>Math.max(...p.tris.flatMap(t=>t.corners.map(v=>Math.hypot(...v)))))
const row=f=>[
    ...(f<=181 ? [[...flightPoint([0,0,0],f),radius]]:[]),
    ...(f>=181 ? fragments.map((p,id)=>[...position(impactPoint,gravity,id,f),radii[id]]) : [])
]
const wedge=fragments[strike.id]
strike.vertices=Array.from({length:7},(_,i)=>
    wedge.tris.flatMap(t=>t.corners.map(orientation(wedge,strike.frame-3+i))))
console.log(JSON.stringify([strike,Array.from({length:361},(_,f)=>f<111?[]:row(f))]))"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',query],cwd=TARGET))

def opening_views():
    """Sample the film camera through the release at native frame times."""
    query="""import {stageSpace} from './stage-space.js'
const views=Array.from({length:60},(_,frame)=>{
    const d=Math.max(0,(frame-36)/86)
    return stageSpace({frame,yaw:0,pitch:0,pivot:1.59+2.32*d*d*(3-2*d)})
})
console.log(JSON.stringify(views))"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',query],cwd=TARGET))

def frame_margin(points,view):
    """Minimum projected edge clearance at 1280x704 before heat refraction."""
    x,y,z=(points*[.001,-.001,-.001]+np.array(view['anchor'])-view['focus']).T
    a,b=view['yaw'],view['pitch']
    x,z=x*np.cos(a)+z*np.sin(a),z*np.cos(a)-x*np.sin(a)
    y,z=y*np.cos(b)-z*np.sin(b),z*np.cos(b)+y*np.sin(b)+view['distance']
    assert z.min()>0
    return float(min(640-1152*np.abs(x/z).max(),352-1152*np.abs(y/z).max()))

def joint_motion(names,world,stream):
    """Regression limits for this take at 24 fps, measured after export."""
    def index(node):return names.index('mixamorig:'+node)
    def unit(v):return v/np.linalg.norm(v,axis=1,keepdims=True)
    result={}
    for side in ('Left','Right'):
        for label,chain,limit,step in [
            ('Knee',('UpLeg','Leg','Foot'),85,4.5),
            ('Elbow',('Arm','ForeArm','Hand'),102,6.5)]:
            a,b,c=[world[:,index(side+n),:3,3] for n in chain]
            dot=(unit(b-a)*unit(c-b)).sum(axis=1)
            flex=np.degrees(np.arccos(np.clip(dot,-1,1)))
            change=abs(np.diff(flex)).max()
            assert 15<flex.min() and flex.max()<limit and change<step,(side,label,change)
            result[side+label]=dict(min_deg=float(flex.min()),max_deg=float(flex.max()),
                max_step_deg=float(change))
    # Skin transforms remove bind orientation. Compare relative rotations
    # on SO(3) so an Euler wrap cannot masquerade as a one-frame snap.
    def rot(node):return Rotation.from_matrix(stream[:,index(node),:3,:3])
    for parent,child,limit,step in [('Spine2','Neck',47,5),('Neck','Head',55,6),
                                    ('Spine2','Head',88,9.6)]:
        r=rot(parent).inv()*rot(child)
        excursion=np.degrees(r.magnitude()).max()
        change=np.degrees((r[:-1].inv()*r[1:]).magnitude()).max()
        assert excursion<limit and change<step,(parent,child,excursion,change)
        result[parent+'To'+child]=dict(max_deg=float(excursion),max_step_deg=float(change))
    return result

def validate(low):
    suit=Suit(low)
    doc,read,digest=read_glb(TARGET/'astronaut.glb')
    prim,=doc['meshes'][0]['primitives']
    data={name:read(k) for name,k in prim['attributes'].items()}
    assert np.array_equal(data['TEXCOORD_0'],suit.uv)
    assert np.array_equal(data['POSITION'],(suit.points*.001).astype('f'))
    faces=read(prim['indices']).reshape(-1,3)
    order=lambda a:a[np.lexsort(a.T)]
    assert np.array_equal(order(faces),order(suit.faces))
    skin,=doc['skins']
    names=[doc['nodes'][key]['name'] for key in skin['joints']]
    assert len(names)==76 and names[:65]==[n['name'] for n in suit.nodes]
    weights=data['WEIGHTS_0']
    ids=data['JOINTS_0']
    assert np.all(weights>=0) and abs(weights.sum(1)-1).max()<1.e-6
    assert ids.max()<len(names)
    assert all(float(weights[ids==names.index('Breather_%02d'%j)].sum())>0 for j in range(1,8))
    for key in ['TANGENT','NORMAL']:
        assert np.max(abs(np.linalg.norm(data[key][:,:3],axis=1)-1))<1.e-6
    assert np.max(abs((data['TANGENT'][:,:3]*data['NORMAL']).sum(1)))<1.e-6
    anim,=doc['animations']
    local=np.tile(np.eye(4),(361,len(names),1,1))
    assert len(anim['channels'])==2*len(names)
    for c in anim['channels']:
        sampler=anim['samplers'][c['sampler']]
        assert abs(24*read(sampler['input'])-np.arange(361)).max()<.0001
        j=c['target']['node']
        v=read(sampler['output'])
        if c['target']['path']=='translation':local[:,j,:3,3]=v
        else:
            assert (v[1:]*v[:-1]).sum(1).min()>0
            local[:,j,:3,:3]=Rotation.from_quat(v).as_matrix()
    for j,node in enumerate(doc['nodes']):
        for child in node.get('children',[]):
            assert child>j
            local[:,child]=local[:,j]@local[:,child]
    binds=read(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    axis=np.diag([1,-1,-1,1])
    raw=np.fromfile(TARGET/'take.bin','<f4').reshape(361,len(names),4,4)
    stream=axis@raw.transpose(0,1,3,2)@axis
    err=abs(local@binds-stream)
    assert err.max()<.00001
    sys.path.insert(0,str(HERE.parent/'operator'))
    from fit import hatch,clearance,section
    from performance import window_pose
    from installation import handle
    tilt,hinge=handle()
    a,b=np.vstack([faces[:,[i,(i+1)%3]] for i in range(3)]).T
    length=lambda p,a=a,b=b:np.linalg.norm(p[a]-p[b],axis=1)
    rest=length(suit.points)
    peak=np.zeros(len(rest))
    # Check the deformed pads and tread, not just the end effector.
    withdrawal={}
    regrip={}
    pads={}
    contacts={}
    slip={}
    soles={}
    plants={'Left':[(0,44),(60,77),(93,360)],
            'Right':[(0,61),(76,94),(107,360)]}
    for side in plants:
        foot=names.index('mixamorig:'+side+'Foot')
        mask=(ids[:,0]==foot)&(weights[:,0]>.5)
        soles[side]=mask&(suit.points[:,1]<suit.points[mask,1].min()+5)
        assert soles[side].sum()>5
    tread={side:[] for side in plants}
    # A hanging glove can disappear into a pouch even with a valid
    # elbow angle. Sample deformed vertices independently on both sides.
    from scipy.spatial import cKDTree
    body=np.array([not any(k in names[i] for k in
                   ('Hand','Arm','Elbow','Shoulder','Breather')) for i in ids[:,0]])
    gloves={side:np.array([side+'Hand' in names[i] for i in ids[:,0]]) for side in plants}
    contact={side:[] for side in plants}
    thigh={side:np.array([side+'UpLeg' in names[i] for i in ids[:,0]]) for side in plants}
    hanging={side:(np.inf,None) for side in plants}
    cuffs={side:np.array([side+'ForeArm' in names[i] for i in ids[:,0]]) for side in plants}
    cuff_gap={side:(np.inf,None) for side in plants}
    views=opening_views()
    framed={**gloves,'Helmet':np.array(['Head' in names[i] for i in ids[:,0]])}
    margins={}
    lift={}
    peel={}
    retreat={}
    tracking={}
    holds={}
    releases={}
    strike,spheres=projectiles()
    closest={}
    assert len(spheres)==361 and len(spheres[181])==11
    # Compare every posed vertex to conservative bounding spheres for
    # the solid pieces. The thin liquid film and glass are separate.
    def check_sphere(frame,kind,p,sphere):
        center=np.array(sphere[:3])*[1000,-1000,-1000]
        q=p-center
        gap=float(np.sqrt(np.einsum('ij,ij->i',q,q).min())-1000*sphere[3])
        assert gap>0,(kind,frame,gap)
        closest[kind]=min(closest.get(kind,(np.inf,0)),(gap,frame))
    def check_cuff(frame,p,sphere):
        # Near contact the bounding ball includes empty space outside the
        # chipped wedge. Test its oriented convex envelope against the suit.
        from scipy.spatial import ConvexHull
        dt=frame-strike['frame']
        axes=np.array([1000,-1000,-1000])
        center=sphere[:3]*axes
        hull=ConvexHull(np.array(strike['vertices'][dt+3])*axes)
        near=np.flatnonzero(np.linalg.norm(p-center,axis=1)<450)
        h=hull.equations
        gap=((p[near]-center)@h[:,:3].T+h[:,3]).max(1)
        if dt==0:
            vertex=near[gap.argmin()]
            assert cuffs['Left'][vertex] and abs(gap.min())<2,(vertex,gap.min())
            error=np.linalg.norm(p[vertex]-strike['contact']*axes)
            assert error<3,error
            assert np.all(cuffs['Left'][near[gap<1]]),'Off-target contact'
            closest['cuff_contact_error']=(float(error),frame)
        else:
            assert gap.min()>5,(frame,gap.min())
            closest['cuff_approach']=min(closest.get('cuff_approach',(np.inf,0)),(float(gap.min()),frame))
    for frame,matrix in enumerate(stream):
        v=np.einsum('ij,ijkl->ikl',weights,matrix[ids])
        p=np.einsum('ijk,ik->ij',v[:,:3,:3],suit.points)+1000*v[:,:3,3]
        peak=np.maximum(peak,length(p)-rest)
        if frame<len(views):
            for part,mask in framed.items():
                # The carrier rises into frame. Only its near glove
                # enters from below, before the exchange of grips.
                if part=='Left' and frame<16:continue
                gap=frame_margin(p[mask],views[frame])
                margins[part]=min(margins.get(part,(np.inf,None)),(gap,frame))
                assert gap>24,(part,frame,gap)
        # The shallowest clearance can occur before the crossing steps.
        # Keep the glove release, retreat and flight minima separate.
        if frame<196:
            gaps=lift if frame<39 else peel if frame<64 else retreat if frame<110 else tracking
            tree=cKDTree(p[body])
            for part,masks,minimum in [('Glove',gloves,25),('Cuff',cuffs,12)]:
                for side,mask in masks.items():
                    gap=float(tree.query(p[mask])[0].min())
                    key=side+part
                    gaps[key]=min(gaps.get(key,(np.inf,None)),(gap,frame))
                    assert gap>minimum,(key,frame,gap)
        if frame>181:
            tree=cKDTree(p[body])
            for side,mask in gloves.items():
                # During the sigh each glove rests on its own thigh.
                # Keep the full clearance check against belt, opposite leg
                # and torso. Independently measure the intended contacts.
                keep=tree
                if frame>=305:
                    keep=cKDTree(p[body&~thigh[side]])
                    distance=float(cKDTree(p[thigh[side]]).query(p[mask])[0].min())
                    if frame>=334:
                        assert distance<5,(side,frame,distance)
                        contact[side].append(distance)
                gap=float(keep.query(p[mask])[0].min())
                hanging[side]=min(hanging[side],(gap,frame))
                assert gap>20,(side,frame,gap)
                if frame>=227:
                    cuff=float(tree.query(p[cuffs[side]])[0].min())
                    cuff_gap[side]=min(cuff_gap[side],(cuff,frame))
                    assert cuff>12,(side,frame,cuff)
        for side in plants:tread[side].append(p[soles[side]])
        for i,sphere in enumerate(spheres[frame]):
            if i==strike['id'] and abs(frame-strike['frame'])<=3:
                check_cuff(frame,p,sphere)
                continue
            kind='incoming' if frame<=181 and i==0 else 'fragments'
            check_sphere(frame,kind,p,sphere)
        if frame<=80:
            separation=cKDTree(p[gloves['Left']]).query(p[gloves['Right']])[0].min()
            assert separation>20,(frame,separation)
            panel=window_pose(frame)
            h=hatch(frame=frame,panel=panel)
        for hand,rests in [('LeftHand',[(0,19),(32,40),(53,56)]),
                           ('RightHand',[(0,4),(18,42),(55,58)])]:
            if frame>80:continue
            off=rests[-1][1]
            mask=np.array([hand in names[i] for i in ids[:,0]])
            gap,zone=clearance(h,section(p[mask]),panel)
            # The moving shoe has a 4 mm bevel and clipped corners.
            # Test the top and bevel separately from the fixed jamb.
            rotation,offset=panel
            center=offset+np.array([-1280.,1597.,940.])
            from performance import U,Y,N
            in_pane=(p[mask]-center)@rotation
            u,y,z=(((in_pane-hinge)@tilt+hinge)@np.stack([U,Y,N]).T).T
            du,dy=abs(u+398),abs(y+172)
            border=np.maximum.reduce([du-45,dy-278,(du+dy-315)/2])
            shoe=z-51+np.maximum(border,0)
            closer=(border<=4)&(shoe<gap)
            gap[closer]=shoe[closer]
            zone[closer]=18
            # Plane of the opposing rest. Both fingers and thumb can
            # reach it while airborne, so test the entire glove.
            du,dy=abs(u+293),abs(y+97)
            rest_z=z+.48*(u+280)-34
            closer=(du<=51)&(dy<=316)&(du+dy<=354)&(rest_z<gap)
            gap[closer]=rest_z[closer]
            zone[closer]=19
            closest_pad=float(gap.min())
            # Once the fingers have peeled off, the descending cuff can
            # still catch the rail. No projected overlap gives +infinity.
            if frame>off+5:
                assert closest_pad>10,(hand,frame,closest_pad)
                if np.isfinite(closest_pad):
                    withdrawal[hand]=min(withdrawal.get(hand,(np.inf,0)),(closest_pad,frame))
                continue
            assert np.isfinite(closest_pad) and closest_pad>0,(hand,frame,closest_pad)
            # Track every change of grip, including the smaller one
            # after seating. Begin each hold with a new material point.
            for (_,a),(b,_) in zip(rests,rests[1:]):
                if a<=frame<=b:
                    regrip.setdefault(hand+str(a),[]).append(closest_pad)
            first=next((a for a,b in rests if a<=frame<=b),None)
            if first is not None:
                assert zone[gap.argmin()] in ((18,19) if hand=='LeftHand' else (1,)),(hand,frame,zone[gap.argmin()])
                holds.setdefault(hand,[]).append(closest_pad)
                for digit in ('Index','Middle','Ring','Pinky','Thumb'):
                    vertices=np.array([hand+digit+'3' in names[i] for i in ids[mask,0]])
                    nearest=np.where(vertices,gap,np.inf).argmin()
                    assert vertices[nearest]
                    # Track one material point per distal pad through
                    # the lift. A fresh closest point can hide sliding.
                    key=hand+digit
                    part=1 if hand=='RightHand' else 19 if digit=='Thumb' else 18
                    rotation,offset=panel
                    center=offset+np.array([-1280.,1597.,940.])
                    if frame==first:
                        contacts[key]=(nearest,rotation.T@(p[mask][nearest]-center))
                    fixed,origin=contacts[key]
                    assert zone[nearest]==zone[fixed]==part,(key,frame)
                    delta=rotation.T@(p[mask][fixed]-center)-origin
                    slip[key]=max(slip.get(key,0.),float(np.linalg.norm(delta)))
                    assert slip[key]<.1,(key,frame,slip[key])
                    pads.setdefault(hand+digit,[]).append(float(gap[nearest]))
            if frame>=off:releases.setdefault(hand,[]).append(closest_pad)
    assert len(regrip)==4
    for key,arc in regrip.items():
        apex=int(np.argmax(arc))
        assert arc[0]<.75 and arc[-1]<.75 and 20<arc[apex]<65,(key,arc)
        assert 4<=apex<=9 and np.all(np.diff(arc[:apex+1])>0) and np.all(np.diff(arc[apex:])<0),(key,arc)
    assert len(withdrawal)==2
    for hand,path in releases.items():
        assert len(path)==6 and min(np.diff(path))>0,(hand,path)
    for gaps in holds.values():assert min(gaps)>0 and max(gaps)<4,gaps
    max_gap={digit:max(gaps) for digit,gaps in pads.items()}
    for digit,gap in max_gap.items():
        assert gap<.75,(digit,gap)
    drift={}
    clearance={}
    for side,intervals in plants.items():
        values=np.asarray(tread[side])
        drift[side]=[float(np.linalg.norm(values[i:j+1]-values[i],axis=2).max())
                     for i,j in intervals]
        assert max(drift[side])<.5,(side,drift[side])
        # Every airborne sample must clear the deck. Check both sides of
        # the boot roll and catch overly high lifts or a second bounce.
        clearance[side]=[]
        for (_,start),(end,_) in zip(intervals,intervals[1:]):
            height=values[start:end+1,:,1].min(axis=1)
            apex=int(height.argmax())
            assert min(height[1:-1])>0 and 30<height[apex]<60,(side,start,height)
            assert np.all(np.diff(height[:apex+1])>0) and np.all(np.diff(height[apex:])<0),(side,start,height)
            clearance[side].append((start+apex,float(height[apex])))
    # Catch broken geodesic assignments such as a holster that follows the hand.
    assert np.percentile(peak,99)<16 and peak.max()<60
    print(json.dumps(dict(sha256=digest,triangles=len(faces),poses=len(stream),
        joint_motion=joint_motion(names,local,stream),
        regrip_mm=regrip,pad_gap_max_mm=max_gap,pad_slip_mm=slip,sole_displacement_mm=drift,swing_apex_frame_mm=clearance,
        lift_clearance_mm_frame=lift,release_clearance_mm_frame=peel,tracking_clearance_mm_frame=tracking,
        opening_margin_px_frame=margins,retreat_mm_frame=retreat,cuff_body_mm_frame=cuff_gap,glove_body_mm_frame=hanging,thigh_contact_mm=contact,projectile_clearance_mm_frame=closest,release_mm=releases,
        withdrawal_mm_frame=withdrawal,
        max_matrix_error=float(err.max()),glove_clearance_mm={k:[min(g),max(g)] for k,g in holds.items()},
        edge_growth_mm_p95_p99_max=np.percentile(peak,[95,99,100]).tolist()),indent=2))

if __name__=='__main__':
    validate(Path(sys.argv[1]))
