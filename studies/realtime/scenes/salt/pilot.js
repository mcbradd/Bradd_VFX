import {helmetHardware,windowPoint} from './hardware.js?v=1'
import {extendSuit} from './suit.js?v=1'
import {noiseGLSL} from './rally/desert.js?v=5'
import {atmosphere,interpolate} from './base/stage.js?v=2'
import {pilotDesert} from './base/desert.js?v=3'
import {portraitStage} from './portrait.js?v=2'

export async function createShot(context){
  const stage=await portraitStage(context)
  const {T,scene,camera,orbitTarget,geometry,maps,groups}=stage
  const material=new T.MeshPhysicalMaterial({
    map:maps[0],roughnessMap:maps[1],metalnessMap:maps[1],
    roughness:1,metalness:1,envMapIntensity:.48,side:T.DoubleSide
  })
  // The photographed upper lid descends at the end of the shot.
  // Distances below are in the 1024px portrait bake, in model space.
  const eyelid={value:0}
  const motion={value:0}
  const blink=[[66,.04],[80,.02],[89,.04],[100,.06],[110,.04],[114,.12],[117,.48],[119,.81],[122,.96],[125,.96],[128,.86],[131,.72],[137,.43]]
  const orbitOfEye=`
    uniform float closure,motion;
    vec4 eyeProfile(vec3 p){
      vec2 xy=vec2((p.x-.006)*1019.+512.,(.392-p.y)*1019.+72.);
      float side=step(516.,xy.x);
      float x=(xy.x-mix(465.,566.,side))/27.;
      float roundness=max(0.,1.-x*x);
      float arc=pow(roundness,.74);
      float y=xy.y+side*2.-mix(1.,-1.,side)*x;
      float top=328.-11.*arc;
      float bottom=328.+6.5*arc;
      float lid=mix(top,bottom,closure);
      float mask=(1.-smoothstep(.76,1.12,abs(x)))*smoothstep(.17,.205,p.z);
      return vec4(y,top,lid,mask);
    }`
  material.onBeforeCompile=shader=>{
    shader.uniforms.closure=eyelid
    shader.uniforms.motion=motion
    shader.vertexShader=orbitOfEye+'varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=position;')
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 profile=eyeProfile(position);
      float ridge=(profile.x-profile.z)/4.;
      transformed.z+=.0014*closure*profile.w*exp(-ridge*ridge);
      #include <project_vertex>
    `)
    shader.fragmentShader=orbitOfEye+'varying vec3 localPos;\n'+noiseGLSL+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec4 profile=eyeProfile(localPos);
      float edge=profile.x-profile.z;
      float coverage=profile.w*smoothstep(profile.y-9.,profile.y+1.,profile.x)*(1.-smoothstep(-1.,1.,edge));
      coverage*=smoothstep(.12,.32,closure);
      float lash=exp(-.33*edge*edge);
      float crease=profile.x-profile.y;
      float pore=noise2(localPos.xy*840.);
      vec3 skin=mix(vec3(.34,.17,.110),vec3(.265,.13,.09),smoothstep(-.06,.06,localPos.x));
      skin*=.82+.15*pore-.20*exp(-.09*crease*crease);
      skin*=1.-.14*exp(-.06*(edge+5.)*(edge+5.));
      diffuseColor.rgb=mix(diffuseColor.rgb,skin*(1.-.48*lash),coverage);
      float globe=profile.w*smoothstep(profile.y-1.,profile.y+3.,profile.x)*(1.-smoothstep(332.,338.,profile.x));
      float lidline=profile.w*smoothstep(.04,.18,closure)*exp(-.25*edge*edge);
      diffuseColor.rgb*=1.-.60*lidline;
      vec3 c=diffuseColor.rgb;
      float enamel=smoothstep(.17,.29,c.r-c.g)*smoothstep(.055,.11,c.g-c.b);
      float suit=1.-smoothstep(-.11,-.067,localPos.y);
      float fabric=suit*smoothstep(.16,.36,c.r);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.305,.20),fabric);
      float face=smoothstep(.17,.21,localPos.z)*smoothstep(-.035,.015,localPos.y)*(1.-smoothstep(.225,.28,localPos.y))*(1.-smoothstep(.08,.14,abs(localPos.x)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.88,.94,.88),face);
      vec2 flesh=vec2((localPos.x-.006)*1019.+512.,(.392-localPos.y)*1019.+72.);
      vec2 cheekOffset=(flesh-vec2(593.,361.))/vec2(58.,38.);
      float cheek=exp(-dot(cheekOffset,cheekOffset));
      vec2 eyeCenter=vec2((abs(flesh.x-516.)-51.)/30.,(flesh.y-325.)/13.);
      float eyes=exp(-dot(eyeCenter,eyeCenter));
      float side=step(516.,flesh.x);
      vec2 iris=vec2(flesh.x-mix(459.,562.,side),flesh.y-326.);
      iris.x+=sin(motion*.7)*.8;
      iris.y+=cos(motion*.75)*.55;
      float pupil=1.-smoothstep(3.3,5.0,length(iris));
      float limbus=1.-smoothstep(7.,10.,length(iris));
      float sclera=globe*(1.-coverage)*(1.-smoothstep(.67,.91,closure));
      diffuseColor.rgb*=1.-.37*limbus*sclera;
      diffuseColor.rgb*=1.-.63*pupil*sclera;
      float glint=exp(-dot(iris-vec2(-3.,-3.),iris-vec2(-3.,-3.))*.53);
      diffuseColor.rgb+=vec3(.29,.34,.35)*glint*sclera;
      diffuseColor.rgb*=1.-.04*eyes;
      diffuseColor.rgb*=1.+.20*cheek;
      float coif=(1.-smoothstep(242.,263.,flesh.y))*smoothstep(170.,208.,flesh.y);
      diffuseColor.rgb*=1.-.72*coif*face;
      float jaw=smoothstep(403.,466.,flesh.y);
      diffuseColor.rgb*=1.-.30*jaw*face;
      float rear=smoothstep(-.015,.21,-localPos.z);
      // Fine flyaways lie along the cheek, with a small ripple from the gust.
      float t=clamp((flesh.x-527.)/105.,0.,1.);
      float y=flesh.y-351.-t*(54.-48.*t)+4.*sin(t*2.6+motion);
      float hairs=0.;
      for(int i=0;i<6;i++){
        float k=float(i);
        float strand=y-k*(3.2+1.6*t)+sin(t*7.+k*1.7+motion)*4.5;
        hairs+=exp(-.84*strand*strand);
      }
      float fade=smoothstep(545.,579.,flesh.x)*(1.-smoothstep(608.,646.,flesh.x));
      diffuseColor.rgb*=1.-.47*min(1.,hairs)*fade*face;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.27,.25)*(1.-.85*rear),enamel*(1.-face));
      float rim=smoothstep(.16,.3,localPos.y)*smoothstep(.06,.16,-localPos.x);
      diffuseColor.rgb*=1.-.61*smoothstep(.03,.21,-localPos.z);
      float pack=smoothstep(.15,.22,-localPos.z)*(1.-smoothstep(.006,.084,localPos.y));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.11,.095,.070),pack);
      diffuseColor.rgb*=1.-.22*rim;
      diffuseColor.rgb*=1.-.60*smoothstep(-.015,.13,-localPos.y)*(1.-fabric);
      diffuseColor.rgb*=1.-.31*face*(1.-smoothstep(.019,.08,localPos.y));
      diffuseColor.rgb*=1.-.20*face*smoothstep(.172,.22,localPos.y);
      diffuseColor.rgb*=1.-.35*smoothstep(.13,.2,localPos.x)*(1.-fabric);
      diffuseColor.rgb*=1.-.16*smoothstep(.05,.22,localPos.x)*fabric;
      // Aged edges and exposed metal on the upper enamel.
      vec2 q=vec2(localPos.x+localPos.z*.45,localPos.y+localPos.z*.8);
      float chips=fb(q*42.)+.23*noise2(q*193.);
      float abrasion=smoothstep(.83,.88,chips)*smoothstep(.22,.29,localPos.y)*enamel;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.42,.34),abrasion);
      diffuseColor.rgb*=1.-.08*noise2(q*670.)*enamel;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.44+.065*pore,face);
      roughnessFactor=mix(roughnessFactor,.27,sclera);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float back=smoothstep(.01,.20,-localPos.z);
      float high=smoothstep(.19,.36,localPos.y);
      float coat=smoothstep(.12,.32,localPos.y)*smoothstep(.12,.22,abs(localPos.x));
      outgoingLight*=1.-.31*back-.28*high-.12*coat;
      outgoingLight+=vec3(.021,.011,.007)*face*(.6+.4*cheek);
      #include <opaque_fragment>
    `)
  }
  const bust=new T.Mesh(geometry,material)
  bust.name='Pilot pressure suit and helmet'
  stage.register(bust,material)
  const scale=.949
  const pivot=new T.Vector3(.008,.121,.047)
  bust.position.copy(pivot).multiplyScalar(-scale)
  bust.scale.setScalar(scale)
  extendSuit(stage,bust)
  helmetHardware(stage,bust)
  groups.head.position.copy(orbitTarget)
  groups.head.rotation.set(.024,-1.187,-.06,'YXZ')
  const visor = new T.SphereGeometry(1,96,48,0,Math.PI*2,0,Math.PI*.5)
  visor.rotateX(Math.PI*.5)
  const pos=visor.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const [X,Y,Z]=windowPoint(x,y,z)
    pos.setXYZ(i,X*.001,Y*.001,Z*.001)
  }
  visor.computeVertexNormals()
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{turn:{value:0}},
    vertexShader:`
      varying vec3 eye,normalW;
      varying vec3 shell;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        shell=position;
        normalW=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 eye,normalW;
      varying vec3 shell;
      uniform float turn;
      void main(){
        vec3 n=normalize(normalW),v=normalize(eye);
        float edge=pow(1.-max(0.,dot(n,v)),3.);
        vec3 reflected=reflect(-v,n);
        vec3 key=vec3(-.58*cos(turn)+.55*sin(turn),.64,.58*sin(turn)+.55*cos(turn));
        float sun=pow(max(0.,dot(reflected,normalize(key))),62.);
        float sky=smoothstep(-.15,.48,reflected.y);
        vec3 tint=mix(vec3(.40,.27,.15),vec3(.48,.72,.82),sky);
        vec3 sparkle=vec3(.94,.94,.76);
        vec2 plane=vec2(.111+.038*sin(turn),.183+.016*(cos(turn)-1.));
        vec2 glare=(shell.xy-plane)/vec2(.019,.015);
        float gleam=exp(-dot(glare,glare)*1.8)*smoothstep(.26,.72,dot(n,v));
        float wide=exp(-dot(glare,glare)*.20)*smoothstep(.26,.72,dot(n,v));
        float glassTint=.043+.34*edge+.24*sun+.21*wide+.42*gleam;
        float grit=sin(shell.x*2100.+sin(shell.y*645.))*sin(shell.y*1970.);
        gl_FragColor=vec4(mix(tint+sun,sparkle,gleam),glassTint+.008*grit);
        #include <colorspace_fragment>
      }`
  })
  const lens=new T.Mesh(visor,glass)
  lens.name='Pressure visor'
  lens.renderOrder=10
  stage.register(lens,glass,'head',true)
  lens.scale.copy(bust.scale)
  lens.position.copy(bust.position)
  const scarfMat=new T.MeshStandardMaterial({color:0x491916,roughness:.95,side:T.DoubleSide})
  scarfMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 weave;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n weave=position;')
    shader.fragmentShader='varying vec3 weave;\n'+noiseGLSL+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 thread=vec2(weave.x+weave.z,weave.y);
      float yarn=fb(thread*251.);
      float crease=sin(340.*weave.y+9.*fb(thread*17.));
      diffuseColor.rgb*=.58+.82*yarn+.16*crease;
    `)
  }
  const scarfGeo=new T.TorusGeometry(.205,.031,36,144)
  scarfGeo.rotateX(Math.PI*.5)
  const scarfPos=scarfGeo.attributes.position
  for(let i=0;i<scarfPos.count;i++){
    const x=scarfPos.getX(i),z=scarfPos.getZ(i)
    const a=Math.atan2(z,x)
    const y=scarfPos.getY(i)
    const pleat=.006*Math.sin(85*y+2*a)+.004*Math.sin(190*y-4*a)
    const offset=.013*Math.sin(3*a)+.009*Math.sin(5*a)
    scarfPos.setXYZ(i,x+.008+pleat*Math.cos(a),y-.102-.09*z+offset,z+.038+pleat*Math.sin(a))
  }
  scarfGeo.computeVertexNormals()
  const scarf=new T.Mesh(scarfGeo,scarfMat)
  scarf.name='Woven neck wrap'
  stage.register(scarf,scarfMat)
  scarf.position.copy(bust.position)
  scarf.scale.copy(bust.scale)
  const wrap=new T.TorusGeometry(.205,.026,32,144)
  wrap.rotateX(Math.PI*.5)
  const folded=wrap.attributes.position
  for(let i=0;i<folded.count;i++){
    const x=folded.getX(i),z=folded.getZ(i)
    const a=Math.atan2(z,x)
    const y=folded.getY(i)
    folded.setXYZ(i,x+.008,y-.132-.11*z+.028*Math.sin(2*a)+.006*Math.sin(7*a),z+.033)
  }
  wrap.computeVertexNormals()
  const band=new T.Mesh(wrap,scarfMat)
  band.name='Folded scarf'
  stage.register(band,scarfMat)
  band.position.copy(bust.position)
  band.scale.copy(bust.scale)
  // A loose tapered tail is tucked into the forward fold.
  const tail=new T.PlaneGeometry(1,1,16,32)
  const ribbon=tail.attributes.position
  for(let i=0;i<ribbon.count;i++){
    const x=ribbon.getX(i),v=.5-ribbon.getY(i)
    const width=.072+.03*v
    const ripple=Math.sin(11*x+3*v)*.009
    ribbon.setXYZ(i,.065+x*width+.014*v,-.133-.218*v+.014*x,.237+.044*v+ripple)
  }
  tail.computeVertexNormals()
  const restingTail=ribbon.array.slice()
  const loose=new T.Mesh(tail,scarfMat)
  loose.name='Scarf tail'
  stage.register(loose,scarfMat)
  loose.position.copy(bust.position)
  loose.scale.copy(bust.scale)
  const sky=atmosphere(stage,true),desert=pilotDesert(stage)
  const base=stage.motion.garment[0]
  const rotation=new T.Quaternion().fromArray(base,4).invert()
  const rest=groups.head.quaternion.clone()
  return {scene,camera,orbitTarget,update(pose){
    stage.update(pose)
    const body=interpolate(stage.motion.garment,pose.frame)
    groups.head.position.copy(orbitTarget)
    groups.head.position.x+=body[1]-base[1]+.0764
    groups.head.position.y+=body[2]-base[2]+.0242
    groups.head.position.z+=body[3]-base[3]
    groups.head.quaternion.fromArray(body,4).multiply(rotation).multiply(rest)
    // Follow the change in parallax between the nose and the ear piece
    // without shearing the face or independently sliding the features.
    const shift=T.MathUtils.smoothstep(pose.frame,80,107)
    camera.position.x+=.017-.014*shift
    camera.position.z+=.023-.006*shift
    groups.head.position.z-=.041
    groups.head.rotateY(-.074)
    groups.head.rotateZ(-.017-.032*shift)
    groups.head.rotateX(.016+.049*shift)
    // Fit gaze and cheek position after the broad tracking movement.
    groups.head.rotateY(.0562)
    groups.head.rotateZ(.0786)
    const breath=Math.sin((pose.frame-66)*.14)
    groups.head.rotateX(.0022*breath)
    groups.head.rotateZ(.0016*breath)
    eyelid.value=interpolate(blink,pose.frame)[1]
    motion.value=(pose.frame-66)*.18
    for(let i=0;i<ribbon.count;i++){
      const offset=i*3
      const weight=Math.max(0,Math.min(1,(-restingTail[offset+1]-.135)/.216))
      const wave=Math.sin(motion.value*1.85-3.6*weight)
      ribbon.setX(i,restingTail[offset]+.007*weight*weight*wave)
      ribbon.setZ(i,restingTail[offset+2]+.013*weight*weight*wave)
    }
    ribbon.needsUpdate=true
    tail.computeVertexNormals()
    glass.uniforms.turn.value=pose.light
    lens.visible=pose.pass==='final'||pose.pass==='effects'
    sky(pose);desert(pose)
  },dispose:stage.dispose}
}
