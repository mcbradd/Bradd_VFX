import {T,mesh,rand} from './common.js'
import {pivot,stem,shaft,rivet,bar,flange,bead,extrude,nut,pipe,wheel,batch} from './boiler-metal.js?v=144363431044728'
const {PI}=Math

function stanchion(root,m,x,z,yaw=0){
 const g=pivot(x,0,z,root)
 g.rotation.y=yaw
 for(const side of [-1,1]){
  bar(.384,6.28,.054,m.cool,0,3.14,side*.137,g)
  bar(.019,6.28,.031,m.cool,.177*side,3.14,.163,g)
  bar(.034,6.28,.239,m.plate,.124*side,3.14,0,g)
  for(let j=0;j<30;j++){
   const x=.117*side,y=.146+j*.207
   rivet(.03,m.cool,x,y,.164,g)
   if(y<2.36)rivet(.03,m.cool,x,y,-.164,g)
  }
 }
 for(const y of [.061,5.46]){
  bar(.45,.092,.415,m.plate,0,y,0,g)
  for(const x of [-.184,.184])for(const z of [-.175,.175])
   nut(.031,m.steel,x,y+.046,z,g).rotation.x=-PI/2
 }
}
// The rear of a built-up girder is exposed to the fire. Its front
// flange faces the dark gallery. Retain a cool skylight return on the
// standing seam and restrain the unshadowed bounce from the furnace.
function columnSteel(m){
 const face=m.cool.clone()
 face.normalScale.setScalar(.197)
 face.roughness=1
 face.onBeforeCompile=s=>{
  s.uniforms.rearTear=m.rearTear
  s.fragmentShader='uniform vec3 rearTear;\n'+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 beamNormal=inverseTransformDirection(normal,viewMatrix);
   float sheltered=smoothstep(.36,.88,beamNormal.z);
   float scale=texture2D(normalMap,vNormalMapUv*vec2(1.12,8.9)).r;
   vec2 castUV=vNormalMapUv*vec2(.92,9.7);
   float oxide=texture2D(map,castUV).r;
   vec3 coolFill=vec3(.014,.02,.023)*clamp(.27+oxide+.78*scale,.25,1.23);
   // The roof slit catches both rivet heads and the rolled inner edge.
   float grazing=pow(1.-min(1.,abs(beamNormal.z)),2.);
   outgoingLight=outgoingLight*mix(.54,.147,sheltered)+coolFill*(.61+.48*sheltered+.51*grazing);
   // Red light from the gallery reaches the sheltered face of the
   // rolled edge. The narrow lip sees more of the advancing front.
   float iron=clamp(.39+.72*scale+.63*oxide,.25,1.3);
   float reflected=rearTear.x*(1.-.52*sheltered)+.24*rearTear.z;
   outgoingLight+=vec3(1.,.28,.049)*.061*iron*reflected;
   #include <opaque_fragment>`)
 }
 return face
}
// Small-bore steel lines, clamps and ferrules. The cylinder, hex
// and stamped bands remain separate until the wall finish is baked.
function unionAt(g,m,x,y,z,r,vertical=true){
 const collar=pivot(x,y,z,g)
 if(!vertical)collar.rotation.z=-PI/2
 stem(1.34*r,r*.98,m.cool,0,0,0,collar,10)
 for(const side of [-1,1])stem(1.19*r,.29*r,m.steel,0,side*.55*r,0,collar,12)
}
function stopValve(g,m,x,y,z,r){
 const spindle=pivot(x,y,z,g)
 shaft(.965*r,.9*r,m.cool,0,0,.7*r,spindle,16)
 flange(r*1.14,.22*r,m.steel,0,0,.996*r,spindle,r*.55)
 shaft(.73*r,.61*r,m.cool,0,0,1.46*r,spindle,10)
 shaft(.291*r,1.15*r,m.steel,0,0,2.183*r,spindle,12)
 for(let j=0;j<6;j++){
  const a=PI*j/3
  nut(.125*r,m.steel,.88*r*Math.sin(a),.88*r*Math.cos(a),1.225*r,spindle)
 }
 wheel(r*1.265,m,0,0,2.8*r,spindle,5)
}
function saddleClamp(g,m,x,y,z,r){
 bar(.095,.146,z,m.cool,x,y,z*.5,g)
 bar(.169,.177,.026,m.cool,x,y,.013,g)
 for(const side of [-1,1])rivet(.014,m.steel,x+.061*side,y,.027,g)
 stem(r+.011,.048,m.steel,x,y,z,g,12)
}

