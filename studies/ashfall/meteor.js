import { flightPoint, impactPoint } from './flight-world.js?v=6408';

const vertex = `
layout(location=0) in vec3 sphere;
layout(location=1) in vec4 location;
layout(location=2) in vec4 shape;
layout(location=3) in vec4 tint;
uniform sampler3D turbulence;
uniform float time;
uniform vec2 direction;
out vec3 local, world, surface;
flat out vec4 material;

mat3 turn(vec3 axis, float angle) {
  float c = cos(angle), s = sin(angle);
  return mat3(c) + (1.-c)*outerProduct(axis,axis) +
    s*mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.);
}
void main() {
  material = tint;
  local = sphere;
  float type = tint.w;
  vec3 p = sphere;
  mat3 rotation=turn(normalize(vec3(.5,1.,-.7)),shape.w);
  surface = sphere;
  if(type < 1.5) {
    vec3 detail = textureLod(turbulence, surface*.7, 0.).rgb;
    p *= .99 + .08*(detail.r-.5) + .04*(detail.g-.5);
    p *= shape.xyz;
    if(type < .5) {
      // A round core under a fractured, ablated outer shell.
      vec3 chips=textureLod(turbulence,sphere*1.47,0.).rgb;
      p *= 1.+.11*(chips.r-.5)+.048*(chips.b-.5);
      p += .023*(chips-.5);
      p = rotation*p;
      local = rotation*sphere;
      float stretch = smoothstep(169.,180.,time)*(1.-smoothstep(180.,181.,time));
      p.xy += direction*dot(p.xy,direction)*.056*stretch;
    }
    if(type > .5) p = turn(vec3(0.,0.,1.),shape.w)*p;
  } else {
    p *= shape.xyz;
    if(type>5.5) {
      mat3 turnInPlane=turn(vec3(0.,0.,1.),shape.w);
      p=turnInPlane*p;
      local=turnInPlane*sphere;
    }
  }
  world = location.xyz + location.w*p;
  gl_Position = project(world);
}
`;

