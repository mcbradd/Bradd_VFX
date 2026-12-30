import {gaiters} from './gaiters.js?v=1'
import {pressure} from './pressure.js?v=1'
import {gauntlets} from './gauntlets.js?v=1'
import {add,sub,mul,unit,cross,blend,rotate,index,rest} from './rig.js?v=2'
import {lifeSupport} from './life-support.js?v=1'
// Dry base colors. Last channel selects specular response.
export const swatches={
 ivory:[.78,.726,.65,.27],cream:[.625,.56,.50,.31],orange:[.75,.217,.065,.28],
 red:[.5,.092,.036,.25],rubber:[.068,.064,.065,.10],steel:[.295,.275,.258,.64],
 graphite:[.15,.14,.144,.29],visor:[.026,.037,.054,1],silver:[.705,.66,.605,.81],
 brass:[.605,.352,.13,.66],amber:[1,.49,.102,1.3],black:[.032,.03,.031,.12],
 strap:[.255,.201,.155,.04],cloth:[.335,.299,.28,.03],white:[.92,.865,.80,.28]
}
const down=[0,1,0],forward=[0,0,-1]
const pi=Math.PI
function around(axis){
 const a=unit(cross(axis,Math.abs(axis[1])<.8?down:forward)),b=cross(axis,a)
 return angle=>add(mul(a,Math.cos(angle)),mul(b,Math.sin(angle)))
}
const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)))

