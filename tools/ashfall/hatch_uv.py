"""Calibrate the hatch fronts only. All motion is stored as UV coordinates,
without temporal color samples in the correspondence grid.
Called by hatch.py with the static fallback and camera calibration.
"""
import sys,json,cv2,numpy as np
from pathlib import Path
from scipy.ndimage import gaussian_filter
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[2]
out=root/'studies'/'ashfall'
path=Path(sys.argv[1])/'frames'
if 'poses' not in globals():
    raise SystemExit('Run hatch.py to build geometry and UVs together.')
cv2.setNumThreads(1)
# Frame number, horizontal extent, casement outer edge, last tube,
# upper and lower latch height at the hinge. The spacers keep scenery
# between rails entirely out of the texture.
keys=[
 (0,554,473,506,61,637),(35,532,447,488,68,639),(53,494,412,444,75,615),(68,450,369,396,82,594),
 (82,394,311,334,96,567),(100,349,266,290,122,556),(116,322,247,267,165,564),(131,319,239,259,239,628),(145,326,250,271,331,699),(159,332,259,278,370,704),
 (174,340,267,288,343,704),(235,340,266,286,264,610),(277,329,261,277,264,617),(313,323,258,274,264,618),(344,323,258,274,264,618)]
indices=np.array([a[0] for a in keys])
def source(f):
    return cv2.imread(str(path/f'{f:03d}.png'))[:,:576]
def gray(im):
    return cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
def basis(f):
    # Approximate measured plane from near and far latch stations.
    a,b,c,d,k,u,v,w,t,h,r,s=poses[f]
    bend=k*.001
    slope=(w-u)/312
    near=(v-414*slope)
    far=(t-267*(h-t)/337)
    return np.array([[b,near],[c,far],[b,w],[c,h],[b,v],[c,(t+h)*.5]],np.float32)+np.array([[bend*(near-v),0],[bend*(far-v),0],[bend*(w-v),0],[bend*(h-v),0],[0,0],[0,0]],np.float32)
def affine(f,k):
    src,dst=basis(f),basis(k)
    return np.linalg.lstsq(np.c_[src,np.ones(len(src))],dst,rcond=None)[0].T.astype('float32')
def apply(mat,xy):
    return xy@mat[:,:2].T+mat[:,2]
