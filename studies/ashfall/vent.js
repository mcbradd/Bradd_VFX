import { ventPoint } from './flight-world.js?v=64508';
// Local distances at the throat are 1.23 m. The same world-space spray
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
  if(kind.w>0.5 && kind.w<1.5){
    float spin=kind.z+a*.61;
    point.yz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*point.yz;
  }
  location=anchored(summitPoint(ventAnchor.xyz-anchor+point));
  vec3 axis=vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
  toEye=focus+axis*distanceToTarget-location;
  float scale=length(summitPoint(vec3(1.,0.,0.))-summitPoint(vec3(0.)));
  toEye/=scale;
  chord=toEye;
  toEye.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*toEye.xy;
  if(kind.w>0.5 && kind.w<1.5){
    float spin=kind.z+a*.61;
    toEye.yz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*toEye.yz;
  }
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
  vec3 faceNormal=normalize(cross(dFdx(location),dFdy(location)));
  if(kind.w<1.5){
    if(layer==1) color=vec4(vec3(.3+.26*face),1.);
    else if(layer==4) color=vec4(.95,.51,.22,1.);
    else if(kind.w<.5) {
      // A hot leading edge trails a dimmer filament along its velocity.
      float tip=smoothstep(-.48,.87,-local.y);
      vec3 glow=mix(vec3(.93,.135,.006),kind.rgb,tip);
      color=vec4(glow,opacity*pow(face,.48)*(.76+.24*tip));
    }
    else {
      float light=abs(dot(faceNormal,vec3(.65,-.62,-.36)));
      vec3 rock=local*4.+kind.z*12.;
      float broken=n(rock);
      float cracks=1.-smoothstep(.005,.045,abs(broken-.51));
      float crust=smoothstep(.51,.73,n(rock*1.8+7.)+.24*(1.-face));
      vec3 chip=vec3(.064,.036,.027)*(.46+light)*(.58+.74*broken);
      chip+=vec3(1.,.23,.026)*kind.x*(crust*.69+cracks*.58)*(.26+.87*(1.-face));
      chip+=vec3(.47,.34,.07)*kind.x*crust*cracks;
      color=vec4(chip,opacity);
    }
    return;
  }
  if(layer==1||layer==4) discard;
  // Midpoint of the near and far intersections in unit sphere space.
  // The ray and its chord are in object and world coordinates respectively.
  float travel=dot(local,normalize(toEye));
  vec3 axis=local-travel*normalize(toEye);
  float scale=length(summitPoint(vec3(1.,0.,0.))-summitPoint(vec3(0.)));
  vec3 offset=((location-anchored(summitPoint(rim-anchor)))/scale-chord*travel)/.0128;

  float cutoff=1.-smoothstep(18.,37.,offset.y);
  if(kind.w>5.5 && kind.w<6.5){
    // Smoke left at each earlier position of the cooling block.
    vec3 dust=offset*.13+kind.z*11.;
    float cloud=.55*n(dust)+.3*n(dust*2.71)+.15*n(dust*7.3);
    float density=smoothstep(.27,.69,cloud+.31*(face-.56));
    vec3 ash=mix(vec3(.027,.016,.012),vec3(1.14,.24,.03),kind.x*cloud);
    color=vec4(ash,opacity*density*smoothstep(.03,.93,face));
    return;
  }
  if(kind.w<2.5){
    color=vec4(kind.rgb,pow(face,7.)*cutoff*min(1.,kind.r*.71));
    return;
  }
  if(kind.w<4.5){
    // Drag stretches the ash into narrow, broken fingers.
    float strand=n(offset*.21+kind.z*13.);
    float dust=n(offset*.81+kind.z*43.);
    float grain=.65*strand+.35*dust;
    float edge=smoothstep(.12,.55,face);
    float highlight=smoothstep(.36,.75,grain+.16*axis.x);
    vec3 ash=mix(vec3(.084,.043,.029),vec3(.9,.35,.14),highlight*kind.x);
    color=vec4(ash,opacity*edge*smoothstep(.24,.57,grain));
    return;
  }
  // Three-dimensional turbulence keeps the pressure front coherent
  // during orbit. Each lobe stretches as the gas decompresses.
  vec3 q=axis*3.7+kind.z*6.;
  q+=vec3(.05,.149,.05)*elapsed;
  vec3 curl=vec3(n(q*.65),n(q.yzx*.66+8.),n(q.zxy*.63+17.))-.5;
  q+=curl*1.68;
  float cloud=.49*n(q)+.26*n(q*2.3)+.16*n(q*5.6)+.09*n(q*12.8);
  float edge=smoothstep(.06,.69,face+1.09*(cloud-.53));
  float density=smoothstep(.24,.58,cloud+.39*(face-.54));
  float heat=kind.x;
  vec3 soot=vec3(.046,.024,.018)*(.48+cloud);
  float fringe=smoothstep(.48,.78,cloud+.13*axis.x-.09*axis.y);
  soot+=vec3(.29,.103,.038)*fringe*(1.-face)*(.35+.65*heat);
  if(kind.w>6.5){
    // Pressure ruptures the soot shell, exposing hot pockets in the gas.
    float cavity=n(q*.57+vec3(2.,-elapsed*.21,11.));
    float fissure=.64*cloud+.36*cavity;
    float source=1.-smoothstep(15.,77.,-offset.y);
    float flame=heat*max(0.,fissure-.31)*(1.54+.28*source);
    vec3 fire=mix(vec3(.083,.031,.018),vec3(.86,.094,.009),smoothstep(.04,.44,flame));
    fire=mix(fire,vec3(1.14,.39,.012),smoothstep(.39,.84,flame));
    fire=mix(fire,vec3(1.26,.846,.103),smoothstep(.81,1.12,flame));
    float opening=smoothstep(.34,.69,fissure+.13*face)*smoothstep(.01,.13,flame);
    fire+=vec3(.39,.17,.018)*source*min(1.,heat)*(.6+.4*cloud);
    color=vec4(fire,opacity*edge*opening);
  } else {
    soot+=vec3(.48,.066,.009)*heat*fringe*fringe;
    // The vent lights the underside of the rising ash. Keep distant
    // lobes opaque, with soft transmittance through the thinner folds.
    vec3 radial=offset-vec3(9.,13.,0.);
    float falloff=1./(1.+dot(radial,radial)*.00019);
    float light=falloff*min(1.,heat*13.)*(.64+1.21*fringe);
    soot+=vec3(1.19,.223,.019)*light;
    // Clear the spillway as the pressure cloud rolls up off the lip.
    density*=1.-smoothstep(-45.,-8.,offset.y);
    color=vec4(soot,opacity*edge*density);
  }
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
  // Split each facet at its midpoints, then vary the outcrop at
  // shared vertices so the tumbling blocks keep a closed silhouette.
  const block=[];
  const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])*.71);
  const roughen=([x,y,z])=>{
    const scale=.92+.19*Math.sin(17*x+39*y-4*z);
    return [x*scale+.14*y,y*scale,z*scale+.17*x];
  };
  for(let i=0;i<mesh.length;i+=9){
    const a=mesh.slice(i,i+3),b=mesh.slice(i+3,i+6),c=mesh.slice(i+6,i+9);
    const ab=midpoint(a,b),bc=midpoint(b,c),ac=midpoint(a,c);
    for(const point of [a,ab,ac,ab,b,bc,ac,bc,c,ab,bc,ac])block.push(...roughen(point));
  }
  return block;
}

