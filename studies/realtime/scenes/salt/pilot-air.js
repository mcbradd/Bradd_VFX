import {interpolate} from './base/stage.js?v=2'

// Daylight radiance by elevation, followed by veils of salt at increasing
// ground angles. The two surfaces share their scattering at the waterline.
const bands = [
  [0,38,101.5,114.5], [40,45.6,104,117], [80,52,107,120], [160,66,115.7,125], [240,79.5,124,130.5],
  [320,93.7,132,133.3], [350,98.5,134.8,135], [400,108,137,134.5], [460,115,138,134], [492,116,137,133],
  [500,115,136,132], [508,108,125,122], [512,105,117,112], [516,110,112,105],
  [524,122,112,99], [530,120,110,96], [540,129,121,105], [545,128,119,102],
  [555,121,107,87], [573,121,108,88], [576,121,108,91], [584,130,121,105],
  [588,133,125,109], [608,136,133,117], [620,133,129,113], [632,136,131,114],
  [644,131,123,106], [650,127,118,100], [666,125,112,93], [720,124,111,93]
]

// The low bank has its own drift relative to the moving portrait rig.
const survey = [
  [66,6,0], [69,8,5], [75,6,15], [81,6,23], [84,4,26],
  [87,2,29], [90,-2,31], [93,0,35], [96,-4,38], [99,0,41],
  [102,-2,45], [105,2,49], [108,2,52], [111,0,55], [114,2,57],
  [117,-2,60], [120,0,63], [123,-2,67], [129,-2,72], [132,0,74], [137,-4,78]
]