// Inspection platforms along the two reverse angles. The long rails
// share batches with the wall tees, so they leave with the cutaway.
function gallery(parent,m){
 const g=pivot(0,2.732,0,parent)
 for(const x of [-2.47,-1.21,.15,1.49,2.47]){
  bar(.083,.133,1.105,m.cool,x,-.094,.562,g)
  bar(.079,.091,1.061,m.cool,x,-.418,.508,g).rotation.x=-.606
  bar(.179,.806,.046,m.cool,x,-.373,.041,g)
 }
 for(const z of [.14,1.04])bar(5.08,.155,.057,m.cool,0,-.087,z,g)
 for(let i=0;i<71;i++)bar(.049,.034,.93,m.cool,(i-35)*.071,.0,.593,g)
 // The outer kick plate and rail break at the ladder.
 for(const [l,r] of [[-2.47,1.49],[2.12,2.47]]){
  const mid=(l+r)/2
  bar(r-l,.109,.022,m.cool,mid,.043,1.052,g)
  for(const x of [l,r])stem(.026,1.027,m.cool,x,.474,1.054,g,8)
  for(const y of [.487,.975])
   shaft(.025,r-l,m.cool,mid,y,1.054,g,8).rotation.y=PI/2
 }
 for(const x of [-1.21,.15])stem(.025,1.027,m.cool,x,.474,1.054,g,8)
 for(const x of [1.514,2.096]){
  bar(.044,3.686,.054,m.cool,x,-.861,1.16,g)
  for(const y of [-2.29,-.077])bar(.046,.061,1.16,m.cool,x,y,.588,g)
 }
 for(let i=0;i<9;i++)bar(.58,.031,.038,m.cool,1.805,-.237-i*.279,1.16,g)
 for(const x of [-2.47,2.47]){
  stem(.026,.979,m.cool,x,.491,.153,g,8)
  for(const y of [.487,.975])shaft(.023,.901,m.cool,x,y,.603,g,8)
 }
 g.traverse(o=>{o.castShadow=false})
}
function walls(m){
 const walls=[]
 function wall(x,z,yaw,span){
  const g=pivot(x,0,z)
  g.rotation.y=yaw
  const count=Math.ceil(span/2.13),w=span/count
  // Continue the bays beyond each corner. When an orbit cuts away the
  // nearest wall the adjacent walls still fill the peripheral view.
  for(let i=-5;i<count+5;i++){
   const x=(i+.5)*w-span/2
   for(let j=0;j<4;j++){
    bar(w-.006,1.771,.06,m.wall,x,.882+1.778*j-.5,-.031,g)
    bar(w,.008,.014,m.cool,x,1.778*j-.5,.001,g)
   }
   if(i%2){
    bar(.127,6.3,.099,m.cool,x+w/2,3.15,.048,g)
    if(i>=0&&i<count)for(let j=0;j<23;j++)rivet(.016,m.steel,x+w/2,.212+j*.264,.096,g)
   }
  }
  bar(span+10*w,6.31,.04,m.graphite,0,3.155,-.078,g)
  for(const y of [.054,5.799]){
   bar(span+10*w,y<1?.089:.266,.093,m.plate,0,y,.057,g)
   for(const dy of [-.126,.126])bar(span+10*w,.025,.169,m.cool,0,y+dy*(y<1?.32:1),.085,g)
  }
  g.traverse(o=>{o.castShadow=false});walls.push(g)
  return g
 }
 const left=wall(-2.766,3.25,PI/2,14.42)
 const rear=wall(1.71,-3.956,0,9.58)
 const right=wall(6.5,3.25,-PI/2,14.42)
 const front=wall(1.71,10.46,PI,9.58)
 const leftParts=pivot(0,0,0,left),rearParts=pivot(0,0,0,rear)
 stanchion(leftParts,m,.602,.269)
 stanchion(leftParts,m,5.972,.205)
 stanchion(rearParts,m,1.843,.176)
 stanchion(rearParts,m,-4.364,.211)
 // The longitudinal stringer meets the deep transverse joist just above
 // the flue. Keep left-hand returns in the same cutaway as their risers.
 for(const y of [4.076,5.712]){
  bar(14.4,.219,.054,m.cool,0,y,.214,leftParts)
  for(const side of [-1,1])bar(14.4,.027,.236,m.cool,0,y+.119*side,.214,leftParts)
  for(const x of [.602,5.972]){
   bar(.437,.332,.016,m.plate,x,y,.381,leftParts)
   for(const sign of [-1,1])for(const dy of [-.09,.09])
    rivet(.022,m.steel,x+.158*sign,y+dy,.393,leftParts)
  }
 }
 const globe=new T.MeshBasicMaterial({color:new T.Color(16,8.53,3.4)})
 const practical=globe.clone()
 function lamp(p,x,y,d){
  const g=pivot(x,y,d,p)
  const size=p===leftParts ? .698 : .946
  g.scale.set(size,size,1)
  shaft(.059,d,m.cool,0,0,-d*.54,g)
  shaft(.153,.037,m.cool,0,0,-.084,g).scale.y=.104
  flange(.129,.063,m.cool,0,0,-.146,g)
  const glass=mesh(new T.SphereGeometry(.126,24,12),p===leftParts?practical:globe,0,0,0,g)
  glass.scale.set(1.3,.626,.754);glass.castShadow=false
  for(const z of [-.033,.059]){
   const cage=bead(.112,.009,m.cool,0,0,z,g);cage.scale.x=1.39
  }
  for(const side of [-1,1]){
   const y=side*.044
   pipe([[-.173,y,-.01],[-.16,y,.078],[-.115,y,.108],[.115,y,.108],[.16,y,.078],[.173,y,-.01]],.007,m.cool,g)
  }
  for(const x of [-.08,.08])pipe([[x,-.106,0],[x,-.09,.094],[x,0,.128],[x,.09,.094],[x,.106,0]],.007,m.cool,g)
 }
 // The left work light hangs clear of the service pipes on a
 // braced arm. Its depth sets the parallax against the crown.
 lamp(leftParts,1.422,3.021,1.243)
 flange(.133,.036,m.cool,1.422,3.021,.031,leftParts)
 pipe([[1.422,3.848,.028],[1.422,3.848,.155],[1.422,3.021,1.048]],.028,m.cool,leftParts)
 for(const x of [1.347,1.497])nut(.02,m.steel,x,3.021,.072,leftParts)
 lamp(rearParts,-.659,4.998,.326)
 pipe([[-.659,4.998,.138],[-1.066,4.998,.138],[-1.066,5.264,.138],[-1.066,5.264,-.07]],.019,m.cool,rearParts)
 function run(g,x,y,z,r,d){
  const drop=Math.min(y*.3,3.9*r)
  stem(r,y-drop+.015,m.cool,x,(y-drop+.015)/2,z,g)
  pipe([[x,y-drop,z],[x,y,z],[x,y,-.05]],r,m.cool,g)
  for(const k of [.15,.35,y-drop-.03,d-.27,d+.27]){
   stem(1.306*r,.07,m.steel,x,k,z,g)
   stem(1.28*r,.034,m.cool,x,k+.063,z,g)
  }
  shaft(r*.86,.33,m.cool,x,d,z+.146,g)
  flange(1.18*r,.08,m.steel,x,d,z+.167,g)
  shaft(r*.26,.268,m.steel,x,d,z+.297,g)
  wheel(r*1.324,m,x,d,z+.439,g,4)
 }
 // Cast stop valve in the narrow aisle between the gauge partition
 // and the hatch. Its spindle projects toward the boiler handwheel.
 const man=pivot(.546,0,1.166,leftParts)
 // The taller cheek of each bracket bridges the extra depth of the riser.
 for(const y of [1.9,2.384]){
  bar(.072,.071,1.173,m.cool,0,y,-.576,man)
  bar(.19,.237,.04,m.cool,0,y,-1.129,man)
  for(const sign of [-1,1])nut(.03,m.steel,.058*sign,y+.069,-1.102,man)
  stem(.166,.04,m.steel,0,y,0,man,32)
 }
 stem(.134,3.42,m.cool,0,1.71,0,man)
 pipe([[0,3.39,0],[0,3.869,0],[0,3.869,-1.204]],.143,m.cool,man)
 stem(.18,.448,m.cool,0,2.117,0,man)
 stem(.168,.325,m.cool,0,.164,0,man)
 for(const y of [.09,.311,1.908,2.342,3.52]){
  const radius=y>1.5&&y<3?.2:.162
  stem(radius,.062,m.cool,0,y,0,man)
  stem(radius+.009,.024,m.steel,0,y+.032,0,man)
  stem(radius+.005,.022,m.cool,0,y-.033,0,man)
 }
 stopValve(man,m,0,2.117,0,.152)
 // Socket and two stepped ferrules under the change of direction.
 for(const y of [3.21,3.445])unionAt(man,m,0,y,0,.128)
 for(const y of [2.003,2.23])for(const side of [-1,1])
  nut(.031,m.steel,side*.105,y,.152,man)
 // Small drain, isolator and the feed returning behind the gauge leg.
 pipe([[1.52,0,.148],[1.52,3.38,.148],[2.125,3.38,.148]],.021,m.cool,leftParts)
 pipe([[1.52,1.406,.148],[3.55,1.406,.148],[3.55,.723,.148],
       [4.766,.723,.148],[4.766,.723,.265]],.018,m.cool,leftParts)
 for(const y of [.156,1.394,2.898])saddleClamp(leftParts,m,1.52,y,.148,.021)
 shaft(.048,.231,m.cool,1.52,1.391,.231,leftParts,12)
 nut(.051,m.steel,1.52,1.391,.35,leftParts)
 run(leftParts,4.766,5.36,.266,.106,1.781)
 // Angle jamb and its shadow gap, separate from the thicker removable
 // instrument partition. The tall edge takes the light from the grate.
 bar(.142,6.24,.782,m.wall,-.171,3.12,.398,leftParts).castShadow=false
 for(const d of [.075,.795])bar(.158,6.24,.048,m.cool,-.171,3.12,d,leftParts).castShadow=false
 for(const y of [.218,3.884,5.704])bar(.23,.095,.802,m.cool,-.171,y,.409,leftParts)
 for(let k=0;k<22;k++)rivet(.014,m.steel,-.16,.242+k*.263,.818,leftParts).castShadow=false
 // Pipe returns and a pull box on the far wall, visible through the steam.
 const r=pivot(-.576,-.113,0,rearParts)
 // The overhead return follows the inner edge of the longitudinal
 // beam. The drop leg ends in a union before turning into the wall.
 pipe([[-.914,1.566,-.041],[-.914,1.566,.285],[-.914,5.456,.285],
       [1.956,5.456,.285],[1.956,5.456,8.04],[3.232,5.456,8.04]],.067,m.steel,r)
 pipe([[1.956,5.456,.285],[1.956,2.36,.285],[1.772,2.36,.285],[1.772,2.36,-.05]],.053,m.cool,r)
 for(const x of [-.914,1.956])stem(.087,.088,m.steel,x,5.199,.285,r)
 for(const z of [.66,2.8,4.94,7.08]){
  shaft(.082,.067,m.cool,1.956,5.456,z,r)
  bar(.064,.394,.064,m.cool,1.956,5.653,z,r)
 }
 // A cast stop body supplies two smaller returns. The hot upright
 // enters a reduced crossing instead of obscuring the service cover.
 pipe([[-1.96,3.581,-.034],[-1.96,3.581,.303],[1.317,3.581,.303],
       [1.317,2.617,.303]],.087,m.cool,r)
 for(const y of [2.307,2.766,3.349])stem(.116,.054,m.steel,1.317,y,.303,r)
 stem(.136,.425,m.cool,1.317,2.533,.303,r)
 for(const y of [2.34,2.72]){
  stem(.158,.046,m.steel,1.317,y,.303,r)
  stem(.161,.011,m.cool,1.317,y-.034,.303,r)
 }
 stopValve(r,m,1.317,2.534,.303,.127)
 pipe([[1.317,2.326,.303],[1.317,1.91,.303],[2.264,1.91,.303],
       [2.264,1.91,-.043]],.025,m.steel,r)
 // Condensate receiver beside the vertical return. Two branches
 // pass it on separate saddles and one terminates in a drain cock.
 const down=pivot(2.071,0,.322,r)
 stem(.081,1.743,m.cool,0,.9845,0,down)
 for(const y of [.182,.458,1.273,1.731])unionAt(down,m,0,y,0,.081)
 stem(.104,.208,m.cool,0,1.514,0,down)
 shaft(.051,.162,m.steel,0,1.497,.078,down,12)
 nut(.056,m.cool,0,1.497,.163,down)
 pipe([[.858,2.224,.141],[.858,2.021,.225],[.858,1.657,.225],[2.071,1.657,.225],[2.071,1.657,.324]],.025,m.steel,r)
 pipe([[.689,1.848,-.04],[.689,1.848,.182],[.689,.741,.182],[2.432,.741,.182],[2.432,.741,-.04]],.019,m.cool,r)
 pipe([[2.071,1.84,.322],[2.071,2.153,.322],[2.071,2.153,-.042]],.038,m.cool,r)
 for(const [x,y,d] of [[.689,1.798,.182],[.858,1.896,.225],[2.071,1.039,.322],[2.071,.366,.322]]){
  saddleClamp(r,m,x,y,d,x>1?.061:.022)
 }
 for(const [x,y] of [[1.417,.741],[1.817,1.657],[1.982,1.91]]){
  bar(.039,.087,.241,m.cool,x,y,.12,r)
  unionAt(r,m,x,y,y<1?.182:y<1.9?.225:.303,.025,false)
 }
 pipe([[.902,2.462,.127],[.902,4.836,.127],[.902,4.836,-.033]],.021,m.cool,r)
 // The electrical enclosure has a hinge, latch and a cover gasket.
 const box=new T.Shape()
 box.moveTo(-.137,0);box.absarc(0,0,.137,PI,2*PI,false)
 box.lineTo(.137,.278);box.absarc(0,.278,.137,0,PI,false);box.closePath()
 extrude(box,.147,m.plate,.894,2.201,.014,r,.012)
 extrude(box,.019,m.cool,.894,2.201,.164,r,.009)
 for(const y of [2.205,2.475])nut(.024,m.steel,.894,y,.193,r)
 bar(.049,.188,.036,m.cool,.767,2.356,.165,r)
 bar(.032,.11,.052,m.steel,1.023,2.344,.178,r)
 for(const wall of [front,right]){
  const g=pivot(0,0,0,wall)
  gallery(g,m)
  for(const x of [-2.82,2.82])run(g,x,4.7,.357,.118,1.61)
  pipe([[-2.82,3.63,.351],[2.82,3.63,.351]],.066,m.steel,g)
 }
 // Keep each cutaway independent, combining its stationary fixtures
 // with the bays instead of drawing a second set of finish batches.
 for(const g of walls)batch(g)
 function cutaway(camera){
  let mask=0
  for(const g of walls){
   g.visible=g.worldToLocal(camera.position.clone()).z>.042
   mask=2*mask+Number(g.visible)
  }
  return mask
 }
 return {cutaway,practical}
}
// The splash guard around the saddle is bolted to the floor. Keep
// the wear pattern continuous across the splice plates and stiffeners.
function saddleFinish(m){
 const bed=m.cool.clone()
 bed.color.setHex(0x52423b)
 bed.roughness=.98
 bed.metalness=.47
 bed.normalScale.setScalar(.062)
 bed.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 saddlePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec4 fitted=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    fitted=instanceMatrix*fitted;
   #endif
   saddlePoint=(modelMatrix*fitted).xyz;`)
  s.fragmentShader='varying vec3 saddlePoint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 webNormal=inverseTransformDirection(normal,viewMatrix);
   float facing=abs(webNormal.x);
   vec2 millUV=vec2(saddlePoint.x+saddlePoint.z,saddlePoint.y)*1.18;
   vec3 scaleColor=texture2D(map,millUV).rgb;
   float seamShade=smoothstep(.012,.229,saddlePoint.y);
   float faceLight=.49+.51*smoothstep(.87,1.13,abs(saddlePoint.x));
   outgoingLight*=vec3(.092,.086,.081)*(.36+.64*seamShade)*faceLight;
   outgoingLight+=vec3(.008,.009,.011)*(.46+.54*facing)*(.23+scaleColor.r*1.58)*
    (.15+.85*seamShade)*faceLight;
   // The lip of the forward saddle catches skylight returning from the deck.
   float front=smoothstep(.81,1.96,saddlePoint.z);
   outgoingLight+=vec3(.009,.007,.006)*front*(.34+.66*seamShade)*(.52+scaleColor.r);
   #include <opaque_fragment>`)
 }
 return bed
}
function clinker(m){
 const slag=m.slag.clone()
 slag.color.setHex(0x393636)
 slag.metalness=.17
 slag.roughness=1.1
 slag.normalScale.setScalar(.61)
 slag.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 up=inverseTransformDirection(normal,viewMatrix);
   float gritLight=clamp(.16+1.23*texture2D(map,vMapUv*3.1).r,.19,.94);
   vec3 diffuseSky=vec3(.022,.031,.037)*smoothstep(.05,1.,up.y)*gritLight;
   // Under the drum the fragments catch skylight but very little
   // direct light from the rear seam.
   outgoingLight=outgoingLight*gritLight/(1.+5.7*dot(outgoingLight,vec3(.31,.58,.11)))+diffuseSky;
   #include <opaque_fragment>`)
 }
 return slag
}
function footings(g,m){
 const bed=saddleFinish(m),slag=clinker(m)
 bar(1.944,.206,4.46,bed,0,.108,-.31,g)
 const cradle=new T.Shape()
 cradle.moveTo(-1.028,.19)
 for(let i=0;i<=38;i++){
  const x=(i/19-1)*1.028
  cradle.lineTo(x,1.61-Math.sqrt(1.326**2-x*x))
 }
 cradle.lineTo(1.028,.19);cradle.closePath()
 for(const z of [-2.35,-1.08,.46,1.761])
  extrude(cradle,.196,bed,0,0,z-.098,g,.004)
 for(const sign of [-1,1]){
  const x=sign*1.063
  bar(.141,.617,4.488,bed,x,.313,-.31,g)
  bar(.138,.164,4.452,bed,.97*sign,.62,-.31,g)
  for(const y of [.066,.611]){
   bar(.206,.051,4.62,bed,x,y,-.31,g)
   for(let i=0;i<20;i++)rivet(.015,bed,1.164*sign,y,i*.229-2.49,g).rotation.y=PI/2*sign
  }
  // Recessed guard in three sections. A narrow gap exposes the web.
  for(let i=0;i<3;i++){
   const z=-1.75+i*1.44
   bar(.037,.453,1.408,bed,1.145*sign,.346,z,g)
   // Folded sheet returns and a riveted stiffener strap over each joint.
   for(const y of [.131,.56])bar(.049,.024,1.405,bed,1.148*sign,y,z,g)
   if(i<2){
    bar(.047,.503,.068,bed,1.154*sign,.348,z+.72,g)
    for(const y of [.193,.35,.507])rivet(.018,bed,1.174*sign,y,z+.72,g).rotation.y=sign*PI/2
   }
   for(const end of [-1,1]){
    for(const y of [.165,.524])
     nut(.021,bed,1.164*sign,y,z+.624*end,g).rotation.y=sign*PI/2
   }
  }
  for(const z of [-2.42,1.581]){
   const foot=pivot(x,0,z,g)
   bar(.544,.057,.358,bed,.026*sign,.032,0,foot)
   bar(.145,.659,.183,bed,.144*sign,.344,0,foot).rotation.z=sign*.344
   bar(.249,.062,.223,bed,.061*sign,.638,0,foot)
   for(const dz of [-.107,.107])nut(.036,bed,.228*sign,.059,dz,foot).rotation.x=-PI/2
  }
 }
 const chunk=new T.IcosahedronGeometry(1)
 const gravel=new T.OctahedronGeometry(1)
 // Older pieces have tumbled farther from the hot metal. Preserve
 // the shared seed budget for the procedural fragments in the drum.
 let seed=9815
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 function scatter(geo,x,z,r,swivel,tilt){
  const o=mesh(geo,slag,x,.002+r*.537,z,g)
  o.rotation.set(.27*tilt,swivel*PI,.23*tilt)
  o.scale.set(r,r*(.53+.32*tilt),r*(.63+.87*swivel))
  o.castShadow=false
 }
 for(let i=0;i<1700;i++){
  const y=rand(),q=rand()*2-1,side=i%2?1:-1,r=.012+.102*rand()**3*(1-y*.86)
  const x=i%3?side*(1.13+.594*y**2):q*1.246,z=i%3?q*2.317-.31:side*(2.246+.64*y**2)-.31
  const h=rand(),tilt=rand(),angle=rand(),jitter=rand()
  scatter(r<.034?gravel:chunk,x+.062*(jitter-.5),z,r*(.78+.41*h),angle,tilt)
 }
 const grit=(x,z,w,d,n)=>{
  for(let i=0;i<n;i++){
   const a=random()*2*PI,q=random()
   scatter(gravel,x+w*q*Math.cos(a),z+d*q*Math.sin(a),.005+.027*random()**3*(1.-.7*q),random(),random())
  }
 }
 grit(-1.759,2.508,.57,.39,175)
 grit(-2.45,2.648,.62,.39,160)
 grit(-1.242,4.55,.6,.64,320)
 grit(4.615,4.123,.59,.52,215)
 for(let i=0;i<1280;i++){
  const side=i%2?1:-1,r=.004+.023*random()**2
  const x=i%3?side*(1.13+.664*random()):random()*2.85-1.41
  const z=i%3?random()*4.86-2.78:side*(2.28+.638*random())-.31
  scatter(gravel,x,z,r,random(),random())
 }
}
export function foundry(m){
 const hall=walls(m)
 const root=pivot(),floor=bar(40,.28,40,m.stone,0,-.139,2.8,root)
 floor.castShadow=false
 bar(40,.14,40,m.graphite,1.71,6.32,3.25,root).castShadow=false
 const rafters=pivot()
 for(const z of [-2.943,4.12,8.62]){
  for(const y of [5.793,6.184])bar(9.54,.056,.302,m.cool,1.71,y,z,rafters).castShadow=false
  bar(9.54,.374,.074,m.plate,1.71,5.987,z,rafters).castShadow=false
 }
 // Longitudinal stringers bear on the wall piers above the rising soot.
 for(const x of [-1.847,3.168,4.444])bar(.223,.296,14.42,m.cool,x,5.709,3.25,rafters).castShadow=false
 const post=pivot(4.651,0,4.123)
 post.rotation.y=.018
 const mast=pivot(0,0,0,post)
 mast.scale.set(.768,1,.713)
 // A second plate pairs with the girder foot. The recessed
 // web between both flanges stays dark at deck level.
 const face=columnSteel(m)
 bar(.397,.071,.328,face,0,.036,0,post)
 bar(.347,.087,.299,face,0,.1145,0,post)
 bar(.374,.022,.322,m.cool,0,.169,0,post)
 for(const x of [-.151,.151])for(const z of [-.126,.126])
  nut(.02,m.steel,x,.18,z,post).rotation.x=-PI/2
 stanchion(mast,{...m,cool:face,plate:face},0,0)
 // The handwheel sits on a bushed spindle through the left cheek.
 // Pipe saddles bridge the far cheek and the vertical supply.
 shaft(.026,.146,m.cool,-.174,1.329,0,post).rotation.y=-PI/2
 shaft(.066,.043,m.steel,-.126,1.329,0,post).rotation.y=-PI/2
 wheel(.112,m,-.253,1.329,0,post).rotation.y=-PI/2
 pipe([[.211,0,-.026],[.211,5.534,-.026],[.211,5.534,-8.116]],.061,m.cool,post)
 for(const y of [1.045,1.53,3.6,5.37]){
  stem(.084,.081,m.steel,.211,y,-.026,post)
  bar(.147,.067,.194,face,.179,y,-.016,post)
  rivet(.016,m.steel,.213,y,.086,post)
 }
 footings(root,m)
 batch(root);batch(post);batch(rafters)
 return {practical:hall.practical,cutaway(camera){
  const mask=hall.cutaway(camera)
  const p=camera.position
  rafters.visible=p.y<5.18
  post.visible=Math.hypot(p.x-post.position.x,p.z-post.position.z)>.62
  return 4*mask+2*Number(rafters.visible)+Number(post.visible)
 }}
}
