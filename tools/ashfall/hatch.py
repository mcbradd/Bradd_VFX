"""Build the hatch in de-sheared coordinates from the supplied 24 fps shot.
python tools/ashfall/hatch.py <directory containing frames/280.png> --mesh-only
Use --check-mesh to compare without writing. The legacy atlas path without
these switches requires all 361 frames and is not used in the renderer.
Requires numpy, opencv-python, scipy and shapely>=2.1. No network access.
"""
import argparse,json
from pathlib import Path
import numpy as np
import cv2, shapely
from shapely import Polygon, affinity
from scipy.interpolate import PchipInterpolator

out=Path(__file__).resolve().parents[2]/'studies'/'ashfall'
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('reference',type=Path)
mode=parser.add_mutually_exclusive_group()
mode.add_argument('--mesh-only',action='store_true')
mode.add_argument('--check-mesh',action='store_true')
args=parser.parse_args()
source=args.reference/'frames'
# Frame, X of near rail/pane/far gasket/far post at waist height,
# vertical lean in px per 1000px, three fastener heights, far corners, rail ends.
# The shot changes perspective while moving up, then down at impact.
track=np.array([
[0, 177, 266, 433, 544, 2, 153, 418, 853, 70, 673, 30, 640],
[15, 177, 266, 433, 544, 1, 153, 418, 853, 70, 673, 30, 640],
[24, 161, 253, 426, 537, 2, 154, 418, 852, 70, 673, 30, 640],
[33, 141, 233, 416, 527, 2, 155, 418, 852, 72, 672, 32, 640],
[39, 124, 221, 401, 514, 2, 157, 416, 850, 74, 668, 36, 637],
[45, 117, 211, 392, 502, 2, 158, 410, 824, 79, 660, 40, 631],
[50, 110, 204, 381, 490, 2, 159, 402, 795, 82, 655, 43, 625],
[54, 105, 201, 373, 481, 1, 159, 395, 774, 84, 641, 47, 618],
[62, 102, 193, 354, 461, 1, 159, 382, 740, 88, 622, 53, 604],
[70, 84, 172, 325, 431, 1, 160, 367, 706, 94, 606, 61, 590],
[77, 61, 146, 295, 397, 1, 161, 355, 672, 100, 591, 68, 580],
[85, 43, 126, 268, 366, 0, 164, 346, 639, 108, 575, 77, 565],
[90, 37, 119, 257, 354, 0, 168, 343, 625, 114, 566, 84, 561],
[95, 31, 113, 246, 342, 0, 172, 340, 611, 122, 559, 90, 557],
[100, 26, 107, 236, 331, -3, 178, 340, 602, 132, 557, 100, 556],
[105, 25, 103, 229, 321, -6, 186, 342, 596, 142, 556, 113, 557],
[110, 26, 101, 223, 315, -10, 197, 348, 593, 155, 558, 127, 560],
[115, 31, 98, 217, 309, -16, 211, 358, 594, 171, 566, 145, 570],
[120, 39, 96, 212, 305, -21, 229, 370, 600, 191, 578, 165, 584],
[125, 49, 96, 210, 301, -27, 250, 388, 610, 213, 594, 189, 600],
[130, 60, 99, 211, 295, -33, 276, 409, 628, 242, 613, 216, 622],
[135, 69, 104, 215, 300, -40, 307, 437, 651, 273, 640, 249, 650],
[140, 77, 109, 218, 305, -48, 337, 465, 675, 302, 666, 280, 675],
[145, 86, 115, 221, 310, -58, 362, 487, 696, 330, 688, 308, 700],
[150, 94, 120, 225, 314, -65, 381, 505, 712, 350, 708, 327, 717],
[158, 101, 127, 231, 315, -72, 397, 518, 728, 368, 725, 345, 735],
[165, 108, 133, 237, 320, -73, 395, 516, 724, 365, 722, 342, 732],
[173, 113, 139, 241, 324, -68, 380, 499, 696, 350, 694, 328, 703],
[177, 115, 141, 244, 327, -62, 365, 484, 681, 335, 679, 312, 689],
[181, 117, 144, 246, 329, -56, 345, 464, 655, 315, 654, 292, 666],
[185, 119, 146, 250, 331, -51, 328, 445, 639, 298, 637, 274, 647],
[189, 120, 149, 251, 332, -45, 314, 432, 624, 285, 622, 261, 635],
[194, 121, 151, 253, 332, -40, 305, 424, 617, 275, 614, 253, 629],
[200, 121, 152, 254, 331, -36, 298, 418, 610, 268, 607, 246, 617],
[212, 118, 149, 251, 329, -34, 292, 411, 601, 262, 599, 242, 613],
[225, 114, 145, 247, 324, -34, 292, 411, 601, 262, 599, 242, 613],
[240, 108, 139, 242, 319, -34, 292, 411, 602, 263, 600, 242, 613],
[260, 105, 136, 239, 315, -34, 293, 412, 605, 265, 602, 244, 616],
[280, 103, 133, 237, 314, -34, 295, 414, 607, 267, 604, 245, 618],
[308, 99, 129, 233, 312, -34, 295, 414, 607, 267, 604, 245, 618],
[330, 99, 129, 233, 312, -34, 295, 414, 607, 267, 604, 245, 618],
[360, 99, 129, 233, 312, -34, 295, 414, 607, 267, 604, 245, 618]])
poses=PchipInterpolator(track[:,0],track[:,1:])(np.arange(361))

