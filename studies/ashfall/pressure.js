// Tailoring patterns are in millimetres. Each contour runs around the face
// clockwise in the x/y plane, with positive relief towards the viewer.
export function pressure({tri,quad,box,torus,cylinder,loft}){
 const chest='chest', waist='waist', hips='hips'
 const front=(x,y,h)=>[x/1000,y/1000,-h/1000]
 const inset=(outline,d)=>outline.map(([x,y],i)=>{
   const normal=([u,v])=>{
     const length=Math.hypot(u,v)
     return [-v/length,u/length]
   }
   const [a,b]=outline[(i+outline.length-1)%outline.length]
   const [c,e]=outline[(i+1)%outline.length]
   const [u,v]=normal([x-a,y-b])
   const [s,t]=normal([c-x,e-y])
   const scale=d/(1+u*s+v*t)
   return [x+scale*(u+s),y+scale*(v+t)]
 })
 function panel(key,project,outline,layers,face){
   let previous
   for(const [margin,height,material] of layers){
     const ring=inset(outline,margin).map(([x,y])=>project(x,y,height))
     if(previous)for(let i=0;i<ring.length;i++){
       const j=(i+1)%ring.length
       quad(key,previous[i],ring[i],ring[j],previous[j],material)
     }
     previous=ring
   }
   const center=[0,1,2].map(axis=>previous.reduce((sum,p)=>sum+p[axis],0)/previous.length)
   for(let i=0;i<previous.length;i++)tri(key,center,previous[(i+1)%previous.length],previous[i],face)
 }
 const cut=(x,y,w,h,r)=>[
   [x-w+r,y-h],[x+w-r,y-h],[x+w,y-h+r],[x+w,y+h-r],
   [x+w-r,y+h],[x-w+r,y+h],[x-w,y+h-r],[x-w,y-h+r]
 ]
 const trim=(key,project,outline,depth,material)=>panel(key,project,outline,[
   [0,depth-4,'rubber'],[0,depth-1,'graphite'],[1,depth,'steel']
 ],material)
 const screw=(key,project,x,y,h)=>{
   cylinder(key,project(x,y,h-1),project(x,y,h+1),.004,.0035,'graphite',8)
   cylinder(key,project(x,y,h+1),project(x,y,h+1.6),.0026,.0026,'silver',8)
 }
 // Shoulder sweep follows the elliptical bladder and pulls forward at the
 // sternum. Overlapping ceramic scales leave the armpits free to articulate.
 const shell=(x,y,h)=>front(x,y,189-.00175*x*x-.0008*(y-64)**2+h)
 const mirror=(points,side)=>side>0?points:points.map(([x,y])=>[-x,y]).reverse()
 const plate=(outline,material)=>panel(chest,shell,outline,[
   [0,-28,'rubber'],[0,-12,'graphite'],[1,-10,'steel'],[4,-9,'rubber'],
   [4,-4,'cream'],[8,0,material],[10,0,'cream'],[12,1,material]
 ],material)
 for(const side of [-1,1]){
   const wing=points=>mirror(points,side)
   plate(wing([[53,-29],[91,-48],[126,-86],[167,-79],[194,-48],[212,12],[207,91],[185,105],[122,55],[91,47],[56,39]]),'ivory')
   plate(wing([[78,54],[113,59],[181,112],[194,140],[170,178],[125,184],[95,153],[72,148]]),'cream')
   trim(chest,shell,wing([[113,19],[121,17],[180,-34],[188,-34],[184,-21],[126,29],[116,31]]),3,'black')
   for(const [x,y] of [[126,-63],[177,76],[154,165]])screw(chest,shell,x*side,y,1)
   // Adjustable shoulder retainer, with a rolled edge and captive slider.
   const web=(x,y,h)=>front(side*(124+x+y*.32),y-70,150-.46*x+.42*y+h)
   panel(chest,web,cut(0,0,25,50,6),[
     [0,-47,'rubber'],[0,1,'strap'],[4,4,'cloth'],[6,4,'strap']
   ],'strap')
   for(const x of [-18,18])trim(chest,web,cut(x,0,1.6,43,1),5,'cream')
   for(const y of [-30,4])trim(chest,web,cut(0,y,28,6,3),10,'steel')
   for(const x of [-24,24])trim(chest,web,cut(x,-13,4,15,2),9,'graphite')
 }
 // Central flange and control unit. The lower ports use deliberately
 // different profiles and the upper cover falls away into the collar.
 panel(chest,front,[[-71,-31],[71,-31],[100,14],[99,126],[84,148],[-84,148],[-99,126],[-100,14]],[
   [0,137,'rubber'],[0,185,'graphite'],[4,190,'steel'],[7,191,'cream']
 ],'cream')
 panel(chest,front,cut(0,13,78,37,9),[
   [0,185,'graphite'],[0,195,'steel'],[4,199,'cream'],[8,200,'ivory']
 ],'ivory')
 for(const x of [-65,65])screw(chest,front,x,-12,200)
 panel(chest,front,cut(0,90,85,52,12),[
   [0,187,'rubber'],[0,202,'steel'],[3,206,'silver'],[6,207,'graphite'],[9,204,'rubber']
 ],'graphite')
 panel(chest,front,cut(-40,90,28,36,6),[
   [0,203,'graphite'],[0,214,'steel'],[3,218,'silver'],[5,218,'black'],[8,210,'rubber']
 ],'black')
 trim(chest,front,cut(-40,88,15,20,5),214,'graphite')
 for(const y of [79,86,93])trim(chest,front,cut(-40,y,10,1.6,1),215,'steel')
 trim(chest,front,cut(-40,102,5,2,1),216,'amber')
 const valve=h=>front(39,90,h)
 cylinder(chest,valve(202),valve(215),.035,.033,'steel',20)
 torus(chest,valve(216),[0,0,-1],.029,.003,'silver',20,6)
 cylinder(chest,valve(213),valve(222),.026,.024,'red',20)
 cylinder(chest,valve(222),valve(227),.019,.017,'orange',18)
 box(chest,valve(227),[.009,.031,.006],'red',.002,[0,0,.4])
 for(const x of [-72,72])for(const y of [50,130])screw(chest,front,x,y,206)
 // Auxiliary pressure tap, opposite a bank of shrouded cooling louvers.
 const port=h=>shell(142,121,h)
 cylinder(chest,port(-3),port(7),.022,.019,'graphite',16)
 cylinder(chest,port(7),port(10),.015,.013,'steel',16)
 cylinder(chest,port(10),port(12),.009,.009,'black',16)
 for(const y of [97,108,119,130])trim(chest,shell,cut(-138,y,20,3.5,2),3,'graphite')

 // Continuous load-bearing wraps with rolled piping. The second belt
 // follows the pelvis under the independently weighted equipment row.
 function wrap(key,rows,material){
   loft(rows.map(([y,w,d])=>[0,y/1000+({waist:-1.22,hips:-1.02})[key],0,w/1000,d/1000,key]),material,40)
 }
 wrap(waist,[[-57,202,137],[-55,223,158],[-50,230,162],[49,231,163],[56,219,156],[58,203,132]],'graphite')
 for(const y of [-53,50])wrap(waist,[[y-4,218,149],[y-2,231,163],[y+2,232,164],[y+4,220,150]],'strap')
 wrap(hips,[[-98,196,135],[-94,231,163],[-89,242,174],[-22,244,176],[-15,233,166],[-11,216,142]],'rubber')
 wrap(hips,[[-87,233,167],[-84,247,179],[-31,249,181],[-26,234,165]],'strap')
 for(const y of [-81,-32])wrap(hips,[[y-2,243,177],[y,250,182],[y+2,245,178]],'cloth')
 // Local tangent frames square the pocket shoulders to the curved belt.
 function station(angle,y,rx,rz){
   const x=Math.sin(angle),z=Math.cos(angle)
   const slope=Math.atan2(x*rz,z*rx)
   const c=Math.cos(slope),s=Math.sin(slope)
   return (u,v,h)=>front(x*rx+u*c+h*s,y+v,z*rz-u*s+h*c)
 }
 function pocket(key,surface,w,h,depth,cloth,flap,tab){
   const outline=cut(0,0,w,h,9)
   panel(key,surface,outline,[
     [0,-13,'graphite'],[0,depth-11,'rubber'],[1,depth-7,'strap'],
     [3,depth-3,cloth],[7,depth-1,'strap'],[9,depth,cloth]
   ],cloth)
   // Raised seams wrap the gusset and stitched flap.
   const cover=[[-w+2,-h+1],[w-2,-h+1],[w-2,2],[w-8,10],[0,13],[-w+8,10],[-w+2,2]]
   panel(key,surface,cover,[
     [0,depth-8,'strap'],[0,depth+2,'graphite'],[2,depth+4,flap],
     [4,depth+5,'strap'],[6,depth+5,flap]
   ],flap)
   for(const side of [-1,1]){
     panel(key,surface,cut(side*(w-7),h*.5+6,1.5,h*.38,1),[[0,depth-4,'graphite'],[0,depth+1,'strap']],'strap')
   }
   // Tongue, snap and keeper. A few pockets use an exposed webbing loop.
   if(tab){
     trim(key,surface,cut(0,h*.5,9,h*.43,3),depth+6,'strap')
     trim(key,surface,cut(0,h*.65,12,6,3),depth+9,'steel')
     trim(key,surface,cut(0,h*.65,8,2.4,1),depth+10,'rubber')
     screw(key,surface,0,4,depth+7)
   }else{
     trim(key,surface,cut(0,h*.52,w-6,8,3),depth+4,'strap')
     trim(key,surface,cut(0,h*.52,w-10,2,1),depth+5,'cloth')
   }
 }
 const loadout=[
   [0,31,57,41,'cloth','strap',true],
   [.37,34,55,46,'cream','cream',false],
   [.72,29,57,40,'strap','cloth',true],
   [1.05,29,56,47,'cloth','cream',true],
   [1.36,32,54,44,'strap','cloth',false],
   [1.68,29,51,39,'cloth','strap',true],
   [2.02,27,48,37,'strap','cloth',false]
 ]
 for(const [angle,...shape] of loadout){
   for(const side of angle?[-1,1]:[1]){
     pocket(waist,station(side*angle,5,226,160),...shape)
   }
 }
 // Cinch buckle in two interlocking halves, spanning a straight bridge
 // across the front of the lower belt.
 const buckle=(x,y,h)=>front(x,y-56,h)
 panel(hips,buckle,cut(0,0,65,27,7),[
   [0,156,'rubber'],[0,189,'graphite'],[3,193,'steel'],[6,193,'rubber']
 ],'rubber')
 for(const side of [-1,1]){
   const jaw=mirror([[2,-19],[34,-19],[42,-12],[42,12],[34,19],[2,19]],side)
   panel(hips,buckle,jaw,[
     [0,191,'graphite'],[0,197,'steel'],[3,199,'silver']
   ],'steel')
   trim(hips,buckle,cut(side*51,0,6,20,2),199,'strap')
   trim(hips,buckle,cut(side*18,0,7,13,3),201,'graphite')
   for(const y of [-14,14])screw(hips,buckle,side*33,y,199)
   for(const angle of [.43,.58,.74,1.75,2.1,2.56,2.95]){
     const loop=station(side*angle,-56,246,178)
     panel(hips,loop,cut(0,0,14,31,4),[
       [0,-8,'rubber'],[0,6,'strap'],[3,9,'cloth'],[5,10,'strap']
     ],'strap')
     for(const y of [-21,21])panel(hips,loop,cut(0,y,10,3,2),[[0,9,'strap'],[0,12,'steel']],'steel')
   }
   pocket(hips,station(side*.99,-42,242,172),32,56,42,'strap','cloth',true)
   pocket(hips,station(side*1.33,-44,242,172),31,53,38,'cloth',side===1?'cream':'strap',false)
 }
 // Padded groin guard tapers into the gusset and bows away from the thigh
 // sockets. A felled seam follows the lower edge of the apron.
 const apron=(x,y,h)=>front(x,y,162-.0015*x*x-.0044*(y-17)**2+h)
 panel(hips,apron,[[-97,-16],[97,-16],[80,31],[56,82],[33,104],[0,112],[-33,104],[-56,82],[-80,31]],[
   [0,-28,'rubber'],[0,2,'graphite'],[4,8,'strap'],[8,11,'cloth'],
   [11,11,'strap'],[14,12,'cloth']
 ],'cloth')
 for(const side of [-1,1]){
   const pleat=mirror([[17,1],[68,1],[61,9],[22,9]],side)
   trim(hips,apron,pleat,13,'strap')
   const seam=mirror([[20,23],[62,17],[56,26],[22,31]],side)
   trim(hips,apron,seam,13,'cloth')
 }
}