const fragment = `
uniform sampler3D turbulence;
uniform float time;
uniform vec2 direction;
uniform vec4 clast;
in vec3 local, world, surface;
flat in vec4 material;
out vec4 pixel;

vec3 hash3(vec3 p) {
  p = fract(p*vec3(.1031,.1030,.0973));
  p += dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}
float cracks(vec3 p) {
  vec3 base = floor(p), q = fract(p);
  vec2 nearest = vec2(10.);
  for(int x=-1; x<=1; x++) for(int y=-1; y<=1; y++) for(int z=-1; z<=1; z++) {
    vec3 cell = vec3(x,y,z);
    vec3 d = cell + hash3(base+cell) - q;
    float dist = dot(d,d);
    nearest.y = min(nearest.y,max(dist,nearest.x));
    nearest.x = min(nearest.x,dist);
  }
  return nearest.y-nearest.x;
}
void main() {
  int layer = view();
  float type = material.w;
  vec3 normal = normalize(local);
  if(type<.5) {
    vec3 facet=normalize(cross(dFdx(world),dFdy(world)));
    normal=normalize(mix(normal,facet,.43));
  }
  vec3 sun = normalize(vec3(.85,-.43,.12));
  float light = max(dot(normal,sun),0.);
  if(layer==1 || layer==4) {
    if(type>1.5) discard;
    if(layer==4) {
      vec2 coords = vec2(atan(local.y,local.x),asin(clamp(local.z,-1.,1.)))*5.09;
      vec2 grid = abs(fract(coords+.5)-.5)/max(fwidth(coords),vec2(.001));
      if(min(grid.x,grid.y)>1.) discard;
      pixel = vec4(.95,.58,.29,1.);
    } else pixel = vec4(vec3(.38,.36,.34)+.32*light,1.);
    return;
  }
  if(type < 1.5) {
    vec3 c = material.rgb;
    if(type < .5) {
      vec3 grain = texture(turbulence,surface*.66).rgb;
      vec3 detail = texture(turbulence,surface*1.86).rgb;
      vec3 warp = texture(turbulence,surface*.38).rgb-.5;
      float fissure = cracks(surface*1.44 + .46*warp + .28*(grain-.5));
      float width=.028+.041*grain.r+.18*fwidth(fissure);
      float line=exp(-fissure/max(width,.021));
      float heat=smoothstep(.53,.65,grain.g+.37*(detail.r-.5)+.23*warp.b);
      heat*=smoothstep(.33,.61,detail.b+.12*grain.r);
      float cool=smoothstep(124.,174.,time);
      vec3 eye=normalize(focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch))-world);
      float edge=pow(1.-max(0.,dot(eye,normal)),3.);
      float crest=smoothstep(.63,.99,dot(direction,normal.xy));
      float burst=(1.-smoothstep(180.,184.,time))*smoothstep(111.,118.,time);
      float contact=crest*burst;
      float grit=texture(turbulence,surface*3.18).b;
      float hot=max(line*heat,pow(max(detail.g,0.),9.)*heat);
      float corrosion=smoothstep(.79,.93,grain.r+.27*detail.g);
      float cracksHot=max(hot,.82*line*corrosion);
      float molten=cracksHot*(1.15+.23*contact)*(.45+energy);
      c=mix(vec3(.128,.019,.009),vec3(.045,.031,.027),cool);
      c*=.56+.71*grain.b+.32*(detail.r-.5);
      c+=vec3(.048,.033,.026)*light*(.37+grain.g);
      c+=vec3(.22,.13,.11)*edge*(.25+.4*grit);
      c+=vec3(1.24,.052,.014)*molten+vec3(.27,.46,.112)*molten*molten;
      c+=vec3(.013,.005,.002)*line*(.5+grain.g);
      c+=vec3(.4,.063,.008)*contact*(.43+.65*grain.b);
      c+=vec3(.45,.15,.027)*contact*edge;
      c+=vec3(.11,.018,.006)*burst*(1.-cool)*grain.r;
      c+=vec3(.072,.055,.052)*pow(grit,4.);
      float speed=smoothstep(158.,178.,time)*(1.-smoothstep(180.,182.,time));
      float streak=texture(turbulence,surface*2.7+vec3(direction*4.,0.)*dot(normal.xy,direction)).b;
      c+=vec3(.061,.048,.042)*smoothstep(.48,.78,streak)*speed;
      if(layer==2)c=max(c-vec3(.06),vec3(0.));
    } else c *= .48+.7*light;
    pixel = vec4(c,1.);
    return;
  }
  if(type>4.5) {
    // Turbulence follows the ejected parcels in stage space.
    vec3 coord=(world-anchor)*2.4+vec3(.06*wind,.015*time*flow,0.);
    vec3 coarse=texture(turbulence,coord*.48).rgb;
    vec3 fine=texture(turbulence,coord*2.6).rgb;
    float detail=.65*coarse.r+.35*fine.g;
    vec3 eye=focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
    float edge=abs(dot(normal,normalize(eye-world)));
    float density=smoothstep(.01,.86,edge+2.9*(detail-.5));
    float plume=smoothstep(.18,.7,detail+.13*edge);
    float glow=material.g*(.65+.47*detail+.32*fine.r);
    float rimLight=pow(max(0.,1.-edge),1.12)*(.75+.48*normal.x-.26*normal.y);
    vec3 ash=vec3(.051,.022,.016)+vec3(.09,.05,.03)*plume;
    ash+=vec3(.64,.34,.21)*rimLight*(.32+.99*detail);
    vec3 flame=mix(vec3(.33,.065,.008),vec3(.86,.21,.024),smoothstep(.12,.82,glow));
    float tail=length(world-clast.xyz)/clast.w;
    flame*=mix(1.,.64,smoothstep(1.4,2.8,tail));
    flame+=vec3(.13,.17,.025)*smoothstep(.72,1.21,glow);
    // Fade with the chord through each parcel so the overlapping shells
    // do not leave a series of hard, circular rims on the trail.
    float alpha=material.r*density*(.46+.87*detail)*smoothstep(.04,.74,edge);
    float launch=1.-smoothstep(119.,132.,time);
    ash=mix(ash,vec3(1.,.39,.047)*(.91+.29*detail),launch);
    pixel=vec4(mix(ash,flame,smoothstep(.04,.59,glow)),alpha);
    if(type>5.5) {
      // The white-hot gas is confined to the first pocket of the wake.
      float radius=length(world-clast.xyz)/clast.w;
      float burn=smoothstep(.08,.96,edge+.23*(detail-.5));
      float core=smoothstep(.36,.91,edge+.12*(detail-.5));
      float cooling=1.-smoothstep(1.55,2.15,radius);
      core*=.66+.34*cooling;
      vec3 tip=mix(vec3(1.,.26,.01),vec3(1.,.67,.083),core);
      tip+=vec3(.15,.16,.21)*smoothstep(.53,1.,core);
      pixel=vec4(tip,burn*material.r);
    }
    return;
  }
  vec3 noise = texture(turbulence,(world-anchor)*1.58+vec3(.18,time*.005,time*.003)).rgb;
  // The clast and the torn frame clip these expanding, depth-tested
  // ellipsoids. Warm crushed glass settles through the darker soot.
  vec3 coarse=texture(turbulence,(world-anchor)*2.9-vec3(.026,.011,-.01)*(time-181.)).rgb;
  float clouds=dot(coarse,vec3(.56,.28,.16));
  vec3 eye=focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
  float path=clamp(abs(dot(normal,normalize(eye-world)))+.26*(clouds-.5)+.18*(noise.b-.5),0.,1.);
  float thickness=smoothstep(.36,1.,path)*mix(.58,1.31,clouds);
  float transmittance=exp(-material.r*thickness);
  vec3 soot=vec3(.031,.016,.011)+noise.r*vec3(.044,.023,.016);
  vec3 fines=vec3(.84,.61,.45)*(.69+.43*coarse.b+.15*noise.g);
  pixel=vec4(mix(soot,fines,material.g),1.-transmittance);
  return;
}
`;

