"""Build calibrated relief strips, sky radiance and height maps.
Usage: python tools/ashfall/valley.py <evidence directory> <LaMa ONNX path>
Run performer.py first. No complete source frames are exported.
"""
from pathlib import Path
import numpy as np, cv2 as cv, onnxruntime as ort, hashlib, sys, json, re
from scipy.interpolate import PchipInterpolator
from performer import mask,OUT,DIR

def session():
    model=Path(sys.argv[2])
    assert hashlib.sha256(model.read_bytes()).hexdigest()=='1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6'
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=6
    return ort.InferenceSession(str(model),opts,providers=['CPUExecutionProvider'])
track=json.loads((OUT/'hatch-track.js').read_text().split('track=')[1].strip(' ;\r\n'))
# Firing point and horizon in source coordinates. Extrapolate behind foreground.
profile=np.array([
# frame / x y lip / ridge height at 0 320 440 540 640 760 840 915 985 1040 1110 1160 1220 1280
[0,1460,181,140,140,189,245,214,287,280,322,311,309,284,273,240,211],
[36,1420,193,142,153,179,212,223,290,293,302,307,286,268,247,217,196],
[60,1348,200,142,172,186,241,244,282,293,313,308,277,258,236,200,160],
[80,1277,210,149,150,217,254,258,289,315,317,285,255,214,189,181,181],
[97,1183,235,170,213,260,274,289,342,343,290,274,243,207,210,207,183],
[105,1144,255,187,261,296,286,322,365,342,317,270,235,223,224,213,237],
[111,1142,270,198,273,309,295,337,379,361,328,289,253,239,233,224,250],
[120,1123,302,216,308,350,339,383,417,407,356,319,281,278,270,271,319],
[132,1113,353,255,368,412,391,433,487,458,411,378,343,344,342,330,387],
[140,1116,429,314,420,470,456,496,548,517,473,440,410,430,427,384,428],
[150,1115,476,360,470,519,504,560,597,573,530,503,469,477,477,449,487],
[157,1115,491,380,487,537,526,570,611,587,544,518,487,491,492,458,502],
[164,1115,487,375,483,532,521,564,607,586,539,516,481,487,489,455,501],
[173,1111,457,352,459,509,501,544,583,558,519,487,454,460,464,433,472],
[181,1106,430,324,437,482,469,513,553,530,489,463,431,433,434,407,448],
[188,1111,416,315,414,455,445,492,529,512,476,439,416,417,419,396,435],
[200,1117,391,288,391,436,422,461,516,490,449,415,386,394,396,367,407],
[218,1118,388,282,382,428,420,458,502,477,446,401,382,389,391,362,400],
[266,1121,389,281,381,428,420,458,502,477,446,401,382,389,391,362,400],
[310,1120,391,281,381,431,420,458,502,477,446,401,382,390,392,362,400],
[360,1121,390,277,381,431,420,458,502,477,446,401,382,390,392,362,400]])
keys=[0,23,36,47,58,66,74,81,87,92,97,101,105,110,116,122,128,134,140,147,153,160,167,174,180,186,192,200,211,225,241,259,279,300,320,331,343,360]
axis=[0,320,440,540,640,760,840,915,985,1040,1110,1160,1220,1280]
table=PchipInterpolator(profile[:,0],profile[:,1:],axis=0)(np.arange(361))
skyline=lambda f:np.interp(np.arange(1280),axis,table[f,2:]).astype(np.float32)
def repair(im,hole):
    a=cv.resize(im,(512,512),interpolation=cv.INTER_AREA)
    m=(cv.resize(hole,(512,512))>0).astype(np.float32)
    a[m>0]=0
    z=net.run(None,dict(image=a[:,:,::-1].transpose(2,0,1)[None].astype('f')/255,mask=m[None,None]))[0]
    z=cv.resize(z[0,::-1].transpose(1,2,0),(1280,704),interpolation=cv.INTER_CUBIC)
    w=cv.GaussianBlur(hole.astype('f')/255,(0,0),2)[:,:,None]
    return np.clip(im*(1-w)+z*w,0,255).astype('uint8')