def refine(f,k,photo,target,mat,flow):
    # Subpixel alignment on the camera grid. The 2-by-2 optical normal
    # equations use a robust weight to reject dust and contact occlusion.
    if f>226:return flow
    rows=np.arange(0,704,2,dtype='float32')
    cols=np.arange(0,560 if f<80 else 392,2,dtype='float32')
    X,Y=np.meshgrid(cols,rows)
    xy=np.stack([X,Y],-1)
    uv=apply(mat,xy)
    gx=X*((NX-1)/576)
    gy=Y*((NY-1)/704)
    valid=(uv[:,:,0]>0)&(uv[:,:,1]>0)&(uv[:,:,1]<703)&(X<poses[f,3]+5)
    if f<30:valid&=(X<218)|(Y<155)|((X<340)&(Y>515))
    if 177<=f<202:valid&=(X<132)|(Y<248)
    if 202<=f<211:valid&=(X<202)|(Y<420)
    weight0=valid.astype('float32')
    normals=flow.copy()
    pu=cv2.Sobel(photo,cv2.CV_32F,1,0,scale=.125)
    pv=cv2.Sobel(photo,cv2.CV_32F,0,1,scale=.125)
    sample=np.dstack((photo,pu,pv)).astype('float32')
    gridxy=grid*.5
    def accum(values):
        return cv2.remap(cv2.GaussianBlur(values,(17,17),3.7),gridxy,None,cv2.INTER_LINEAR)
    ref=target[::2,:len(cols)*2:2].astype('float32')
    for i in range(5):
        coords=uv+cv2.remap(normals,gx,gy,cv2.INTER_LINEAR)
        vals=cv2.remap(sample,coords,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        du,dv=vals[:,:,1],vals[:,:,2]
        diff=ref-vals[:,:,0]
        weight=weight0/(1+(diff/(26.-3*i))**2)
        M=accum(np.dstack((du*du*weight,du*dv*weight,dv*dv*weight)))
        rhs=accum(np.dstack((du*diff*weight,dv*diff*weight)))
        aa,ab,bb=M[:,:,0]+.75,M[:,:,1],M[:,:,2]+.75
        z=1/(aa*bb-ab*ab)
        dw=np.stack([(bb*rhs[:,:,0]-ab*rhs[:,:,1])*z,(aa*rhs[:,:,1]-ab*rhs[:,:,0])*z],-1)
        normals+=np.clip(dw,-.95,.95)*.87
    return normals
def fit(f,k,img,photo,width):
    true=gray(img); target=gray(photo)
    # Predict the 2D projective correspondence from the two measured poses,
    # then solve for the small residual motion of individual trim pieces.
    affine0=affine(f,k)
    if f==k:return affine0,np.zeros((NY,NX,2),np.float32)
    warp=cv2.warpAffine(target,affine0,(576,704),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    src=grid.reshape(-1,2)
    # Avoid forcing the glass to follow a hand or the fireball. Measurements
    # are made on the stable interior or nearest exposed hardware instead.
    predicted,ok,err=cv2.calcOpticalFlowPyrLK(true,warp,src,None,winSize=(29,29),maxLevel=2,criteria=(3,21,.03),minEigThreshold=5e-6)
    err[ok==0]=255
    delta=predicted-src
    delta[ok.ravel()==0]=0
    good=(ok.ravel()>0)&(err.ravel()<15)&(np.linalg.norm(delta,axis=1)<26)&(apply(affine0,src)[:,0]<width)
    x,y=src.T
    if f<30:good&=(x<218)|((y<158)&(x<458))|((x<340)&(y>510))
    if 177<=f<202:good&=(x<133)|(y<252)
    if 202<=f<211:good&=(x<202)|(y<420)
    def field(flow,weight,sigma):
        w=weight.reshape(NY,NX,1)
        return gaussian_filter(flow.reshape(NY,NX,2)*w,(sigma,sigma,0))/(gaussian_filter(w,(sigma,sigma,0))+.00001)
    quality=good.astype(np.float32)/(1+err.ravel()*.2)
    smooth=field(delta,quality,1.5).reshape(-1,2)
    keep=quality/(1+np.sum((delta-smooth)**2,axis=1)*.33)
    filled=field(delta,keep,1.1)
    motion=np.where((keep>.12)[:,None],.84*delta+.16*filled.reshape(-1,2),filled.reshape(-1,2))
    return affine0,refine(f,k,target,true,affine0,(motion@affine0[:,:2].T).reshape(NY,NX,2))
NX,NY=41,45
X,Y=np.meshgrid(np.linspace(0,576,NX),np.linspace(0,704,NY))
grid=np.stack([X,Y],-1).astype('float32')
images={i:source(i) for i in indices}
# The left beam is only visible at the start. Take the unobscured beam and
# header from frame 0, then fill the pane with the nearest unobstructed angle.
x,y=np.meshgrid(np.arange(576),np.arange(704))
sx=np.interp(x,[0,223,266,433,475,550],[0,184,228,411,447,531]).astype('float32')
open_window=cv2.remap(images[35],sx,(y+2).astype('float32'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
# Keep the original glass dust, silhouette of the jamb and the contact
# shadow. Replace only the area behind each limb, feathering at the edge.
gloves=np.zeros((704,576),np.uint8)
for polygon in [[(305,181),(351,178),(391,205),(421,239),(556,309),(565,410),(474,389),(390,328),(350,294),(302,252)],
                [(227,414),(250,363),(295,352),(358,362),(410,395),(576,392),(576,554),(420,518),(357,490),(247,475)]]:
    cv2.fillPoly(gloves,[np.array(polygon,np.int32)],255)
gloves=cv2.dilate(gloves,np.ones((7,7),np.uint8))
alpha=np.clip(1-cv2.distanceTransform(255-gloves,cv2.DIST_L2,5)/27.,0,1)[:,:,None]
images[0]=np.uint8(open_window*alpha+images[0]*(1-alpha))
def solve(f):
    other=f>=361
    if other:f-=361
    k=int(indices[np.argmin(abs(indices-f))])
    if f>=181 and f<235:k=235
    if f<181 and k>=235:k=174
    if f<24:k=0
    if 24<=f<36:k=35
    if other:
        n=np.searchsorted(indices,k)
        k=int(indices[min(10,max(0,n+(1 if f>k else -1)))])
    width=next(a[1] for a in keys if a[0]==k)
    mat,d=fit(f,k,source(f),images[k],width)
    return k,mat,d
if len(sys.argv)>2:
    from compare import ssim_loss
    xys=np.stack([x,y],-1).astype('float32')+.5
    for f in map(int,sys.argv[2:]):
        k,m,delta=solve(f)
        uv=apply(m,xys-.5)+cv2.remap(delta,(xys[:,:,0]-.5)*(NX-1)/576,(xys[:,:,1]-.5)*(NY-1)/704,cv2.INTER_LINEAR)
        actual=cv2.remap(images[k],uv,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        target=source(f)
        mask=x<poses[f,2]+14
        if f<29:mask&=(x<212)|(y<175)
        def img(a):return gray(a).astype('float32')/255
        print(f,k,'ssim', np.round(ssim_loss(img(actual),img(target))[mask].mean()*100,2),'mae',round(np.abs(actual.astype(float)-target)[mask].mean()/2.55,2),'range',np.round(np.percentile(delta,[1,99]),2))
    sys.exit()

# Pack front samples in three 720-pixel rows. Alpha denotes a real visible
# part of the casing. No color from the free area between the rails is kept.
from scipy.ndimage import distance_transform_edt
raw=np.fromfile(out/'hatch.bin',dtype='<i2').reshape(-1,3,4)
tri=raw[np.isin(raw[:,0,3],(0,1)),:,:2]/16
# Keep the unobserved surfaces on the small static, pane-local fallback.
atlas=np.zeros((2160,2192,4),'uint8')
station={}
for row,indices0 in enumerate((keys[:4],keys[4:10],keys[10:])):
    offset=4
    for f,width,edge,tube,top,bottom in indices0:
        station[f]=(offset,8+row*720,width)
        origin=station[f][1]
        assert offset+width<=atlas.shape[1]
        mask=np.zeros((704,width),np.uint8)
        coords=np.stack(place(tri[:,:,0],tri[:,:,1],poses[f]),axis=2)
        for piece in np.rint(coords).astype('int32'):
            cv2.fillConvexPoly(mask,piece,255)
        # Clear the far gaps and hinge glints from open space. Only the
        # registered metal tubes and mount points can supply these UVs.
        yy,xx=np.ogrid[:704,:width]
        lean=poses[f,4]*.00068
        a=xx-lean*(yy-380)
        actual_edges={
            0:(473,505,543),35:(448,485,521),53:(413,445,484),
            68:(371,401,438),82:(311,338,376),100:(268,284,330),
            116:(246,260,306),131:(241,255,296),145:(253,266,307),
            159:(265,278,317),174:(274,286,326),235:(267,281,325),
            277:(262,274,315),313:(258,270,311),344:(258,270,311)}
        edge,tube,outer=actual_edges[f]
        hinge=(yy>top-4)&(yy<bottom+6)
        mask[hinge&(a>edge)&(a<tube)]=0
        mask[hinge&(a>=tube)&(a<outer)]=255
        mask[hinge&(a>=outer)]=0
        # The return beneath the bronze clamp forms a dark continuous
        # triangle right up to the chamfer on the outer pillar.
        foot=bottom+83-(a-outer)*.56
        mask[(a>=edge-26)&(a<outer-4)&(yy>=bottom+4)&(yy<foot)]=255
        mask[(a>=edge-26)&(yy>=bottom+4)&((yy>=foot)|(a>=outer-4))]=0
        # Erode the external silhouette by two source pixels. The edge
        # gutter is extrapolated from the nearest known piece of metal.
        mask=cv2.erode(mask,np.ones((5,5),np.uint8))
        valid=mask>0
        dist,near=distance_transform_edt(~valid,return_indices=True)
        clean=images[f][:,:width].copy()
        sharp=cv2.addWeighted(clean,1.21,cv2.GaussianBlur(clean,(5,5),.86),-.21,0)
        tile=atlas[origin:origin+704,offset:offset+width]
        tile[:,:,:3]=sharp[tuple(near)]
        tile[:,:,3]=np.uint8(255*np.clip((4.8-dist)*.34,0,1))
        offset+=width+8
atlas[1448:1448+480,1700:1700+480,:3]=cv2.resize(fallback,(480,480),interpolation=cv2.INTER_AREA)
atlas[1448:1448+480,1700:1700+480,3]=255
cv2.imwrite(str(out/'hatch-front.webp'),atlas,[cv2.IMWRITE_WEBP_QUALITY,94])
print(station,flush=True)
# Reserve an extra ten rows to register newly exposed material along
# the edges during the opening tilt. The settled shot stays in bounds.
lut=np.zeros((29*NY,19*NX,3),np.uint8)
metadata=[]
with ThreadPoolExecutor(max_workers=6) as pool:
    for f,(k,m,d) in enumerate(pool.map(solve,range(361+181))):
        x,y=(f%19)*NX,(f//19)*NY
        d[apply(m,grid)[:,:,0]>station[k][2]+17]=0
        d=np.nan_to_num(d)
        lut[y:y+NY,x:x+NX,2:0:-1]=np.uint8(np.rint(np.clip(128+d*5,0,255)))
        data=[*station[k],*m.astype('float64').round(6).ravel()]
        if f>=361:metadata[f-361].extend(data)
        else:metadata.append(data)
cv2.imwrite(str(out/'hatch-uv.png'),lut,[cv2.IMWRITE_PNG_COMPRESSION,9])
(out/'hatch-uv.js').write_text('// Generated by tools/ashfall/hatch_uv.py\nexport const mapping='+json.dumps(metadata,separators=(',',':')).replace('],[','],\n[')+'\n')
