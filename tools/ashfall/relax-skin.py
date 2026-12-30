"""Offline weight relaxation. Use the movement itself as a deformation test."""
import sys
import numpy as np
import torch
device='cuda' if torch.cuda.is_available() else 'cpu'
src=np.load(sys.argv[1])
def load(k):
    return torch.from_numpy(src[k]).to(device)
p,f,m,w,ids=[load(k) for k in ('p','f','m','w','ids')]
torch.manual_seed(1701)
v=m[:,ids,:,:3]@p[None,:,None,:,None]+m[:,ids,:,3:]
v=v[...,0]
# The absolute motion is common to the supports. Remove it before taking
# derivatives to keep gradients around small bevels well conditioned.
ref=v[:,:,0].clone()
v-=ref[:,:,None,:]
edges=torch.cat((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])).sort(1).values
edges=torch.unique(edges,dim=0)
e0,e1=edges.T
length=(p[e0]-p[e1]).norm(dim=-1).clamp(min=.00018)
def area(x):
    a,b,c=x[...,f[:,0],:],x[...,f[:,1],:],x[...,f[:,2],:]
    return torch.cross(b-a,c-a,dim=-1).norm(dim=-1)
original=area(p).clamp(min=1.e-9)
moving=(w[:,1]>.00015).float()[:,None]
raw=w.detach().clone().requires_grad_(True)
opt=torch.optim.Adam([raw],lr=.004)
# Oversample release and maximum recoil while retaining intermediate poses.
anchors=torch.tensor([0,15,29,62,89,112,148,171,178,196,215,259,302,330],device=device)
def normalize():
    pos=raw.clamp(min=0.)*moving+w*(1.-moving)
    return pos/pos.sum(dim=1,keepdim=True).clamp(min=1.e-8)
for i in range(510):
    if i in (175,320,410,465):
        opt.param_groups[0]['lr']*=.42
    opt.zero_grad(set_to_none=True)
    theta=normalize()
    frames=torch.cat((anchors[torch.randint(0,len(anchors),(4,),device=device)],torch.randint(0,len(m),(6,),device=device)))
    x=ref[frames]+(v[frames]*theta[None,:,:,None]).sum(2)
    r=(x[:,e0]-x[:,e1]).norm(dim=2)/length
    a=area(x)/original
    drift=((theta-w)**2).sum()
    energy=(r-1.).square()*.015+torch.relu(r-1.47).square()+torch.relu(.68-r).square()*3
    fold=(torch.relu(.31-a)**2+torch.relu(a-2.6).square()*.08)
    loss=energy.sum()/len(frames)+drift*.032+fold.sum()/len(frames)
    loss.backward()
    opt.step()
    if i in [0,50,200,400,509]:
        print(i,round(float(loss.detach()),3),'worst edge ratio',round(float(r.detach().max()),3),round(float(r.detach().min()),4),flush=True)
np.save(sys.argv[2],normalize().detach().cpu().numpy())
if len(sys.argv)>3: np.savez(sys.argv[3],**src)
