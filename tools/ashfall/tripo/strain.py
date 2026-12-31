"""Limit collar and limb stretch in the performed motion range by fitting skin weights only."""
import numpy as np


def condition(suit, args, moves):
    names, parents, joints, ids, weights=args
    p, first, reverse=np.unique(suit.points.round(3),axis=0,return_index=True,return_inverse=True)
    reverse=reverse.ravel()
    f=reverse[suit.faces]
    edges=np.unique(np.sort(np.vstack([f[:,[i,(i+1)%3]] for i in range(3)]),1),axis=0)
    result=np.zeros((len(first),len(names)))
    np.add.at(result,(np.arange(len(first))[:,None],ids[first]),weights[first])
    for side,sign in (('Left',1),('Right',-1)):
        for keys,region in (
            (('Spine2','Neck','Head'),'collar'),
            (('Spine2',side+'Shoulder',side+'Arm',side+'ElbowSleeve'),'arm'),
            (('Hips',side+'UpLeg',side+'Leg',side+'KneeGuard'),'knee'),
            (('Hips',side+'UpLeg'),'seat'),
            ((side+'Leg',side+'Foot'),'ankle')):
            active=[names.index(k) for k in keys]
            x,y,z=p.T
            live=(x*sign>103)&(x*sign<372)&(y>1210)&(y<1560)&(z>-143)&(z<138)
            if region=='collar':
                # Fit across the centreline once. Only the cloth transition
                # can move. Keep rigid pack, shell and hose vertices fixed.
                if sign<0:continue
                live=(np.abs(x)<146)&(y>1540)&(y<1664-.32*z)&(z>-110)
                live&=result[:,names.index('Neck')]>1.e-4
            if region=='knee':
                live=(x*sign>50)&(x*sign<240)&(y>475)&(y<685)&(z>-145)&(z<165)
            if region=='seat':
                live=(x*sign>0)&(x*sign<295)&(y>685)&(y<1030)
            if region=='ankle':
                live=(x*sign>0)&(y>80)&(y<218)
            live&=result[:,active].sum(1)>.99999
            vertices,pairs=np.unique(edges[live[edges].any(1)],return_inverse=True)
            a,b=pairs.reshape(-1,2).T
            rest=p[vertices]
            mask=live[vertices]
            length=np.linalg.norm(rest[a]-rest[b],axis=1)
            # Also constrain the returning limbs so the same weights work after release.
            samples=moves[[0,7,12,18,22,26,29,32,35,36,37,38,39,41,44,47,49,52,55,57,58,59,60,61,62,66,71,78,85,90,103,182,202,221,280,325] if region=='arm'
                          else [0,3,12,26,38,43,47,49,52,56,62,67,72,77,81,85,88,91,94,103,182,202,221,280,325,350]]
            if region=='collar':
                samples=moves[[0,26,53,92,111,114,127,141,152,157,160,164,167,
                               171,176,181,184,190,196,203,210,215,223,235,262,320,359]]
            posed=(samples[:,active,:3,:]@np.c_[rest,np.ones(len(rest))].T).transpose(0,3,2,1)
            prior=result[vertices][:,active]
            w=prior.copy()
            diff=posed-posed.mean(3,keepdims=True)
            # Keep fixed neighbours on their own joints, including forearm and collar.
            fixed=np.einsum('fjcd,vd,vj->fvc',samples[:,:,:3],np.c_[rest,np.ones(len(rest))],result[vertices])
            for _ in range(245 if region=='arm' else 240):
                now=fixed+np.einsum('fvck,vk->fvc',diff,w-prior)
                r=now[:,a]-now[:,b]
                excess=np.maximum(0,1-(1.12*length+1.4)/np.maximum(1.e-6,np.linalg.norm(r,axis=2)))
                g=np.zeros_like(now)
                force=r*excess[:,:,None]
                np.add.at(g.transpose(1,0,2),a,force.transpose(1,0,2))
                np.add.at(g.transpose(1,0,2),b,-force.transpose(1,0,2))
                grad=np.einsum('fvc,fvck->vk',g,diff)/len(samples)
                w[mask]-=.0000025*(grad+(370 if region=='arm' else 900 if region=='collar' else 115)*(w-prior))[mask]
                # Project to nonnegative weights summing to one.
                t=np.sort(w,axis=1)[:,::-1]
                theta=((t.cumsum(1)-1)/np.arange(1,len(active)+1)).max(1)
                w[mask]=np.maximum(0,w-theta[:,None])[mask]
            result[vertices[mask]]=0
            result[np.ix_(vertices[mask],active)]=w[mask]
    skin=result[reverse]
    order=np.argsort(-skin,axis=1,kind='stable')[:,:4].astype('u1')
    w=np.take_along_axis(skin,order,axis=1)
    order[w==0]=0
    assert np.allclose(w.sum(1),1,atol=2.e-6)
    return order,w.astype('<f4')
