import { ventPoint } from './flight-world.js?v=4';
// The rim moves with the tracked camera. All distances here are source pixels.
const vertex = `
layout(location=0) in vec3 p;
layout(location=1) in vec4 ventAnchor;
layout(location=2) in vec4 shape;
layout(location=3) in vec4 emission;
out vec3 local;
out vec3 location;
flat out vec4 kind;
flat out vec4 form;
void main(){
  kind=emission;
  form=shape;
  local=p;
  float a=shape.w;
  vec3 point=p*shape.xyz;
  point.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*point.xy;
  location=ventAnchor.xyz+point;
  gl_Position=project(location);
}
`;

const fragment = `
in vec3 local;
in vec3 location;
flat in vec4 kind;
flat in vec4 form;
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
  vec3 ray=vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
  float face=max(0.,dot(normal,normalize(focus+ray*distanceToTarget-location)));
  if(kind.w<1.5){
    if(layer==1) color=vec4(vec3(.3+.26*face),1.);
    else if(layer==4) color=vec4(.95,.51,.22,1.);
    else if(kind.w<.5) color=vec4(kind.rgb,1.);
    else color=vec4(kind.rgb*(.45+.6*max(0.,dot(normal,vec3(.6,-.7,-.3)))),1.);
    return;
  }
  if(layer==1||layer==4) discard;
  vec2 uv=(location.xy-rim.xy)/.011;
  float h=max(0.,-uv.y);
  float cutoff=1.-smoothstep(-4.,3.,uv.y);
  if(kind.w<2.5){
    float intensity=pow(face,3.)*cutoff*min(1.,kind.r*2.);
    color=vec4(kind.rgb,intensity);
    return;
  }
  vec2 coord=uv*vec2(.11,.065)+vec2(.26*wind*elapsed,elapsed*.45);
  coord+=vec2(.08,.04)*(location.z-rim.z)/.011;
  float detail=noise(coord)*.53+noise(coord*3.47)*.29+noise(coord*9.8)*.18;
  float edge=smoothstep(.1,.85,face+1.7*(detail-.5));
  float heat=kind.x * (.53+detail*1.11) * (1.-smoothstep(14.,100.,h)*.32);
  float brightness=heat*(.38+.72*face);
  vec3 hot=vec3(1.,.91,.58);
  vec3 warm=vec3(1.,.38,.037);
  vec3 dark=vec3(.73,.104,.01);
  vec3 c=mix(dark,warm,smoothstep(.03,.55,brightness));
  c=mix(c,hot,smoothstep(.5,1.12,brightness));
  c+=vec3(.16,.21,.22)*smoothstep(.85,1.22,brightness);
  float first = (frame<320. || tapAge<4.3) ? 1. : 0.;
  float peak = first*smoothstep(3.,10.,elapsed)*(1.-smoothstep(31.,45.,elapsed));
  float late = (1.-first)*smoothstep(13.,30.,elapsed);
  c*=vec3(.96,1.,1.)-vec3(.02,.22,.33)*peak-vec3(.02,.11,.19)*late;
  float alpha=kind.y*edge*cutoff*(.45+detail*.97)*smoothstep(.05,.39,kind.x);
  alpha*=smoothstep(.21,.46,detail+.17*face);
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

// Age, plume half-width, height, hot core strength, scattered light.
const first = [
  [0,12,16,.86,.49],[1,16,21,.91,.68],[2,21,27,.95,.75],
  [4,33,53,1,.83],[7,48,78,1,.9],[11,54,92,1,.95],
  [16,57,95,.97,.92],[24,61,99,.84,.81],[32,60,92,.72,.65],
  [40,56,81,.42,.4],[48,50,62,.21,.24],[55,39,43,.045,.14],
  [62,30,37,0,.07],[69,20,27,0,0]
];
const second = [
  [0,18,24,.91,.73],[3,28,37,.73,.76],[7,40,64,.88,.92],
  [12,48,79,.99,.98],[18,50,83,.96,.99],[24,52,81,.91,.95],[29,52,75,.87,.9]
];

function populate(s,age,late) {
  const x=0;
  const y=(late?0:Math.min(13,Math.max(0,age)*1.3));
  const random = randomSeed(839);
  const solids = [], fire = [];
  const light = .54+.72*s.energy;
  const origin=s.anchor.map((v,i)=>v+ventPoint[i]);
  const add = (batch, u,v,z, rx,ry,rz, a, c) => {
    const scale=.0128;
    batch.push([origin[0]+(u-x)*scale,origin[1]+(v-y)*scale,
      origin[2]+(z-7.6)*.67,0,rx*scale,ry*scale,rz*scale,a,...c]);
  };
  if (age<0 || age>69) return {solids,fire};
  const [width,height,hot,halo]=interpolate(late?second:first,age);
  const spread=width*(late ? 1.06 : 1.23);
  const sway=(s.wind-.5)*.54;
  const shine=light*halo;
  if (shine>0) {
    const soft = late ? .35*Math.max(0,1-age/9) : .25*Math.max(0,1-age/6);
    if (soft>0) add(fire,x,y-34,7.83,104,92,38,0,[.9*soft,.29*soft,.03*soft,2]);
    add(fire,x,y-height*.32,7.79,spread*2.02,height*1.3,42,0,
      [shine,.33*shine,.035*shine,2]);
    add(fire,x,y-height*.26,7.78,spread*1.44,height*.79,28,0,
      [shine,.48*shine,.09*shine,2]);
    add(fire,x,y-5,7.76,spread*.85,Math.min(25,height*.55),16,0,
      [shine,shine*.69,shine*.16,2]);
  }
  if (hot>.01) {
    const pulse = Math.sin(age*.23)*.04+1;
    const flame = hot*light*pulse;
    add(fire,x,y-3,7.66,spread*.71,Math.max(6,height*.38),18,0,[flame*1.64,.98,0,3]);
    for (let i=0; i<9; i++) {
      const tilt=(i-4)*.12+sway;
      const h=height*(.43+.65*random());
      const strength=flame*(late ? 1.03 : Math.max(.83,1-age/42));
      add(fire,x+tilt*h*.46,y-h*.45,7.61,spread*.12,h*.53,9,tilt,
        [strength,.68,0,3]);
    }
    for (let i=0; i<29; i++) {
      const side = i%2===0 ? -1 : 1;
      const tilt=side*(.13+random()*.89)+sway;
      const h=height*(.49+random()*.54);
      const offset=side*spread*(.06+.21*random());
      const angle=Math.atan(tilt*spread/height);
      const width=spread*(.04+.12*random());
      const center=x+offset+h*.5*Math.tan(angle)+(late?0:Math.min(1,age/27)*side*spread*.12);
      const z=7.59+.06*random();
      const shift=Math.sin(i*1.43+age*.24)*.11*spread;
      add(fire,center+shift,y-h*.45,z,width,h*.55,width*.65,angle,
        [flame*(.78+random()*.7),.48+.24*random(),0,3]);
    }
  }
  const r=randomSeed(late?236:937);
  for (let i=0; i<750; i++) {
    const slag=i<32 && !late;
    const start=r()*(slag?7:late?20:32);
    const speed=slag?4.5+4*r():1.1+4.65*r();
    const sign=r()>.5?1:-1;
    const vx=sign*speed*(slag?.64+.55*r():.17+.83*r());
    const vy=(slag?4.8+4*r():2.5+6.5*r())*(late?1.05:1);
    const grav=slag?.1:.17;
    const z=7.55+(r()-.5)*.44;
    const radius=(slag?.72+2.7*r():.27+.59*r());
    const launch=slag?sign*22:(r()-.5)*24;
    const glow=r();
    const t=age-start;
    if (t<0 || t>2*vy/grav || t>46) continue;
    const dx=launch+vx*t+sway*t*.84;
    const dy=-vy*t+.5*grav*t*t;
    if(y+dy>-.001*dx*dx) continue;
    const angle=Math.atan2(vx,vy-grav*t);
    const warm=Math.min(1,(1-t/65)*light)*Math.max(0,1-Math.max(0,age-35)/32);
    const color=slag ? [.17,.067,.042,1] : [1,.63+glow*.27,.19+glow*.34,0];
    if (!slag && warm<.05) continue;
    if (!slag) {
      color[0]*=warm;
      color[1]*=warm;
      color[2]*=warm;
    }
    add(solids,x+dx,y+dy,z,radius,slag?radius*1.4:radius*(1.72+glow*2.4),radius,
      slag?i+t*.19:angle,color);
  }
  return {solids,fire};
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
    const age=s.tapAge<4.3 ? s.tapAge*24+1 : s.frame-(late?331:110);
    const {solids:chips,fire}=populate(s,age,late);
    const oldProgram=gl.getParameter(gl.CURRENT_PROGRAM);
    const oldArray=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    bind(shader,s);
    gl.uniform1f(elapsed,age*s.flow/.65);
    gl.uniform3fv(rim,s.anchor.map((v,i)=>v+ventPoint[i]));
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,instance);
    gl.enable(gl.CULL_FACE);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(chips.flat()),gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES,0,solids.length/3,chips.length);
    if (fire.length) {
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(fire.flat()),gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES,solids.length/3,volume.length/3,fire.length);
      gl.blendFunc(gl.ONE,gl.ZERO);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(oldArray);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.useProgram(oldProgram);
  };
}
