import {add,sub,mul,unit,cross,blend} from './rig.js?v=2'

// The shell coordinates follow the outside of either arm. Longitudinal
// stations run down the sleeve. Angles run from front to rear.
export function gauntlets({tri,ellipsoid,torus,cylinder,loft,rest},side){
 const upper='upper'+side,fore='fore'+side,palm='palm'+side
 const fingers='fingers'+side,thumb='thumb'+side
 const {sin,cos,PI}=Math
 const down=[0,1,0]
 const local=(x,y,z)=>[side*x,y,z]

 // A raised panel follows the underlying curvature. Step the perimeter
 // through the gasket, exposed substrate and a narrow rolled paint edge.
 function panel(key,surface,range,material,columns,rows,depth=.006,clip=.13){
   const [left,right,top,bottom]=range
   function point(u,v,h){
     const cut=clip*Math.max(0,Math.abs(2*v-1)-.64)
     const a=left+(right-left)*(u+cut*(1-2*u))
     const b=top+(bottom-top)*v
     return surface(a,b,h)
   }
   function face(a,b,c,m){
     if(side===1)tri(key,a,b,c,m)
     else tri(key,c,b,a,m)
   }
   function enamelVertex(u,v){
     const p=point(u,v,depth)
     const tangent=sub(point(u+.001,v,depth),p)
     const vertical=sub(point(u,v+.001,depth),p)
     return [p,unit(mul(cross(vertical,tangent),side))]
   }
   function painted([a,n],[b,o],[c,p]){
     if(side===1)tri(key,a,b,c,material,n,o,p)
     else tri(key,c,b,a,material,p,o,n)
   }
   const edge=[]
   for(let j=0;j<rows;j++) for(let i=0;i<columns;i++){
     const u=i/columns,v=j/rows,s=(i+1)/columns,t=(j+1)/rows
     const a=enamelVertex(u,v),b=enamelVertex(u,t),c=enamelVertex(s,t),d=enamelVertex(s,v)
     painted(a,b,c)
     painted(a,c,d)
     if(!i)edge.push([[u,v],[u,t]])
     if(i===columns-1)edge.push([[s,t],[s,v]])
     if(!j)edge.push([[s,v],[u,v]])
     if(j===rows-1)edge.push([[u,t],[s,t]])
   }
   const base=([u,v],h)=>point(u*1.03-.015,v*1.03-.015,h)
   for(const [a,b] of edge){
     const p=base(a,depth*.34),q=base(b,depth*.34)
     const r=point(...b,depth),s=point(...a,depth)
     const x=base(a,-.004),y=base(b,-.004)
     face(x,y,q,'graphite')
     face(x,q,p,'graphite')
     face(p,q,r,'cream')
     face(p,r,s,'cream')
   }
 }
 // Transfer paint, engraved seams and chipped corners directly onto a
 // plate. Small patches use the same surface as the enamel underneath.
 function mark(key,surface,[left,right,top,bottom],h,m,n=1,rows=1){
   const sample=(x,y)=>surface(left+(right-left)*x/n,top+(bottom-top)*y/rows,h)
   for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
     const a=sample(i,j),b=sample(i,j+1),c=sample(i+1,j+1),d=sample(i+1,j)
     if(side===1){
       tri(key,a,b,c,m)
       tri(key,a,c,d,m)
     }else{
       tri(key,c,b,a,m)
       tri(key,d,c,a,m)
     }
   }
 }
 function rivet(key,surface,u,v,h,size=.004){
   const origin=surface(u,v,h)
   const direction=unit(sub(surface(u,v,h+.01),origin))
   cylinder(key,add(origin,mul(direction,-.003)),origin,size,size,'graphite',8)
   cylinder(key,origin,add(origin,mul(direction,.0015)),size*.72,size*.56,'steel',8)
 }
 function enamel(key,surface,range,h){
   const [a,b,c,d]=range
   mark(key,surface,range,h,'red',10,7)
   for(const [x,y,w,l] of [[.05,.08,.09,.04],[.13,.03,.035,.065],[.85,.88,.12,.07],[.9,.82,.05,.06],[.58,.91,.07,.04],[.02,.67,.04,.10]]){
     const u=a+(b-a)*x,v=c+(d-c)*y
     mark(key,surface,[u,u+(b-a)*w,v,v+(d-c)*l],h+.0012,'cream')
   }
 }

 // The deltoid is a rounded pressure bladder under three overlapping
 // pieces of shell. The centerline follows the shoulder crown.
 ellipsoid(upper,local(.008,.026,0),[.116,.117,.116],'graphite',undefined,24,14)
 const shoulder=(a,v,h)=>local(.008+(.116+h)*sin(v)*cos(a),.026-(.117+h)*cos(v),(.116+h)*sin(v)*sin(a))
 for(const dir of [-1,1]){
   const edge=[dir*.45,dir*1.42].sort((a,b)=>a-b)
   panel(upper,shoulder,[...edge,.46,2.44],'ivory',7,10,.008,.31)
   for(const v of [.77,2.16])rivet(upper,shoulder,dir*.63,v,.009)
   mark(upper,shoulder,[...edge,2.2,2.22],.009,'cream',7)
 }
 panel(upper,shoulder,[-.426,.426,.39,2.61],'ivory',8,12,.013,.16)
 enamel(upper,shoulder,[-.36,.36,.79,1.59],.0146)
 for(const v of [.705,1.66,2.33])mark(upper,shoulder,[-.39,.39,v,v+.013],.014,'steel',8)
 for(const a of [-.29,.29])for(const v of [.66,2.38])rivet(upper,shoulder,a,v,.014)
 mark(upper,shoulder,[-.19,.19,.52,.59],.014,'graphite',5)
 mark(upper,shoulder,[-.15,.15,2.45,2.56],.014,'cream',5)

 // Tapered, elliptical sections give the biceps and forearm different
 // profiles. The seams follow the axis of the sleeve under rotation.
 const biceps=(a,y,h)=>local((.093-.04*(y-.15)+h)*cos(a),y,(.094-.04*(y-.15)+h)*sin(a))
 cylinder(upper,[0,.106,0],[0,.232,0],.094,.091,'graphite',24)
 for(const [a,b] of [[-1.9,-.7],[-.66,.66],[.7,1.9]]){
   panel(upper,biceps,[a,b,.122,.231],'ivory',8,5,.006,.18)
 }
 for(const a of [-.53,.53])rivet(upper,biceps,a,.209,.007)
 for(const [y,m] of [[.223,'cream'],[.235,'strap'],[.245,'rubber']]){
   torus(upper,[0,y,0],down,.09,.005,m,24,5)
 }

 // Compressed fabric bends around a separate projecting elbow cup.
 const bend='bend'+side
 const [x,y,z]=rest[bend]
 const folds=[
   [-.095,.081,upper],[-.078,.088,upper],[-.069,.083,upper],
   [-.055,.091,[upper,bend,.26]],[-.046,.085,[upper,bend,.46]],
   [-.031,.093,[upper,bend,.69]],[-.019,.086,bend],[-.004,.094,bend],
   [.005,.089,bend],[.017,.093,[bend,fore,.16]],[.026,.086,[bend,fore,.35]],
   [.038,.091,[bend,fore,.54]],[.05,.085,[bend,fore,.74]],
   [.063,.088,fore],[.074,.082,fore],[.09,.079,fore]
 ]
 loft(folds.map(([offset,r,joint])=>[x,y+offset,z,r,r+.002,joint]),'graphite',24)
 const elbow=(a,y,h)=>{
   const radius=.094+h-.7*y*y
   return local(radius*cos(a),y,radius*sin(a))
 }
 panel(bend,elbow,[.22,1.94,-.064,.067],'steel',9,5,.012,.46)
 panel(bend,elbow,[.38,1.79,-.048,.05],'graphite',8,4,.018,.46)
 for(const a of [.6,1.55])rivet(bend,elbow,a,.032,.019)

 const bracer=(a,y,h)=>{
   const t=(y-.071)/.17
   const r=.094-.018*t+h
   return local(r*cos(a),y,(r+.004)*sin(a))
 }
 cylinder(fore,[0,.074,0],[0,.239,0],.093,.076,'graphite',24)
 for(const [a,b] of [[-2.95,-1.92],[-1.88,-.71],[.71,1.88],[1.92,2.95]]){
   panel(fore,bracer,[a,b,.077,.236],'ivory',7,6,.007,.15)
 }
 panel(fore,bracer,[-.67,.67,.057,.236],'ivory',10,8,.011,.33)
 enamel(fore,bracer,[-.305,.305,.118,.222],.012)
 for(const a of [-.4,.4]){
   mark(fore,bracer,[a,a+.016,.105,.222],.012,'steel',1,5)
   rivet(fore,bracer,a,.089,.013)
   rivet(fore,bracer,a,.226,.013)
 }
 mark(fore,bracer,[-.53,.53,.106,.108],.012,'graphite',10)
 for(const a of [-.88,.88]){
   mark(fore,bracer,[a-.03,a+.03,.119,.217],.008,'cream',1,4)
   rivet(fore,bracer,a,.103,.008)
 }
 // Split retention collar with a rotating pressure seal beneath.
 cylinder(fore,[0,.229,0],[0,.299,0],.075,.071,'rubber',24)
 for(const [y,r,m] of [[.238,.078,'graphite'],[.265,.074,'steel'],[.279,.072,'rubber'],[.292,.07,'graphite']]){
   torus(fore,[0,y,0],down,r,.005,m,24,5)
 }
 const cuff=(a,y,h)=>local((.077+h)*cos(a),y,(.077+h)*sin(a))
 for(let i=-3;i<=3;i++){
   const a=i*2*PI/7
   panel(fore,cuff,[a-.423,a+.423,.243,.268],i===0?'cream':'ivory',5,2,.006,.14)
 }
 for(const a of [-.28,.28])rivet(fore,cuff,a,.255,.007,.003)

 // The palm flares across the knuckles and narrows at the pressure seal.
 // The broad dorsal plate overlaps the flexible web between the digits.
 ellipsoid(palm,[0,.063,0],[.054,.085,.066],'rubber',undefined,20,12)
 const glove=(a,y,h)=>{
   const t=(y-.063)/.085
   const r=Math.sqrt(1-t*t)
   return local((.054*r+h)*cos(a),y,(.066*r+h)*sin(a))
 }
 panel(palm,glove,[-1.03,1.03,.024,.106],'ivory',10,5,.006,.28)
 for(const a of [-.72,.72]){
   rivet(palm,glove,a,.044,.007,.003)
   rivet(palm,glove,a,.092,.007,.003)
 }
 mark(palm,glove,[-.91,.91,.081,.083],.007,'steel',10)
 for(const a of [-.81,.81]){
   mark(palm,glove,[a-.015,a+.015,.04,.079],.007,'cream',1,3)
 }
 panel(palm,glove,[2.34,3.91,.032,.097],'strap',7,4,.004,.38)

 // Soft finger tubes have integral flex grooves and a separate dorsal
 // reinforcement over each phalanx. The thumb uses its own opposing axis.
 function digit(key,x,z,length,radius){
   const rows=[
     [-.014,.83,'rubber'],[.001,1,'rubber'],[.012,1.02,'graphite'],
     [.024,1,'rubber'],[.036,.88,'rubber'],[.042,.96,'strap'],
     [.047,1,'graphite'],[length*.72,.94,'rubber'],[length*.77,.88,'rubber'],
     [length*.83,.91,'graphite'],[length*.91,.87,'rubber'],
     [length*.97,.63,'rubber'],[length,.29,'rubber']
   ]
   const sample=(a,y,r)=>local(x+radius*r*cos(a),y,z+radius*.95*r*sin(a))
   const segments=12
   for(let j=1;j<rows.length;j++){
     const [y,r,m]=rows[j-1],[next,s]=rows[j]
     for(let i=0;i<segments;i++){
       const a=i*PI*2/segments,b=(i+1)*PI*2/segments
       const finish=i<=1||i>=segments-2
       const material=finish&&(j===2||j===3||j===7||j===10)?'cream':m
       const v=sample(a,y,r),w=sample(b,y,r),p=sample(a,next,s),q=sample(b,next,s)
       const n=unit(local(cos(a),radius*(r-s)/(next-y),sin(a)))
       const k=unit(local(cos(b),radius*(r-s)/(next-y),sin(b)))
       if(side===1){
         tri(key,v,p,q,material,n,n,k)
         tri(key,v,q,w,material,n,k,k)
       }else{
         tri(key,q,p,v,material,k,n,n)
         tri(key,w,q,v,material,k,k,n)
       }
     }
   }
   for(const [y,r] of [rows[0],rows.at(-1)]){
     for(let i=0;i<segments;i++){
       const a=sample(i*PI*2/segments,y,r),b=sample((i+1)*PI*2/segments,y,r)
       const tip=local(x,y,z)
       if((y>0)===(side===1))tri(key,tip,b,a,'rubber')
       else tri(key,tip,a,b,'rubber')
     }
   }
 }
 for(let i=0;i<4;i++){
   const length=[.094,.102,.094,.074][i]
   digit(fingers+"#"+i,.010-.003*i,(i-1.5)*.029,length,i===3?.0145:.016)
 }
 digit(thumb,0,0,.087,.021)
}
