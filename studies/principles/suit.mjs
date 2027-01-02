// The two hands engage different supports. The near seal is fixed and the
// far pane travels six millimetres before the far fingers start to lift.
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x-a)/(b-a)))
  return t*t*(3-2*t)
}
const sub = (a, b) => a.map((value,i) => value-b[i])
const unit = vector => {
  const length = Math.hypot(...vector)
  return vector.map(value => value / (length || 1))
}
const dot = (a,b) => a.reduce((sum,x,i) => sum + x*b[i],0)
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
const weave = [98, 182, 62]
export const grainPhase = p => dot(weave,p)

function support(frame, side, point, key) {
  const at = name => point(frame, side+name)
  const elbow = at('fore'), wrist = at('hand')
  const proximal = unit(sub(at('upper'), elbow)), distal = unit(sub(wrist, elbow))
  const inside = unit(proximal.map((v,i) => v + distal[i]))
  const compression = smooth(25,90,Math.acos(-Math.max(-1,Math.min(1,dot(proximal,distal))))*180/Math.PI)
  const pads = ['index3','middle3','ring3','little3'].map(at)
  const center = pads[0].map((_,i) => pads.reduce((sum,p) => sum+p[i],0)/pads.length)
  const plane = unit(cross(sub(pads[3],pads[0]),sub(center,wrist)))
  const incident = .56 + .44 * Math.abs(dot(plane,key))
  const near = side==='L'
  const off = near ? 16 : 11
  const load = 1 - smooth(off, off+6, frame)
  const travel = near ? 0 : 6 * (1 - smooth(1,10,frame))
  const seat = 1 - travel/6
  return {
    elbow, inside, center, load, travel, compression,
    bounce: load * (.17 + .08*seat) * incident,
    polish: .15 * load, crease: .21 * compression, weave: .16 * compression
  }
}

export function suitFinish(frame, point, angle) {
  const c=Math.cos(angle), s=Math.sin(angle)
  const key=unit([-.76*c+.81*s,-.84,-.76*s-.81*c])
  return ['L','R'].map(side => support(frame,side,point,key))
}

// Extend only the inspector's studio material. The performer also serves the
// film, whose exposure, shadow map and reference timing have separate controls.
export function suitMaterial(fragment) {
  if (!fragment.includes('uniform float studio,lightAngle;')) return fragment
  const finish = 'delta.xy*=mix(.72,.016,visor);'
  const returnLight = 'lit+=studio*vec3(.38,.427,.52)*welt*.23*ao*(1.-.82*textile);'
  if (!fragment.includes(finish) || !fragment.includes(returnLight)) {
    throw new Error('Suit finish requires the studio surface and key-light stages')
  }
  return `
    uniform vec3 padCenter[2], creaseCenter[2], creaseAxis[2];
    uniform vec4 suitResponse[2];
  ` + fragment.replace(finish,`
    float foldMask=0.;
    float polish=0.;
    float grain=dot(rest,vec3(${weave.map(n=>n+'.').join(',')}));
    float stitch=sin(grain)*max(0.,1.-fwidth(grain)*.4);
    vec3 returnColor=vec3(0.);
    for(int j=0;j<2;j++){
      vec3 contactPoint=padCenter[j]-world;
      float glove=1.-smoothstep(.028,.116,length(contactPoint));
      vec3 radial=world-creaseCenter[j];
      float fold=(1.-smoothstep(.05,.135,length(radial)))*smoothstep(-.035,.045,dot(radial,creaseAxis[j]));
      vec4 response=suitResponse[j];
      foldMask+=fold*(response.z-response.w*stitch);
      polish+=glove*response.y;
      float facingPad=max(0.,dot(n,contactPoint/max(length(contactPoint),.00001)));
      vec3 tint=j==0?vec3(1.,.49,.22):vec3(.3,.64,.89);
      returnColor+=tint*glove*response.x*(.25+.75*facingPad);
    }
    rough=max(.22,rough-polish*textile);
    color*=1.-foldMask*textile;
    `+finish).replace(returnLight,returnLight+`
    lit+=returnColor*ao*(.42+.58*shade)*(1.-visor);
  `)
}

export function addSuitFinish(api) {
  const {gl, program, bind}=api
  const finishPrograms = new Set()
  const uniforms = new Map()
  api.program = (vertex, fragment) => {
    const surface = suitMaterial(fragment)
    const shader = program(vertex, surface)
    if (surface !== fragment) finishPrograms.add(shader)
    return shader
  }
  api.bind = (shader, state) => {
    bind(shader, state)
    if (!finishPrograms.has(shader)) return
    if (!uniforms.has(shader)) {
      const fields = ['padCenter','creaseCenter','creaseAxis','suitResponse']
      uniforms.set(shader,fields.map(name=>gl.getUniformLocation(shader,name+'[0]')))
    }
    const [pads,elbows,axes,response]=uniforms.get(shader)
    const sides=state.finish
    gl.uniform3fv(pads,sides.flatMap(s=>s.center))
    gl.uniform3fv(elbows,sides.flatMap(s=>s.elbow))
    gl.uniform3fv(axes,sides.flatMap(s=>s.inside))
    gl.uniform4fv(response,sides.flatMap(s=>[s.bounce,s.polish,s.crease,s.weave]))
  }
}
