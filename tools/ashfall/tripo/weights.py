"""Reassign the existing vertices in bind space. No resampling or remeshing."""
import numpy as np
from scipy.interpolate import PchipInterpolator

# Measured centres of the two fittings and the bend, in mm.
ROUTE=np.array([[114,1716,-85],[131,1715,-110],[155,1710,-132],
                [181,1701,-146],[195,1680,-151],[199,1658,-151],[200,1636,-151]],float)
ARC=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ROUTE,axis=0),axis=1))]
LINE=PchipInterpolator(ARC,ROUTE)
STATIONS=LINE(np.linspace(0,ARC[-1],9))

def ramp(x,a,b):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)

def rig(suit):
    names=suit.names.copy()
    parents=suit.parents.copy()
    pivots=list(suit.pivots)
    def helper(k,parent,p):
        parents.append(names.index(parent))
        pivots.append(p)
        names.append(k)
    for i,r in enumerate(STATIONS[1:-1],1):
        helper('Breather_%02d'%i,'Spine2',r)
    for side in ('Left','Right'):
        helper(side+'ElbowSleeve',side+'Arm',suit.pivots[names.index(side+'ForeArm')])
        helper(side+'KneeGuard',side+'UpLeg',suit.pivots[names.index(side+'Leg')])
    x,y,z=suit.points.T
    ax=abs(x)
    idx=np.arange(len(x))
    skin=np.zeros((len(x),len(names)))
    np.add.at(skin,(idx[:,None],suit.bones),suit.weights)
    source=skin.copy()
    def assign(mask,channels):
        skin[mask]=0
        for k,v in channels.items():
            skin[mask,names.index(k)]=v[mask] if np.ndim(v) else v
    # A rigid pack and shell cannot be driven by the scapula or the thigh.
    # Resolve the gusset separately so the cuff stays on the forearm.
    # Cut the graph just below the armpits. The thigh holster sits
    # directly behind the glove along X and must stay on the thigh.
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _,group=np.unique(suit.points.round(3),axis=0,return_inverse=True)
    group=group.ravel()
    a,b=np.vstack([suit.faces[:,[i,(i+1)%3]] for i in range(3)]).T
    def graph(keep):
        rows,cols=group[a[keep]],group[b[keep]]
        return coo_matrix((np.ones(len(rows)),(rows,cols)),shape=(group.max()+1,)*2).tocsr()
    cut=y<1350
    _,labels=connected_components(graph(cut[a]&cut[b]),directed=False)
    islands=labels[group]
    arms=np.zeros(len(x),bool)
    legs=arms.copy()
    for side,sgn in [('Left',1),('Right',-1)]:
        si=lambda k:names.index(side+k)
        arm_ids=[i for i,k in enumerate(names[:65]) if k.startswith(side+('Hand')) or k in [side+'Arm',side+'ForeArm']]
        region=(x*sgn>165)&(y<1640)&(y>790)
        region&=((source[:,arm_ids].sum(1)>.48)&(ax>187))|((ax>222)&(y>1160))|((ax>285)&(y<1180))
        region&=~((z<-103)&(ax<241))
        region[cut]=islands[cut]==islands[np.argmax(sgn*x)]
        arms|=region
        elbow=suit.pivots[si('ForeArm')]
        level=y-elbow[1]-.20*(ax-abs(elbow[0]))
        fore=ramp(level,27,-57)
        upper=ramp(level,-8,70)
        weight=ramp(ax,168,237)*ramp(y,1645,1568)
        weight=np.where(y<1430,1,weight)
        weight=np.where((y>1430)&(z<-95),weight*ramp(ax,205,258),weight)
        # Reduce the roll at the elbow fold. Keep both hard bracers rigid.
        assign(region & (y>1084),{side+'Arm':upper*weight,side+'ElbowSleeve':(1-upper-fore)*weight,
                side+'ForeArm':fore*weight,side+'Shoulder':1-weight})
        wrist=suit.pivots[si('Hand')]
        along=(suit.points-wrist)@(wrist-elbow)/np.linalg.norm(wrist-elbow)
        glove=ramp(along,-21,36)
        assign(region&(y<=1084)&(along<44)&(y>wrist[1]-45),{side+'ForeArm':1-glove,side+'Hand':glove})
        # Keep Tripo's individually articulated glove digits. Remove stray
        # influences from the thigh, wrist or the opposite side.
        fingers=region&(y<=1084)&((along>=44)|(y<=wrist[1]-45))
        for k,name in enumerate(names):
            if not name.startswith(side+'Hand'):skin[fingers,k]=0
        skin[fingers&(skin.sum(1)<.01),si('Hand')]=1
        leg=(x*sgn>0)&(y<1014)&~arms
        legs|=leg
        thigh=ramp(y,978,903)*ramp(ax,0,72)
        assign(leg&(y>=700),{side+'UpLeg':thigh,'Hips':1-thigh})
        upper=ramp(y,576,664)
        lower=ramp(y,571,490)
        guard=ramp(z,-64,50)
        transfer=(1-upper-lower)*guard
        assign(leg&(y<700)&(y>195),{side+'Leg':lower+(1-upper-lower-transfer)*ramp(y,625,535),
                 side+'KneeGuard':transfer,side+'UpLeg':upper+(1-upper-lower-transfer)*ramp(y,535,625)})
        shin=ramp(y,102,192)
        assign(leg&(y<=195),{side+'Leg':shin,side+'Foot':1-shin})
    torso=~(arms|legs)
    waist=ramp(y,1040,1150)
    upper=ramp(y,1120,1210)
    assign(torso,{'Hips':1-waist,'Spine1':waist*(1-upper),'Spine2':waist*upper})
    # The jaw is lower in front. Keep the glass, flange and rear helmet rigid.
    rim=1664-.32*z
    skull=ramp(y-rim,-40,1)
    collar=ramp(y,1535,1616)
    assign(torso&(y>1535)&(ax<146),{'Spine2':(1-collar)*(1-skull),'Neck':collar*(1-skull),'Head':skull})
    pack=(z<-112)&(ax<238)&(y>1240)&(y<1655)
    pack|=(x>150)&(z<-100)&(y>1470)&(y<1660)
    assign(pack,{'Spine2':1})
    # Project only the actual hose onto the rest arc. Its UV duplicates
    # share weights across the ribbed hose, including the transitions.
    sample=LINE(np.linspace(0,ARC[-1],161))
    from scipy.spatial import cKDTree
    dist,at=cKDTree(sample).query(suit.points)
    tube=(dist<25)&(z<-80)&(x>111)&(y>1630)
    for i in idx[tube]:
        t=at[i]/20
        keys=['Head']+['Breather_%02d'%k for k in range(1,8)]+['Spine2']
        c=min(int(t),7)
        skin[i]=0
        skin[i,names.index(keys[c])]=1-(t-c)
        skin[i,names.index(keys[c+1])]=t-c
    # Relax weights only in the stretch fabric around the axilla,
    # neck seam and waist, using welded adjacency to cross UV islands.
    blend=(((y>1284)&(y<1648)&(ax>102)&(ax<301)&(z>-137)&(z<140)) |
           ((y>1590)&(y<1710)&(ax<151)&(y<rim+12)) |
           ((y>840)&(y<1190)&~arms) | ((y>620)&(y<890)&(ax<80)))&~tube&~pack
    net=graph(np.ones(len(a),bool))
    net=net+net.T
    net.data[:]=1
    _,rev=np.unique(group,return_index=True)
    local=net[group[blend]]
    denom=np.maximum(1,local.sum(1).A)
    for _ in range(43):
        skin[blend]=.32*skin[blend]+.68*(local@skin[rev])/denom
    # A few short triangles connect the close-fitting hose to its
    # outside flange and each sleeve to the sidewall. Diffuse the
    # discontinuity across these seams with inverse-distance weights.
    points=suit.points[rev]
    rows,cols=net.nonzero()
    net.data[:]=1/np.maximum(2,np.linalg.norm(points[rows]-points[cols],axis=1))
    seam=(((ax>121)&(ax<281)&(y>1240)&(y<1470)&(z>-98)) |
          ((x>109)&(y>1620)&(dist<42)&(z<-72)) |
          ((y>93)&(y<248)))
    local=net[group[seam]]
    denom=np.maximum(1.e-8,local.sum(1).A)
    for _ in range(6):
        skin[seam]=.57*skin[seam]+.43*(local@skin[rev])/denom
    skin=np.maximum(skin,0)
    # A duplicated vertex on a UV island must follow its welded neighbour.
    merged=np.zeros_like(skin)
    np.add.at(merged,group.ravel(),skin)
    skin=merged[group.ravel()]
    bones=np.argsort(-skin,axis=1,kind='stable')[:,:4].astype('u1')
    w=np.take_along_axis(skin,bones,axis=1)
    assert w.sum(1).min()>0
    w/=w.sum(1,keepdims=True)
    bones[w==0]=0
    return names,parents,np.array(pivots),bones,w.astype('<f4')
