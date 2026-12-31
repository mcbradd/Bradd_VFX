import { ventPoint } from './flight-world.js?v=64283';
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
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 cell=floor(p);
  vec2 a=fract(p);
  a=a*a*(3.-2.*a);
  return mix(mix(hash(cell),hash(cell+vec2(1,0)),a.x),
    mix(hash(cell+vec2(0,1)),hash(cell+1.),a.x),a.y);
}
void main(){
  int layer=view();
  vec3 normal=normalize(local);
  float face=clamp(dot(normal,normalize(toEye)),0.,1.);
  if(kind.w<1.5){
    if(layer==1) color=vec4(vec3(.3+.26*face),1.);
    else if(layer==4) color=vec4(.95,.51,.22,1.);
    else if(kind.w<.5) color=vec4(kind.rgb,pow(face,1.36)*opacity);
    else {
      vec3 faceNormal=normalize(cross(dFdx(location),dFdy(location)));
      float light=abs(dot(faceNormal,vec3(.65,-.62,-.36)));
      color=vec4(kind.rgb*(.68+.42*light),(.52+.45*face)*opacity);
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
  if(kind.w<2.5){
    color=vec4(kind.rgb,pow(face,5.)*cutoff*min(1.,kind.r*.98));
    return;
  }
  // The two molten fans stretch away from the throat and break into
  // ligaments. Transport the holes in the sheets along each fan's axis.
  vec2 uv=offset.xy+vec2(.031,.017)*offset.z;
  uv+=vec2(-kind.z,1.)*elapsed*2.35;
  uv.x+=(.5-wind)*h*.36;
  vec2 flowUV=uv*vec2(.117,.045);
  vec2 warp=vec2(noise(flowUV*.7),noise(flowUV.yx*.76+4.))-.5;
  flowUV+=warp*.64;
  float sheet=noise(flowUV)*.51+noise(flowUV*2.63)*.29+noise(flowUV*6.23)*.2;
  float edge=smoothstep(.07,.62,face);
  if(kind.w>4.5){
    float density=smoothstep(.28,.78,sheet+.29*(face-.58))*(.54+.82*noise(uv*.56));
    float light=1.-smoothstep(4.,116.,h);
    vec3 ash=mix(vec3(.152,.06,.039),vec3(.6,.172,.03),light*light);
    color=vec4(ash,kind.y*cutoff*edge*density);
    return;
  }
  float rise=clamp(.43-.74*axis.y,0.,1.);
  float taper=1.-smoothstep(.03,1.,rise);
  float thickness=.074+.72*taper;
  float width=abs(axis.x+.55*warp.x+.43*(sheet-.5));
  float jet=1.-smoothstep(thickness*.55,thickness+.25,width);
  jet*=1.-smoothstep(.74,1.05,rise+.37*warp.y);
  float crust=1.-smoothstep(.014,.154,abs(sheet-.488));
  float vein=1.-smoothstep(.006,.202,abs(axis.x+.58*warp.x+.48*(sheet-.5)));
  crust=max(crust,vein);
  float melt=mix(crust,1.,1.-smoothstep(.07,.41,rise));
  float core=kind.w<3.5?1.:0.;
  float body=mix(jet,face,core);
  float power=kind.x*(.16+.86*body+.27*sheet);
  power*=mix(.55+.53*melt,1.,core);
  power*=mix(1.09,.84,smoothstep(.18,1.,rise));
  vec3 c=mix(vec3(.84,.199,.018),vec3(1.,.53,.084),smoothstep(.08,.68,power));
  c=mix(c,vec3(1.,.894,.545),smoothstep(.62,1.12,power));
  c+=vec3(0.,.045,.104)*smoothstep(1.08,1.48,power);
  float alpha=kind.y*edge*cutoff;
  if(core>.5) alpha*=smoothstep(.17,.84,face+.67*(sheet-.5));
  alpha*=mix(smoothstep(.01,.54,body)*(.51+.49*melt),smoothstep(.01,.98,face),core);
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
  const x=late?-4:17+3*Math.exp(-age*.13);
  const y=late?28:22+15*Math.min(1,age/28);
  const light = .54+.72*s.energy;
  const origin=s.anchor.map((v,i)=>v+ventPoint[i]);
  const add = (batch, u,v,z, rx,ry,rz, a, c, opacity=1) => {
    const scale=.0128;
    batch.push(origin[0]+u*scale,origin[1]+v*scale,
      origin[2]+z*scale,opacity,rx*scale,ry*scale,rz*scale,a,...c);
  };
  const [width,height,hot,halo]=interpolate(late?second:first,age);
  const sway=(s.wind-.5)*.54;
  const shine=light*halo;
  const rise=Math.min(1,age/12);
  const cool=Math.min(1,Math.max(0,(age-(late?16:21))/(late?13:22)));
  const fall=late?0:Math.min(1,Math.max(0,(age-23)/32));
  const spread=width*(1-.52*fall);
  const core=hot*light;
  const jet=(base,z,slope,h,r,heat,alpha,type=4)=>{
    const angle=Math.atan(slope);
    add(fire,x+base+.43*slope*h,y-h*.43,z,r,.74*h/Math.cos(angle),r*.71,angle,
      [heat,alpha,slope,type]);
  };

  // Rolling dark scoria behind the spray. The wide orange bounce is
  // strongest in the throat and dies off across the back wall.
  if (!late) for(const side of [-1,1]){
    const speed=side===1?1.05:.89;
    for(let i=0;i<3;i++){
      const drift=Math.sin(.16*age+i*2)*4;
      const h=height*speed*(1.11+.11*i);
      jet(side*width*(.17+.34*fall)+drift,9+i*4,side*(.19+i*.12)+sway,h,
        spread*(.48+.61*fall),0,rise*(.46+.23*fall)*Math.min(1,halo*2.7),5);
    }
  }
  if (shine>0) {
    add(fire,x,y-height*.34,0,spread*1.82+24,height*1.56+24,40,0,
      [1.03*shine,.346*shine,.044*shine,2]);
    add(fire,x,y-height*.19,1,spread*1.41+12,height*.99+11,29,0,
      [1.28*shine,.49*shine,.059*shine,2]);
    add(fire,x,y-3,-1,spread*1.17,height*.51,21,0,
      [shine,.58*shine,.12*shine,2]);
  }
  if (hot>.01) {
    const flare=1.28*core*(1-.32*cool);
    add(fire,x,y-3,-7,spread*1.11,height*(.52-.31*fall),21,0,[flare,1,0,3]);
    add(fire,x,y-6,-9,spread*.89,height*(.39-.26*fall),16,0,[flare,1,0,3]);
    const vertical=late ? Math.max(.12,1.33-age/18) : Math.max(0,1.5-age/24);
    const column=Math.min(20+age*12,height*(late?1.27:1.42));
    const random=randomSeed(late?511:839);
    const fans=[];
    for (const side of [-1,1]) {
      const h=height*(side===1?1.05:.94)*(1+Math.sin(age*.17+side)*.039)*(late?.86:1);
      const launch=width*((late?.12:.27)+.63*fall);
      const slope=side*(width*(late?1.13:1.03)-launch)/h+sway;
      const radius=width*((late?.327:.45)-.22*fall);
      const decay=side<0 ? 1-.86*fall : 1-.08*fall;
      const heat=light*(.91+.12*hot-.19*cool);
      jet(side*launch,0,slope,h*.86,radius*1.48,.72*core,.65*decay*hot,3);
      fans.push([side*launch,-4,slope,h*1.075,radius,heat,decay*Math.min(1,hot*2.4)]);
      // Narrow fingers survive above the perforated sheets.
      for(let i=0;i<5;i++){
        const lean=slope+side*(random()-.42)*.38;
        const offset=side*launch+(random()-.5)*radius*.85;
        const reach=h*(.65+.53*random()+.075*Math.sin(age*.19+i));
        const r=radius*(.075+.145*random());
        jet(offset,-3+random()*17,lean,reach,r,heat,.53*decay*Math.min(1,hot*1.62));
      }
    }
    const axis=(late?0:-.12)+sway;
    jet(0,2,axis,column*(late?.74:.89),late?15:20,1.21*core,vertical,3);
    for(let i=-2;i<=2;i++){
      jet(i*2,-2,axis+i*.062,column*(.91-.12*Math.abs(i)),3.3,
        core,.76*vertical);
    }
    for(const fan of fans) jet(...fan);
    add(fire,x,y-2,-14,spread*1.18,height*(.48-.31*fall),21,0,[flare,.74,0,3]);
  }

  // Each ejection inherits its own launch velocity. The dark fragments
  // are thrown in two heavy clumps, the glowing fines in a broad spray.
  const r=randomSeed(late?236:937);
  for(let i=0;i<(late?520:2040);i++){
    const slag=!late && i<25;
    const ash=!late && !slag && i<1060;
    const side=r()>.5?1:-1;
    const start=slag?r()*7:ash?r()*19:r()*(late?22:45);
    const vx=side*(slag?1.84+1.68*r():ash?1.3+2.27*r():.14+(late?2.98:3.79)*r());
    const vy=slag?5.05+2.22*r():ash?4.87+4.02*r():(late?.89:1)*(4.32+5.5*r());
    const grav=slag?.17:ash?.202:.31;
    const t=age-start;
    const z=(r()-.5)*(29+t*.81);
    const radius=slag?1.75+2.49*r():ash?.55+.51*r():.79+.78*r();
    const launch=side*(slag?17:ash?15*r():10*r());
    const glow=r();
    if (t<0 || t>2*vy/grav) continue;
    const dx=launch+(vx+sway*.84)*t;
    const dy=-vy*t+.5*grav*t*t;
    const angle=Math.atan2(vx,vy-grav*t);
    if (slag||ash){
      const ember=slag&&glow>.95;
      const color=ember?[1,.72,.21,0]:[.205,.079,.042,1];
      const opacity=(slag?.95:.52)*Math.min(1,(83-age)/12);
      add(solids,x+dx,y+dy,z,radius,radius*(slag?1.44:1.17),radius,slag?i+t*.19:angle,color,opacity);
    } else {
      const warm=Math.min(1,light*(1-t/92))*Math.min(1,Math.max(0,(70-age)/28));
      if(warm<.08)continue;
      const opacity=Math.min(1,t/6)*Math.max(0,1-t/45)*(.57+.43*glow)*(late?.97:1.22);
      add(sparks,x+dx,y+dy,z,radius,radius*(1.33+glow*1.74),radius,angle,
        [1,.68+glow*.31,.27+glow*.38,0],opacity*warm);
    }
  }
  // The first pressure wave tears loose narrow streams of incandescent
  // droplets. Their initial direction is coherent even as they cool.
  const trail=randomSeed(1932);
  for(let i=0;i<29;i++){
    const center=i<13;
    const side=i%2===0?1:-1;
    const speed=(late?.83:1)*(center?7.6+2.2*trail():7.8+2.4*trail());
    const vx=center?(trail()-.64)*1.16:side*(2.48+trail()*1.62);
    const base=(center?.14:.55)*vx*3;
    for(let j=0;j<19;j++){
      const t=age-j*(center?1.83:.98)-trail()*2.5;
      const size=.59+trail()*.68;
      const dx=base+(vx+sway+(trail()-.5)*.29)*t;
      const dy=.146*t*t-speed*t;
      const z=trail()*12-6;
      if(t<0||t>34)continue;
      const opacity=Math.min(1,((center?34:26)-t)/15)*Math.min(1,t/4)*light*(center?.98:.87);
      if(opacity<=0)continue;
      add(sparks,x+dx,y+dy,z,size,size*2.4,size,Math.atan2(vx,speed-.292*t),
        [1,.87,.53,0],opacity);
    }
  }
  return {solids,fire,sparks};
}

export async function createVent(api) {
  const {gl,program,bind}=api;
  const shader=program(vertex,fragment);
  let elapsed,rim
  api.afterLinks(()=>{
    elapsed=gl.getUniformLocation(shader,'elapsed');
    rim=gl.getUniformLocation(shader,'rim');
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
