import { flightPoint } from './flight-world.js?v=4';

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
      // Broad, overlapping lobes terminate in angular, fractured ridges.
      float lobe=max(dot(sphere,vec3(.84,.46,.32)),dot(sphere,vec3(-.71,.62,-.34)));
      lobe=max(lobe,dot(sphere,vec3(.16,-.9,.39)));
      float ridge=abs(dot(sphere,vec3(.32,.76,-.55))+.16);
      vec3 chips=textureLod(turbulence,sphere*1.47,0.).rgb;
      p *= .81+.41*max(.12,lobe)+.22*(chips.r-.5)-.12*exp(-ridge*12.);
      p += .065*(chips-.5);
      p = rotation*p;
      float stretch = smoothstep(169.,180.,time)*(1.-smoothstep(180.,181.,time));
      p.xy += direction*dot(p.xy,direction)*.17*stretch;
    }
    if(type > .5) p = turn(vec3(0.,0.,1.),shape.w)*p;
  } else {
    p *= shape.xyz;

  }
  world = location.xyz + location.w*p;
  gl_Position = project(world);
}
`;

const fragment = `
uniform sampler3D turbulence;
uniform float time;
uniform vec2 direction;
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
    normal=normalize(mix(normal,facet,.82));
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
      float width = .019 + .023*grain.r + .27*fwidth(fissure);
      float line = exp(-fissure/max(width,.025));
      float heat = smoothstep(.44,.65,grain.g+.40*(detail.r-.5)+.24*warp.b);
      heat *= smoothstep(.23,.57,detail.b + .13*grain.r);
      float hot = max(line*heat, .94*pow(max(detail.g,0.),7.)*heat);
      vec3 molten=texture(turbulence,surface*1.5+vec3(.012,-.018,.007)*time).rgb;
      float channel=smoothstep(.28,.65,molten.r+.22*detail.g);
      float pulse=smoothstep(.32,.72,molten.g+.21*grain.r);
      float liquid=pow(line,.62)*channel*(.38+.62*pulse);
      float cool = smoothstep(120.,169.,time);
      c = mix(vec3(.18,.032,.022),vec3(.067,.051,.045),cool);
      c *= .62 + .6*grain.b + .34*(detail.r-.5);
      c += vec3(.086,.045,.027)*light*(.4+grain.g);
      c += vec3(.97,.042,.019)*hot*(.35+energy);
      c += vec3(.16,.20,.083)*hot*hot;
      c += vec3(.22,.017,.005)*line*.04;
      c += vec3(1.,.21,.026)*liquid*(1.-.72*cool)*(.6+energy);
      c += vec3(.24,.49,.19)*liquid*liquid*(1.-cool*.78);
      vec3 eye=normalize(focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch))-world);
      float gloss=pow(max(0.,dot(reflect(-sun,normal),eye)),24.);
      c += vec3(.46,.4,.34)*gloss*(.28+.64*grain.r);
      c += vec3(.1,.084,.072)*pow(1.-max(0.,dot(eye,normal)),4.);
      float crest = smoothstep(.55,.99,dot(direction,normal.xy));
      float burst = (1.-smoothstep(180.,184.,time))*smoothstep(111.,118.,time);
      c += vec3(.61,.107,.009)*crest*burst*(.55+.58*grain.b);
      c += vec3(.28,.028,.011)*burst*pow(max(0.,dot(direction,normal.xy)),2.)*grain.r;
      c += vec3(.13,.018,.005)*max(0.,1.-cool)*light;
      float speed = smoothstep(154.,179.,time)*(1.-smoothstep(180.,182.,time));
      vec3 streak = texture(turbulence,surface*.85 + vec3(direction*2.,0.)*dot(normal.xy,direction)).rgb;
      float jitter = texture(turbulence,surface*3.04).b;
      c += vec3(.046,.035,.032)*smoothstep(.35,.74,streak.r)*(.42+.6*light);
      c += vec3(.13,.035,.025)*smoothstep(.28,.7,grain.b)*(.5+light)*speed;
      c += vec3(.14,.19,.11)*pow(max(0.,jitter),4.)*mix(.48,1.,speed);
      c *= .85+.28*jitter;
      float flare = smoothstep(171.,180.,time)*(1.-smoothstep(180.,181.,time));
      float smear = pow(max(0.,dot(normal.xy,direction)),3.)*flare;
      c += vec3(.28,.053,.01)*smear*(.4+grain.r);
      c += vec3(.17,.043,.013)*flare*pow(streak.g,3.);
      if(layer==2) c = max(c-vec3(.06),vec3(0.));
    } else c *= .48+.7*light;
    float opacity = 1.;
    if (type < .5) {
      float impact = smoothstep(180.,181.,time)*(1.-smoothstep(191.,201.,time));
      float dust = texture(turbulence,surface*2.4).g;
      float fracture = smoothstep(.14,.73,dust+.21*normal.y);
      float overlap = smoothstep(.12,.92,normal.z)*impact;
      c += vec3(.09,.06,.05)*fracture*overlap;
      if(time>=181. && time<193.) c=mix(c,vec3(.095,.066,.052),.67*overlap);
      opacity = 1.-overlap*(.28+.29*fracture);
    }
    pixel = vec4(c,opacity);
    return;
  }
  if(type>4.5) {
    // Turbulence follows the ejected parcels in stage space.
    vec3 coord=(world-anchor)*2.4+vec3(.06*wind,.015*time*flow,0.);
    vec3 coarse=texture(turbulence,coord*.63).rgb;
    vec3 fine=texture(turbulence,coord*2.6).rgb;
    float detail=.65*coarse.r+.35*fine.g;
    vec3 eye=focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
    float edge=smoothstep(.09,.94,abs(dot(normal,normalize(eye-world))));
    float density=smoothstep(.15,.84,edge+2.5*(detail-.5));
    if(material.g>.1) density*=smoothstep(.18,.65,detail+.15*edge);
    float glow=material.g*(.29+.57*coarse.b+.53*fine.r+.25*detail);
    glow *= .73+.27*edge;
    vec3 ash=vec3(.049,.039,.032)+vec3(.32,.18,.10)*smoothstep(.36,.68,detail);
    vec3 flame=mix(vec3(.98,.13,.012),vec3(1.,.69,.23),smoothstep(.43,1.17,glow));
    flame+=vec3(.11,.28,.38)*smoothstep(.98,1.45,glow);
    pixel=vec4(mix(ash,flame,smoothstep(.04,.49,glow)),density*edge*material.r*(.45+.55*detail));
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
    const spread=.105+.006*age;
    point[0]+=(s.wind-.5)*.009*age+spread*(random()-.5);
    point[1]-=.006*age+spread*(random()-.5);
    point[2]+=spread*(random()-.5);
    const size=(.17+.0031*age)*(.69+.64*random());
    const heat=Math.max(0,1-age/11)*charge;
    volumes.push([...point,size,1,1.14,1,0,fade*(.39+.22*random()),heat,0,5]);
    if(age<9) {
      point[0]+=.035*Math.sin(i*2.41);
      point[1]+=.026*Math.cos(i*1.66);
      volumes.push([...point,.126,1,1.1,1,0,.48*fade,heat+.2,0,5]);
    }
  }
  const sparks=randomSequence(903);
  for(let i=0;i<370;i++) {
    const born=111+i*.19;
    const age=f-born;
    const life=4+14*sparks();
    const spread=.18+.035*age;
    const speed=[sparks()-.5,sparks()-.5,sparks()-.5];
    const size=.005+.011*sparks();
    if(age<0||age>life) continue;
    const point=flightPoint(s.anchor,born);
    for(let k=0;k<3;k++) point[k]+=speed[k]*spread;
    point[1]+=.0013*age*age;
    const heat=(1-age/life)*charge;
    geometry.push([...point,size,1.75,.82,1.3,age*.17,heat,.62*heat,.16*heat,1]);
  }
}

