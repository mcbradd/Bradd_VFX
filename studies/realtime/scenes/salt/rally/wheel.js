import {workshop} from './workshop.js?v=2'

/* Revolved carcass, modeled sidewall bands, raised split shoulder lugs and a perforated rim. */
export function wheel(T,m,external=1,rolling=false) {
  const model=new T.Group(),w=workshop(T,model)
  w.lathe([[-.205,.30],[-.216,.37],[-.21,.46],[-.193,.52],[-.161,.566],[-.115,.589],[0,.603],[.115,.589],[.161,.566],[.193,.52],[.21,.46],[.216,.37],[.205,.30],[-.205,.30]],m.rubber)
  if(rolling){
    // Exposure-integrated carcass for the more distant, rapidly traversing vehicle.
    w.lathe([[-.214,.39],[-.202,.50],[-.172,.576],[-.118,.619],[0,.635],[.118,.619],[.172,.576],[.202,.50],[.214,.39]],m.sidewall)
  }
  for(const side of [-1,1]){
    for(const [r,t] of [[.325,.009],[.369,.004],[.391,.002],[.408,.002],[.473,.002],[.491,.002]]){
      const x=side*(r>.46?.207:.216)
      w.lathe([[x,r-t],[x+side*.002,r-t],[x+side*.002,r+t],[x,r+t]],m.sidewall)
    }
    w.lathe([[side*.203,.339],[side*.216,.330],[side*.212,.302],[side*.197,.291],[side*.14,.276]],m.bead)
    // Bright machined lock ring sits outside the rubber lip.
    w.lathe([[side*.212,.289],[side*.223,.298],[side*.224,.330],[side*.218,.340],[side*.209,.342]],m.bead)
  }
  const at=(x,r,phi)=>[x,r*Math.cos(phi),r*Math.sin(phi)]
  // Swept, tapered tread blocks have their own crown and shoulder faces.
  for(let n=0;n<30;n++)for(const side of [-1,1]){
    const k=(n+(side>0?.3:0))*Math.PI*2/30
    const outline=[[-.018,-.060,.608],[.066,-.066,.604],[.161,-.012,.578],[.208,.025,.529],[.209,.100,.526],[.159,.075,.581],[.074,.016,.606],[-.018,.034,.610]]
    const low=outline.map(([x,a,r])=>at(x*side,r-.010,k+a*side))
    const rim=outline.map(([x,a,r])=>at(x*side,r+.032,k+a*side))
    const crown=outline.map(([x,a,r])=>at((.088+(x-.088)*.93)*side,r+.040,k+(a*.86+.003)*side))
    for(let i=0;i<crown.length;i++){
      const j=(i+1)%crown.length
      w.face([rim[i],rim[j],low[j],low[i]],m.rubber);w.face([crown[i],crown[j],rim[j],rim[i]],m.tread)
    }
    w.face(crown,m.tread,[0,1,6,0,6,7,1,2,5,1,5,6,2,3,4,2,4,5])
  }
  const s=external
  w.lathe([[-s*.198,.284],[-s*.175,.293],[s*.156,.284],[s*.203,.299],[s*.207,.323],[s*.195,.330]],m.rim)
  w.lathe([[s*.096,.275],[s*.115,.263],[s*.139,.254],[s*.150,.238]],m.rim)
  w.lathe([[s*.08,0],[s*.083,.264],[s*.092,.270]],m.frame)
  const plate=new T.Shape()
  plate.absarc(0,0,.29,0,Math.PI*2,false)
  for(let n=0;n<6;n++){
    const a=n*Math.PI/3+.18
    const hole=new T.Path()
    hole.absarc(.198*Math.cos(a),.198*Math.sin(a),.037,0,Math.PI*2,true)
    plate.holes.push(hole)
  }
  const face=new T.ExtrudeGeometry(plate,{depth:.018,bevelEnabled:true,bevelSegments:1,bevelSize:.003,bevelThickness:.002,curveSegments:14})
  face.rotateY(s*Math.PI/2);face.translate(s*.125,0,0);w.append(face,m.rim)
  w.lathe([[s*.133,.110],[s*.173,.095],[s*.198,.065],[s*.198,0]],m.hub,20)
  w.lathe([[s*.192,.068],[s*.206,.065],[s*.207,.048],[s*.204,.041]],m.chrome,36)
  w.lathe([[s*.205,.047],[s*.217,.042],[s*.217,0]],m.hub,24)
  for(let n=0;n<6;n++){
    const a=n*Math.PI/3, y=.091*Math.cos(a),z=.091*Math.sin(a)
    w.rod([s*.166,y,z],[s*.202,y,z],.019,m.chrome,6)
  }
  w.lathe([[-s*.195,0],[-s*.194,.083],[-s*.18,.106],[-s*.137,.12]],m.hub,48)
  w.lathe([[-s*.121,.072],[-s*.118,.203],[-s*.11,.217],[-s*.100,.219]],m.frame,48)
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12, y=.310*Math.cos(a),z=.310*Math.sin(a)
    w.rod([s*.222,y,z],[s*.227,y,z],.0054,m.hub,6)
  }
  for(let j=0;j<5;j++){
    const a=j*Math.PI*2/5, y=.066*Math.cos(a),z=.066*Math.sin(a)
    w.rod([-s*.212,y,z],[-s*.194,y,z],.013,m.chrome,6)
  }
  w.finish();return model
}