def place(q,y,p):
    a,b,c,d,k,u,v,w,t,h,r,s=p
    yl=v+(y-414)*np.where(y<414,(v-u)/119,(w-v)/193)
    yr=t+(h-t)*(y-267)/337
    yp=r+(s-r)*(y-245)/373
    yy=np.where(q<237,yl+(yr-yl)*(q-125)/112,yr+(yp-yr)*(q-237)/77)
    width=30+13*np.clip((b-a-30)/49,0,1)
    x=np.where(q<133,b+(b-a)*(q-133)/width,
           np.where(q<237,b+(c-b)*(q-133)/104,c+(d-c)*(q-237)/77))
    weight=np.clip((v-u-125)/139,0,1)
    x+=weight*np.interp(q,[237,260,277,314],[0,10,15,0])
    return x+(yy-v)*k*.001*(1-.42*np.clip((q-133)/181,0,1)),yy

def original(f):
    return cv2.imread(str(source/f'{f:03d}.png'))
# Scan the interior of the crushed glass. Only the connected dark region
# around the center is removed. This is the outline for actual cut faces.
late=original(280)
if late is None or late.shape[:2]!=(704,1280):
    raise SystemExit("Expected a 1280 x 704 reference at frames/280.png")
mask=np.zeros(late.shape[:2],np.uint8)
mask[295:537,136:224]=(late[295:537,136:224,2]<57)
labels=cv2.connectedComponents(mask)[1]
contour=max(cv2.findContours((labels==labels[410,174]).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0],key=cv2.contourArea)
outline=cv2.approxPolyDP(contour,.85,True)[:,0].astype(float)+.5
outline[:,0]+=(outline[:,1]-414)*.034
# Compensate for perspective at the two ends of the tear.
outline[:,0]+=np.interp(outline[:,1],[309,350,390,420,445,475,510,528],[-.8,-2.1,-1.25,-.3,.8,1.2,.25,0])
outline[:,1]+=np.interp(outline[:,1],[309,357,405,470,528],[-2,-1,0,0,1.7])
print('aperture',outline.min(0),outline.max(0),len(outline), Polygon(outline).area)

# Each exposed region has its own front, edge and back faces. Split long
# sections to keep camera interpolation local and the profile readable.
vertices=[]
def tri(a,b,c,material):
    for corner,p in enumerate((a,b,c)):
        vertices.append([*p,material,corner])
