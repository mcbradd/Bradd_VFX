import {add,sub,mul,unit,cross,blend,rotate,index,rest} from './rig.js?v=1'
import {lifeSupport} from './life-support.js?v=1'
// Dry base colors. Last channel selects specular response.
const swatches={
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
 // Vertex records keep rest position, normal, rigid/cloth response,
 // and two normalized bone weights. Seam rings are shared by both bones.
 function vertex(p,n,material,key){
   const [a,b,t]=typeof key==='string'?[key,key,0]:key
   points.push(...p,...n,...swatches[material],index[a],index[b],t)
 }
 function tri(key,a,b,c,mat,na,nb,nc){
   const q=na||normal(a,b,c)
   for(const [v,n] of [[a,q],[b,nb||q],[c,nc||q]])vertex(add(rest[key],v),n,mat,key)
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
   const ring=(j,i)=>{
     const [x,y,z,w,d,bones]=rows[j],a=2*pi*i/segments
     const pa=rows[Math.max(0,j-1)],pb=rows[Math.min(rows.length-1,j+1)]
     const h=pb[1]-pa[1]
     const c=Math.cos(a),s=Math.sin(a)
     const slope=(c*c*(pa[3]-pb[3])+s*s*(pa[4]-pb[4]))/h
     const normal=unit([c*d/w,slope,s])
     return [[x+w*c,y,z+d*s],normal,m,bones]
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
 lifeSupport({tri,box,ellipsoid:ellipse,torus,cylinder})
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
 for(let j=0;j<7;j++)torus('neck',[0,-.016+j*.012,0],down,.132+.002*j,.0095,j===6?'steel':'rubber')
 cylinder('neck',[0,-.039,0],[0,.06,0],.138,.143,'graphite',32)
 box('chest',[0,.068,-.121],[.425,.232,.103],'cream',.041)
 box('chest',[0,.074,-.173],[.196,.122,.038],'steel',.014)
 box('chest',[0,.072,-.19],[.179,.103,.017],'graphite',.009)
 for(const side of [-1,1]){
   box('chest',[side*.16,.054,-.159],[.068,.203,.049],'ivory',.018,[0,-side*.17,side*.15])
   box('chest',[side*.164,.113,-.184],[.035,.006,.003],'steel')
   box('chest',[side*.163,.003,-.178],[.035,.028,.009],'strap',.004)
   for(const t of [-1,1])cylinder('chest',[side*.084,.074+t*.048,-.193],[side*.084,.074+t*.048,-.202],.005,.005,'silver',8)
   const x=side*.044
   cylinder('chest',[x,.073,-.185],[x,.073,-.211],.036,.034,'black')
   torus('chest',[x,.073,-.211],forward,.028,.005,'silver',20,6)
   cylinder('chest',[x,.073,-.207],[x,.073,-.218],.022,.021,side===1?'red':'rubber')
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
 // Weighted midriff with a separately rigid belt and utility pouches.
 for(let i=0;i<9;i++){
   const a=(i-4)*.403,x=Math.sin(a),z=-Math.cos(a)
   box('waist',[.214*x,.026,.158*z],[.081,.127,.057],'strap',.012,[0,-a,0])
   box('waist',[.232*x,.024,.183*z],[.07,.101,.035],'cream',.009,[0,-a,0])
   box('waist',[.245*x,.009,.199*z],[.051,.008,.006],'graphite',.001,[0,-a,0])
 }
 box('hips',[0,-.052,-.105],[.43,.063,.139],'rubber',.015)
 box('hips',[0,-.054,-.176],[.115,.072,.022],'steel',.008)
 box('hips',[0,-.054,-.191],[.083,.038,.012],'graphite',.004)
 for(const side of [-1,1]){
   // Load webbing wraps around to the rear of the pelvis. Buckles and
   // heel plates remain readable in the reverse inspection.
   for(const t of [.34,.83,1.32]){
     const a=t*side
     const belt=(rad,depth,y,width,height,thick,mat)=>{
       box('hips',[rad*Math.sin(a),y,depth*Math.cos(a)],[width,height,thick],mat,.006,[0,a,0])
     }
     belt(.217,.151,-.056,.122,.086,.052,'rubber')
     belt(.239,.179,-.055,.098,.063,.027,'strap')
     belt(.249,.190,-.061,.048,.039,.015,'steel')
     belt(.256,.198,-.055,.029,.013,.008,'black')
   }
   const upper='upper'+side,lower='fore'+side,palm='palm'+side
   const thigh='thigh'+side,shin='shin'+side,ankle='ankle'+side
   const fingers='fingers'+side,thumb='thumb'+side
   const tube=(x,sections,mat,n)=>loft(sections.map(([y,w,d,j,z=0])=>[side*x,y,z,w,d,j]),mat,n)
   tube(.238,[
     [-1.558,.049,.066,['chest',upper,.68]],[-1.524,.081,.099,[ 'chest',upper,.85]],
     [-1.485,.101,.106,upper],[-1.427,.092,.093,upper],[-1.327,.083,.082,upper],
     [-1.251,.077,.077,upper],[-1.205,.078,.078,[upper,lower,.12]],
     [-1.18,.087,.083,[upper,lower,.31]],[-1.155,.082,.085,[upper,lower,.5]],
     [-1.125,.083,.081,[upper,lower,.72]],[-1.094,.079,.078,[upper,lower,.93]],
     [-1.03,.071,.072,lower],[-.96,.064,.065,lower],[-.891,.065,.067,lower],
     [-.858,.06,.059,[lower,palm,.5]],[-.831,.055,.055,palm],[-.808,.045,.048,palm]
   ],'cloth',22)
   ellipse(upper,[0,.03,0],[.114,.126,.116],'cream')
   ellipse(upper,[side*.039,.033,0],[.087,.108,.109],'orange')
   ellipse(upper,[side*.065,.041,0],[.064,.088,.099],'red')
   box(upper,[side*.116,.031,0],[.025,.124,.111],'orange',.012)
   box(upper,[side*.129,.047,0],[.009,.067,.097],'red',.004)
   box(upper,[side*.135,.037,0],[.006,.009,.073],'cream',.002)
   for(const z of [-.041,.041])box(upper,[side*.132,.073,z],[.007,.008,.007],'steel',.002)
   cylinder(upper,[0,.087,0],[0,.255,0],.097,.086,'ivory')
   for(const t of [.095,.241,.257])torus(upper,[0,t,0],down,t<.2?.097:.086,.006,t===.241?'strap':'graphite',20,6)
   box(upper,[side*.087,.17,-.005],[.028,.125,.078],'cream',.012)
   for(let i=0;i<6;i++)torus(lower,[0,.017+i*.011,0],down,.078,.008,i%2?'rubber':'graphite',18,5)
   ellipse(lower,[0,0,0],[.085,.095,.086],'graphite')
   cylinder(lower,[0,.087,0],[0,.243,0],.087,.072,'ivory')
   box(lower,[side*.064,.166,-.008],[.058,.167,.105],'cream',.018)
   box(lower,[side*.094,.17,-.008],[.018,.103,.067],'graphite',.007)
   box(lower,[side*.103,.172,-.008],[.008,.072,.041],side===1?'strap':'steel',.003)
   for(const y of [.08,.247,.28])torus(lower,[0,y,0],down,y<.1?.085:.071,.009,'rubber',20,6)
   cylinder(lower,[0,.234,0],[0,.302,0],.072,.07,'steel')
   cylinder(lower,[0,.259,0],[0,.286,0],.074,.072,'orange')
   // Wrist seal, metacarpal pad and five separate articulated digits.
   ellipse(palm,[0,.064,0],[.055,.087,.066],'rubber',undefined,16,10)
   box(palm,[side*.036,.063,0],[.033,.085,.105],'cream',.014)
   ellipse(thumb,[0,.037,0],[.022,.056,.026],'graphite',undefined,12,8)
   for(let i=0;i<4;i++){
     const z=(i-1.5)*.029
     const tip=.102-.008*Math.abs(i-1)-.012*(i===3)
     const x=side*(.012-.003*i)
     cylinder(fingers,[x,0,z],[x,tip-.012,z],.017,.014,'rubber',10)
     ellipse(fingers,[x,tip-.014,z],[.015,.019,.014],'graphite',undefined,10,6)
     for(const t of [.022,.049])torus(fingers,[x,t,z],down,.016,.002,'strap',10,4)
   }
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
   box(thigh,[0,.177,-.112],[.154,.272,.081],'ivory',.033,[-.10,0,0])
   box(thigh,[side*.105,.17,0],[.073,.248,.152],'strap',.027)
   box(thigh,[side*.132,.168,0],[.052,.228,.117],'graphite',.018)
   box(thigh,[side*.156,.121,0],[.014,.065,.105],'steel',.007)
   box(thigh,[side*.093,.181,.119],[.086,.199,.038],'strap',.013,[0,side*.42,0])
   box(thigh,[side*.099,.15,.135],[.076,.067,.016],'cream',.008,[0,side*.42,0])
   box(thigh,[side*.106,.155,.142],[.034,.018,.011],'graphite',.004,[0,side*.42,0])
   box(thigh,[side*.009,.167,-.154],[.121,.204,.015],'cream',.007,[-.095,0,0])
   for(const t of [.063,.273])torus(thigh,[0,t,0],down,.124,.011,'rubber',24,6)
   ellipse(shin,[0,.006,-.074],[.103,.121,.065],'rubber',undefined,16,10)
   box(shin,[0,.008,-.125],[.152,.148,.055],'cream',.026)
   box(shin,[0,.211,-.072],[.145,.25,.083],'ivory',.025,[-.04,0,0])
   for(const t of [.125,.286,.334])torus(shin,[0,t,0],down,.094,.013,'graphite',22,6)
   for(const x of [-.073,.073])box(shin,[x,.21,-.072],[.011,.185,.052],'steel',.005)
   for(let j=0;j<4;j++)box(shin,[0,.145+.021*j,-.115],[.085,.006,.009],'graphite',.002)
   for(const t of [.161,.241])box(shin,[0,t,.096],[.11,.033,.026],'strap',.007)
   for(const x of [-.066,.066])box(shin,[x,.197,.086],[.017,.17,.02],'cream',.005)
   for(const x of [-.083,.083])cylinder(shin,[x,0,0],[x*1.32,0,0],.056,.043,'steel',14)
   box(shin,[0,.01,-.153],[.117,.11,.017],'ivory',.008)
   cylinder(shin,[0,.314,0],[0,.42,0],.094,.091,'rubber')
   box(ankle,[0,.004,-.056],[.183,.152,.321],'rubber',.042)
   box(ankle,[0,.022,-.165],[.18,.09,.152],'cream',.033)
   box(ankle,[0,.079,-.068],[.196,.048,.353],'graphite',.014)
   box(ankle,[0,.01,.092],[.156,.071,.033],'steel',.012)
   box(ankle,[0,.009,.111],[.086,.019,.014],'orange',.003)
   for(let j=0;j<3;j++)box(ankle,[0,-.044+.014*j,-.123-.026*j],[.15,.016,.028],'graphite',.005)
   for(let j=0;j<8;j++)box(ankle,[0,.102,-.211+.041*j],[.181,.022,.026],'black',.005)
 }
 const data=new Float32Array(points)
 if(!data.every(Number.isFinite))throw Error('Bad suit binding')
 return data
}
