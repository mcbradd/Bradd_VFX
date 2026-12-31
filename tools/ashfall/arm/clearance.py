"""Blender background review of exported source triangles through the test sweep."""
import bpy, numpy as np, json, sys
from mathutils.bvhtree import BVHTree
from mathutils import Quaternion
from pathlib import Path
from collections import Counter
work=Path(sys.argv[sys.argv.index('--')+1])
data=json.loads((work/'assembly.json').read_text())
parts={p['name']:p for p in data['parts']}
order=list(data['joints'])
def surface(p):
    points=np.asarray(p['verts'])*1000
    f=[]
    for a in p['faces']:
        if len(a)==4 and np.linalg.norm(points[a[1]]-points[a[3]])<np.linalg.norm(points[a[0]]-points[a[2]]):
            a=a[1:]+a[:1]
        f.extend((a[0],a[i],a[i+1]) for i in range(1,len(a)-1))
    return points,np.array(f),np.array(p['weights']),np.array(p['bones'])
def pose(frame):
    mats={};palette=[]
    for key,(pos,q) in data['tracks'][frame].items():
        m=np.eye(4)
        m[:3,3]=np.array(pos)*1000
        m[:3,:3]=np.array(Quaternion([q[3],*q[:3]]).to_matrix())
        j=data['joints'][key]
        a=mats[key]=mats.get(j['parent'],np.eye(4))@m
        out=a.copy();out[:3,3]-=a[:3,:3]@j['origin'];palette.append(out)
    return np.array(palette)
geometry={key:surface(p) for key,p in parts.items()}
def tree(name,matrix):
    v,t,w,b=geometry[name]
    if parts[name]['rigid']:
        a=matrix[order.index(parts[name]['rigid'])]
        x=v@a[:3,:3].T+a[:3,3]
    else:
        a=np.einsum('ij,ijkl->ikl',w,matrix[b])
        x=np.einsum('ijk,ik->ij',a[:,:3,:3],v)+a[:,:3,3]
    return BVHTree.FromPolygons(x.tolist(),t.tolist(),all_triangles=True)
failures=[]
summary=Counter()
full='hips' in order
groups=['Pressure_Sleeve','Glove_Liner']
opposing=['Cup_Shell','Cup_Bezel','Cup_Impact']+[n for n in parts if n.startswith(('Shell_UpperArmPlate','Bracer_Plate','Bracer_Cheek','Bracer_OuterCheek','Bracer_Channel','Bracer_Splint','Bracer_WristSleeve','Shell_UpperArmLiner','Glove_Shell'))]
interfaces=[]
def pieces(prefix, suffix=None):
    result=[n for n in parts if n.startswith(prefix) and (not suffix or n.endswith(suffix))]
    assert result, (prefix,suffix)
    return result

if full:
    # Check moving interfaces in addition to individual meshes. A clear
    # rest pose does not guarantee the two rows of bags clear on a bow.
    cargo=pieces('Cargo_', ('_Bag','_Flap'))
    cheek=pieces(('L_Shell_','R_Shell_'), ('FrontCheek','FrontLip'))
    interfaces=[
        (pieces(('Breast_Return','Breast_Rib','Sternum_Bridge','Breast_Hem')),cargo),
        (cargo,pieces('Hip_', ('_Bag','_Flap'))),
        (cheek,pieces(('Yoke_Web','Yoke_Pad','Breast_Flare','Helmet_BreathingHose'))),
        (cheek,['L_Pressure_Sleeve','R_Pressure_Sleeve']),
    ]
    groups=['L_Pressure_Sleeve','R_Pressure_Sleeve','L_Glove_Liner','R_Glove_Liner',
            'LegPressureL','LegPressureR','Helmet_Bellows',*pieces('Helmet_BreathingHose')]
    opposing=[]