def plate(shape,front,back,material,side=3):
    def pos(p,z):return (*p,z)
    for block in shapely.get_parts(shapely.constrained_delaunay_triangles(shape.segmentize(17))):
        a,b,c=list(block.exterior.coords)[:3]
        tri(pos(a,front),pos(b,front),pos(c,front),material)
        tri(pos(c,back),pos(b,back),pos(a,back),side)
    for ring in [shape.exterior,*shape.interiors]:
        points=list(ring.segmentize(17).coords)
        for a,b in zip(points,points[1:]):
            tri(pos(a,front),pos(a,back),pos(b,front),side)
            tri(pos(b,front),pos(a,back),pos(b,back),side)
def poly(points,*args):
    plate(Polygon(points),*args)
def rect(x,y,r,b,*args):
    poly([(x,y),(r,y),(r,b),(x,b)],*args)

# Casement, peripheral structure, bevels and axial rails.
pane=Polygon([(133,213),(136,202),(232,263),(237,272),(237,588),(233,604),(133,620)])
gasket=Polygon([(127,204),(130,187),(138,184),(245,251),(252,267),(252,590),(249,610),(243,617),(136,636),(127,623)])
lip=Polygon([(118,199),(126,177),(138,169),(249,237),(258,254),(258,598),(251,626),(138,655),(122,645),(118,633)])
door=Polygon([(81,85),(260,239),(260,640),(85,684)])
def bevel(outer,inner,front,back,material):
    # Corresponding stations keep the mitered corners planar.
    a=np.array(outer.exterior.coords)
    b=np.array(inner.exterior.coords)
    assert a.shape==b.shape
    # Buffering a ring can change its winding and first corner.
    if outer.exterior.is_ccw!=inner.exterior.is_ccw:
        b=b[::-1]
    first=np.argmin(np.linalg.norm(b[:-1]-a[0],axis=1))
    b=np.roll(b[:-1],-first,axis=0)
    b=np.vstack([b,b[0]])
    for i in range(len(a)-1):
        count=int(np.ceil(max(np.linalg.norm(a[i+1]-a[i]),np.linalg.norm(b[i+1]-b[i]))/17))
        for j in range(count):
            u,v=j/count,(j+1)/count
            c=(*((1-u)*a[i]+u*a[i+1]),front)
            d=(*((1-v)*a[i]+v*a[i+1]),front)
            e=(*((1-u)*b[i]+u*b[i+1]),back)
            f=(*((1-v)*b[i]+v*b[i+1]),back)
            tri(c,d,e,material)
            tri(d,f,e,material)

def offset(shape,width):
    return shape.buffer(width,join_style='mitre')

# The pressure collar is shouldered into the casing. The two lands
# preserve the original 8 and 24 mm contact planes under the gloves.
plate(door-lip,.052,.125,0)
outer=offset(lip,-2)
outer=Polygon([(118 if x==120 else x,y) for x,y in outer.exterior.coords])
inner=offset(gasket,2)
inner=Polygon([(127 if x==125 else x,y) for x,y in inner.exterior.coords])
bevel(lip,outer,.016,.008,14)
plate(outer-inner,.008,.125,0)
bevel(inner,gasket,.008,.017,14)
plate(gasket-offset(pane,3),.024,.125,0)
bevel(offset(pane,3),offset(pane,1),.024,.032,15)
plate(offset(pane,1)-pane,.032,.110,16,16)
# Extruded spacer bars with a metal web between two rubber shoulders.
for depth in (.045,.069):
    plate(pane-offset(pane,-2.5),depth,depth+.016,16,16)
    plate(offset(pane,-2.5)-offset(pane,-3.5),depth+.002,depth+.014,14,14)
plate(pane-offset(pane,-3.5),.094,.118,16,16)

