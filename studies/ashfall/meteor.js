import { flight, wake, plume, smokePath, impactFrame } from './flight.js?v=1';

const vertex = `
layout(location=0) in vec3 sphere;
layout(location=1) in vec4 location;
layout(location=2) in vec4 shape;
layout(location=3) in vec4 tint;
uniform sampler3D turbulence;
uniform float time;
uniform vec2 direction;
out vec3 local, world, surface;
flat out vec4 material, params;

mat3 turn(vec3 axis, float angle) {
  float c = cos(angle), s = sin(angle);
  return mat3(c) + (1.-c)*outerProduct(axis,axis) +
    s*mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.);
}
void main() {
  params = shape;
  material = tint;
  local = sphere;
  float type = tint.w;
  vec3 p = sphere;
  surface = turn(normalize(vec3(.5,1.,-.7)),shape.w)*sphere;
  if(type < 1.5) {
    vec3 detail = textureLod(turbulence, surface*.7, 0.).rgb;
    p *= .99 + .08*(detail.r-.5) + .04*(detail.g-.5);
    p *= shape.xyz;
    if(type < .5) {
      float stretch = smoothstep(169.,180.,time)*(1.-smoothstep(180.,181.,time));
      p.xy += direction*dot(p.xy,direction)*.17*stretch;
    }
    if(type > .5) p = turn(vec3(0.,0.,1.),shape.w)*p;
  } else {
    p *= shape.xyz;
    if(type>2.5 && type<3.5) p.xy = mat2(direction,vec2(-direction.y,direction.x))*p.xy;
  }
  world = location.xyz + location.w*p;
  gl_Position = project(world);
}
`;

