import { flightPoint, ventPoint } from './flight-world.js?v=64508';
// Local distances at the throat are 1.28 cm. The same world-space spray
// is used for the moving shot, interactive orbit and manual launch.
const vertex = `
layout(location=0) in vec3 p;
layout(location=1) in vec4 ventAnchor;
layout(location=2) in vec4 shape;
layout(location=3) in vec4 emission;
out vec3 local;
out vec3 location;
out vec3 toEye;
out vec3 chord;
flat out vec4 kind;
flat out float opacity;

void main(){
  kind=emission;
  opacity=ventAnchor.w;
  local=p;
  float a=shape.w;
  vec3 point=p*shape.xyz;
  point.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*point.xy;
  location=ventAnchor.xyz+point;
  vec3 axis=vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
  toEye=focus+axis*distanceToTarget-location;
  chord=toEye;
  toEye.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*toEye.xy;
  toEye/=shape.xyz;
  chord/=length(toEye);
  gl_Position=project(location);
}
`;

const fragment = `
in vec3 local;
in vec3 location;
in vec3 toEye;
in vec3 chord;
flat in vec4 kind;
flat in float opacity;

out vec4 color;
uniform float elapsed;
uniform vec3 rim;
// Valley binds the shared, tiled 3D field on texture unit 2.
uniform sampler3D field;
float n(vec3 p){return texture(field,p/64.).r;}
void main(){
  int layer=view();
  vec3 normal=normalize(local);
  float face=clamp(dot(normal,normalize(toEye)),0.,1.);
  if(kind.w<1.5){
    if(layer==1) color=vec4(vec3(.3+.26*face),1.);
    else if(layer==4) color=vec4(.95,.51,.22,1.);
    else if(kind.w<.5) {
      // A hot leading edge trails a dimmer filament along its velocity.
      float tip=smoothstep(-.48,.87,local.y);
      vec3 glow=mix(vec3(1.,.24,.012),kind.rgb,tip);
      color=vec4(glow,opacity*pow(face,1.12)*(.58+.42*tip));
    }
    else {
      vec3 faceNormal=normalize(cross(dFdx(location),dFdy(location)));
      float light=abs(dot(faceNormal,vec3(.65,-.62,-.36)));
      float fissure=smoothstep(.53,.78,n(location*19.+normal*2.));
      vec3 chip=kind.rgb*(.33+.56*light);
      chip+=vec3(1.,.39,.064)*fissure*kind.w*pow(1.-face,1.6);
      color=vec4(chip,(.65+.34*face)*opacity);
    }
    return;
  }
  if(layer==1||layer==4) discard;
  // Midpoint of the near and far intersections in unit sphere space.
  // The ray and its chord are in object and world coordinates respectively.
  float travel=dot(local,normalize(toEye));
  vec3 axis=local-travel*normalize(toEye);
  vec3 offset=(location-rim-chord*travel)/.0128;
  float h=max(0.,21.-offset.y);
  float cutoff=1.-smoothstep(22.,37.,offset.y);
  if(kind.w>5.5){
    // The pressure pulse bridges the opening and the departing clast.
    // Use a world-space axis so the white core also foreshortens in orbit.
    vec3 path=kind.xyz;
    vec3 delta=offset-vec3(13.,18.,0.);
    float u=clamp(dot(delta,path)/dot(path,path),0.,1.);
    vec3 radial=delta-path*u;
    float roll=n(radial*.16+vec3(.01,elapsed*.41,u*2.));
    float distance=length(radial)+2.5*(roll-.5);
    float radius=mix(18.,11.,u);
    float heat=1.-smoothstep(radius*.45,radius*1.6,distance);
    vec3 gas=mix(vec3(1.,.35,.018),vec3(1.22,1.13,.79),heat);
    color=vec4(gas,opacity*heat*smoothstep(.03,.68,face));
    return;
  }
  if(kind.w<2.5){
    color=vec4(kind.rgb,pow(face,7.)*cutoff*min(1.,kind.r*.71));
    return;
  }
  // Transport the perforations along each fan. Three-dimensional noise
  // keeps the spray coherent when the camera passes around the crater.
  vec3 uv=offset+vec3(-kind.z,1.,.12)*elapsed*3.24;
  uv.x+=(.5-wind)*h*.36;
  uv*=vec3(.112,.052,.11);
  vec3 warp=vec3(n(uv*.84),n(uv.yzx*.63+8.),n(uv.zxy*.67+17.))-.5;
  uv+=warp*1.09;
  float sheet=.53*n(uv)+.31*n(uv*2.47)+.16*n(uv*6.38);
  float edge=smoothstep(.04,.61,face);
  if(kind.w>4.5){
    float density=smoothstep(.38,.72,sheet+.65*(face-.5));
    float light=1.-smoothstep(12.,104.,h);
    vec3 ash=mix(vec3(.138,.056,.03),vec3(.62,.17,.021),light*light);
    color=vec4(ash,kind.y*cutoff*edge*density);
    return;
  }
  float rise=clamp(.43-.74*axis.y,0.,1.);
  float taper=1.-smoothstep(.18,1.,rise);
  float thickness=.078+.61*taper;
  float width=abs(axis.x+.62*warp.x+.54*(sheet-.5));
  float jet=1.-smoothstep(thickness*.61,thickness+.29,width);
  jet*=1.-smoothstep(.67,1.04,rise+.36*warp.y);
  // Pressure opens holes between the ligaments. Thin rims stay hot
  // after the middle of the sheet has cooled into dark red droplets.
  float opening=sheet+.21*warp.z+.08*(rise-.44);
  float crust=1.-smoothstep(.018,.14,abs(opening-.59));
  float melt=max(crust,smoothstep(.34,.67,opening));
  melt=mix(1.,melt,smoothstep(.16,.66,rise));
  float core=kind.w<3.5?1.:0.;
  float body=mix(jet,face,core);
  float power=kind.x*(.13+.66*body+.31*sheet+.23*crust);
  power*=mix(.32+.74*melt,1.,core);
  power*=mix(1.36,.69,smoothstep(.13,.78,rise));
  vec3 c=mix(vec3(.57,.072,.004),vec3(1.,.37,.025),smoothstep(.05,.57,power));
  c=mix(c,vec3(1.,.78,.22),smoothstep(.58,.96,power));
  c=mix(c,vec3(1.,.98,.74),smoothstep(.86,1.25,power));
  // Thin shafts of white light pass through the mouth before the
  // outer sheets reach full height.
  float throat=core*smoothstep(.25,.81,face)*(1.-smoothstep(.29,.73,rise));
  c=mix(c,vec3(1.,.985,.66),throat*smoothstep(.45,.88,kind.x));
  float alpha=kind.y*edge*cutoff;
  if(core>.5) alpha*=smoothstep(.09,.72,face+.58*(sheet-.5));
  alpha*=mix(smoothstep(.01,.45,body)*(.14+.86*melt),smoothstep(.01,.98,face),core);
  // The fresh gas at the mouth lights the inner faces of the sheets.
  float burst=smoothstep(112.,119.,frame)*(1.-smoothstep(129.,157.,frame));
  burst+=.66*smoothstep(332.,339.,frame)*(1.-smoothstep(344.,359.,frame));
  float base=burst*(1.-smoothstep(.23,.81,rise));
  c=mix(c,vec3(1.,.97,.65),.35*base*smoothstep(.15,.79,body));
  alpha*=1.+.45*base*(1.-alpha);
  // The second pressure wave briefly raises the temperature at
  // the base of the fan. The trailing strands cool before the lip.
  float pulse=smoothstep(331.,335.,frame)*(1.-smoothstep(338.,344.,frame));
  float lip=smoothstep(.27,.88,body)*(.15+.85*melt);
  c+=vec3(.31,.22,.086)*pulse*(.38+.62*lip);
  alpha*=1.+.1*pulse*(1.-alpha);
  color=vec4(c,alpha);
}
`;