# The two inner lights have their own irregular cut faces. The widening
# cone opens into the compartment, leaving a succession of chipped rims.
plate(pane.buffer(1),.118,.13,4)
tear=Polygon(outline)
for index,(front,back) in enumerate(((.038,.045),(.061,.069),(.085,.094))):
    cut=tear
    if index:
        cut=affinity.translate(tear,xoff=8.8*index,yoff=1.8*index)
        cut=cut.buffer(1.8*index,quad_segs=2).simplify(.45)
        cut=cut.intersection(offset(pane,-1))
    plate(pane,front,back,1,6)
    plate(pane-cut,front,back,2,5)
poly([(-24,-31),(14,-31),(101,22),(108,78),(100,680),(90,752),(-25,757)],.092,.166,0)
rect(-72,-34,-21,752,.102,.16,3)
rect(-52,-31,-26,741,.069,.145,7)
rect(27,45,61,721,.004,.1,0)
rect(62,46,88,715,.002,.085,0)
poly([(1,62),(54,36),(94,46),(93,84),(53,73),(0,97)],-.007,.085,0)
rect(1,685,94,717,-.009,.09,0)
poly([(89,54),(119,74),(288,208),(300,225),(300,240),(271,219),(103,90),(85,90)],0,.042,0)
poly([(87,68),(251,200),(262,242),(89,120)],.073,.145,0)
poly([(233,166),(259,168),(310,207),(314,216),(314,247),(253,225)],.066,.119,0)
poly([(82,679),(296,630),(299,659),(118,740),(82,739)],.075,.112,0)
# The sloped sill and its two end shoes are closed castings in
# habitat.fabrication. Do not add an overlapping free trim strip here.
rect(277,222,294,659,.01,.056,0)
rect(298,226,314,652,.054,.102,0)
# The return lives entirely in casing space. Material 12 is reserved for
# the telescoping columns, which use a different vertical calibration.
poly([(143,723),(249,646),(288,637),(311,643),(311,682),
      (307,691),(211,752),(142,755)],.096,.148,13,3)
rect(276,638,300,661,.019,.076,0)
for y,h in [(245,19),(619,30)]:
    rect(292,y,316,y+h,.026,.115,0)
    rect(260,y+13,285,y+17,.094,.117,0)
# Captive hex bolts with a recessed drive and a turned washer.
def bolt(x,y,r):
    def circle(radius,sides):
        return shapely.Point(x,y).buffer(radius,quad_segs=sides)
    collar=circle(r,4)
    head=circle(.75*r,3)
    drive=Polygon([(x+.34*r*np.cos(t),y+.45*r*np.sin(t))
                   for t in np.arange(6)*np.pi/3])
    plate(collar,.002,.012,17,16)
    bevel(head,offset(head,-.4),-.002,-.005,14)
    plate(offset(head,-.4)-drive,-.005,.002,17,16)
    plate(drive,-.001,.002,16,16)
for y in [206,295,414,607]:
    bolt(125,y,5.9)
for y in [277,392,507,592]:
    bolt(255,y,2.7)
# Bake only the visible hardware into isolated atlas cells. The open spaces
# between the side rails and the door never receive a landscape texture.
# Rear access door with three recessed, ribbed inspection panels and
# a double frame. Out of sight in the directed shot, visible on orbit.
panel=Polygon([(96,116),(254,242),(254,628),(96,664)])
plate(panel,.122,.155,3)
for y1,y2 in [(0,.31),(.34,.65),(.68,1.)]:
    def edge(t,x):return [x,141+499*t if x==106 else 247+366*t]
    poly([edge(y1,106),edge(y1,244),edge(y2,244),edge(y2,106)],.15,.178,7,7)
for x in (114,235):
    for y in [266,375,494,604]:
        plate(shapely.Point(x,y).buffer(4,quad_segs=2),.173,.193,7,8)