export function pilotAir(stage) {
  const {T,scene,motion} = stage
  const sky = scene.children.find(object => object.material?.uniforms?.sunTurn)
  const ground = scene.children.find(object => object.material?.uniforms?.turn)
  const uniforms = {
    heights: {value: bands.map(([height]) => height)},
    tint: {value: bands.map(([,r,g,b]) => new T.Vector3(r,g,b))},
    bankRotation: {value: new T.Matrix3()},
    drift: {value: new T.Vector2()},
    surveyOrigin: {value: new T.Vector3()},
    exposure: {value: 0}
  }
  const common = `
    uniform float heights[${bands.length}], exposure;
    uniform vec3 tint[${bands.length}];
    uniform mat3 bankRotation;
    uniform vec2 drift;
    uniform vec3 surveyOrigin;
    float soft(float a,float b,float x) {
      return smoothstep(a-4.,a+4.,x)*(1.-smoothstep(b-4.,b+4.,x));
    }
    float haze(vec2 delta,vec2 scale) {
      vec2 d=delta/scale;
      return exp(-dot(d,d));
    }
    vec3 daylight(vec3 point,float light) {
      vec3 ray=normalize(point-cameraPosition);
      // The bank is fixed to the surveyed terrain. Moving around the
      // helmet changes the visible patch of salt and its parallax.
      vec3 bearing=bankRotation*normalize(point-surveyOrigin);
      float forward=max(.55,-bearing.z);
      float east=1080.*bearing.x/forward;
      float altitude=360.-1080.*bearing.y/forward;
      float progress=drift.x/78.;
      float slope=clamp((east+350.)/300.,-1.3,1.3);
      float level=altitude-drift.y*smoothstep(380.,500.,altitude);
      level+=1.9*progress*clamp(slope,-1.,1.)*smoothstep(470.,500.,altitude);
      vec3 color=tint[0];
      for(int i=1;i<${bands.length};i++){
        float t=clamp((level-heights[i-1])/(heights[i]-heights[i-1]),0.,1.);
        color=mix(color,tint[i],t);
      }
      color+=slope*mix(vec3(0.,1.4,1.4),vec3(5.4,5.,4.),smoothstep(480.,525.,level));
      color+=exposure*vec3(1.,.7,.65)*(1.-smoothstep(340.,510.,level));
      // A distant ridge and its two adjacent structures in the heat haze.
      color-=vec3(21.,23.,19.)*haze(vec2(east+407.,level-507.),vec2(73.,8.));
      float dune=soft(-614.,-470.,east)*haze(vec2(0.,level-510.),vec2(1.,6.));
      color-=vec3(5.,3.,3.)*dune;
      float building=east+163.-drift.x;
      float wall=soft(-3.,29.,building)*soft(509.,520.,level);
      float shade=soft(34.,45.,building)*soft(509.,520.,level);
      color+=vec3(50.,41.,25.)*wall-vec3(21.,17.,13.)*shade;
      color+=vec3(1.,1.,1.)*sin(east*.013+level*.015)*smoothstep(530.,575.,level);
      color+=vec3(4.,4.,3.)*haze(vec2(0.,level-513.),vec2(1.,11.));
      float flash=smoothstep(.12,.37,progress);
      float falloff=1.-smoothstep(596.,635.,level);
      color+=vec3(1.,1.,1.)*flash*soft(580.,601.,level);
      color-=vec3(4.,6.,7.)*(1.-flash)*soft(582.,633.,level);
      color-=vec3(4.,5.,5.)*haze(vec2(0.,level-620.),vec2(1.,9.));
      color+=vec3(3.,4.,4.)*flash*soft(607.,618.,level);
      float crest=618.+48.*progress-15.*slope;
      color-=vec3(8.,12.,14.)*soft(628.,651.,level)*(1.-smoothstep(.27,.55,progress));
      color-=vec3(4.,6.,7.)*soft(630.,647.,level)*smoothstep(.25,.52,progress)*(1.-smoothstep(.55,.8,progress));
      color+=vec3(2.,4.,4.)*soft(610.,625.,level)*flash;
      color+=vec3(1.,3.,3.)*smoothstep(654.,695.,level)*smoothstep(.55,.9,progress);
      color+=vec3(7.,9.,9.)*haze(vec2(0.,level-crest),vec2(1.,10.));
      color+=vec3(2.,3.,3.)*soft(618.,crest,level)*flash;
      color-=vec3(3.,6.,6.)*haze(vec2(0.,level-crest+13.),vec2(1.,9.))*smoothstep(.45,.65,progress);
      color+=vec3(1.,1.,1.)*smoothstep(560.,600.,level)*(1.-falloff);
      float sun=cos(atan(ray.z,ray.x)-light+2.88)-cos(atan(ray.z,ray.x)+2.88);
      color*=1.+.13*sun;
      return sRGBTransferEOTF(vec4(color/255.,1.)).rgb;
    }
  `
  for (const object of [sky,ground]) {
    const material=object.material
    Object.assign(material.uniforms,uniforms)
    const isSky=object===sky
    const point=isSky?'positionW':'p'
    const light=isSky?'sunTurn':'turn'
    material.fragmentShader=`
      varying vec3 ${point};
      uniform float ${light},mode;
      ${common}
      void main(){
        vec3 c=daylight(${point},${light});
        ${isSky?'':`
          if(mode==1.)c=vec3(.24);
          if(mode==2.)c=vec3(.07);
          if(mode==3.)c=vec3(.28,.20,.035);
          if(mode==4.)c=vec3(.02);
        `}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
    material.needsUpdate=true
  }
  const rotation=new T.Quaternion()
  const matrix=new T.Matrix4()
  return ({frame})=>{
    const [,height,east]=interpolate(survey,frame)
    const camera=interpolate(motion.cameras,frame)
    rotation.fromArray(camera,4).normalize().invert()
    uniforms.bankRotation.value.setFromMatrix4(matrix.makeRotationFromQuaternion(rotation))
    uniforms.surveyOrigin.value.copy(stage.camera.position)
    uniforms.drift.value.set(east,height)
    uniforms.exposure.value=-2.3*(1.-T.MathUtils.smoothstep(frame,81,92))+.4*T.MathUtils.smoothstep(frame,112,135)
  }
}
