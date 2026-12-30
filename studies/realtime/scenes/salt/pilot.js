import {extendSuit} from './suit.js?v=1'
import {noiseGLSL} from './rally/desert.js?v=4'
import {atmosphere,interpolate} from './base/stage.js?v=2'
import {pilotDesert} from './base/desert.js?v=3'
import {portraitStage} from './portrait.js?v=1'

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
  const blink=[[66,0],[107,.015],[114,.17],[118,.67],[121,.96],[125,.99],[127,.92],[131,.83],[137,.72]]
  const orbitOfEye=`
    uniform float closure;
    vec4 eyeProfile(vec3 p){
      vec2 xy=vec2((p.x-.006)*1019.+512.,(.392-p.y)*1019.+72.);
      float side=step(516.,xy.x);
      float x=(xy.x-mix(465.,566.,side))/27.;
      float roundness=max(0.,1.-x*x);
      float arc=pow(roundness,.74);
      float y=xy.y+side*2.-mix(1.,-1.,side)*x;
      float top=329.-15.*arc;
      float bottom=329.+8.*arc;
      float lid=mix(top,bottom,closure);
      float mask=(1.-smoothstep(.82,1.07,abs(x)))*smoothstep(.17,.205,p.z)
                *smoothstep(.0,.22,closure);
      return vec4(y,top,lid,mask);
    }`
  material.onBeforeCompile=shader=>{
    shader.uniforms.closure=eyelid
    shader.vertexShader=orbitOfEye+'varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=position;')
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 profile=eyeProfile(position);
      float ridge=(profile.x-profile.z)/4.;
      transformed.z+=.00165*profile.w*exp(-ridge*ridge);
      #include <project_vertex>
    `)
    shader.fragmentShader=orbitOfEye+'varying vec3 localPos;\n'+noiseGLSL+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec4 profile=eyeProfile(localPos);
      float edge=profile.x-profile.z;
      float coverage=profile.w*smoothstep(profile.y-3.,profile.y+3.,profile.x)*(1.-smoothstep(.0,2.,edge));
      float lash=exp(-.22*edge*edge);
      float crease=profile.x-profile.y;
      float pore=noise2(localPos.xy*840.);
      vec3 skin=mix(vec3(.39,.185,.118),vec3(.245,.108,.072),smoothstep(-.06,.06,localPos.x));
      skin*=.93+.14*pore-.32*exp(-.12*crease*crease);
      diffuseColor.rgb=mix(diffuseColor.rgb,skin*(1.-.92*lash),coverage);
      vec3 c=diffuseColor.rgb;
      float enamel=smoothstep(.17,.29,c.r-c.g)*smoothstep(.055,.11,c.g-c.b);
      float suit=1.-smoothstep(-.11,-.067,localPos.y);
      float fabric=suit*smoothstep(.16,.36,c.r);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.305,.20),fabric);
      float face=smoothstep(.17,.21,localPos.z)*smoothstep(-.035,.015,localPos.y)*(1.-smoothstep(.225,.28,localPos.y))*(1.-smoothstep(.08,.14,abs(localPos.x)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.85,.88,.80),face);
      float rear=smoothstep(-.015,.21,-localPos.z);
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
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float back=smoothstep(.01,.20,-localPos.z);
      float high=smoothstep(.19,.36,localPos.y);
      float coat=smoothstep(.12,.32,localPos.y)*smoothstep(.12,.22,abs(localPos.x));
            outgoingLight*=1.-.31*back-.28*high-.12*coat;
      #include <opaque_fragment>
    `)
  }
  const bust=new T.Mesh(geometry,material)
  bust.name='Pilot pressure suit and helmet'
  stage.register(bust,material)
  const scale=.941
  const pivot=new T.Vector3(.008,.121,.047)
  bust.position.copy(pivot).multiplyScalar(-scale)
  bust.scale.setScalar(scale)
  extendSuit(stage,bust)
  groups.head.position.copy(orbitTarget)
  groups.head.rotation.set(.022,-1.245,-.06,'YXZ')
  const visor = new T.SphereGeometry(1,96,48,0,Math.PI*2,0,Math.PI*.5)
  visor.rotateX(Math.PI*.5)
  const pos=visor.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    pos.setXYZ(i,.011+.175*x,.151+.142*y,.272+.046*z-.080*x*x-.022*y*y+.012*y)
  }
  visor.computeVertexNormals()
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{turn:{value:0}},
    vertexShader:`
      varying vec3 eye,normalW;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        normalW=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 eye,normalW;
      uniform float turn;
      void main(){
        vec3 n=normalize(normalW),v=normalize(eye);
        float edge=pow(1.-max(0.,dot(n,v)),3.);
        vec3 reflected=reflect(-v,n);
        vec3 key=vec3(-.58*cos(turn)+.55*sin(turn),.64,.58*sin(turn)+.55*cos(turn));
        float sun=pow(max(0.,dot(reflected,normalize(key))),62.);
        float sky=smoothstep(-.15,.48,reflected.y);
        vec3 tint=mix(vec3(.40,.27,.15),vec3(.48,.72,.82),sky);
        gl_FragColor=vec4(tint+sun, .018+.29*edge+.24*sun);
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
    groups.head.position.x+=body[1]-base[1]+.069
    groups.head.position.y+=body[2]-base[2]
    groups.head.position.z+=body[3]-base[3]
    groups.head.quaternion.fromArray(body,4).multiply(rotation).multiply(rest)
    eyelid.value=interpolate(blink,pose.frame)[1]
    glass.uniforms.turn.value=pose.light
    lens.visible=pose.pass==='final'||pose.pass==='effects'
    sky(pose);desert(pose)
  },dispose:stage.dispose}
}
