import {gesture} from './diver-pose.js?v=4391753383564291'
import * as T from '../realtime/vendor/three.module.js'
import {V,X,Y,Z,rad,group,kit} from './diver-shape.js?v=4391753383564291'
import {dressHead,dressBody} from './diver-kit.js?v=4391753383564291'
import {track} from './track.js?v=4391753383564291'

const bodyKeys=[ // frame, heading, pitch, bank, face yaw, nod, torch yaw/pitch, reach, drop
 [0,126,42,-3,117,-8,112,-5,.326,.218],
 [18,131,26,-3,121,-14,124,-21,.34,.207],
 [28,139,10,1,142,-17,148,-20,.335,.227],
 [32,139,8,1,145,-13,163,-8,.334,.227],
 [42,137,3,0,149,-6,173,-3,.321,.208],
 [48,129,4,0,149,-3,176,2,.32,.194],
 [55,122,14,5,146,1,174,3,.303,.192],
 [58,123,23,5,142,3,170,4,.298,.201],
 [64,119,39,8,137,4,145,5,.253,.242],
 [72,125,49,7,138,13,141,9,.207,.32],
 [78,142,57,5,153,19,159,18,.175,.356],
 [86,159,62,4,173,21,176,17,.159,.365],
 [92,184,63,2,194,26,199,15,.155,.372],
 [98,209,61,-1,220,24,218,15,.152,.365],
 [106,236,55,-2,224,16,242,18,.149,.352],
 [119,256,49,-3,213,12,251,21,.137,.34],
 [130,257,48,-2,214,15,254,22,.089,.344],
 [142,255,48,-2,211,14,252,22,.112,.356],
 [154,248,51,-3,212,14,252,19,.191,.346],
 [162,231,56,-2,214,22,226,18,.152,.349],
 [168,211,58,0,199,26,207,15,.158,.36],
 [176,177,65,3,164,29,169,2.2,.166,.36],
 [180,158,65,7,143,27,157,5.8,.17,.354],
 [194,132,54,7,119,24,134,17,.174,.36],
 [204,127,53,5,114,20,116,14,.174,.318],
 [220,122,51,3,113,18,115,13,.18,.315],
 [238,122,52,2,115,18,117,13,.184,.312],
 [252,125,54,3,120,18,121,12,.18,.306],
 [268,145,58,4,135,21,136,12,.187,.307],
 [288,158,60,2,145,21,144,13,.203,.318],
 [313,163,58,2,152,20,145,12,.239,.306],
 [337,155,50,0,141,12,132,7,.29,.28],
 [360,126,42,-3,117,-8,112,-5,.326,.218]
]
// Phase unwrapped through alternating downward strokes
const phase=track([[0,0],[27,1],[48,1.62],[61,2.13],[74,2.75],[87,3.18],[101,3.66],[114,4.12],[124,4.64],[136,5],[143,5.28],[154,5.59],[167,6.03],[177,6.4],[183,6.71],[197,7],[210,7.25],[218,7.54],[231,8],[244,8.28],[255,8.6],[270,9],[281,9.54],[294,10],[311,10.6],[327,11],[345,11.58],[360,12]],360,12)
const strength=track([[0,.5],[28,.28],[48,.39],[66,.88],[82,.84],[110,.96],[151,1],[170,.93],[198,1.05],[248,.96],[290,.75],[325,.68],[360,.5]])
const recovery=track([[0,0],[75,0],[84,3],[90,8],[93,6],[102,0],[360,0]])
const curves=gesture[0].slice(1).map((_,i)=>track(gesture.map(row=>[row[0],row[i+1]])))
const eyeYaw=track([[0,115],[28,154],[48,173],[72,152],[96,177],[106,183],[120,178.16],[130,175.37],[136,173.66],[142,172.67],[148,171.68],[156,183],[176,148],[194,128],[220,116],[268,149],[313,153],[360,115]])
const eyePitch=track([[0,-11],[28,-16],[48,0],[72,5],[98,8],[120,-2.57],[130,-2.17],[136,-2.05],[142,-2.09],[148,-2.01],[168,11],[194,11],[220,9],[268,10],[313,9],[360,-11]])
const handLag=track([[0,0],[18,0],[28,-26],[32,-39],[42,-47],[48,-52],[55,-51],[58,-45],[64,-8],[72,0],[360,0]])
const axes=bodyKeys[0].slice(1).map((_,i)=>track(bodyKeys.map(row=>[row[0],row[i+1]])))
function extremity(k,body,side){
 const label=side<0?'R':'L', o=group(body,'A2.ankle'+label)
 const {section:S,tube:P,oval:O}=k
 const leg=limb(k,body,'D1.suit.leg'+label,[
 [-.15,.09,.116],[-.045,.093,.122],[.075,.093,.121],[.21,.092,.115],[.39,.09,.097],[.6,.081,.087],[.78,.069,.071],[.87,.066,.065],[.93,.063,.065],[.978,.063,.066],[1,.062,.066],[1.055,.058,.061],[1.11,.055,.055],[1.18,.055,.059],[1.29,.061,.065],[1.4,.062,.064],[1.53,.056,.057],[1.67,.046,.049],[1.8,.039,.042],[1.91,.035,.037],[1.975,.033,.035],[2,.023,.023]])
 const shoe=group(o,'D4.boot.'+label)
 O(shoe,'D4.boot.heel'+label,1,0,0,-.003,.043,.044,.046)
 S(shoe,'D4.boot.sock'+label,0,[[24,21,24],[14,34,37],[0,42,47],[-12,44,48],[-40,44,46,7],[-62,46,45,8],[-111,48,41,11],[-157,47,33,9],[-195,39,18,4],[-207,27,12,0]],18,.8)
 S(shoe,'D4.boot.pocket'+label,5,[[-22,46,52,5],[-18,48,55,5],[-18,51,57,5],[-22,53,58,6],[-29,53,57,7],[-47,55,56,9],[-77,56,55,12],[-129,59,51,10],[-171,58,44,6],[-200,53,32,0],[-217,47,18,-3]],18,.76,"bottom")
 P(shoe,'D4.boot.strap'+label,2,[[-.055,-.064,-.008],[-.05,-.023,-.014],[-.027,-.008,-.046],[0,-.004,-.052],[.027,-.008,-.046],[.05,-.023,-.014],[.055,-.064,-.008]],.011,10,3)
 for(const s of [-1,1])O(shoe,'D4.boot.buckle'+label+s,1,s*.055,-.064,-.008,.011,.021,.024)
 const blade=k.grid(o,'D4.fins.blade'+label,1,22,24,true,false)
 // Return the trailing edge across its complete width. Each width strip closes independently.
 const idx=Array.from(blade.obj.geometry.index.array)
 for(const [row,dir] of [[0,-1],[21,1]]){
   const a=row*25
   for(let j=0;j<12;j++){
    const h=a+j,t=a+24-j
    if(j>0)idx.push(...(dir>0?[h,h+1,t]:[h,t,h+1]))
    if(j<11)idx.push(...(dir>0?[h+1,t-1,t]:[h+1,t,t-1]))
   }
 }
 blade.obj.geometry.setIndex(idx)
 const hip=V(side*.094,-.496,-.017),knee=V(),ankle=o.position
 const base=V(),shin=V()
 function pose(f,w,p){
   const t=phase(f)*Math.PI*2+(side<0?0:Math.PI),a=Math.cos(t)*w,b=Math.sin(t)*w
   const index=side<0?3:9
   const u=rad*(curves[index](f)+recovery(f)*1.24),v=u+rad*curves[index+1](f),sa=side*rad*curves[index+3](f),sb=side*rad*curves[index+4](f)
   const sc=side*rad*curves[index+5](f)
   base.set(Math.tan(sa),-Math.cos(u),-Math.sin(u)).setLength(.432)
   shin.set(Math.tan(sb),-Math.cos(v),-Math.sin(v)).setLength(.406)
   knee.copy(hip).add(base);ankle.copy(knee).add(shin)
   leg(hip,knee,ankle,X)
   const ang=v-rad*curves[index+2](f)
   o.rotation.set(ang,-side*.08+.19*b,sc,'XZY')
   for(let i=0;i<22;i++){
     const u=i<19?i/18:1,tip=Math.max(0,i-18)/3
     const width=.038+.067*Math.sin(u*1.68)**1.1-.017*Math.pow(u,18)-.004*tip
     const curl=Math.cos(t-u*1.2-.75)*w*.065*u*u*(1.45-u)
     for(let j=0;j<=24;j++){
       const angle=j*Math.PI/12,c=Math.cos(angle),s=(j===0||j===12||j===24)?0:Math.sin(angle),edge=Math.abs(c)
       const x=width*c,y=-.151-.373*u-.004*Math.sin(tip*1.37)
       const mid=-.004*(1-u)+curl+(.009*edge*edge+.0045*Math.cos(5*c))*(1-u**7)*u
       const z=mid+Math.sign(s)*Math.sqrt(Math.abs(s))*(.0015+.0035*(1-u)**2+.016*edge**7*(1-u**10)+.0015*u*(1-u))*Math.cos(tip*1.37)+.018*b*u*c
       blade.pos.setXYZ(i*25+j,x,y,z)
     }
   }
   blade.finish()
 }
 return {pose,o}
}
// A continuous ring loft for the joint, interpolating tangents across its crease.
function limb(k,g,name,rows){
 const leg=name.includes('leg'),side=name.endsWith('R')?-1:1
 const n=20,surface=k.grid(g,name,0,rows.length,n,true,leg?'bottom':true),a=V(),b=V(),t=V(),h=V(),v=V(),center=V(),inward=V()
 return (start,bend,end,axis)=>{
   a.subVectors(bend,start);b.subVectors(end,bend)
   const L=a.length(),M=b.length()
   a.normalize();b.normalize()
   const theta=Math.acos(T.MathUtils.clamp(a.dot(b),-.999999,.999999))
   const tan=Math.tan(theta*.5)
   const R=Math.min(name.includes('arm')?.078:.098,.78*Math.min(L,M)/tan)
   const trim=tan*R,arc=theta*R
   const left=L-trim+arc*.5,right=M-trim+arc*.5
   inward.copy(b).addScaledVector(a,-Math.cos(theta)).normalize()
   for(let i=0;i<rows.length;i++){
    const [at,r,d]=rows[i]
    const distance=at<1?at*left:left+(at-1)*right
    const fraction=distance-(L-trim)
    if(fraction<0){
      center.copy(start).addScaledVector(a,distance)
      t.copy(a)
    }else if(fraction>arc){
      center.copy(end).addScaledVector(b,distance-left-right)
      t.copy(b)
    }else{
      const ca=Math.cos(fraction/R),sa=Math.sin(fraction/R)
      center.copy(bend).addScaledVector(a,R*sa-trim).addScaledVector(inward,R*(1-ca))
      t.copy(a).multiplyScalar(ca).addScaledVector(inward,sa)
    }
    v.crossVectors(t,axis).normalize();h.crossVectors(v,t)
    for(let j=0;j<=n;j++){
     const ang=j*2*Math.PI/n,c=Math.cos(ang)*r,s=Math.sin(ang)*d
     let x=center.x+c*h.x+s*v.x,y=center.y+c*h.y+s*v.y,z=center.z+c*h.z+s*v.z
     if(leg&&i<4){
       // Each half of the seat shares ten loops with the torso, then returns along the inseam.
       const a=Math.cos(ang),u=Math.sin(ang),inside=Math.max(0,-side*a),outside=Math.max(0,side*a)
       const lift=[0,.036,.077,.124][i],blend=[0,.085,.34,.68][i]
       const rx=[.177,.186,.187,.185][i],rz=[.126,.132,.133,.128][i]
       const sx=side*(outside*rx+inside*[0,.002,.004,.005][i]+(1-Math.abs(a))*[0,.029,.06,.078][i])
       const sy=-.428-.129*inside-lift*(1-.49*inside)
       const sz=-.011+u*(rz-.034*inside)
       x=sx+(x-sx)*blend
       y=sy+(y-sy)*blend
       z=sz+(z-sz)*blend
     }
     surface.pos.setXYZ(i*(n+1)+j,x,y,z)
    }
   }
   surface.finish()
 }
}
function handKit(k,root){
 const {section:S,tube:P,ring:R,oval:O}=k,grip=group(root,'D5.grip')
 const torch=group(grip,'D5.torch')
 torch.rotation.x=-Math.PI/2
 S(torch,'D5.torch.housing',2,[[74,13],[71,16],[-56,16],[-65,19],[-87,21],[-163,21],[-171,23],[-197,24],[-207,24],[-210,23],[-210,20],[-208,20],[-192,20]],24)
 S(torch,'D5.torch.reflector',3,[[-192.2,18],[-193,18]],20)
 R(torch,'D5.torch.bezel',1,0,-.207,0,.022,.003,1).rotation.x=Math.PI/2
 S(torch,'D5.torch.glass',3,[[-201,18],[-202,19]],20)
 for(let i=0;i<4;i++)R(torch,'D5.torch.rib'+i,5,0,-.15-i*.006,0,.021,.0017,1).rotation.x=Math.PI/2
 // Knitted palm from the cuff to the radial edge. Thumb ball and palm heel share the same skin.
 function hand(id,stations){
   const palm=group(grip,'D1.gloves.'+id)
   const around=id==='R'?72:24,interp=id==='R'?3:1,samples=(stations.length-1)*interp+1
   const obj=k.grid(palm,'D1.gloves.palm'+id,1,samples,around)
   function seat(position){
     for(let i=0;i<position.count;i++){
       const x=position.getX(i),y=position.getY(i),z=position.getZ(i),r=Math.hypot(x,y)
       if(z<-.074||z>.056||r>=.016||!r)continue
       position.setXY(i,.016*x/r,.016*y/r)
     }
   }
   for(let i=0;i<samples;i++){
     const q=Math.min(stations.length-2,Math.floor(i/interp)),t=i/interp-q
     const [z,x,y,w,d,roll]=stations[q].map((v,a)=>v+(stations[q+1][a]-v)*t)
    for(let j=0;j<=around;j++){
     const a=j*Math.PI*2/around,c=Math.cos(a),s=Math.sin(a),u=Math.sign(c)*Math.abs(c)**.81
     obj.pos.setXYZ(i*(around+1)+j,(x+u*w)*.001,(y+s*d+roll*u)*.001,z*.001)
    }
   }
   seat(obj.pos);obj.finish()
   return (label,points)=>{
    const shape=P(palm,'D1.gloves.'+label,1,points.map(([x,y,z])=>[x*.001,y*.001,z*.001]),points.map(q=>q[3]*.001),label==="thumbR"?24:14,4)
    const geo=shape.obj.geometry
    seat(geo.attributes.position);geo.computeVertexNormals()
   }
 }
 const right=hand('R',[[-118,-27,54,18,14,-3],[-102,-27,52,29,23,-7],[-82,-24,46,34,24,-6],[-66,-20,40,38,25,-5],[-48,-14,34,38,25,-2],[-30,-9,32,39,23,0],[-10,-6,31,38,22,1],[11,-6,30,36,20,3],[31,-9,29,30,17,5],[43,-11,28,23,13,4],[49,-12,28,11,7,3]])
 for(let i=0;i<4;i++){
   const z=[34,11,-12,-34][i],d=[11.6,12.3,11.65,10.2][i],drop=[0,-1,0,1][i],end=[21,23,21,15][i],bend=[1,4,1,-5][i]
   right('fingerR'+i,[[-14,28,z,d*1.17],[-25,17,z,d*1.23],[-27,1,z+1,d*1.04],[-21,-17,z+2,d],[-7,-25+drop,z+3,d*.97],[9,-24,z+2,d*.94],[end-3,-19+bend,z+1,d*.88],[end,-14+bend,z,d*.7],[end+1,-10+bend,z,d*.36],[end+1,-9+bend,z,1.6]])
 }
 right('thumbR',[[7,30,-46,19],[16,24,-30,19],[22,17,-10,16.5],[26,7,7,14],[30,-3,17,12.4],[32,-11,22,10.2],[32,-16,24,8],[31,-19,25,4],[31,-20,25,1]])
 const left=hand('L',[[-184,49,21,16,14,0],[-175,47,21,31,22,1],[-159,47,22,43,28,1],[-144,44,24,45,29,1],[-128,39,26,42,27,1],[-112,35,25,33,26,4],[-96,31,23,26,19,5],[-87,30,20,17,12,2],[-83,31,20,9,7,0]])
 for(let i=0;i<4;i++){
   const z=-93-i*21,r=[11.4,11.8,11,9.8][i],u=[-2,4,2,-6][i]
   left('fingerL'+i,[[29,18,z,r*1.18],[19,7,z,r*1.15],[1,2,z,r],[-21,1,z+1,r*.97],[-40,11,z+2,r*.94],[-50,25,z+2,r*.91],[-54,34+u,z+1,r*.76],[-54,38+u,z+1,r*.43],[-54,39+u,z+1,1.4]])
 }
 left('thumbL',[[42,38,-131,19],[33,53,-121,17],[17,69,-106,14],[0,75,-95,12],[-15,73,-87,10],[-20,71,-85,7],[-23,69,-84,3],[-24,68,-84,1]])
 return grip
}
export function createDiver(){
 const root=new T.Group(),k=kit(),body=group(root,'A2.body'),head=group(root,'A2.head')
 root.name='A2.diverRig'
 dressHead(head,k);dressBody(body,k)
 const grip=handKit(k,root),feet=[extremity(k,body,-1),extremity(k,body,1)]
 const anchors={}
 for(const name of ['head','mask','hips','tankTop','tankBase','finA','finB','regulator','torch','aim','gaze','grip','wrist','torchRim','emitter'])anchors[name]=V()
 const arms=[-1,1].map(s=>{
   const id=s<0?'R':'L'
   const sleeve=limb(k,root,'D1.suit.arm'+id,[[-.15,.036,.042],[-.09,.055,.059],[0,.074,.075],[.08,.079,.081],[.22,.076,.077],[.38,.069,.07],[.61,.06,.059],[.8,.052,.057],[.89,.049,.052],[.94,.047,.049],[.97,.047,.047],[1,.047,.047],[1.06,.047,.047],[1.11,.049,.05],[1.17,.051,.052],[1.24,.052,.052],[1.45,.046,.046],[1.79,.035,.034],[1.94,.034,.033],[2.06,.03,.031]])
   const shoulder=V(),elbow=V(),wrist=V(),delta=V(),pole=V(),cross=V()
   const cuff=group(root,'D1.gloves.cuff'+id)
   k.section(cuff,'D1.gloves.welt'+id,1,[[31,35],[22,38],[-12,37],[-19,33]],16)
   return ()=>{
    shoulder.set(.176*s,.013,.004).applyQuaternion(body.quaternion).add(body.position)
    wrist.set(s<0?-.027:.078,s<0?.055:.02,s<0?-.106:-.151).applyQuaternion(grip.quaternion).add(grip.position)
    if(s<0)anchors.wrist.copy(wrist)
    delta.subVectors(wrist,shoulder)
    const length=delta.length();delta.normalize()
    pole.set(1.25*s,-1,-.32).applyQuaternion(body.quaternion)
    cross.crossVectors(delta,pole).normalize();pole.crossVectors(cross,delta)
    const along=(length*length+.29**2-.255**2)/(2*length)
    elbow.copy(shoulder).addScaledVector(delta,along).addScaledVector(pole,Math.sqrt(Math.max(.00025,.29**2-along*along)))
    sleeve(shoulder,elbow,wrist,cross)
    cuff.position.copy(wrist);cuff.quaternion.setFromUnitVectors(Y,delta.subVectors(elbow,wrist).normalize())
   }
 })
 const line=k.tube(root,'D3.hoses.primary',2,[[0,0,0],[-.1,0,0],[-.2,0,0],[-.3,0,0],[-.4,0,0],[-.5,0,0],[-.6,0,0]],.009,9,4,true)
 const neck=k.tube(root,'D1.body.neck',0,[[0,0,0],[0,.1,0],[0,.2,0]],[.095,.081,.08],16,4,true)
 const eyeAxis=V(),inverseHead=new T.Quaternion(),eyeObjects=['R','L'].map(side=>head.getObjectByName('D2.face.eye'+side))
 const reference=V(),heading=V(),values=new Float64Array(9)
 let lastFrame,lastX,lastY
 function pose(f,lampX=0,lampY=0){
  if(f===lastFrame&&lastX===lampX&&lastY===lampY)return
  lastFrame=f;lastX=lampX;lastY=lampY
  for(let i=0;i<axes.length;i++)values[i]=axes[i](f)
  const yaw=curves[0](f),pitch=curves[1](f)-recovery(f),roll=curves[2](f)
  const [,,,hy,hp,ay,ap,reach,drop]=values
  body.rotation.set(pitch*rad,yaw*rad,roll*rad,'YXZ')
  head.rotation.set(hp*rad,hy*rad,roll*.21*rad,'YXZ')
  head.position.set(0,0,-.136).applyQuaternion(head.quaternion)
  anchors.head.copy(head.position)
  body.position.set(0,-.205,-.088).applyQuaternion(body.quaternion).add(head.position)
  const inBody=(v,x,y,z)=>v.set(x,y,z).applyQuaternion(body.quaternion).add(body.position)
  const inHead=(v,x,y,z)=>v.set(x,y,z).applyQuaternion(head.quaternion).add(head.position)
  const inGrip=(v,x,y,z)=>v.set(x,y,z).applyQuaternion(grip.quaternion).add(grip.position)
  inBody(neck.pp[0],0,.035,.025)
  inBody(neck.pp[1],0,.121,.051)
  inHead(neck.pp[2],0,-.047,-.012)
  neck.draw()
  inBody(line.pp[0],-.061,.074,-.269)
  inBody(line.pp[1],-.211,.129,-.186)
  inBody(line.pp[2],-.307,.15,-.013)
  inBody(line.pp[3],-.246,.194,.161)
  inHead(line.pp[4],-.177,.013,.149)
  inHead(line.pp[5],-.111,-.069,.164)
  inHead(line.pp[6],-.05,-.077,.137)
  line.draw()
  grip.rotation.set((ap+6*T.MathUtils.clamp(lampY,-1,1))*rad,(ay+4*T.MathUtils.clamp(lampX,-1,1))*rad,-.1,'YXZ')
  const handYaw=ay+handLag(f)
  heading.set(Math.sin(handYaw*rad),0,Math.cos(handYaw*rad))
  grip.position.copy(head.position).addScaledVector(heading,reach)
  grip.position.y-=drop
  for(const fn of arms)fn()
  const w=strength(f)
  feet[0].pose(f,w,pitch);feet[1].pose(f,w,pitch)
  inBody(anchors.hips,0,-.51,-.015)
  inBody(anchors.tankTop,0,.016,-.269)
  inBody(anchors.tankBase,0,-.58,-.269)
  inHead(anchors.regulator,-.044,-.109,.127)
  anchors.gaze.setFromSphericalCoords(1,(90+eyePitch(f))*rad,eyeYaw(f)*rad)
  eyeAxis.copy(anchors.gaze).applyQuaternion(inverseHead.copy(head.quaternion).invert())
  for(let i=0;i<2;i++)eyeObjects[i].position.set((i?1:-1)*.037,.003,.109).addScaledVector(eyeAxis,.0025)
  for(const eye of eyeObjects){eye.position.x+=eyeAxis.x*.009;eye.position.y+=eyeAxis.y*.005}
  inGrip(anchors.grip,0,0,0)
  inGrip(anchors.torch,0,0,.202)
  inGrip(anchors.torchRim,0,0,.21)
  inGrip(anchors.emitter,0,0,.193)
  inGrip(anchors.aim,0,0,1.202)
  for(let i=0;i<2;i++){
   const o=feet[i].o,attr=o.children[1].geometry.attributes.position
   reference.fromBufferAttribute(attr,531).applyQuaternion(o.quaternion).add(o.position)
   inBody(i?anchors.finB:anchors.finA,reference.x,reference.y,reference.z)
  }
 }
 pose(0)
 return {root,pose,anchors}
}