function fillInstances(f, s) {
  const geometry = [], volumes = [];
  const charge = .55 + .7*s.energy;
  const random = randomSequence(351);
  const point=flightPoint(s.anchor,f);
  const compress = f>=181 && f<=188 ? .78 + .027*(f-181) : 1;
  const stretch = f>=176 && f<181 ? 1.04 : 1;
  geometry.push([...point,.151,compress,stretch,1,(f-111)*.072,0,0,0,0]);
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
    const u = point[0]+Math.cos(angle)*(.151+speed*age)+(s.wind-.5)*age*.002;
    const v = point[1]+Math.sin(angle)*(.151+speed*age)+.0015*age*age;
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
  const ball=geometry[0];
  const age=f-181;
  if (age>=0) {
    const bounce=Math.min(1,age/43);
    const time=Math.min(1,age/49);
    const roll=1-Math.exp(-Math.max(age-43,0)*.071);
    const rest=.052*roll;
    const contactY=-1.385-.17*bounce+1.415*bounce*bounce;
    const hop=.071*Math.sin(Math.min(1,Math.max(0,(age-43)/8))*Math.PI);
    const local=[-1.151+.58*time+rest,contactY-hop,-.98-.38*time-.068*roll];
    for (let k=0;k<3;k++) ball[k]=s.anchor[k]+local[k];
    ball[7]=Math.min(f-111,113)*.072+roll*.66;
  }
  const camera=[
    s.focus[0]+Math.sin(s.yaw)*Math.cos(s.pitch)*s.distance,
    s.focus[1]-Math.sin(s.pitch)*s.distance,
    s.focus[2]-Math.cos(s.yaw)*Math.cos(s.pitch)*s.distance
  ];
  const depthOf=p=>Math.hypot(p[0]-camera[0],p[1]-camera[1],p[2]-camera[2]);
  volumes.sort((a,b)=>depthOf(b)-depthOf(a));
  return {geometry,volumes};
}

export async function createMeteor(api) {
  const { gl, program, bind } = api;
  const shader = program(vertex,fragment);
  let clock,direction,sampler
  api.afterLinks(()=>{
    clock = gl.getUniformLocation(shader,'time');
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
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    drawBatch([geometry[0]],true);
    gl.disable(gl.BLEND);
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
