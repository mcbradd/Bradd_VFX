import {fingerLoad} from '../principles/undertow.mjs?v=4655207999041'
import {gesture} from './diver-pose.js?v=27010128'
import * as T from '../realtime/vendor/three.module.js'
import {V,X,Y,Z,rad,group,kit} from './diver-shape.js?v=27010128'
import {dressHead,dressBody} from './diver-kit.js?v=27010128'
import {track,flutter,effort,rudder} from './track.js?v=27010128'

// The response curves are filtered once, then reconstructed as periodic cubic
// splines. This retains continuous acceleration at keys and during reverse scrubs.
function inertial(fn,width){
 const table=new Float64Array(360)
 for(let i=0;i<360;i++){
   let total=0,value=0
   for(let j=-Math.ceil(3*width);j<=3*width;j++){
     const w=Math.exp(-.5*(j/width)**2)
     value+=w*fn(i+j);total+=w
   }
   table[i]=value/total
 }
 return f=>{
   const i=Math.floor(f),u=f-i,v=1-u,a=((i%360)+360)%360
   return (table[(a+359)%360]*v*v*v+table[a]*(4.-6*u*u+3*u*u*u)+
     table[(a+1)%360]*(4.-6*v*v+3*v*v*v)+table[(a+2)%360]*u*u*u)/6
 }
}
const channels=(rows,w)=>rows[0].slice(1).map((_,i)=>inertial(track(rows.map(row=>[row[0],row[i+1]])),w))
const [bearing,trim,bank]=channels(gesture.trim,2.55)
const [faceYaw,nod,eyeYaw,eyePitch]=channels(gesture.look,1.65)
const [aimYaw,aimPitch,extension,lower,reachYaw]=channels(gesture.grasp,1.17)
const passive=[gesture.right,gesture.left].map(rows=>{
 const [hip,flex,flaring]=channels(rows,1.48)
 // The hip starts down, the heel hangs back, then the knee extends. Ankle
 // follows the shin with a soft stop instead of a metronomic hinge.
 const knee=inertial(f=>flex(f)+Math.max(0,hip(f-3.65)-hip(f))*1.58,1.46)
 const shin=f=>hip(f)+knee(f)
 const sole=inertial(f=>.61*shin(f-1.8)+.39*hip(f-3.1)-11-.28*flex(f),1.68)
 const drag=inertial(f=>Math.tanh((.62*(hip(f)-hip(f-4.15))+.42*(sole(f)-sole(f-3.4)))*.068),1.20)
 return {hip,knee,flaring,sole,drag}
})
const crossfade=f=>T.MathUtils.smoothstep((f%360+360)%360,43,56)*(1-T.MathUtils.smoothstep((f%360+360)%360,88,106))
const limbs=flutter.map((leg,i)=>{
 const mix=key=>f=>T.MathUtils.lerp(leg[key](f),passive[i][key](f),crossfade(f))
 return {hip:mix('hip'),knee:mix('knee'),flaring:mix('flaring'),sole:mix('sole'),drag:mix('drag')}
})
// The pressure arrives at the hands, compresses one shoulder, then reaches
// the feet. Local deflection is measured relative to the rigid chest plate.
const [brace,shear,carry]=channels([
 [0,0,0,0],[56,0,0,0],[61,1,.2,0],[65,.75,1,.3],[71,.39,.6,1],
 [78,.03,-.2,.2],[84,0,0,-.45],[96,0,0,0],[360,0,0,0]
],1.12)
// A short hit before the existing recovery. Changes in degrees around the
// chest keep the mounted tank rigid. The unsupported shins take longer to turn.
const [knock,tip,hang,giveWay]=channels([
 [0,0,0,0,0],[56,0,0,0,0],[58,.17,.09,.04,0],[61,.8,.74,.59,0],
 [63,1,1,.96,.12],[66,.94,.87,1,.5],[70,.53,.31,.6,1],
 [74,.16,.035,.19,.58],[79,0,0,0,0],[360,0,0,0,0]
],.86)
const [check,helm,drive]=channels([
 [0,0,0,0],[81,0,0,0],[88,1,0,0],[98,.87,0,0],[106,0,0,0],
 [133,0,0,0],[145,0,.6,0],[160,0,1,0],[173,0,.88,0],[189,0,0,0],
 [198,0,0,0],[205,0,0,1],[217,0,0,1],[230,0,0,0],[360,0,0,0]
],1.7)
// Keep the right cuff outside the console as the lamp aims into the folds.
const [cradle]=channels([[0,0],[104,0],[116,.64],[123,1],[134,0],[360,0]],2)
const twist=f=>limbs[0].hip(f)-limbs[1].hip(f)
const pulse=f=>Math.sin(2*Math.PI*f/120)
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
 const {hip:swing,knee:fold,flaring,sole,drag}=limbs[side<0?0:1]
 function pose(f){
   // Pelvic rotation is opposite to the working shoulder. The inseam remains
   // attached to the signed trunk rings, with the travel absorbed in the roots.
   const wind=twist(f),brake=flaring(f-2.3)
   const torsion=rad*(.205*wind+(.25+.47*helm(f))*(bearing(f-4)-bearing(f)))
   hip.set(side*.094*Math.cos(torsion),-.496+side*.00038*wind,-.017-side*.094*Math.sin(torsion))
   const lag=hang(f),yieldLeg=giveWay(f)
   // The pelvis and the leading edges of the fins follow the bank with
   // different delays. Take up the twist below the rigid back plate.
   const active=1-crossfade(f)
   const hinge=active*(.38*(trim(f-4.25)-trim(f))-.092*twist(f-3.75))
   const u=rad*(swing(f)-12*lag+hinge),v=u+rad*(fold(f)+(side>0?9:2)*yieldLeg)
   const trail=active*(bearing(f-5.25)-bearing(f))
   const scull=(1-crossfade(f))*rudder(f-2.2)
   const sa=rad*(side*flaring(f)+2.1*scull-.53*trail),sb=rad*(side*(brake*.83-1.3)+(.15+.21*helm(f))*(bearing(f-4)-bearing(f))+4.2*scull-1.2*trail)
   base.set(Math.tan(sa),-Math.cos(u),-Math.sin(u)).setLength(.432)
   shin.set(Math.tan(sb),-Math.cos(v),-Math.sin(v)).setLength(.406)
   knee.copy(hip).add(base);ankle.copy(knee).add(shin)
   leg(hip,knee,ankle,X)
   const catchWater=check(f)+helm(f)+drive(f)
   const resistance=side<0?1+.45*catchWater:1-.37*helm(f)
   const wake=t=>Math.tanh(drag(t)*resistance+.33*carry(t)-.30*hang(t))
   const load=wake(f),wash=wake(f-3.75)
   const feather=rad*(-side*(5+brake*.46)+load*13+.42*(bearing(f-6)-bearing(f)))
   o.rotation.set((sole(f)-15*lag+3*yieldLeg+hinge)*rad,feather,rad*(side*(brake*.72-1.1)-1.17*trail),'XZY')
   // Integrate unit tangents along the blade, so the tip can trail a reversal
   // while the proximal blade has already caught water. No length pumping.
   let spineY=-.151,spineZ=-.004,lastTilt=0
   for(let i=0;i<22;i++){
     const u=i<19?i/18:1,tip=Math.max(0,i-18)/3
     const width=.038+.067*Math.sin(u*1.68)**1.1-.017*Math.pow(u,18)-.004*tip
     const flow=wake(f-.34-(3.48+1.16*catchWater)*u)
     const tilt=(.91-.14*crossfade(f))*flow*u*u*(2-u)+.043*u
     if(i>0&&i<=18){
       const mid=.5*(tilt+lastTilt)
       spineY-=.373/18*Math.cos(mid);spineZ+=.373/18*Math.sin(mid)
     }
     lastTilt=tilt
     const y=spineY-.004*Math.sin(tip*1.37)*Math.cos(tilt),z=spineZ+.004*Math.sin(tip*1.37)*Math.sin(tilt)
     const roll=side*(.132*wash+.082*(load-flow))*u*u
     for(let j=0;j<=24;j++){
       const angle=j*Math.PI/12,c=Math.cos(angle),s=(j===0||j===12||j===24)?0:Math.sin(angle),edge=Math.abs(c)
       const x=width*c
       const arch=(.009*edge*edge+.0045*Math.cos(5*c))*(1-u**7)*u
       const dz=arch+Math.sign(s)*Math.sqrt(Math.abs(s))*(.0015+.0035*(1-u)**2+.016*edge**7*(1-u**10)+.0015*u*(1-u))*Math.cos(tip*1.37)+roll*x
       blade.pos.setXYZ(i*25+j,x,y+dz*Math.sin(tilt),z+dz*Math.cos(tilt))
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
 return grip
}
// The free hand is a small control surface. The palm cups on the outward
// scull. On the return it feathers through the water thumb first.
const [reachOut]=channels([[0,0],[51,0],[66,.54],[79,.73],[93,.84],[104,.92],[117,1],[124,.83],[137,0],[360,0]],2.2)
function openGlove(k,root){
 const palm=group(root,'D1.gloves.L'),fingers=[]
 const o=k.grid(palm,'D1.gloves.palmL',1,8,24,true,true)
 const rows=[[-18,26,22],[0,31,24],[28,37,23],[48,43,21],[65,44,18],[82,41,15],[89,33,12],[92,22,7]]
 for(let j=0;j<rows.length;j++){
   const [y,w,d]=rows[j]
   for(let i=0;i<=24;i++){
     const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a)
     o.pos.setXYZ(j*25+i,w*.001*Math.sign(c)*Math.pow(Math.abs(c),.83),.001*y,.001*(s*d+5*c*c))
   }
 }
 o.finish()
 for(let i=0;i<4;i++){
   const length=[.079,.087,.08,.064][i],x=.021*(i-1.5)
   const r=[.011,.0115,.0107,.0094][i]
   const digit=k.tube(palm,'D1.gloves.fingerL'+i,1,[[x,.072,.002],[x,.088,.004],[x*1.14,.078+.46*length,.01],
     [x*1.23,.078+.81*length,.023],[x*1.23,.077+.94*length,.034],[x*1.22,.077+length,.037]],
     [r*1.09,r,r*.957,r*.86,r*.63,.002],12,4,true)
   const rest=digit.pp.map(v=>v.clone())
   fingers.push({digit,rest})
 }
 k.tube(palm,'D1.gloves.thumbL',1,[[-.02,.018,.006],[-.036,.039,.013],[-.054,.063,.027],[-.058,.085,.043],[-.056,.096,.045]],
  [.019,.018,.014,.011,.003],14,4)
 function cup(f){
   // Each phalanx follows the knuckle. Curl the fingertips under load
   // and loosen the fingers on the low-drag return.
   for(let i=0;i<4;i++){
     const {digit,rest}=fingers[i],q=digit.pp
     const t=f-.36*i
     const curl=.18+.77*outward(t-2)+.12*Math.sin(t*Math.PI/30+i*.24)+fingerLoad(f,i)
     for(let j=2;j<q.length;j++){
       const tilt=curl*(j-1)*.28-.19
       const y=rest[j].y-rest[j-1].y,z=rest[j].z-rest[j-1].z
       q[j].set(rest[j].x,q[j-1].y+y*Math.cos(tilt)-z*Math.sin(tilt),q[j-1].z+y*Math.sin(tilt)+z*Math.cos(tilt))
     }
     digit.draw()
   }
 }
 return {palm,cup}
}
// Wrist targets measured from the shoulder, in the diver's anatomical frame.
// Each broad sweep has a distinct recovery. Lateral reach leads the tack,
// then the hand draws aft as the legs take over the propulsion.
const [outward,lead,down,turnPalm]=channels([
 [0,.13,.14,.35,30],[14,.27,.06,.32,17],[26,.41,-.14,.24,-8],
 [39,.23,-.09,.28,49],[52,.11,.185,.34,66],[57,.12,.209,.339,59],
 [63,.32,.091,.332,25],[70,.396,-.175,.23,-9],[77,.28,-.278,.23,6],
 [85,.397,-.055,.254,27],[92,.33,.146,.309,52],[101,.12,.24,.34,77],
 [110,.13,.126,.36,18],[121,.24,-.04,.34,2],[129,.26,-.155,.303,8],
 [138,.178,.147,.355,58],[147,.12,.369,.269,64],[154,.23,.365,.22,13],
 [163,.397,.206,.21,-21],[171,.435,-.07,.213,-34],[181,.265,-.303,.249,-14],
 [191,.168,-.372,.224,12],[202,.19,-.177,.288,51],[214,.09,.107,.34,71],
 [226,.062,.235,.326,45],[241,.119,.169,.301,13],[254,.27,.058,.288,4],
 [265,.317,-.165,.221,-18],[277,.117,-.311,.256,15],[291,.117,-.13,.309,49],
 [306,.06,.214,.301,69],[320,.17,.243,.344,24],[330,.36,.132,.273,-7],
 [341,.31,-.183,.246,6],[350,.16,-.079,.33,50],[360,.13,.14,.35,30]
],1.83)

export function createDiver(){
 const root=new T.Group(),k=kit(),body=group(root,'A2.body'),head=group(root,'A2.head')
 root.name='A2.diverRig'
 dressHead(head,k);dressBody(body,k)
 const {palm,cup}=openGlove(k,root),grip=handKit(k,root),feet=[extremity(k,body,-1),extremity(k,body,1)]
 const anchors={}
 for(const name of ['head','mask','balance','hips','tankTop','tankBase','finA','finB','regulator','torch','aim','gaze','grip','wrist','torchRim','emitter'])anchors[name]=V()
 const arms=[-1,1].map(s=>{
   const id=s<0?'R':'L'
   const sleeve=limb(k,root,'D1.suit.arm'+id,[[-.15,.036,.042],[-.09,.055,.059],[0,.074,.075],[.08,.079,.081],[.22,.076,.077],[.38,.069,.07],[.61,.06,.059],[.8,.052,.057],[.89,.049,.052],[.94,.047,.049],[.97,.047,.047],[1,.047,.047],[1.06,.047,.047],[1.11,.049,.05],[1.17,.051,.052],[1.24,.052,.052],[1.45,.046,.046],[1.79,.035,.034],[1.94,.034,.033],[2.06,.03,.031]])
   const shoulder=V(),elbow=V(),wrist=V(),delta=V(),pole=V(),cross=V()
   const width=V(),alongArm=V(),normal=V(),basis=new T.Matrix4()
   const cuff=group(root,'D1.gloves.cuff'+id)
   k.section(cuff,'D1.gloves.welt'+id,1,[[31,35],[22,38],[-12,37],[-19,33]],16)
   return (yielding,f)=>{
    const give=yielding*(s>0?1:-.28)
    shoulder.set(.176*s,.013-.022*give,.004-.018*give).applyQuaternion(body.quaternion).add(body.position)
    if(s<0)wrist.set(-.027,.055,-.106).applyQuaternion(grip.quaternion).add(grip.position)
    else{
     const reach=lead(f),push=outward(f)
     shoulder.add(delta.set(.008*push,.083*reach,-.025*push).applyQuaternion(body.quaternion))
     wrist.set(push,reach,down(f)).applyQuaternion(body.quaternion).add(shoulder)
    }
    if(s<0)anchors.wrist.copy(wrist)
    delta.subVectors(wrist,shoulder)
    const length=delta.length();delta.normalize()
    if(s>0)pole.set(.92,-.93+.36*give,-.12-.26*give)
    else pole.set(-1.24-.62*give,-1+.44*give,-.18-.38*give)
    pole.applyQuaternion(body.quaternion)
    if(s<0)pole.addScaledVector(normal.copy(Z).applyQuaternion(grip.quaternion),-.89*reachOut(f))
    cross.crossVectors(delta,pole).normalize();pole.crossVectors(cross,delta)
    const along=(length*length+.29**2-.255**2)/(2*length)
    elbow.copy(shoulder).addScaledVector(delta,along).addScaledVector(pole,Math.sqrt(Math.max(.00025,.29**2-along*along)))
    if(s>0){
      alongArm.subVectors(wrist,elbow).normalize()
      width.crossVectors(alongArm,cross).normalize()
      normal.crossVectors(width,alongArm)
      cup(f)
      palm.position.copy(wrist)
      palm.quaternion.setFromRotationMatrix(basis.makeBasis(width,alongArm,normal))
      palm.rotateY((turnPalm(f-1.3)-22)*rad)
      palm.rotateX((12+6*rudder(f))*rad)
    }
    sleeve(shoulder,elbow,wrist,cross)
    cuff.position.copy(wrist);cuff.quaternion.setFromUnitVectors(Y,delta.subVectors(elbow,wrist).normalize())
   }
 })
 const line=k.tube(root,'D3.hoses.primary',2,[[0,0,0],[-.1,0,0],[-.2,0,0],[-.3,0,0],[-.4,0,0],[-.5,0,0],[-.6,0,0]],.009,9,4,true)
 // Live air deflection shares these local, in-place hose control points.
 for(let i=0;i<line.pp.length;i++)anchors['hose'+i]=line.pp[i]
 const neck=k.tube(root,'D1.body.neck',0,[[0,0,0],[0,.1,0],[0,.2,0]],[.095,.081,.08],16,4,true)
 const eyeAxis=V(),inverseHead=new T.Quaternion(),eyeObjects=['R','L'].map(side=>head.getObjectByName('D2.face.eye'+side))
 const reference=V(),heading=V(),carryWrist=V(),localGrip=V()
 let lastFrame,lastX,lastY
 function pose(f,lampX=0,lampY=0){
  if(f===lastFrame&&lastX===lampX&&lastY===lampY)return
  lastFrame=f;lastX=lampX;lastY=lampY
  const counter=twist(f-2.75),breath=pulse(f)
  const impact=knock(f),tilt=tip(f)
  const active=1-crossfade(f)
  const load=(flutter[0].velocity(f-1.85)+flutter[1].velocity(f-1.85))*active
  const yaw=bearing(f)+.064*counter,pitch=trim(f)+.89*breath+14*tilt+.066*active*twist(f-5)
  const roll=bank(f)-(.175+.078*active)*counter+5*tilt
  const hy=faceYaw(f)-.021*counter,hp=nod(f)+.57*breath+.028*active*twist(f-6)
  const ay=aimYaw(f)+.84*pulse(f-8)-6*impact,ap=aimPitch(f)+.73*breath+19*impact
  const reach=extension(f)+.003*breath,drop=lower(f)+.0035*pulse(f-14)+.032*impact
  body.rotation.set(pitch*rad,yaw*rad,roll*rad*(1-active),'YXZ')
  body.rotateY(roll*rad*active)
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
  const slip=-.042*shear(f-1.5)+.041*Math.tanh((bearing(f-6.3)-bearing(f))*.06)
  const heave=-.022*shear(f-2.1)+.036*Math.tanh((trim(f-5.8)-trim(f))*.079)
  inBody(line.pp[1],-.211+slip*.24,.129+heave*.21,-.186)
  inBody(line.pp[2],-.307+slip*.58,.15+heave*.64,-.013+breath*.008)
  inBody(line.pp[3],-.266+slip,.241+heave,.086-slip*.41)
  inHead(line.pp[4],-.177+slip*.38,.013+heave*.49,.149)
  inHead(line.pp[5],-.111,-.069,.164)
  inHead(line.pp[6],-.05,-.077,.137)
  line.draw()
  grip.rotation.set((ap+6*T.MathUtils.clamp(lampY,-1,1))*rad,(ay+4*T.MathUtils.clamp(lampX,-1,1))*rad,-.1+.23*slip-.0031*roll,'YXZ')
  const handYaw=reachYaw(f)+.48*pulse(f-6)
  heading.set(Math.sin(handYaw*rad),0,Math.cos(handYaw*rad))
  grip.position.copy(head.position).addScaledVector(heading,reach)
  grip.position.y-=drop
  // Tuck the light towards the dominant hand when swimming prone. The grip
  // stays clear of the regulator and the elbow passes outside the console.
  const prone=T.MathUtils.smoothstep(pitch,67,90)
  grip.position.addScaledVector(heading.copy(X).applyQuaternion(body.quaternion),-.071*prone-.037*cradle(f)-.009*impact)
  // Anchor the working wrist to the shoulder. A bent elbow absorbs the
  // torso's rolling motion while the hand keeps the light aimed separately.
  const press=effort(f),turn=rudder(f),cycle=twist(f-5)*.025
  inBody(carryWrist,-.128-.031*turn,.158+.132*press+.027*cycle,.397-.032*press+.014*cycle+.004*load)
  localGrip.set(-.027,.055,-.106).applyQuaternion(grip.quaternion)
  carryWrist.sub(localGrip)
  grip.position.lerp(carryWrist,active)
  grip.position.addScaledVector(heading.copy(X).applyQuaternion(body.quaternion),-.11*reachOut(f))
  for(const fn of arms)fn(brace(f)+.19*impact,f)
  feet[0].pose(f);feet[1].pose(f)
  inBody(anchors.balance,0,-.224,-.058)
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