def plate(f):
    im=cv.imread(str(DIR/'frames'/f'{f:03}.png'))
    d=cv.resize(np.load(DIR/'depth'/f'{f:03}.npy'),(1280,704))
    m=mask(f,d)
    right=int(track[f][3])
    m[:,:right+13]=255
    m=cv.dilate(m,np.ones((19,19),np.uint8))
    vx,vy=table[f,:2]
    y,x=np.indices(m.shape,dtype='f')
    # Remove jet, wake, ball and impact dust. They are independent emitters.
    if 110<=f<=211:
        # Follow the actual bent plume. A single broad box here destroys
        # the lip of the cone and erases the ochre backlight.
        emitter=np.zeros_like(m)
        code=(OUT/'flight.js').read_text(encoding='utf8')
        def read(name):
            match=re.search('export const '+name+r' = (\[.*?\]);',code,re.S)
            values=np.array(json.loads(re.sub(r',\s*\]',']',match[1])))
            return np.array([np.interp(f,values[:,0],v) for v in values[:,1:].T])
        bx,by,r=read('flight')
        if f<=191:
            trace=read('smokePath').reshape(-1,2)
            if f<=181: trace=np.vstack([[bx,by],trace])
            cv.polylines(emitter,[np.int32(trace)],False,255,round(np.interp(f,[110,124,155,181],[40,60,99,142])))
            if f>158:emitter[(x>945)&(y>vy-(55+min(f-158,18)*4))]=0
            else:
                emitter[(x>vx-155)&(x<vx+156)&(y>vy-164)&(y<vy)&(abs(x-vx)<52+.58*(vy-y))]=255
            if f>=177:emitter[(x<400)&(y>350)]=0
        if f>=111:
            cv.circle(emitter,(round(bx),round(by)),round(r*1.24+9),255,-1)
        if f>=181:
            # Preserve the ash-darkened foothills between flying chips.
            emitter[(x<462)&(y>193)&(y<629)&(im[:,:,0]>89)]=255
        m=cv.bitwise_or(m,emitter)
    if f>331:m[(x>vx-122)&(y<vy-1)&(y>vy-154)]=255
    # Recover isolated foreground-free radiance. Reflect the far bank to
    # extend the terrain behind the camera, beyond the path of the hatch.
    img=repair(im,m)
    if f<69:
        edge=int(np.interp(f,[0,33,53,69],[970,1015,990,980]))
        src=cv.remap(img,(edge+np.abs((x-edge+290)%580-290)).astype('f'),y,cv.INTER_LINEAR,borderMode=cv.BORDER_REFLECT)
        w=np.clip((edge-x)/85.,0.,1.)*np.clip((70-f)/18,0,1)*np.clip((x-525)/200,0,1)*np.clip((y-250)/150,0,1)
        w=w[:,:,None]
        img=(img*(1-w)+src*w).astype('uint8')
    # A height field and an emissive ribbon share a fixed local terrain chart.
    maskgood=(m<20)&(y>skyline(f)[None,:])&(d<2.83)
    depth=np.clip(d/2.45,0.,1.)
    low=cv.resize(depth,(256,141),interpolation=cv.INTER_AREA)
    filled=cv.inpaint(low,cv.resize((~maskgood).astype('uint8'),(256,141)),5,cv.INPAINT_NS)
    # Apply a stable channel profile behind the moving character.
    norm=np.clip((y-skyline(f)[None,:])/405.,0,1)
    rel=cv.resize(filled,(1280,704))
    rel=np.where(maskgood,depth,rel*.33+norm*.67)
    rel=cv.GaussianBlur(rel,(0,0),3.0)
    heat=np.clip((img[:,:,2].astype('f')-102)/128,0,1)*np.clip((y-skyline(f)[None,:]+2)/21,0,1)
    return img,rel,heat
def chart(im,line,h,w,sky=False):
    u,v=np.meshgrid((np.arange(w,dtype='f')+.5)*1280/w-.5,(np.arange(h,dtype='f')+.5)/h)
    l=np.interp(u[0],np.arange(1280),line).astype('f')[None,:]
    pos=v*l if sky else l+v*(704-l)
    return cv.remap(im,u,pos-.5,cv.INTER_LANCZOS4,borderMode=cv.BORDER_REPLICATE)
def main():
    global net
    net=None
    folder=DIR/'ground'
    folder.mkdir(exist_ok=True)
    relief=[];rock=[];air=[]
    for i,f in enumerate(keys):
        cache=folder/f'{f}-lip.npz' if 110<=f<=211 else folder/f'{f}.npz'
        if not cache.exists():
            if net is None:net=session()
            im,h,e=plate(f)
            np.savez(cache,im=im,h=h.astype('float16'),e=e.astype('float16'))
        data=np.load(cache)
        im,h,e=data['im'],data['h'].astype('f'),data['e'].astype('f')
        line=skyline(f)
        if i%4==0:print(f,flush=True)
        # Reserve different resolution for gas and clinker.
        stone=chart(im,line,512 if i<21 else 352,1280)
        # Compensate for the two interpolations between surveys. Keep the
        # high frequency rim of each moving lava filament separate.
        rock.append(cv.addWeighted(stone,1.36,cv.GaussianBlur(stone,(5,5),.85),-.36,0))
        air.append(chart(cv.GaussianBlur(im,(3,3),.72),line,288,768,True))
        top=chart(h,line,96,256)
        hot=chart(e,line,96,256)
        relief.append(np.uint8(255*np.stack([np.clip(top,0,1),hot],axis=-1)))
    def save(items,name,quality,cols=4):
        while len(items)%cols:items.append(items[-1])
        atlas=np.vstack([np.hstack(items[i:i+cols]) for i in range(0,len(items),cols)])
        assert cv.imwrite(str(OUT/(name+'.webp')),atlas,[cv.IMWRITE_WEBP_QUALITY,quality])
    save(rock[:21],'basalt-near',93,3)
    save(rock[21:],'basalt-far',93,3)
    save(air,'atmosphere',93)
    rel=np.hstack([np.vstack(relief[:19]),np.vstack(relief[19:])])
    cv.imwrite(str(OUT/'relief.png'),cv.merge([np.zeros_like(rel[:,:,0]),rel[:,:,1],rel[:,:,0]]))
    (OUT/'dolly.json').write_text(json.dumps(dict(keys=keys,axis=axis,marks=np.round(table,2).tolist()),separators=(',',':')))
if __name__=='__main__':main()