function sphere() {
  const points = [];
  function point(i,j) {
    const a=i*Math.PI/8, b=j*Math.PI/8;
    return [Math.sin(a)*Math.cos(b),Math.sin(a)*Math.sin(b),Math.cos(a)];
  }
  for (let i=0; i<8; i++) for (let j=0; j<16; j++) {
    const a=point(i,j), b=point(i+1,j), c=point(i+1,j+1), d=point(i,j+1);
    points.push(...a,...b,...c,...a,...c,...d);
  }
  return points;
}

function debrisMesh() {
  const edges = [[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]];
  const mesh = [];
  for (let i=0; i<4; i++) {
    const a=edges[i], b=edges[(i+1)%4];
    mesh.push(...a,...b,0,0,1,...b,...a,0,0,-1);
  }
  return mesh;
}

function randomSeed(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function interpolate(rows,t) {
  const i = rows.findIndex(row=>row[0]>=t);
  if (i<=0) return rows[i===0 ? 0 : rows.length-1].slice(1);
  const a=rows[i-1], b=rows[i];
  const factor=(t-a[0])/(b[0]-a[0]);
  return a.slice(1).map((value,j)=>value+(b[j+1]-value)*factor);
}

// Age in exposures, fan radius and height in local units, pressure, light.
// On the first shot the sheets move outward and fall over the rim. The
// final pulse is narrower, with a longer-lived vertical spray.
const first = [
  [0,9,18,1,.72],[1,23,33,1,.89],[2,28,43,1,.95],[6,35,62,1,1],
  [10,44,81,1,1],[16,51,91,1,1],[24,60,96,.96,.96],
  [34,68,92,.89,.84],[44,79,82,.74,.72],[52,87,65,.54,.62],
  [61,96,32,.28,.48],[67,98,14,.09,.38],[83,96,5,0,0]
];
const second = [
  [0,11,24,1,.68],[3,21,42,1,.89],[7,32,63,.99,.98],
  [12,38,77,.97,1],[18,42,82,.95,.96],[24,45,75,.93,.91],[29,47,67,.91,.85]
];

function populate(s,age,late) {
  const solids = [], fire = [], sparks = [];
  const x=late?-7:13+3*Math.exp(-age*.43);
  const y=late?33:18+19*Math.min(1,age/22);
  const light = .54+.72*s.energy;
  const origin=s.anchor.map((v,i)=>v+ventPoint[i]);
  const add = (batch, u,v,z, rx,ry,rz, a, c, opacity=1) => {
    const scale=.0128;
    batch.push(origin[0]+u*scale,origin[1]+v*scale,
      origin[2]+z*scale,opacity,rx*scale,ry*scale,rz*scale,a,...c);
  };
  const [width,height,hot,halo]=interpolate(late?second:first,age);
  const sway=(s.wind-.5)*.54;
  const shine=light*halo*(late?1.32:1.28);
  const cool=Math.min(1,Math.max(0,(age-(late?16:21))/(late?13:22)));
  const fall=late?0:Math.min(1,Math.max(0,(age-23)/32));
  const ignition=Math.min(1,age/2);
  const spread=width*(1-.52*fall)*(late?1:.83+.17*ignition);
  const pressure=late ? Math.min(1,age/4)*Math.min(1,Math.max(0,(13-age)/6)) : 0;
  const core=hot*light;

  const jet=(base,z,slope,h,r,heat,alpha,type=4)=>{
    const angle=Math.atan(slope);
    add(fire,x+base+.43*slope*h,y-h*.43,z,r,.74*h/Math.cos(angle),r*.71,angle,
      [heat,alpha,slope,type]);
  };

  // Each shoulder rolls away from the core. These short-lived
  // scoria curtains supply the high, dark fringe before the summit
  // cloud fills the bowl.
  if(!late){
    const amount=Math.min(1,age/18)*Math.min(1,(83-age)/31);
    for(const side of [-1,1]) {
      const h=height*(side===1?1.21:1.12);
      const slope=side*(.42+.23*fall)+sway;
      jet(side*width*(.17+.23*fall),5,slope,h,spread*.42,0,.64*amount,5);
      jet(side*width*(.23+.29*fall),9,slope+side*.26,h*.78,spread*.29,0,.63*amount,5);
    }
  }
  if (shine>0) {
    add(fire,x,y-height*.34,0,spread*(1.66+.12*pressure)+15,height*(late?.78:1.21)+19,40,0,
      [1.03*shine,.36*shine,.045*shine,2]);
    add(fire,x,y-height*.19,1,spread*(1.25+.13*pressure)+9,height*(late?.54:.86)+8,29,0,
      [1.28*shine,.57*shine,.066*shine,2]);
    add(fire,x,y-3,-1,spread*(1.09+.19*pressure),height*.5,21,0,
      [shine,.58*shine,.12*shine,2]);
  }
  if (hot>.01) {
    const flare=(late?1.77:1.88)*core*(1-.32*cool)*(late?.81+.19*ignition:.69+.31*ignition);
    add(fire,x,y-3,-7,spread*1.07,height*(.58-.37*fall),21,0,[flare,1,0,3]);
    add(fire,x,y-6,-9,spread*.89,height*(.39-.26*fall),16,0,[flare,1,0,3]);
    const vertical=late ? Math.max(.13,1.64-age/14) : Math.max(0,1.87-age/15);
    const column=Math.min(20+age*13,height*(late?1.38+.08*pressure:1.46));
    const random=randomSeed(late?511:839);
    const fans=[];
    for (const side of [-1,1]) {
      const h=height*(side===1?1.15:.99)*(1+Math.sin(age*.17+side)*.069)*(late?.97+.08*pressure:1);
      const launch=width*((late?.09:.22)+.66*fall);
      const slope=side*(width*(late?1.02:1.06)-launch)/h+sway;
      const radius=width*((late?.337:.469)-.19*fall+.026*pressure);
      const decay=side<0 ? 1-.64*fall : 1-.14*fall;
      const heat=light*(1.12+.2*hot-(late?.36:.23)*cool)*(late?.78:1);
      jet(side*launch,0,slope,h*.88,radius*1.38,.98*core,.92*decay*hot,3);
      fans.push([side*launch,-4,slope,h*1.075,radius,heat,decay*Math.min(1,hot*2.4)]);
      // Narrow fingers survive above the perforated sheets.
      for(let i=0;i<7;i++){
        const lean=slope+side*(random()-.44)*.64;
        const offset=side*launch+(random()-.5)*radius*.85;
        const reach=h*(.65+.53*random()+.075*Math.sin(age*.19+i));
        const r=radius*(.045+.093*random());
        jet(offset,-6+random()*13,lean,reach,r,heat*1.31,.79*decay*Math.min(1,hot*1.62));
      }
    }
    const axis=(late?0:-.21)+sway;
    jet(0,2,axis,column*(late?.75:.94),late?15+3*pressure:17,1.82*core,vertical,3);
    for(let i=-2;i<=2;i++){
      jet(i*2,-2,axis+i*.062,column*(.91-.12*Math.abs(i)),3.3,
        core,.76*vertical);
    }
    for(const fan of fans) jet(...fan);
    add(fire,x,y-5,-14,spread*(1.12+.14*pressure),height*((late?.69:.56)-.35*fall),21,0,[flare,.99,0,3]);
  }

  if (!late && age>0 && age<11) {
    const base=[13,18,0];
    const path=flightPoint(s.anchor,s.frame).map((v,i)=>(v-origin[i])/.0128-base[i]);
    const [dx,dy,dz]=path;
    const length=Math.hypot(dx,dy);
    const pulse=light*Math.min(1,age/2)*Math.min(1,(11-age)/5);
    add(fire,base[0]+dx*.5,base[1]+dy*.5,dz*.5,26,length*.62+8,28+Math.abs(dz)*.53,
      Math.atan2(dx,dy),[...path,6],pulse);
  }

  // Each ejection inherits its own launch velocity. The dark fragments
  // are thrown in two heavy clumps, the glowing fines in a broad spray.
  const r=randomSeed(late?236:937);
  for(let i=0;i<(late?520:2040);i++){
    const slag=!late && i<24;
    const ash=!late && !slag && i<1100;
    const side=r()>.5?1:-1;
    const start=slag?r()*7:ash?r()*19:r()*(late?22:45);
    const vx=side*(slag?1.84+1.68*r():ash?1.3+2.27*r():.14+(late?2.98:3.79)*r());
    const vy=slag?5.05+2.22*r():ash?4.87+4.02*r():(late?.89:1)*(4.32+5.5*r());
    const grav=slag?.17:ash?.202:.31;
    const t=age-start;
    const z=(r()-.5)*(37+t*1.05);
    const radius=slag?1.55+2.53*r():ash?.53+.62*r():.44+.86*r();
    const launch=side*(slag?17:ash?15*r():10*r());
    const glow=r();
    if (t<0 || t>2*vy/grav) continue;
    const dx=launch+(vx+sway*.84)*t;
    const dy=-vy*t+.5*grav*t*t;
    const angle=Math.atan2(vx,vy-grav*t);
    if (slag||ash){
      const ember=slag&&glow>.87;
      const color=ember?[1,.72,.21,0]:[.163,.05,.025,slag?1.2:1.];
      const opacity=(slag?.98:.6)*Math.min(1,(83-age)/12);
      add(solids,x+dx,y+dy,z,radius,radius*(slag?1.44:1.17),radius,slag?i+t*.19:angle,color,opacity);
    } else {
      const warm=Math.min(1,light*(1-t/92))*Math.min(1,Math.max(0,(82-age)/29));
      if(warm<.08)continue;
      const opacity=Math.min(1,t/4)*Math.max(0,1-t/57)*(.52+.48*glow)*(late?1.22:1.45);
      const streak=1.03+glow*glow*1.52;
      const speed=Math.hypot(vx,vy-grav*t);
      add(sparks,x+dx,y+dy,z,radius,radius*streak*(.5+speed*.09),radius,angle,
        [1,.58+glow*.41,.14+glow*.61,0],opacity*warm);
    }
  }
  // The first pressure wave tears loose narrow streams of incandescent
  // droplets. Their initial direction is coherent even as they cool.
  const trail=randomSeed(1932);
  for(let i=0;i<29;i++){
    const center=i<13;
    const side=i%2===0?1:-1;
    const speed=(late?1.07:1)*(center?7.6+2.2*trail():7.8+2.4*trail());
    const vx=center?(trail()-.64)*1.16:side*(2.48+trail()*1.62);
    const base=(center?.14:.55)*vx*3;
    for(let j=0;j<19;j++){
      const t=age-j*(center?1.83:.98)-trail()*2.5;
      const size=.41+trail()*.72;
      const dx=base+(vx+sway+(trail()-.5)*.29)*t;
      const dy=.146*t*t-speed*t;
      const z=trail()*18-9;
      if(t<0||t>34)continue;
      const opacity=Math.min(1,((center?34:26)-t)/15)*Math.min(1,t/4)*light*(center?1.54:.87);
      if(opacity<=0)continue;
      add(sparks,x+dx,y+dy,z,size,size*(late?1.7:2.4+.38*Math.max(0,speed-.292*t)),size,Math.atan2(vx,speed-.292*t),
        [1,.92,.61,0],opacity);
    }
  }
  // Fast incandescent spray shears off the outer face of each sheet.
  // Its launch speed and cooling time are correlated, so the farthest
  // fingers break into fine sparks before falling back under gravity.
  const spatter=randomSeed(late?28:112);
  for(let i=0;i<230;i++){
    const side=i%2===0?1:-1;
    const t=age-spatter()*(late?24:44);
    const vx=side*(1.28+spatter()*2.95)+sway;
    const vy=(late?.8:1)*(5.48+spatter()*5.91);
    const mass=spatter();
    const z=spatter()*28-19;
    const life=12+mass*19;
    if(t<=0||t>=life)continue;
    const drag=1-.006*t;
    const dy=-vy*t*drag+.134*t*t;
    const dx=side*7+vx*t*drag;
    const speed=vy*(1-.012*t)-.268*t;
    const size=.39+.68*mass;
    const glow=Math.min(1,t/4)*Math.min(1,(life-t)/7)*light*.87;
    add(sparks,x+dx,y+dy,z,size,size+(1.4+mass)*Math.hypot(vx,speed)*.42,size,
      Math.atan2(vx*(1-.012*t),speed),[1,.83,.48,0],glow);
  }
  // The pressure front initially leaves several nearly continuous
  // strands, which tear apart as the main fountain slows.
  const strands=randomSeed(late?811:97);
  for(let i=0;i<36;i++){
    const side=i%2===0?1:-1;
    const vx=side*(.37+3.11*strands())+sway;
    const vy=(late?.92:1)*(5.75+4.75*strands());
    const z=strands()*17-12;
    const base=side*(3+strands()*12);
    const offset=strands()*4;
    for(let j=0;j<5;j++){
      const t=age-offset-j*1.47;
      const size=.56+.47*strands();
      if(t<=0||t>=23)continue;
      const dx=base+vx*t;
      const dy=-vy*t+.157*t*t;
      const opacity=light*Math.min(1,t/4)*Math.min(1,(23-t)/11)*.79;
      add(sparks,x+dx,y+dy,z,size,7.54,size,Math.atan2(vx,vy-.314*t),
        [1,.91,.61,0],opacity);
    }
  }
  return {solids,fire,sparks};
}

export async function createVent(api) {
  const {gl,program,bind}=api;
  const shader=program(vertex,fragment);
  let elapsed,rim,field
  api.afterLinks(()=>{
    elapsed=gl.getUniformLocation(shader,'elapsed');
    rim=gl.getUniformLocation(shader,'rim');
    field=gl.getUniformLocation(shader,'field');
  })
  const vao=gl.createVertexArray();
  const instance=gl.createBuffer();
  const solids=debrisMesh(), volume=sphere();
  const oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const oldBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([...solids,...volume]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,instance);
  for (let i=1; i<=3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(oldVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER,oldBuffer);

  return function draw(s) {
    const late=s.frame>=331 && s.tapAge>=4.3;
    const age=s.tapAge<4.3 ? s.tapAge*24 : s.frame-(late?331:111);
    if (age<0||age>83) return;
    const {solids:chips,fire,sparks}=populate(s,age,late);
    const oldProgram=gl.getParameter(gl.CURRENT_PROGRAM);
    const oldArray=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    bind(shader,s);
    gl.uniform1i(field,2);
    gl.uniform1f(elapsed,age*s.flow/.65+(late?38:0));
    gl.uniform3fv(rim,s.anchor.map((v,i)=>v+ventPoint[i]));
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,instance);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    // The opaque terrain clips all three batches. Draw the dark ash
    // first so that the luminous spray veils it near the outlet.
    const batch=(data,start,count)=>{
      if(!data.length)return;
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES,start,count,data.length/12);
    };
    batch(chips,0,solids.length/3);
    batch(fire,solids.length/3,volume.length/3);
    batch(sparks,0,solids.length/3);
    gl.blendFunc(gl.ONE,gl.ZERO);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(oldArray);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.useProgram(oldProgram);
  };
}