function sphereMesh(divisions) {
  const points = [];
  const ring = (i,j) => {
    const a = i*Math.PI/divisions, b = j*Math.PI/divisions;
    return [Math.sin(a)*Math.cos(b), Math.sin(a)*Math.sin(b), Math.cos(a)];
  };
  for (let i=0; i<divisions; i++) for (let j=0; j<2*divisions; j++) {
    const a=ring(i,j), b=ring(i+1,j), c=ring(i+1,j+1), d=ring(i,j+1);
    points.push(...a,...b,...c,...a,...c,...d);
  }
  return new Float32Array(points);
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Periodic, trilinear noise. The three channels carry independent scales.
function noiseVolume() {
  const random = randomSequence(73);
  const data = new Uint8Array(64**3*3);
  for (let channel=0; channel<3; channel++) {
    const volume = new Float32Array(64**3);
    for (let n=4; n<=64; n*=2) {
      const lattice = Float32Array.from({length:n**3},random);
      const weight = (.57**Math.log2(n/4)) * .46;
      const sample = (x,y,z) => lattice[(x%n)+n*((y%n)+n*(z%n))];
      const step = 64/n;
      const mix = (a,b,t) => a+(b-a)*t;
      for (let z=0; z<64; z++) for (let y=0; y<64; y++) for (let x=0; x<64; x++) {
        const u = Math.floor(x/step), v = Math.floor(y/step), w = Math.floor(z/step);
        const a = x%step/step, b = y%step/step, c = z%step/step;
        const plane = k => mix(mix(sample(u,v,k),sample(u+1,v,k),a),
          mix(sample(u,v+1,k),sample(u+1,v+1,k),a),b);
        volume[x+64*(y+64*z)] += weight*mix(plane(w),plane(w+1),c);
      }
    }
    for (let i=0; i<volume.length; i++) data[3*i+channel] = Math.round(255*volume[i]);
  }
  return data;
}

function clastRadius(f) {
  if (f<127) return .232;
  if (f<147) return .232-.032*(f-127)/20;
  if (f<160) return .2-.01*(f-147)/13;
  if (f<175) return .19-.016*(f-160)/15;
  return .174-.011*Math.min(1,(f-175)/6);
}

function worldTrail(f,s,geometry,volumes) {
  const random=randomSequence(733);
  const charge=.55+.7*s.energy;
  const fade=Math.min(1,(204-f)/23);
  // Each parcel is emitted once, then rises and spreads after release.
  for(let i=0;i<=210;i++) {
    const born=111+i/3;
    if(born>f) break;
    const age=f-born;
    const point=flightPoint(s.anchor,born);
    if(age<1.5) continue;
    const spread=.11+.010*age;
    point[0]+=(s.wind-.5)*.009*age+spread*(random()-.5);
    point[1]-=.006*age+spread*(random()-.5);
    point[2]+=spread*(random()-.5);
    const size=(clastRadius(born)*.94+.0045*age)*(.65+.67*random());
    const heat=Math.max(0,.71-age/10.4)*charge;
    volumes.push([...point,size,1,1.06,1,0,fade*(.43+.27*random()),heat,0,5]);
  }
  if(f<=180) {
    const radius=clastRadius(f);
    const strength=Math.min(1,(f-111)/5);
    // The bright nozzle follows the tangent of the flight. Its short
    // charged region contracts as the surface loses hot material.
    const launch=Math.max(0,1-(f-120)/21);
    const descent=Math.max(0,(f-155)/25);
    const center=flightPoint(s.anchor,f);
    const past=flightPoint(s.anchor,f-1);
    const dx=(past[0]-center[0])/radius;
    const dy=(past[1]-center[1])/radius;
    const dz=(past[2]-center[2])/radius;
    const pitch=.094*Math.sin(Math.PI*Math.min(1,Math.max(0,(f-136)/21)));
    const turn=Math.min(1,Math.max(0,(f-162)/16));
    const thrust=Math.sin(Math.PI*Math.min(1,Math.max(0,(f-120)/29)));
    const stop=Math.max(0,(f-177)/3);
    const axis=[dx*1.31+.5-.19*launch-.21*descent+.082*thrust-.045*turn-.075*stop,
      dy*1.21+.04+.15*launch+.05*descent+pitch+.23*turn-.075*thrust-.03*stop,dz*1.26];
    const at=k=>center.map((v,i)=>v+axis[i]*radius*k);
    const hot=at(1);
    const haze=at(1.27);
    volumes.push([...haze,radius*.98,1,1.04,1,0,.68*strength,charge,0,5]);
    const spread=.534+.355*launch**2.4+.038*Math.sin(Math.PI*descent)-.047*turn;
    const bell=(center,width)=>Math.exp(-(((f-center)/width)**2));
    const shell=1-.05*bell(126,3)+.073*bell(134,4)-.066*bell(147,7)
      +.05*bell(156,2)-.026*bell(160,2)+.065*bell(165,2)+.053*bell(168,2)
      -.15*bell(172,1.4)-.16*bell(175,1.5)-.014*bell(179,2)+.105*bell(180,.84);
    const angle=Math.atan2(axis[1],axis[0]);
    volumes.push([...hot,radius*spread*shell,.76,1.37,1,angle,strength*charge,0,0,6]);
  }
  const sparks=randomSequence(903);
  for(let i=0;i<370;i++) {
    const born=111+i*.19;
    const age=f-born;
    const life=4+14*sparks();
    const spread=.24+.038*age;
    const speed=[sparks()-.5,sparks()-.5,sparks()-.5];
    const size=.003+.008*sparks();
    if(age<0||age>life) continue;
    const point=flightPoint(s.anchor,born);
    for(let k=0;k<3;k++) point[k]+=speed[k]*spread;
    point[1]+=.0013*age*age;
    const heat=(1-age/life)*charge;
    geometry.push([...point,size,1.75,.82,1.3,age*.17,heat,.56*heat,.11*heat,1]);
  }
}

function fillInstances(f, s) {
  const geometry = [], volumes = [];
  const charge = .55 + .7*s.energy;
  const random = randomSequence(351);
  const ball=flightPoint(s.anchor,f);
  const point=impactPoint.map((v,i)=>s.anchor[i]+v);
  const roll=1-Math.exp(-Math.max(f-224,0)*.071);
  const turn=Math.min(f-111,113)*.072+roll*.66;
  geometry.push([...ball,clastRadius(f),1,1,1,turn,0,0,0,0]);
  if(f<204) worldTrail(f,s,geometry,volumes);
  // Fragments leave the impact face with independent velocities.
  for (let i=0; i<62; i++) {
    const age = f-181;
    const angle = random()*Math.PI*2;
    const speed = .006+random()*.032;
    const life = 5+random()*21;
    const size = .002+random()*.005;
    const dz = (random()-.8)*.056;
    const angleOffset = random()*6;
    if (age<0 || age>life) continue;
    const u = point[0]+Math.cos(angle)*(.163+speed*age)+(s.wind-.5)*age*.002;
    const v = point[1]+Math.sin(angle)*(.163+speed*age)+.0015*age*age;
    const z = point[2]+dz*age;
    const ember = i%4===0;
    const color = ember ? [charge,.29*charge,.047] : [.19,.095,.061];
    geometry.push([u,v,z,size,1,.58,1.5,angleOffset+age*.23,...color,1]);
  }
  if (f>=181) {
    const age=f-181;
    const smooth=(lo,hi)=>{
      const t=Math.min(1,Math.max(0,(age-lo)/(hi-lo)));
      return t*t*(3-2*t);
    };
    // Pull dark material out of the recess into the rising, dispersing
    // column. Glass dust slides down the post and peels towards the lens.
    const drift=(s.wind-.5)*age*2.7;
    const cloud=(u,v,rx,ry,z,density,glass=0)=>{
      if(density>.003)volumes.push([point[0]+(u+drift-196.9)*.0021,
        point[1]+(v-489.5)*.0021,point[2]+z-2.44,.0021,rx,ry,Math.min(rx,ry)*.39,0,density,glass,0,4]);
    };
    const soot=smooth(-2,5)*(1-smooth(17,34));
    const powder=smooth(-3,3)*(1-smooth(11,34));
    const latch=414+50*Math.exp(-.165*age);
    cloud(204+2.22*age,latch-4,53+age*2.1,90+age*1.43,2.392,2.55*soot);
    cloud(248+2.65*age,latch-32-age*1.8,54+age*2.28,85+age*1.64,2.448,1.04*soot);
    cloud(235+age*4.7,latch+94+age*3.2,83+age*2.9,99+age*2.2,2.396,.56*powder,.94);
    cloud(190+age*2.15,latch+94+age*3.8,54+age*1.3,78+age,2.414,.31*powder,.87);
    cloud(185+age*4.7,latch-57-age*2.4,78+age*1.7,64+age*1.1,2.399,.29*powder,.67);
    cloud(191,latch,66,119,2.375,.12*(1-smooth(0,6)),.95);
  }
  const camera=[
    s.focus[0]+Math.sin(s.yaw)*Math.cos(s.pitch)*s.distance,
    s.focus[1]-Math.sin(s.pitch)*s.distance,
    s.focus[2]-Math.cos(s.yaw)*Math.cos(s.pitch)*s.distance
  ];
  const depthOf=p=>Math.hypot(p[0]-camera[0],p[1]-camera[1],p[2]-camera[2]);
  volumes.sort((a,b)=>(a[11]===6)-(b[11]===6)||depthOf(b)-depthOf(a));
  return {geometry,volumes};
}

export async function createMeteor(api) {
  const { gl, program, bind } = api;
  const shader = program(vertex,fragment);
  let clock,direction,sampler,clast
  api.afterLinks(()=>{
    clock = gl.getUniformLocation(shader,'time');
    clast = gl.getUniformLocation(shader,'clast');
    direction = gl.getUniformLocation(shader,'direction');
    sampler = gl.getUniformLocation(shader,'turbulence');
  })
  const mesh = sphereMesh(23);
  const puff = sphereMesh(8);
  const vertices = new Float32Array(mesh.length+puff.length);
  vertices.set(mesh);
  vertices.set(puff,mesh.length);
  const originalVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const originalBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const vao = gl.createVertexArray();
  const instances = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  for (let i=1; i<=3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(originalVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER,originalBuffer);

  const previousTexture = gl.getParameter(gl.TEXTURE_BINDING_3D);
  const field = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D,field);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB8,64,64,64,0,gl.RGB,gl.UNSIGNED_BYTE,noiseVolume());
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_3D,previousTexture);

  function drawBatch(rows, detailed=false) {
    if (!rows.length) return;
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rows.flat()),gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES,detailed ? 0 : mesh.length/3,
      (detailed ? mesh : puff).length/3,rows.length);
  }

  return function draw(s) {
    const f = Math.round(s.tapAge<4.3 ? 111+s.tapAge*24 : s.frame);
    if (f<111) return;
    const {geometry,volumes} = fillInstances(f,s);
    const before = gl.getParameter(gl.CURRENT_PROGRAM);
    const buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const array = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    // runtime.begin establishes the shared depth, cull and blend defaults.
    bind(shader,s);
    gl.uniform1f(clock,f);
    gl.uniform4fv(clast,geometry[0].slice(0,4));
    const a=flightPoint(s.anchor,Math.min(f,180)), b=flightPoint(s.anchor,Math.min(f+1,181));
    const dx=a[0]-b[0], dy=a[1]-b[1];
    gl.uniform2f(direction,dx/Math.hypot(dx,dy),dy/Math.hypot(dx,dy));
    gl.activeTexture(gl.TEXTURE3);
    const texture = gl.getParameter(gl.TEXTURE_BINDING_3D);
    gl.bindTexture(gl.TEXTURE_3D,field);
    gl.uniform1i(sampler,3);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.enable(gl.CULL_FACE);
    drawBatch([geometry[0]],true);
    drawBatch(geometry.slice(1));
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    drawBatch(volumes);
    gl.blendFunc(gl.ONE,gl.ZERO);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bindTexture(gl.TEXTURE_3D,texture);
    gl.activeTexture(unit);
    gl.useProgram(before);
  };
}
