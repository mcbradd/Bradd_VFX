"""Enforce deformation limits across all exposures, keeping four joint influences."""
import numpy as np
import torch
import sys
src=np.load(sys.argv[1])
device='cuda' if torch.cuda.is_available() else 'cpu'
p,f,m,ids=[torch.from_numpy(src[k]).to(device) for k in ('p','f','m','ids')]
from cleanup import collar
f=torch.from_numpy(collar(src['f'])).to(device)
start=np.load(sys.argv[2])
if isinstance(start,np.lib.npyio.NpzFile):
    delta=torch.from_numpy(start['delta']).to(device)
    w=torch.from_numpy(start['w']).to(device)
else:
    w=torch.from_numpy(start).to(device)
    delta=torch.zeros_like(p)
rest=p.clone()
p+=delta
v=(m[:,ids,:,:3]@p[None,:,None,:,None]+m[:,ids,:,3:])[...,0]
base=v[:,:,0].clone()
v-=base[:,:,None,:]
edges=torch.unique(torch.cat([f[:,q] for q in [[0,1],[1,2],[2,0]]]).sort(1).values,dim=0)
def lengths(x,e):
    return (x[...,e[:,0],:]-x[...,e[:,1],:]).norm(dim=-1)
def areas(x,t):
    a,b,c=[x[...,t[:,i],:] for i in range(3)]
    return torch.cross(b-a,c-a,dim=-1).norm(dim=-1)
l0=lengths(p,edges)
a0=areas(p,f)
def measure():
    r1,a1=[],[]
    for start in range(0,len(m),24):
        x=base[start:start+24]+(v[start:start+24]*w[None,:,:,None]).sum(2)
        r1.append(lengths(x,edges)/l0)
        a1.append(areas(x,f)/a0)
    r=torch.cat(r1)
    a=torch.cat(a1)
    print('Edge, area limits',*(round(float(t),5) for t in (r.min(),r.max(),a.min(),a.max())),flush=True)
    bad=(r<.5)|(r>2)
    fold=(a<.1)|(a>4)
    print('Outliers',*(int(t.sum()) for t in (bad.any(0),fold.any(0),bad,fold)),flush=True)
    tight=((r<.575)|(r>1.84)).any(0)
    thin=((a<.18)|(a>3.6)).any(0)
    if bad.any(0).sum()<14 and fold.any(0).sum()<12:
        # Final pass keeps an active set around the persistent creases.
        small=bad.any(0)|((r<.505)|(r>1.993)).any(0)
        tiny=fold.any(0)|((a<.104)|(a>3.985)).any(0)
        zone=torch.zeros(len(p),device=device,dtype=torch.bool)
        zone[edges[small].flatten()]=True
        zone[f[tiny].flatten()]=True
        for _ in range(3):
            zone[edges[zone[edges].any(1)].flatten()]=True
        tight=zone[edges].any(1)
        thin=zone[f].any(1)
    return tight,thin,torch.any(bad)|torch.any(fold)
p0=rest
e0=lengths(rest,edges)
ar0=areas(rest,f)
for iteration in range(16):
    edge_mask,face_mask,warn=measure()
    if not warn:break
    key=torch.unique(torch.cat((edges[edge_mask].flatten(),f[face_mask].flatten())))
    inside=torch.zeros(len(p),device=device,dtype=torch.bool)
    inside[key]=True
    active=inside[edges].any(1)
    surface=inside[f].any(1)
    tri=f[surface]
    edge=edges[active]
    used,idx=torch.unique(torch.cat([key,tri.flatten(),edge.flatten()]),return_inverse=True)
    t=idx[len(key):len(key)+tri.numel()].reshape(-1,3)
    e=idx[-edge.numel():].reshape(-1,2)
    # Allow small corrections to the underside of the garment. Protect
    # rest edge lengths, triangle orientations and nonzero rest areas.
    x0=base[:,used].double()
    pr=p[used].double()
    axes=m[:,ids[used],:,:3].double()
    centre=p0[used].clone()
    t0=centre[t]
    normal0=torch.nn.functional.normalize(torch.cross(t0[:,1]-t0[:,0],t0[:,2]-t0[:,0],dim=1))
    offset_p=torch.zeros_like(pr)
    if iteration>0 and iteration%3==0 and len(key)<450:
        # Restart from a nearby fold to escape local minima around
        # the collar, where a diagonal can fold in either direction.
        torch.manual_seed(iteration)
        offset_p.normal_(std=.17)
    offset_p.requires_grad_(True)
    keep=inside[used,None].float()
    er=e0[active]
    ar=ar0[surface]
    dv=v[:,used].double()
    initial=w[used].double()
    # Each vertex has its own step scale defined by the movement of its
    # four influences. Keep small updates on joint boundaries.
    scale=.005/(dv.norm(dim=-1).amax(dim=(0,2))+.01)
    offset=torch.zeros_like(initial,requires_grad=True)
    opt=torch.optim.LBFGS([offset,offset_p],max_iter=300 if len(key)<1200 else 120,history_size=12,line_search_fn='strong_wolfe',
                           tolerance_change=1e-11,tolerance_grad=1e-9)
    last=len(key)<1200
    def balance():
        u=(initial+scale[:,None]*offset).clamp(min=0.)
        return u/u.sum(1,keepdim=True).clamp(min=1.e-9)
    def closure():
        opt.zero_grad()
        u=balance()
        step=.003*offset_p*keep
        local=pr+step
        shifted=dv+(axes@step[None,:,None,:,None])[...,0]
        q=x0+(shifted*u[None,:,:,None]).sum(2)
        le=lengths(local,e)
        placed=local[t]
        n=torch.cross(placed[:,1]-placed[:,0],placed[:,2]-placed[:,0],dim=1)
        aratio=n.norm(dim=1)
        r=lengths(q,e)/le.clamp(min=1.e-6)
        a=areas(q,t)/aratio.clamp(min=1.e-10)
        penalty=torch.relu(r-1.989).square()+torch.relu(.505-r).square()*3.
        fold=torch.relu(a-3.95).square()*.25+torch.relu(.108-a).square()*3.
        strain=torch.relu((.52 if last else .66)-le/er).square()+torch.relu(le/er-(1.85 if last else 1.5)).square()
        orient=torch.relu((.36 if last else .55)-(n*normal0).sum(1)/ar).square()+torch.relu(aratio/ar-(2.35 if last else 1.83)).square()
        loss=penalty.sum()+fold.sum()+5.*(strain.sum()+orient.sum())+.00001*offset.square().sum()+(.000006 if last else .0004)*((local-centre)/.003).square().sum()
        loss.backward()
        return loss
    opt.step(closure)
    w[used]=balance().detach().float()
    p[used]=(pr+.003*offset_p.detach()*keep).float()
    fresh=(axes.float()@p[used][None,:,None,:,None]+m[:,ids[used],:,3:])[...,0]
    base[:,used]=fresh[:,:,0]
    v[:,used]=fresh-fresh[:,:,:1,:]
    l0=lengths(p,edges)
    a0=areas(p,f)
    print('Largest change in millimetres',float((p-p0).norm(dim=-1).max())*1000,flush=True)
    np.savez(sys.argv[3],w=w.cpu().numpy(),delta=(p-p0).cpu().numpy())
measure()
np.savez(sys.argv[3],w=w.cpu().numpy(),delta=(p-p0).cpu().numpy())
