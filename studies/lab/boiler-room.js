import {T,mesh,rand} from './common.js'
import {pivot,stem,shaft,rivet,bar,flange,bead,nut,pipe,wheel,batch} from './boiler-metal.js?v=7'
const {PI}=Math

function stanchion(root,m,x,z,yaw=0){
 const g=pivot(x,0,z,root)
 g.rotation.y=yaw
 for(const side of [-1,1]){
  bar(.343,6.28,.054,m.cool,0,3.14,side*.137,g)
  bar(.034,6.28,.239,m.plate,.124*side,3.14,0,g)
  for(let j=0;j<32;j++)rivet(.017,m.steel,.114*side,.134+j*.197,.166,g)
 }
 for(const y of [.061,5.46]){
  bar(.45,.092,.415,m.plate,0,y,0,g)
  for(const x of [-.184,.184])for(const z of [-.175,.175])
   nut(.031,m.steel,x,y+.046,z,g).rotation.x=-PI/2
 }
}
function walls(m){
 const walls=[]
 function wall(x,z,yaw,span){
  const g=pivot(x,0,z)
  g.rotation.y=yaw
  const count=Math.ceil(span/1.94),w=span/count
  // Continue the bays beyond each corner. When an orbit cuts away the
  // nearest wall the adjacent walls still fill the peripheral view.
  for(let i=-5;i<count+5;i++){
   const x=(i+.5)*w-span/2
   for(let j=0;j<4;j++){
    bar(w-.007,1.633,.06,m.wall,x,.814+1.64*j,-.031,g)
    bar(w,.014,.021,m.cool,x,1.64*j,.001,g)
   }
   if(i%2){
    bar(.127,6.3,.099,m.cool,x+w/2,3.15,.048,g)
    if(i>=0&&i<count)for(let j=0;j<23;j++)rivet(.016,m.steel,x+w/2,.212+j*.264,.096,g)
   }
  }
  bar(span+10*w,6.31,.04,m.graphite,0,3.155,-.078,g)
  for(const y of [.22,5.6]){
   bar(span+10*w,.266,.093,m.plate,0,y,.057,g)
   for(const dy of [-.126,.126])bar(span+10*w,.025,.169,m.cool,0,y+dy,.085,g)
  }
  g.traverse(o=>{o.castShadow=false});batch(g);walls.push(g)
  return g
 }
 const left=wall(-3.076,3.25,PI/2,14.42)
 const rear=wall(1.71,-3.956,0,9.58)
 const right=wall(6.5,3.25,-PI/2,14.42)
 const front=wall(1.71,10.46,PI,9.58)
 const leftParts=pivot(0,0,0,left),rearParts=pivot(0,0,0,rear)
 stanchion(leftParts,m,1.35,.205)
 stanchion(leftParts,m,5.972,.205)
 stanchion(rearParts,m,3.32,.19)
 stanchion(rearParts,m,-4.364,.211)
 const globe=new T.MeshBasicMaterial({color:new T.Color(6,3.57,1.63)})
 const practical=globe.clone()
 function lamp(p,x,y,d){
  const g=pivot(x,y,d,p)
  shaft(.059,d,m.cool,0,0,-d*.54,g)
  flange(.129,.063,m.cool,0,0,-.146,g)
  const glass=mesh(new T.SphereGeometry(.126,24,12),p===leftParts?practical:globe,0,0,0,g)
  glass.scale.set(1.46,.79,.89);glass.castShadow=false
  for(const z of [-.033,.059]){
   const cage=bead(.112,.009,m.cool,0,0,z,g);cage.scale.x=1.65
  }
  for(const side of [-1,1]){
   const y=side*.044
   pipe([[-.173,y,-.01],[-.16,y,.078],[-.115,y,.108],[.115,y,.108],[.16,y,.078],[.173,y,-.01]],.007,m.cool,g)
  }
  for(const x of [-.1,0,.1])pipe([[x,-.106,0],[x,-.09,.094],[x,0,.128],[x,.09,.094],[x,.106,0]],.007,m.cool,g)
 }
 lamp(leftParts,1.58,3.58,.576)
 lamp(rearParts,-.43,4.9,.456)
 for(const [p,x,y] of [[leftParts,1.58,3.58],[rearParts,-.43,4.9]])
  pipe([[x,y,.138],[x-.6,y,.138],[x-.6,5.85,.138],[x-.6,5.85,-.07]],.021,m.steel,p)
 function run(g,x,y,z,r,d){
  stem(r,y,m.cool,x,y/2,z,g)
  pipe([[x,y-.2,z],[x,y,z],[x,y,-.05]],r,m.cool,g)
  for(const k of [.15,.35,y-.26,d-.27,d+.27]){
   stem(1.306*r,.07,m.steel,x,k,z,g)
   stem(1.28*r,.034,m.cool,x,k+.063,z,g)
  }
  shaft(r*.86,.33,m.cool,x,d,z+.146,g)
  flange(1.18*r,.08,m.steel,x,d,z+.167,g)
  shaft(r*.26,.268,m.steel,x,d,z+.297,g)
  wheel(r*1.61,m,x,d,z+.439,g,4)
 }
 run(leftParts,1.117,4.48,.325,.177,2.151)
 run(leftParts,4.766,5.36,.266,.106,1.781)
 pipe([[.117,0,.191],[.117,3.91,.191],[2.566,3.91,.191],[2.566,1.463,.191],[5.776,1.463,.191],[5.776,1.463,-.025]],.031,m.steel,leftParts)
 // Pipe returns and a pull box on the far wall, visible through the steam.
 const r=rearParts
 pipe([[-.95,1.566,-.041],[-.95,1.566,.267],[-.95,5.168,.267],[3.06,5.168,.267],[3.06,5.168,7.72],[2.916,5.168,7.72]],.071,m.steel,r)
 pipe([[-1.96,3.292,-.034],[-1.96,3.292,.29],[1.273,3.292,.29],[1.273,1.711,.29],[2.12,1.711,.29],[2.12,0,.29]],.087,m.cool,r)
 for(const y of [1.91,2.28,3.035])stem(.118,.069,m.steel,1.273,y,.29,r)
 shaft(.106,.21,m.cool,1.273,2.096,.4,r)
 shaft(.045,.251,m.steel,1.273,2.096,.515,r)
 wheel(.172,m,1.273,2.096,.655,r)
 for(const [x,y] of [[.807,1.99],[.473,1.432],[2.12,.818]]){
  pipe([[x,3.291,-.034],[x,3.291,.161],[x,y,.161],[x+.19,y,.161],[x+.19,y-.29,.161],[3.31,y-.29,.161],[3.31,y-.29,-.049]],.029,m.steel,r)
  for(const s of [x+.39,2.989])bar(.06,.145,.144,m.cool,s,y-.29,.082,r)
 }
 bar(.339,.434,.167,m.plate,.832,1.956,.097,r)
 bar(.303,.386,.026,m.steel,.832,1.956,.19,r)
 for(const x of [.721,.943])for(const y of [1.813,2.099])rivet(.018,m.cool,x,y,.211,r)
 for(const wall of [front,right]){
  const g=pivot(0,0,0,wall)
  for(const x of [-2.82,2.82])run(g,x,4.7,.357,.118,1.61)
  pipe([[-2.82,3.63,.351],[2.82,3.63,.351]],.066,m.steel,g)
  batch(g)
 }
 batch(leftParts);batch(rearParts)
 function cutaway(camera){
  for(const g of walls)g.visible=g.worldToLocal(camera.position.clone()).z>.042
 }
 return {cutaway,practical}
}
function footings(g,m){
 // Deep steel saddle with cap strips and foot bolts.
 bar(1.916,.538,4.433,m.cool,0,.273,-.31,g)
 for(const sign of [-1,1]){
  const x=sign*1.008
  bar(.123,.619,4.509,m.plate,x,.31,-.31,g)
  for(const y of [.079,.59]){
   bar(.199,.083,4.62,m.cool,x,y,-.31,g)
   for(let i=0;i<20;i++)rivet(.014,m.steel,1.111*sign,y,i*.235-2.492,g).rotation.y=PI/2*sign
  }
  for(const z of [-2.464,1.844]){
   const foot=pivot(x,0,z,g)
   bar(.543,.078,.316,m.steel,0,.057,0,foot)
   bar(.173,.775,.27,m.cool,.117*sign,.437,0,foot).rotation.z=sign*.24
   for(const dx of [-.227,.227])nut(.036,m.steel,dx,.096,.057,foot).rotation.x=-PI/2
  }
 }
 const chip=new T.IcosahedronGeometry(1)
 for(let i=0;i<1700;i++){
  const y=rand(),q=rand()*2-1,side=i%2?1:-1,r=.012+.061*rand()**3*(1-y*.72)
  const x=i%3?side*(1.04+.52*y**3):q*1.22,z=i%3?q*2.384-.31:side*(2.218+.51*y**3)-.31
  const o=mesh(chip,i%8?m.slag:m.cool,x,.002+r*.48+rand()*.007*(1-y),z,g)
  o.rotation.set(rand(),rand()*PI,rand());o.scale.set(r,r*.8,1.27*r)
  o.castShadow=false
 }
}
export function foundry(m){
 const hall=walls(m)
 const root=pivot(),floor=bar(40,.28,40,m.stone,0,-.139,2.8,root)
 floor.castShadow=false
 bar(40,.14,40,m.graphite,1.71,6.32,3.25,root).castShadow=false
 for(const z of [-2.943,1.923,4.0,8.62]){
  for(const y of [5.793,6.184])bar(9.54,.056,.302,m.cool,1.71,y,z,root).castShadow=false
  bar(9.54,.374,.074,m.plate,1.71,5.987,z,root).castShadow=false
 }
 for(const x of [-1.847,1.843,4.25])bar(.223,.296,14.42,m.cool,x,5.656,3.25,root).castShadow=false
 const post=pivot(4.528,0,4.0,root)
 post.rotation.y=.018
 stanchion(post,m,0,0)
 shaft(.071,.332,m.cool,-.275,1.522,-.063,post).rotation.y=-PI/2
 wheel(.218,m,-.459,1.522,-.063,post).rotation.y=-PI/2
 pipe([[.106,0,-.267],[.106,5.527,-.267],[.106,5.527,-8.03]],.081,m.steel,post)
 footings(root,m)
 batch(root)
 return hall
}
