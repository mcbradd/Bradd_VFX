import { ventPoint } from './flight-world.js?v=6408';
// The rim moves with the tracked camera. All distances here are source pixels.
const vertex = `
layout(location=0) in vec3 p;
layout(location=1) in vec4 ventAnchor;
layout(location=2) in vec4 shape;
layout(location=3) in vec4 emission;
out vec3 local;
out vec3 location;
flat out vec4 kind;

void main(){
  kind=emission;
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
    else {
      vec3 faceNormal=normalize(cross(dFdx(location),dFdy(location)));
      float light=abs(dot(faceNormal,vec3(.65,-.62,-.36)));
      color=vec4(kind.rgb*(.45+.63*light),1.);
    }
    return;
  }
  if(layer==1||layer==4) discard;
  vec2 uv=(location.xy-rim.xy)/.0128;
  float h=max(0.,-uv.y);
  float cutoff=1.-smoothstep(-3.,13.,uv.y);
  if(kind.w<2.5){
    float intensity=pow(face,2.7)*cutoff*min(.91,kind.r*1.38);
    color=vec4(kind.rgb,intensity);
    return;
  }
  // Coherent turbulence at the moving surface of the hot gas, with
  // smaller eddies trailing behind the leading edge of each jet.
  vec2 coord=uv*vec2(.103,.063)+vec2(.26*wind*elapsed,elapsed*.52);
  coord+=vec2(.08,.04)*(location.z-rim.z)/.0128;
  vec2 warp=vec2(noise(coord*.42),noise(coord.yx*.64))-.5;
  coord+=warp*1.23;
  float detail=noise(coord)*.5+noise(coord*3.47)*.29+noise(coord*9.8)*.21;
  float edge=smoothstep(.08,.88,face+1.3*(detail-.5));
  float heat=kind.x*(.58+detail*.93)*(1.-smoothstep(18.,106.,h)*.24);
  float brightness=heat*(.61+.65*face);
  vec3 hot=vec3(1.,.92,.57);
  vec3 warm=vec3(1.,.39,.031);
  vec3 dark=vec3(.59,.104,.01);
  vec3 c=mix(dark,warm,smoothstep(.03,.54,brightness));
  c=mix(c,hot,smoothstep(.5,1.1,brightness));
  c+=vec3(.14,.14,.21)*smoothstep(.91,1.29,brightness);
  float alpha=kind.y*edge*cutoff*(.62+detail*.91)*smoothstep(.03,.34,kind.x);
  alpha*=smoothstep(.17,.46,detail+.19*face);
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
  [0,18,19,.98,.58],[1,28,28,1,.76],[2,34,37,1,.85],
  [4,43,54,1,.96],[7,44,62,1,.98],[11,56,78,1,.97],
  [16,68,91,1,.97],[24,72,102,.98,.91],[32,73,103,.84,.82],
  [40,67,95,.68,.65],[48,61,83,.56,.51],[55,56,71,.48,.42],
  [63,48,58,.26,.34],[73,42,45,.16,.21],[88,36,36,0,0]
];
const second = [
  [0,15,18,.96,.53],[3,25,31,.95,.83],[7,35,47,.91,.94],
  [12,45,62,.89,.98],[18,51,72,.83,.99],[24,54,76,.79,.94],[29,54,72,.69,.89]
];

function populate(s,age,late) {
  // Break through on the high, sunlit side of the vent, then spread.
  const x=(late?5:12)*Math.exp(-Math.max(0,age)*.19);
  const y=13;
  const random = randomSeed(839);
  const solids = [], fire = [];
  const light = .54+.72*s.energy;
  const origin=s.anchor.map((v,i)=>v+ventPoint[i]);
  const add = (batch, u,v,z, rx,ry,rz, a, c) => {
    const scale=.0128;
    batch.push([origin[0]+u*scale,origin[1]+v*scale,
      origin[2]+z*scale,0,rx*scale,ry*scale,rz*scale,a,...c]);
  };
  if (age<0 || age>88) return {solids,fire};
  const [width,height,hot,halo]=interpolate(late?second:first,age);
  const spread=width;
  const sway=(s.wind-.5)*.54;
  const shine=light*halo;
  if (shine>0) {
    add(fire,x,y-height*.44,0,spread*1.93,height*1.36,56,0,
      [.81*shine,.24*shine,.035*shine,2]);
    add(fire,x,y-height*.34,2,spread*1.53,height*.94,39,0,
      [shine,.41*shine,.072*shine,2]);
    add(fire,x,y-7,-1,spread*1.13,Math.min(29,height*.64),30,0,
      [shine,shine*.62,shine*.09,2]);
  }
  if (hot>.01) {
    const pulse = Math.sin(age*.23)*.04+1;
    const flame = hot*light*pulse;
    const core=late ? 1.04 : Math.max(.94,1.65-age*.022);
    add(fire,x,y-3,-4,spread*.85,Math.max(7,height*.55),28,0,[flame*core*1.59,1,0,3]);
    for (let i=0; i<8; i++) {
      const tilt=(i-3.5)*.065+sway;
      const h=height*(.28+.49*random());
      const z=(random()-.5)*35;
      add(fire,x+tilt*h*.48,y-h*.44,z,spread*.16,h*.58,11,tilt,
        [flame*core,.73,0,3]);
    }
    for (let i=0; i<26; i++) {
      const side = i%2===0 ? -1 : 1;
      const tilt=side*(.41+random()*.58)+sway;
      const h=height*(.48+random()*.67);
      const offset=side*spread*(.07+.18*random());
      const angle=Math.atan(tilt*spread/height);
      const radius=spread*(.07+.098*random());
      const center=x+offset+h*.52*Math.tan(angle);
      const z=(random()-.5)*42;
      const shift=Math.sin(i*1.43+age*.24)*.074*spread;
      const strength=flame*(.62+random()*.6);
      add(fire,center+shift,y-h*.47,z,radius,h*.56,radius*.97,angle,
        [strength,.48+.24*random(),0,3]);
    }
  }
  const r=randomSeed(late?236:937);
  for (let i=0; i<1400; i++) {
    const slag=i<49 && !late;
    const start=r()*(slag?28:late?22:41);
    const speed=slag?3.3+3.55*r():1.1+4.62*r();
    const sign=r()>.5?1:-1;
    const vx=sign*speed*(slag?.64+.55*r():.17+.83*r());
    const vy=(slag?4.8+3.55*r():2.5+5.4*r())*(late?1.05:1);
    const grav=slag?.1:.17;
    const t=age-start;
    const z=(r()-.5)*(37+t*.8);
    const radius=(slag?.79+3.1*r():.28+.43*r());
    const launch=slag?sign*22:(r()-.5)*24;
    const glow=r();

    if (t<0 || t>2*vy/grav || t>46) continue;
    const dx=launch+vx*t+sway*t*.84;
    const dy=-vy*t+.5*grav*t*t;
    if(y+dy>-.001*dx*dx) continue;
    const angle=Math.atan2(vx,vy-grav*t);
    const warm=Math.min(1,(1-t/65)*light)*Math.max(0,1-Math.max(0,age-35)/32);
    const color=slag ? [.093,.043,.032,1] : [1,.48+glow*.47,.09+glow*.42,0];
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
    const age=s.tapAge<4.3 ? s.tapAge*24 : s.frame-(late?331:111);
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