export function makeSuit(){
 const points=[]
 const tools={tri,quad,box,ellipsoid:ellipse,torus,cylinder,loft,rest}
 // Vertex records keep rest position, normal, rigid/cloth response,
 // and two normalized bone weights. Seam rings are shared by both bones.
 function vertex(p,n,material,key){
   const [a,b,t]=typeof key==='string'?[key,key,0]:key
   points.push(...p,...n,...swatches[material],index[a],index[b],t)
 }
 function tri(key,a,b,c,mat,na,nb,nc){
   const q=na||normal(a,b,c)
   // The four distal pivots share the metacarpal rest transform.
   const finger=key.indexOf('#')<0?-1:Number(key.at(-1))
   if(finger>=0)key=key.slice(0,-2)
   for(const [v,n] of [[a,q],[b,nb||q],[c,nc||q]]){
     const k=finger<0?key:[key,'tip'+finger+':'+key.slice(7),Math.min(1,Math.max(0,(v[1]-.027)/.029))]
     vertex(add(rest[key],v),n,mat,k)
   }
 }
 function quad(k,a,b,c,d,m,n){
   tri(k,a,b,c,m,n,n,n); tri(k,a,c,d,m,n,n,n)
 }
 function box(k,center,size,m,bevel=0,rotation){
   const h=size.map(x=>x*.5),r=Math.min(bevel,...h.map(x=>x*.75))
   const rot=v=>rotate(v,rotation)
   const point=(s,i)=>add(center,rot(s.map((x,j)=>x*(h[j]-(i===j?0:r)))))
   const signs=[-1,1]
   const axis=(a,i)=>a.map((v,j)=>i===j?v:0)
   for(let i=0;i<3;i++){
     const u=(i+1)%3,v=(i+2)%3
     for(const sign of signs){
       const corner=(x,y)=>{const s=[];s[i]=sign;s[u]=x;s[v]=y;return s}
       const face=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>point(corner(x,y),i))
       quad(k,...face,m,rot(axis(corner(1,1),i)))
       if(!r)continue
       for(const a of signs){
         const x=corner(a,-1),y=corner(a,1)
         quad(k,point(x,i),point(y,i),point(y,u),point(x,u),m,rot(unit(corner(a,0))))
       }
     }
   }
   if(r)for(const i of signs)for(const j of signs)for(const l of signs){
     const s=[i,j,l],n=rot(unit(s))
     tri(k,point(s,0),point(s,1),point(s,2),m,n,n,n)
   }
 }
 function ellipse(k,c,r,m,rot,n=24,rows=14){
   const pt=(i,j)=>{
     const a=i*pi*2/n,b=pi*(j/rows-.5)
     const v=[Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)]
     return [add(c,rotate(v.map((x,l)=>x*r[l]),rot)),unit(rotate(v.map((x,l)=>x/r[l]),rot))]
   }
   grid(k,n,rows,pt,m,true)
 }
 function grid(k,n,rows,sample,m,poles=false){
   let a=Array.from({length:n},(_,i)=>sample(i,0))
   for(let j=1;j<=rows;j++){
     const b=Array.from({length:n},(_,i)=>sample(i,j))
     for(let i=0;i<n;i++){
       const u=(i+1)%n
       const v=q=>vertex(add(rest[k],q[0]),q[1],m,k)
       if(!poles||j>1){v(a[i]);v(a[u]);v(b[i])}
       if(!poles||j<rows){v(b[i]);v(a[u]);v(b[u])}
     }
     a=b
   }
 }
 function torus(k,c,dir,r,t,m,n=28,sides=8){
   const axis=unit(dir),circle=around(axis)
   grid(k,n,sides,(i,j)=>{
     const q=circle(2*pi*i/n),a=2*pi*j/sides
     const h=add(mul(q,Math.cos(a)),mul(axis,Math.sin(a)))
     return [add(c,add(mul(q,r),mul(h,t))),h]
   },m)
 }
 function cylinder(k,a,b,r,s,m,n=20){
   const len=Math.hypot(...sub(b,a)),axis=unit(sub(b,a)),circle=around(axis)
   const pt=(i,j)=>{
     const d=circle(2*pi*i/n)
     return [add(j?b:a,mul(d,j?s:r)),unit(add(d,mul(axis,(r-s)/len)))]
   }
   grid(k,n,1,pt,m)
   for(let i=0;i<n;i++){
     const back=mul(axis,-1)
     tri(k,a,pt(i+1,0)[0],pt(i,0)[0],m,back,back,back)
     tri(k,b,pt(i,1)[0],pt(i+1,1)[0],m,axis,axis,axis)
   }
 }
 // Sculpt a closed loft. Authored section coordinates live in bind space.
 // Blend between neighboring transforms through an entire joint rather
 // than pinning a seam to a single pivot.
 function loft(rows,m,segments=24){
   // Sew wrinkle ridges into the fabric in metres. Stretch the creases
   // diagonally across the arm and break them up around the joint.
   const cloth=m==='cloth'
   const arm=rows[0][0]!==0&&Math.abs(rows[0][0])>.20
   const pleated=cloth&&rows[0][0]!==0
   if(pleated){
     const dense=[]
     for(let j=0;j<rows.length-1;j++){
       const a=rows[j],b=rows[j+1]
       const split=Math.max(1,Math.ceil((b[1]-a[1])/.010))
       for(let h=0;h<split;h++){
         if(!h){dense.push(a);continue}
         const ax=typeof a[5]==='string'?[a[5],a[5],0]:a[5]
         const bx=typeof b[5]==='string'?[b[5],b[5],0]:b[5]
         const start=ax[0],end=bx[1],k=h/split
         const l=ax[1]===end?ax[2]:0,r=bx[0]===start?bx[2]:1
         dense.push([...a.slice(0,5).map((v,i)=>v*(1-k)+b[i]*k),start===end?start:[start,end,l*(1-k)+r*k]])
       }
     }
     rows=dense.concat([rows.at(-1)])
     segments=32
   }
   const surface=(j,i)=>{
     const [x,y,z,w,d]=rows[j],a=2*pi*i/segments
     const c=Math.cos(a),s=Math.sin(a)
     let shift=0
     if(cloth){
       const phase=.5*Math.sin(a*3+y*8)+.31*Math.sin(a*5-y*17)
       const fold=147*y+phase+2.3*c*Math.sign(x)+.86*s
       const wrinkle=Math.sin(fold)+.42*Math.cos(2*fold+.46*s)+.55*Math.sin(y*83-3*s+1.6*c)
       const crease=(v,q)=>Math.exp(-(((y+v)/q)**2))
       const flex=arm?crease(1.15,.117)+.45*crease(1.423,.15):crease(.54,.124)+.65*crease(.946,.087)+.45*crease(.155,.115)
       shift=.0019*Math.cos(6*a+y*16)+.0016*Math.sin(a*8-y*19)+(.001+.005*flex)*wrinkle
     }
     return [x+(w+shift)*c,y,z+(d+shift)*s]
   }
   const ring=(j,i)=>{
     const a=surface(j,i-1),b=surface(j,i+1)
     const p=surface(Math.max(0,j-1),i),q=surface(Math.min(rows.length-1,j+1),i)
     const n=unit(cross(sub(q,p),sub(b,a)))
     return [surface(j,i),n,m,rows[j][5]]
   }
   for(let j=0;j<rows.length-1;j++){
     for(let i=0;i<segments;i++){
       const a=ring(j,i),b=ring(j,i+1),c=ring(j+1,i+1),d=ring(j+1,i)
       for(const v of [a,b,c,a,c,d])vertex(...v)
     }
   }
   for(const j of [0,rows.length-1]){
     const [x,y,z,,,k]=rows[j],n=[0,j===0?-1:1,0]
     for(let i=0;i<segments;i++){
       for(const v of [[x,y,z],ring(j,i)[0],ring(j,i+1)[0]])vertex(v,n,m,k)
     }
   }
 }
 lifeSupport(tools)
 const torso=[
   [-1.655,.107,.114,'neck'],[-1.608,.135,.129,['neck','chest',.3]],
   [-1.566,.17,.139,['neck','chest',.7]],[-1.53,.216,.146,'chest'],
   [-1.48,.239,.162,'chest'],[-1.41,.248,.169,'chest'],[-1.34,.226,.163,['chest','waist',.18]],
   [-1.29,.215,.153,['chest','waist',.43]],[-1.22,.213,.144,'waist'],
   [-1.18,.221,.152,['waist','hips',.27]],[-1.114,.218,.15,['waist','hips',.74]],
   [-1.067,.229,.155,'hips'],[-.994,.23,.151,'hips'],[-.947,.205,.136,'hips'],
   [-.897,.149,.104,'hips'],[-.877,.083,.074,'hips']
 ]
 loft(torso.map(([y,x,z,k])=>[0,y,0,x,z,k]),'cloth',32)
 // Nested collar pressure seals, upper chest yoke, control cassette.
 for(let j=0;j<6;j++){
   const y=.002+j*.011
   torus('neck',[0,y,0],down,.125+.004*j,.007,j===5?'steel':'rubber',40)
 }
 for(const [y,r,m] of [[.053,.143,'graphite'],[.064,.152,'black'],[.071,.157,'ivory'],[.084,.161,'steel']]){
   cylinder('neck',[0,y-.005,0],[0,y+.006,0],r-.004,r,m,48)
 }
 for(let i=-5;i<=5;i++){
   const a=i*.493
   box('neck',[.155*Math.sin(a),.073,-.155*Math.cos(a)],[.028,.017,.011],'graphite',.003,[0,-a,0])
   box('neck',[.159*Math.sin(a),.076,-.159*Math.cos(a)],[.016,.01,.008],'silver',.002,[0,-a,0])
 }
 cylinder('neck',[0,-.055,0],[0,.06,0],.119,.139,'graphite',32)
 pressure(tools)
 for(const side of [-1,1]){
   // Braided umbilical with blended endpoint transforms.
   const a=add(rest.head,[side*.143,.044,.112]),b=add(rest.chest,[side*.114,-.129,.206])
   const center=t=>add(blend(a,b,t),mul([side*.047,-.037,.023],Math.sin(t*pi)))
   let last
   for(let i=0;i<=36;i++){
     const t=i/36,point=center(t),axis=unit(sub(center(t+.002),center(t-.002)))
     const circle=around(axis)
     const row=Array.from({length:10},(_,j)=>{
       const n=circle(j*2*pi/10)
       return [add(point,mul(n,i%2?.010:.012)),n,i%2?'rubber':'graphite',t<.5?['head','umbilical'+side,t*2]:['umbilical'+side,'chest',t*2-1]]
     })
     if(last)for(let j=0;j<10;j++){
       const u=(j+1)%10
       for(const v of [last[j],last[u],row[j],last[u],row[u],row[j]])vertex(...v)
     }
     last=row
   }
 }
 for(const side of [-1,1]){
   const upper='upper'+side,lower='fore'+side,palm='palm'+side
   const thigh='thigh'+side,shin='shin'+side,ankle='ankle'+side
   const tube=(x,sections,mat,n)=>loft(sections.map(([y,w,d,j,z=0])=>[side*x,y,z,w,d,j]),mat,n)
   tube(.238,[
     [-1.558,.049,.066,['chest',upper,.68]],[-1.524,.081,.099,[ 'chest',upper,.85]],
     [-1.485,.101,.106,upper],[-1.427,.092,.093,upper],[-1.327,.083,.082,upper],
     [-1.251,.077,.077,upper],[-1.205,.078,.078,[upper,'bend'+side,.22]],
     [-1.18,.087,.083,[upper,'bend'+side,.68]],[-1.155,.082,.085,'bend'+side],
     [-1.125,.083,.081,['bend'+side,lower,.28]],[-1.094,.079,.078,['bend'+side,lower,.86]],
     [-1.03,.071,.072,lower],[-.96,.064,.065,lower],[-.891,.065,.067,lower],
     [-.858,.06,.059,[lower,palm,.5]],[-.831,.055,.055,palm],[-.808,.045,.048,palm]
   ],'cloth',22)
   gauntlets(tools,side)
   // Closed, continuous pants through hip, knee and ankle bends.
   tube(.121,[
     [-1.047,.091,.105,['hips',thigh,.13]],[-.993,.112,.135,['hips',thigh,.41]],
     [-.938,.118,.139,['hips',thigh,.71]],[-.874,.114,.121,thigh],
     [-.717,.105,.123,thigh],[-.644,.1,.106,[thigh,shin,.08]],
     [-.60,.093,.103,[thigh,shin,.23]],[-.55,.101,.106,[thigh,shin,.5]],
     [-.51,.093,.106,[thigh,shin,.77]],[-.453,.086,.101,[thigh,shin,.95]],
     [-.342,.09,.101,shin],[-.24,.083,.089,shin],[-.166,.076,.077,[shin,ankle,.17]],
     [-.115,.077,.084,[shin,ankle,.6]],[-.072,.067,.076,ankle]
   ],'cloth',24)
   gaiters(tools,side)
 }
 const data=new Float32Array(points)
 if(!data.every(Number.isFinite))throw Error('Bad suit binding')
 return data
}