# Closed struts, narrow steel highlights, two rails tying them together
# below the sill and short locking bands fitted around each tube.
for x in (51,249):
    rect(x-20,648,x+18,1750,.074,.186,9,12)
    rect(x-15,650,x-5,1750,.062,.079,10,9)
    rect(x-14,650,x-12,1750,.059,.065,11,9)
    for y in (664,727,989,1245):
        rect(x-25,y,x+24,y+18,.04,.209,10,12)
        rect(x-25,y+2,x+24,y+4,.036,.042,11,12)
        plate(shapely.Point(x+10,y+11).buffer(3.3,quad_segs=2),.025,.049,11,12)
for y in (740,978):
    rect(54,y,250,y+23,.113,.152,9,12)
    rect(56,y,250,y+3,.109,.125,10,12)
# End bracket closes the upper run between the casing and the far stile.
rect(258,223,284,260,.085,.118,0)
data=np.array(vertices)
# Quantize the window before any of the historical texture processing.
mesh=np.rint(data[:,:4]*[16,16,1000,1]).astype('<i2')
mesh_path=out/'hatch.bin'
if args.mesh_only or args.check_mesh:
    if args.check_mesh:
        if mesh_path.read_bytes()!=mesh.tobytes():
            raise SystemExit("Rebuilt mesh differs from hatch.bin")
    else:
        mesh.tofile(mesh_path)
    print(len(mesh)//3,'triangles',mesh.nbytes,'bytes')
    raise SystemExit(0)

cells=[(39,0,0,2),(85,720,0,1),(110,1440,0,1),
       (130,1080,0,1),(145,1440,810,1),(165,720,810,1),(280,1080,810,1)]
atlas=np.zeros((1620,1800,3),np.uint8)
unclipped={}
for f,xx,yy,scale in reversed(cells):
    base=np.zeros((810*scale,360*scale),'uint8')
    for i in range(0,len(data),3):
        if data[i,3] in (0,1):
            cv2.fillConvexPoly(base, np.rint((data[i:i+3,:2]+[32,55])*scale).astype('int32'),255)
    q,y=np.meshgrid((np.arange(360*scale)+.5)/scale-32,(np.arange(810*scale)+.5)/scale-55)
    x1,y1=place(q,y,poses[f])
    img=cv2.remap(original(f),(x1-.5).astype('float32'),(y1-.5).astype('float32'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    # Clamp UVs at the actual edge of the artifact for a mip-safe gutter.
    base[(q>314)&((y<245)|((y>264)&(y<619))|(y>649))]=0
    base[(q>260)&(q<277)&(y>261)&(y<631)]=0
    base[(q>292)&(q<300)&(y>265)&(y<618)]=0
    if f==39:
        # The left vertical beam is revealed only in the opening pose.
        x0,y0=place(q,y,poses[0])
        beam=cv2.remap(original(0),(x0-.5).astype('float32'),(y0-.5).astype('float32'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        near=(q<98)&(x0>0)&(x0<208)&(y0>0)&(y0<704)
        img[near]=beam[near]
        x1[near]=x0[near]
    # Access beyond the source frame uses registered hardware from another
    # angle. Never stretch the first or last scanline over a side panel.
    if f==280:
        img[(x1<1)|(y1<1)|(y1>703)]=[18,20,24]
    else:
        other=cv2.resize(unclipped[280],(base.shape[1],base.shape[0]))
        if f<130:
            intact=cv2.resize(unclipped[130],(base.shape[1],base.shape[0]))
            other[(q>118)&(q<264)&(y>167)&(y<650)]=intact[(q>118)&(q<264)&(y>167)&(y<650)]
        elif f!=165:
            intact=cv2.resize(unclipped[165],(base.shape[1],base.shape[0]))
            other[(q>124)&(q<248)&(y>184)&(y<615)]=intact[(q>124)&(q<248)&(y>184)&(y<615)]
        # Continue the steel grain through the crop. Pad only the short
        # occluded margins, then taper to the next available angle.
        crop=np.clip(np.minimum(y1,704-y1),-56,0)
        metal=(q<120)&(x1>0)&(y>93)&(y<656)
        distance=np.minimum(x1,np.minimum(y1,704-y1))
        distance[metal]=np.minimum(x1[metal],crop[metal]+(108 if f<100 else 50))
        wt=np.clip(distance/np.where(metal,30.,5.),0,1)[:,:,None]
        img=np.uint8(img*wt+other*(1-wt))
    # The far stanchion is narrow and partly occluded. Prefer clean steel
    # from the settled view to any background between its two tubes.
    if f!=280:
        clean=(q>276)&(q<=315)&(y>266)&(y<617)
        img[clean]=other[clean]
    if f in (39,85):
        # Extend the visible upright to its clamps. Never substitute the
        # narrower rear upright in the middle of a continuous vertical.
        for col in np.flatnonzero(q[0]<118):
            rows=np.flatnonzero((y1[:,col]>9)&(y1[:,col]<692))
            if not rows.size:continue
            top,bot=rows[0],rows[-1]
            img[(y[:,col]>104)&(y1[:,col]<=9),col]=img[top,col]
            img[(y[:,col]<633)&(y1[:,col]>=692),col]=img[bot,col]
    if f==39:
        # The latch side extends below the near lens. Use only intact,
        # exposed lower glass to fill the close-up below the frame.
        clean=cv2.resize(unclipped[85],(base.shape[1],base.shape[0]))
        bottom=(q>117)&(q<256)&(y1>703)
        img[bottom]=clean[bottom]
    if f==165:
        # Carry the vertical upright to the bottom of its return. This
        # part of the far end is revealed as the camera tilts back down.
        for col in np.flatnonzero(q[0]<119):
            rows=np.flatnonzero(y1[:,col]<699)
            if rows.size and rows[-1]+1<len(img):img[rows[-1]+1:,col]=img[rows[-1],col]
    # Keep both horizontal brackets opaque. Reconstruct the edge of their
    # bronze end caps from clean hardware, excluding sky or lava in gaps.
    for center,ht in [(246,31),(630,20)]:
        in_cap=(q>259)&(q<282)&(abs(y-center)<ht*.5)
        color=np.array([23,36,58])[None,None,:]*(1+.34*np.cos((y-center)*.22))[:,:,None]
        color[abs(y-center-ht*.35)<1.1]=[39,86,135]
        img[in_cap]=color[in_cap]
    # Taper the far-wall ambient fill below the near cap.
    img[(q<12)&(y<3)]=[19,23,25]
    unclipped[f]=img.copy()
    img[base==0]=0
    for _ in range(4):
        img[base==0]=cv2.dilate(img,np.ones((3,3),np.uint8))[base==0]
    atlas[yy:yy+base.shape[0],xx:xx+base.shape[1]]=img
# Use a second undamaged view for the bottom edge of the sill near
# impact. The camera has already tilted up by frame 165.
for left in (720,1440):
    atlas[810+635:810+717,left+156:left+285]=atlas[635:717,1080+156:1080+285]
# Encode once to preserve the same filtered static material used during
# alignment tests. The runtime atlas carries only a small copy of this.
fallback=cv2.imdecode(cv2.imencode('.webp',atlas,[cv2.IMWRITE_WEBP_QUALITY,95])[1],cv2.IMREAD_COLOR)
# Quantized triangle coordinates. The front layer in millimeters
# denotes how far a feature is recessed along the door normal.
mesh.tofile(mesh_path)
(out/'hatch-track.js').write_text('// Generated by tools/ashfall/hatch.py\nexport const track='+json.dumps(poses.round(3).tolist(),separators=(',',':')).replace('],[','],\n[')+'\n')
print(len(data)//3,'triangles')
if __name__=='__main__':
    from runpy import run_path
    run_path(str(Path(__file__).with_name('hatch_uv.py')),
             init_globals={'fallback':fallback,'poses':poses.round(3),'place':place})
