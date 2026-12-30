"""Enforce deformation limits across all exposures, keeping four joint influences."""
import numpy as np
import torch
import sys
src=np.load(sys.argv[1])
device='cuda' if torch.cuda.is_available() else 'cpu'
p,f,m,ids=[torch.from_numpy(src[k]).to(device) for k in ('p','f','m','ids')]
w=torch.from_numpy(np.load(sys.argv[2])).to(device)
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
    return tight,thin,torch.any(bad)|torch.any(fold)
for iteration in range(14):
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
    x0=base[:,used].double()
    dv=v[:,used].double()
    initial=w[used].double()
    # Each vertex has its own step scale defined by the movement of its
    # four influences. Keep small updates on joint boundaries.
    scale=.005/(dv.norm(dim=-1).amax(dim=(0,2))+.01)
    offset=torch.zeros_like(initial,requires_grad=True)
    opt=torch.optim.LBFGS([offset],max_iter=65,history_size=12,line_search_fn='strong_wolfe',
                           tolerance_change=1e-11,tolerance_grad=1e-9)
    actual_l=l0[active].double()
    actual_a=a0[surface].double()
    def balance():
        u=(initial+scale[:,None]*offset).clamp(min=0.)
        return u/u.sum(1,keepdim=True).clamp(min=1.e-9)
    def closure():
        opt.zero_grad()
        u=balance()
        q=x0+(dv*u[None,:,:,None]).sum(2)
        r=lengths(q,e)/actual_l
        a=areas(q,t)/actual_a
        penalty=torch.relu(r-1.966).square()+torch.relu(.516-r).square()*4.
        fold=torch.relu(a-3.91).square()*.3+torch.relu(.115-a).square()*4.
        loss=penalty.amax(0).sum()+fold.amax(0).sum()+.000005*offset.square().sum()
        loss.backward()
        return loss
    opt.step(closure)
    w[used]=balance().detach().float()
    np.save(sys.argv[3],w.cpu().numpy())
measure()
np.save(sys.argv[3],w.cpu().numpy())