function randomSeed(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function populate(s,age,late) {
  const solids = [], fire = [], sparks = [], trails = [];
  const mouthX=late?-7:13;
  const mouthY=late?3:18;
  const light = s.response.ventLight;
  const origin=s.anchor.map((v,i)=>v+ventPoint[i]);
  const add = (batch, u,v,z, rx,ry,rz, a, c, opacity=1) => {
    const scale=.0128;
    batch.push(origin[0]+u*scale,origin[1]+v*scale,
      origin[2]+z*scale,opacity,rx*scale,ry*scale,rz*scale,a,...c);
  };
  const sway=(s.wind-.5)*.54;
  const smoke = [];
  const shock=1-Math.exp(-age/15);
  const lift=1-Math.exp(-age/25);
  const fade=Math.min(1,Math.max(0,(98-age)/39));
  const heat=Math.exp(-age/22);
  const windDrift=(s.wind-.79)*Math.max(0,age-9)*1.7;
  const coreY=mouthY-16-22*lift;
  const flash=light*(.05+.67*Math.exp(-age/7));
  const flare=light*(late ? 1.12-.12*Math.min(1,age/6):1)*(1.35*heat+1.61*Math.exp(-age/32));
  const field=randomSeed(late?72:515);

  // A compact flash expands into a rising cloud. The lobes share a
  // pressure front and subsequently advect at different rates.
  if(fade>0){
    const glow=23+28*shock;
    add(fire,mouthX,coreY,-8,glow*1.36,glow*1.18,glow,0,
      [1.37*flash,.4*flash,.032*flash,2],fade);
    add(fire,mouthX,coreY,-12,glow*.86,glow*.96,glow*.68,0,
      [1.28*flash,.45*flash,.053*flash,2],fade);
    for(let i=0;i<21;i++){
      const angle=field()*Math.PI*2;
      const distance=(.27+.73*field())*(18+92*shock);
      const size=(.68+field()*.56)*(16+37*shock);
      const x=mouthX+Math.cos(angle)*distance+windDrift-17*shock;
      const y=coreY-18*shock-(.16+.73*field())*distance-43*lift*lift;
      const z=distance*Math.sin(angle);
      add(smoke,x,y,z,size,size*(.81+.47*field()),size,angle,
        [heat*.34,0,field()*6,5],fade*Math.min(1,age/5)*.77);
    }
    add(smoke,mouthX,coreY,-11,glow*1.2,glow*1.14,glow,.14,
      [heat*.64,0,1.9,5],fade*.93);
    for(let i=0;i<10;i++){
      const angle=field()*Math.PI*2;
      const size=(.61+.46*field())*(18+16*shock);
      const x=mouthX+Math.cos(angle)*(12+26*shock)+windDrift*.47;
      const y=coreY+Math.sin(angle)*size*.68;
      const z=-19+field()*17;
      add(fire,x,y,z,size,size*.96,size,angle,[flare*(.89+.51*field()),0,field()*6,7],
        fade*Math.min(1,1.63*heat+.14));
    }
  }

  // New liquid wells up across a fissure. The parcels in a group
  // share the same pressure pulse. They spread, crest and fall back
  // under gravity, carrying a fringe of finer drops past the lip.
  if(age<96){
    const jet=randomSeed(late?9065:5432)
    const groups=late?31:61
    for(let i=0;i<groups;i++){
      const born=i*1.13-1.4+jet()*.65
      const x0=(jet()-.5)*84
      const z0=-27+jet()*31
      const pulse=.52+.48*Math.sin(born*.21+(late?1:0))
      const pressure=Math.min(1,Math.max(0,(69-born)/32))*(.69+.31*pulse)
      const speed=(4+jet()*4.4+3.61*Math.exp(-((x0+9)*(x0+9))/411))*pressure
      const vx=x0*.014+(jet()-.5)*2
      const vz=(jet()-.68)*3.4
      const size=10+jet()*7
      for(let j=0;j<32;j++){
        const fine=j>=5, spread=fine?6.1:1.8
        const u=vx+(jet()-.5)*spread+.84*Math.sin(born*.23)
        const v=speed*(.75+.44*jet())+(fine?jet()*2.55:0)
        const w=vz+(jet()-.5)*spread
        const dt=age-born-jet()*3
        const seed=jet(), phase=jet()*9
        const acc=.88, rise=v-acc*dt
        const life=2*v/acc
        if(dt<=0||dt>=life||pressure<=0)continue
        const t=dt/life
        const x=x0+u*dt+windDrift*.09
        const y=mouthY-16-v*dt+.5*acc*dt*dt
        const z=z0+w*dt
        const fade=Math.min(1,dt*.81,(life-dt)*.55)*pressure
        const tilt=Math.atan2(u,rise)
        const hot=light*(1-.71*t*t)
        if(fine){
          const r=.57+1.3*seed
          add(sparks,x,y,z,r,r*(1+.125*Math.abs(rise)),r,tilt,
              [1.16,.3+.57*hot,.024+.09*seed,0],fade)
        }else{
          const r=size*(1-.67*t)*(.72+.54*seed)
          add(fire,x,y,z,r,r*(1.35+.117*Math.abs(rise)),r,tilt,
              [3.45*hot,0,phase,7],fade)
        }
      }
    }
    // Glowing spray trapped just above the overtopping edge.
    const pressure=Math.min(1,age/7,Math.max(0,(81-age)/35))
    if(pressure>0)add(fire,mouthX,mouthY-22,-28,96,44,52,0,
        [1.42*light*pressure,.54*light*pressure,.039*pressure,2])
  }

  // The second pulse flashes through a denser curtain of ash.
  // Its bright centre is on the near side of the boiling liquid.
  if(late && age<11){
    const flash=light*Math.min(1,(11-age)/6);
    add(fire,mouthX+7,coreY-6,-46,35,25,23,0,[1.34*flash,1.12*flash,.12*flash,2]);
  }

  // Fine radial scoria breaks through from the pressure shell.
  // Each strand has a separate release time, drag and cooling rate.
  const powder=randomSeed(late?432:169);
  for(let i=0;i<214;i++){
    const angle=powder()*Math.PI*2;
    const horizontal=1.2+powder()*8.1;
    const vx=Math.cos(angle)*horizontal;
    const vz=Math.sin(angle)*horizontal;
    const vy=2.6+powder()*8.4;
    const t=age-powder()*7;
    const radius=.31+powder()*.86;
    const stretch=6+powder()*12;
    const seed=powder()*6;
    const lightness=powder();
    if(t<=0||t>=64)continue;
    const d=26*(1-Math.exp(-t/26));
    const rise=vy*Math.exp(-t/26)-.022*t;
    const length=Math.min(stretch,t*2.15);
    const opacity=Math.min(1,t/5,(64-t)/27);
    add(smoke,mouthX+vx*d+windDrift*.69,coreY-vy*d+.011*t*t,vz*d,
      radius,length,radius,Math.atan2(vx*Math.exp(-t/26),rise),
      [lightness*(.42+heat),0,seed,4],opacity*.3);
  }

  // The initial shock launches several heavy blocks. Each gets its own
  // azimuth, elevation and spin. Their ash drifts after shedding.
  const r=randomSeed(late?236:937);
  const blocks=late?24:32;
  const gravity=.235;
  for(let i=0;i<blocks;i++){
    const angle=((i*7)%blocks+r())*Math.PI*2/blocks;
    const speed=4.9+8.7*r();
    const vx=Math.cos(angle)*speed;
    const vz=Math.sin(angle)*speed;
    const vy=4.7+8.7*r();
    const t=age-r()*(i<10?7:19);
    const size=i<10?3.3+3.8*r():1.1+2.4*r();
    const aspect=.67+.58*r();
    const spin=(r()-.5)*.16;
    const seed=r()*6;
    const launchX=mouthX+vx*1.07;
    const launchZ=vz*1.07;
    const landing=vy*2/gravity;
    if(t<=0 || t>=landing+7) continue;
    const rockHeat=Math.max(.11,.77-t/65);
    const fade=Math.min(1,t/2,(landing+7-t)/8,(134-age)/14);
    if(i<10){
      for(let j=19;j>=1;j--){
        const ageOfAsh=j*.34;
        const u=t-ageOfAsh;
        if(u<=0)continue;
        const radius=size*(.91+.034*j);
        add(trails,launchX+vx*u+sway*ageOfAsh,mouthY-vy*u+.5*gravity*u*u-.34*ageOfAsh,launchZ+vz*u,
          radius,radius*.89,radius,0,[rockHeat*(1-j/20)**2,0,seed,6],fade*.24*(1-j/20));
      }
    }
    add(solids,launchX+vx*t,mouthY-vy*t+.5*gravity*t*t,launchZ+vz*t,size,size*aspect,size*.85,
      seed+spin*t,[rockHeat,0,seed,1],fade);
  }
  // Low splashes where the broad sheet lands on the bench. The
  // stony rib in the middle stays exposed until both pours meet.
  const spray=randomSeed(late?28:112);
  for(let i=0;i<690;i++){
    const birth=13+spray()*(late?20:50);
    const angle=-.39+(spray()-.5)*(.76+.48*Math.min(1,(birth-13)/13));
    const radius=1.59+.17*spray();
    const speed=1.9+2.2*spray();
    const rise=1.1+5.4*spray();
    const size=.52+1.25*spray();
    const dt=age-birth, lifetime=2.13*rise;
    if(dt<=0||dt>=lifetime)continue;
    const d=radius/.0128+speed*dt;
    const y=19-rise*dt+.47*dt*dt;
    const fade=Math.min(1,dt*.76,(lifetime-dt)*.42);
    add(sparks,d*Math.sin(angle),y,-d*Math.cos(angle),size,size*1.36,size,angle,
      [1.17,.55+.27*light,.054,0],fade*.93);
  }
  return {solids,fire,sparks,trails,smoke};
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
    if (age<0||age>134) return;
    const {solids:chips,fire,sparks,trails,smoke}=populate(s,age,late);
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
    // Draw the hot gas and ash before the opaque ballistic blocks.
    const batch=(data,start,count)=>{
      if(!data.length)return;
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES,start,count,data.length/12);
    };

    // Preserve the distant silhouette through the local mist.
    gl.blendColor(0,0,0,.32);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.CONSTANT_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    const drawVolume=data=>batch(data,solids.length/3,volume.length/3);
    drawVolume(smoke);
    drawVolume(trails);
    drawVolume(fire);
    batch(sparks,0,solids.length/3);
    gl.depthMask(true);
    // The blocks emerge from the same gas as the incandescent spray.
    gl.blendColor(0,0,0,.51);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.CONSTANT_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    batch(chips,0,solids.length/3);
    gl.blendColor(0,0,0,0);
    gl.blendFunc(gl.ONE,gl.ZERO);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(oldArray);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.useProgram(oldProgram);
  };
}