const fragment = `
uniform sampler3D turbulence;
uniform float time;
uniform vec2 direction;
uniform vec4 rock;
uniform sampler2D clast;
in vec3 local, world, surface;
flat in vec4 material, params;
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
      float cool = smoothstep(120.,169.,time);
      c = mix(vec3(.18,.032,.022),vec3(.067,.051,.045),cool);
      c *= .62 + .6*grain.b + .34*(detail.r-.5);
      c += vec3(.086,.045,.027)*light*(.4+grain.g);
      c += vec3(.97,.042,.019)*hot*(.35+energy);
      c += vec3(.16,.20,.083)*hot*hot;
      c += vec3(.22,.017,.005)*line*.04;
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
      // Surface radiance is registered to the source-facing hemisphere.
      vec2 tile = vec2(mod(time-111.,10.),floor((time-111.)/10.));
      vec2 basis = (world.xy/world.z-rock.xy/rock.z)*rock.z/rock.w;
      vec2 uv = clamp(.5+.5*basis,vec2(.01),vec2(.99));
      vec3 sampleColor = texture(clast,(tile+uv)/vec2(10.,11.)).rgb;
      float confidence = 1.-smoothstep(.944,1.02,length(basis));
      confidence *= 1.-smoothstep(.02,.52,length(vec2(yaw,pitch)));
      confidence *= 1.-smoothstep(-.27,.13,normal.z);
      confidence *= 1.-smoothstep(208.,212.,time);
      if(time>=181. && time<192.) confidence *= smoothstep(-.73,-.55,basis.x);
      c = mix(c,sampleColor,confidence);
      if(layer==2) c = max(c-vec3(.06),vec3(0.));
    } else c *= .48+.7*light;
    float opacity = 1.;
    if (type < .5) {
      float rim = max(0.,dot(normal,normalize(-world)));
      float impact = smoothstep(180.,181.,time)*(1.-smoothstep(191.,201.,time));
      float dust = texture(turbulence,surface*2.4).g;
      float fracture = smoothstep(.14,.73,dust+.21*normal.y);
      float overlap = (1.-smoothstep(-.93,-.26,normal.x))*impact;
      c += vec3(.09,.06,.05)*fracture*overlap;
      if(time>=181. && time<193.) c=mix(c,vec3(.095,.066,.052),.67*overlap);
      float smear = smoothstep(167.,180.,time)*(1.-smoothstep(180.,181.,time));
      float blur = .16+.36*smear*abs(dot(normal.xy,direction));
      opacity = smoothstep(.01,blur,rim)*(1.-overlap*(.28+.29*fracture));
    }
    if(time>212. && type<.5)opacity*=smoothstep(0.,.34,inspection());
    pixel = vec4(c,opacity);
    return;
  }
  float facing = max(0.,dot(normal,normalize(-world)));
  vec3 noise = texture(turbulence,world*1.58+vec3(.18,time*.005,time*.003)).rgb;
  vec2 offset = (world.xy/world.z-rock.xy/rock.z)*rock.z/rock.w;
  float along = dot(offset,direction);
  float across = dot(offset,vec2(-direction.y,direction.x));
  float edge = smoothstep(.04,.95,facing);
  if (type>3.5) {
    // The clast and the torn frame clip these expanding, depth-tested
    // ellipsoids. Warm crushed glass settles through the darker soot.
    vec3 coarse=texture(turbulence,world*2.9-vec3(.026,.011,-.01)*(time-181.)).rgb;
    float clouds=dot(coarse,vec3(.56,.28,.16));
    float path=clamp(abs(normal.z)+.26*(clouds-.5)+.18*(noise.b-.5),0.,1.);
    float thickness=smoothstep(.36,1.,path)*mix(.58,1.31,clouds);
    float fromRock=length(offset*vec2(1.+.24*(1.-smoothstep(181.,189.,time)),1.));
    thickness*=mix(smoothstep(.92,1.13,fromRock),1.,smoothstep(.04,.42,length(vec2(yaw,pitch))));
    float transmittance=exp(-material.r*thickness);
    vec3 soot=vec3(.031,.016,.011)+noise.r*vec3(.044,.023,.016);
    vec3 fines=vec3(.84,.61,.45)*(.69+.43*coarse.b+.15*noise.g);
    pixel=vec4(mix(soot,fines,material.g),1.-transmittance);
    return;
  }
  if(type < 2.5) {
    vec3 detail = texture(turbulence,world*3.2+vec3(.07,time*.009,time*.006)).rgb;
    float billow = noise.r*.48+noise.g*.22+detail.g*.3;
    float density = smoothstep(.18,.95,edge+2.15*(billow-.5));
    float rim = smoothstep(.33,.59,billow)*(.26+.85*noise.b);
    float fire = material.g;
    vec3 ash = vec3(.055,.036,.029)+vec3(.056,.031,.019)*noise.g;
    ash += vec3(.52,.292,.187)*rim*(.52+light)*(.2+1.3*(1.-facing));
    ash += vec3(.77,.2,.042)*fire*(.45+.84*noise.r);
    pixel = vec4(ash, density*material.r*edge*smoothstep(.1,.94,facing));
  } else {
    vec3 gust = texture(turbulence,vec3(along*.35-time*.04,across*.66,time*.011)).rgb;
    vec3 grain = texture(turbulence,vec3(along*.51-time*.06,across*1.65,time*.024)).rgb;
    float front = max(0.,length(offset)-1.);
    float gustiness = .66*gust.r+.34*grain.g;
    float core = exp(-front*2.8);
    float brightness = (1.-smoothstep(.8,3.3,along))*(.58+.67*gustiness);
    float jet = 1.-smoothstep(.45,.94,abs(across)+.16*(gust.b-.5));
    float power = mix(.8,1.,1.-smoothstep(170.,181.,time));
    vec3 flame = mix(vec3(.82,.197,.036),vec3(1.,.75,.25),core);
    flame += vec3(.11,.18,.34)*core*core;
    flame *= material.r*power*(.78+.44*grain.r);
    float density = smoothstep(.08,.83,facing)*brightness*jet;
    density *= smoothstep(.89,1.04,length(offset));
    pixel = vec4(flame,density*params.w);
  }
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

function pathAt(f) {
  const end = smokePath.findIndex(row => row[0]>=f);
  if (end<=0) return smokePath[end===0 ? 0 : smokePath.length-1];
  const a=smokePath[end-1], b=smokePath[end];
  const t=(f-a[0])/(b[0]-a[0]);
  return a.map((v,i)=>v+(b[i]-v)*t);
}

function fillInstances(f, s) {
  const geometry = [], volumes = [];
  const [,x,y,r] = flight[Math.min(f,212)-111];
  const [,reach,,,width] = wake[Math.min(f,impactFrame)-111];
  const [,tipX,tipY] = plume[Math.min(f,impactFrame)-111];
  const phase = Math.min(1,(f-111)/70);
  const freeView=Math.min(1,Math.hypot(Math.sin(s.yaw/2)*2,s.pitch)*2.8);
  const approach = Math.min(1,Math.max(0,(f-176)/5));
  const depth = 7.5 - 4.9*phase**1.7 - .16*approach - Math.max(0,f-181)*.013;
  const charge = .55 + .7*s.energy;
  const random = randomSequence(351);
  const lift = (u,v,z,radius) => [(u-640)*z/1152,(v-352)*z/1152,z,radius*z/1152];
  if (f<=212 || s.inspect>0.) {
    const compress = f>=181 && f<=188 ? .78 + .027*(f-181) : 1;
    const stretch = f>=176 && f<181 ? 1.04 : 1;
    geometry.push([...lift(x,y,depth,r),compress,stretch,1,(f-111)*.072,0,0,0,0]);
  }
  if (f<204) {
    const fade = Math.max(0,1-(f-181)/23);
    const path = pathAt(f);
    const points = [];
    if (f<=181) points.push([tipX,tipY]);
    for (let i=1; i<path.length; i+=2) points.push([path[i],path[i+1]]);
    const lengths = points.slice(1).map(([u,v],i)=>Math.hypot(u-points[i][0],v-points[i][1]));
    const total = lengths.reduce((sum,v)=>sum+v,0);
    let traveled = 0;
    for (let j=0; j<lengths.length; j++) {
      const [u,v] = points[j], [endX,endY] = points[j+1];
      const steps = Math.ceil(lengths[j]/(width*.54));
      for (let k=0; k<steps; k++) {
        const t = k/steps;
        const fraction = (traveled+lengths[j]*t)/Math.max(total,1);
        const drift = (s.wind-.5)*fraction*120;
        const z = depth+(7.5-depth)*fraction + .18*(1-fraction);
        const radius = width*(.89+.52*random())*(1-.2*fraction);
        const jitter = radius*(random()-.5)*.68;
        const px=u+(endX-u)*t+drift+jitter;
        const py=v+(endY-v)*t+jitter;
        const center = lift(px,py,z,radius);
        const incandescence = Math.max(0,1-Math.abs(f-130)/42)*Math.max(0,(fraction-.58)*3.1);
        const fire = Math.max(0,1-Math.max(0,f-119)/15)*(1-fraction) + Math.max(0,1-fraction*5)*.16*fade+incandescence;
        const seat = 1-Math.max(0,1-Math.abs(f-129)/46)*Math.max(0,(fraction-.49)*1.95);
        volumes.push([...center,1,1,1,random()+f*s.flow*.007,
          ((f<140?.035:.13)+.35*freeView+.05*random())*fade*seat*Math.min(1,(traveled+lengths[j]*t)/width+.32),fire*charge,0,2]);
      }
      traveled += lengths[j];
    }
    if (f<=181) {
      const dx = tipX-x, dy = tipY-y;
      const hot = f===181 ? .65 : 1;
      const streaks = randomSequence(903);
      for (let i=0; i<(f<118?0:29); i++) {
        const u = .85 + streaks()*1.67;
        const offset = (streaks()-.5)*r*1.44;
        const age = u + (f%3)*.12;
        const z = depth+.01*age;
        const px = x+dx*age-dy*offset/reach;
        const py = y+dy*age+dx*offset/reach;
        const size = .31+streaks()*.56;
        const radius = size*(1+streaks()*2.6);
        const heat = .83+streaks()*.25;
        geometry.push([...lift(px,py,z,size),1.6+radius,1,.76,Math.atan2(dy,dx),heat,.71*heat,.26*heat,1]);
      }
      const dxUnit = dx/Math.max(1,reach), dyUnit = dy/Math.max(1,reach);
      const center = lift(x+dxUnit*r*1.45,y+dyUnit*r*1.45,depth+.025,r);
      volumes.push([...center,1.88,1.06,.57,hot*(.68+.42*freeView),charge,0,0,3]);
      volumes.push([...center,1.68,.87,.44,hot*(.44+.35*freeView),charge,0,0,3]);
    }
  }
  // Breakout spray and material chips follow deterministic ballistic arcs.
  for (let i=0; i<92; i++) {
    const start = i<30 ? 111+i*2 : impactFrame;
    const age = f-start;
    const angle = random()*Math.PI*2;
    const speed = 3+random()*14;
    const life = 5+random()*21;
    const size = .7+random()*2.4;
    const dz = (random()-.5)*.07;
    const angleOffset = random()*6;
    if (age<0 || age>life) continue;
    const from = flight[start-111];
    const z = (start===impactFrame ? 2.54 : 7.5-4.9*((start-111)/70)**1.7)+dz*age;
    const u = from[1]+Math.cos(angle)*(from[3]+speed*age)+(s.wind-.5)*age;
    const v = from[2]+Math.sin(angle)*(from[3]+speed*age)+.69*age*age;
    const ember = i<30 || i%4===0;
    const color = ember ? [charge,.29*charge,.047] : [.19,.095,.061];
    geometry.push([...lift(u,v,z,size),1,.58,1.5,angleOffset+age*.23,...color,1]);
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
      if(density>.003)volumes.push([...lift(u+drift,v,z,1),rx,ry,Math.min(rx,ry)*.39,0,density,glass,0,4]);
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
  // The moving lens follows the clast until it leaves the bottom edge.
  // Continue the trajectory to a fixed landing on the inspection floor.
  const shift = s.impactShift;
  if (s.inspect>0.) {
    const translate=(point,amount)=>{
      for(let k=0;k<3;k++)point[k]+=amount*shift[k];
    };
    for (const p of volumes) translate(p,Math.max(0,Math.min(1,(5.8-p[2])/3.1)));
    for (const p of geometry.slice(1)) translate(p,1);
    const ball=geometry[0];
    const age=f-181;
    if (age<0) translate(ball,1);
    else {
      const bounce=Math.min(1,age/43);
      const time=Math.min(1,age/49);
      const roll=1-Math.exp(-Math.max(age-43,0)*.071);
      const rest=.052*roll;
      const contactY=-1.385-.17*bounce+1.415*bounce*bounce;
      const hop=.071*Math.sin(Math.min(1,Math.max(0,(age-43)/8))*Math.PI);
      const local=[-1.151+.58*time+rest,contactY-hop,-.98-.38*time-.068*roll];
      for (let k=0;k<3;k++) ball[k]+=s.inspect*(s.anchor[k]+local[k]-ball[k]);
      ball[3]+=(.151-ball[3])*s.inspect;
      ball[7]=Math.min(f-111,113)*.072+roll*.66;
    }
  }
  volumes.sort((a,b)=>b[2]-a[2]);
  return {geometry,volumes};
}

export async function createMeteor(api) {
  const { gl, program, bind } = api;
  const shader = program(vertex,fragment);
  const clock = gl.getUniformLocation(shader,'time');
  const clast = await api.texture('clast.webp?v=1');
  const crust = gl.getUniformLocation(shader,'clast');
  const direction = gl.getUniformLocation(shader,'direction');
  const rock = gl.getUniformLocation(shader,'rock');
  const sampler = gl.getUniformLocation(shader,'turbulence');
  const mesh = sphereMesh(16);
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
    if (f<111 || (f>214 && s.inspect===0)) return;
    const arrival=Math.min(1,Math.max(0,(f-158)/23));
    const blend=s.inspect*arrival*arrival*(3-2*arrival);
    const hit=[(196.9-640)*2.44/1152,(489.5-352)*2.44/1152,2.44];
    const seat=[-1.151,-1.385,-.98];
    s.impactShift=hit.map((v,i)=>(s.anchor[i]+seat[i]-v)*blend);
    const solid=f<=212||s.inspect>0;
    const {geometry,volumes} = fillInstances(f,s);
    const before = gl.getParameter(gl.CURRENT_PROGRAM);
    const buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const array = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    // runtime.begin establishes the shared depth, cull and blend defaults.
    bind(shader,s);
    gl.uniform1f(clock,f);
    const [,x,y] = flight[Math.min(f,212)-111];
    const [,u,v] = plume[Math.min(impactFrame,f)-111];
    const length = Math.hypot(u-x,v-y);
    gl.uniform2f(direction,(u-x)/length,(v-y)/length);
    gl.uniform4fv(rock,solid?geometry[0].slice(0,4):[0,0,2,.1]);
    gl.activeTexture(gl.TEXTURE0);
    const originalSurface = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D,clast);
    gl.uniform1i(crust,0);
    gl.activeTexture(gl.TEXTURE3);
    const texture = gl.getParameter(gl.TEXTURE_BINDING_3D);
    gl.bindTexture(gl.TEXTURE_3D,field);
    gl.uniform1i(sampler,3);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(solid)drawBatch([geometry[0]],true);
    gl.disable(gl.BLEND);
    drawBatch(solid?geometry.slice(1):geometry);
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
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,originalSurface);
    gl.activeTexture(unit);
    gl.useProgram(before);
  };
}