pairs=[(a,b) for left,right in interfaces for a in left for b in right]
tracked=sorted(set(groups+opposing).union(n for pair in pairs for n in pair))
# The wrist and dorsal plates have separate rigid owners. Self-intersection
# tests on either mesh alone miss a bent wrist disappearing into the cuff.
# Each pair is checked on its own arm, in the bench and the assembled take.
hand_pairs=[]
for side in (('L_','R_') if full else ('',)):
    wrist=pieces((side+'Bracer_Wrist',side+'Bracer_Lock',side+'Bracer_Latch',side+'Bracer_Grip'))
    glove=pieces(side+'Glove_')
    hand_pairs.extend((a,b) for a in wrist for b in glove)
    # Check guards and pads against their neighbours. The webbing between
    # fingers is already part of the connected liner's self-intersection test.
    digits=[pieces(side+'Glove_'+digit,('Knuckle','Guard','Nail','Pad'))
            for digit in ('Thumb','Index','Middle','Ring','Little')]
    for left,right in zip(digits,digits[1:]):
        hand_pairs.extend((a,b) for a in left for b in right)

# Batch tight posed bounds before constructing triangle trees. A cuff
# rarely gets near any fingertip, even in the deepest bend.
hand_names=sorted(set(n for pair in hand_pairs for n in pair))
hand_index={n:i for i,n in enumerate(hand_names)}
hand_a,hand_b=np.array([(hand_index[a],hand_index[b]) for a,b in hand_pairs]).T
counts=[len(geometry[k][0]) for k in hand_names]
starts=np.cumsum([0]+counts[:-1])
verts,_,weights,bones=zip(*(geometry[k] for k in hand_names))
hand_vertices=np.concatenate(verts)
hand_weights=np.concatenate(weights)
hand_bones=np.concatenate(bones)
def candidates(matrix):
    skin=np.einsum('ij,ijkl->ikl',hand_weights,matrix[hand_bones])
    p=np.einsum('ijk,ik->ij',skin[:,:3,:3],hand_vertices)+skin[:,:3,3]
    low=np.minimum.reduceat(p,starts,axis=0)
    high=np.maximum.reduceat(p,starts,axis=0)
    overlap=(low[hand_a]<=high[hand_b])&(low[hand_b]<=high[hand_a])
    for i in np.flatnonzero(overlap.all(axis=1)):
        yield hand_pairs[i]

rigid=[k for k in parts if parts[k]["rigid"]]
for frame in range(len(data['tracks'])):
    m=pose(frame)
    trees={k:tree(k,m) for k in tracked}
    # Rigid transforms preserve intersections, so one pose covers each hard part.
    for k in groups+(rigid if frame==0 else []):
        t=geometry[k][1]
        bvh=trees[k] if k in trees else tree(k,m)
        hits=[(a,b) for a,b in bvh.overlap(bvh) if a<b and not set(t[a]).intersection(t[b])]
        if hits:
            failures.append((frame,k,len(hits),hits[0]));summary[k]+=1
    for a,b in (*pairs,*candidates(m)):
        if a not in trees:trees[a]=tree(a,m)
        if b not in trees:trees[b]=tree(b,m)
        count=len(trees[a].overlap(trees[b]))
        if count:
            failures.append((frame,a,b,count))
            summary[a+' vs '+b]+=1
    if full:continue
    for k in ['Bracer_Cheek','Bracer_OuterCheek','Bracer_Channel','Bracer_Splint','Bracer_Plate6']:
        for other in ['Cup_Shell','Cup_Bezel','Cup_Impact']:
            hit=trees[k].overlap(trees[other])
            if hit:
                failures.append((frame,k,other,len(hit)));summary[k+' vs '+other]+=1
    for k in opposing:
        count=len(trees[k].overlap(trees[groups[0]]))
        if count:
            failures.append((frame,k,count));summary[k]+=1
tracked=sorted(set(tracked).union(hand_names))
pairs.extend(hand_pairs)
print('Checked',len(tracked),'pieces,',len(pairs),'interface pairs at',len(data['tracks']),'exposures. Penetrations',summary,'first',failures[:6])
(work/'clearance.json').write_text(json.dumps(dict(parts=tracked,interfaces=pairs,rigid_at_first_frame=len(rigid),frames=len(data['tracks']),summary=summary,failures=failures),indent=2))
if failures:raise RuntimeError('Pose collisions, see clearance.json')
