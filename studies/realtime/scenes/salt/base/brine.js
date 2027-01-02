import {Reflector} from 'three/addons/objects/Reflector.js'
import {noiseGLSL} from '../rally/desert.js?v=5'

export function brine(stage) {
  const {T,scene,retain}=stage
  const geometry=new T.PlaneGeometry(1300,1300)
  const shader={
    uniforms:{...Reflector.ReflectorShader.uniforms,intensity:{value:1},clock:{value:0},mode:{value:0},wind:{value:0},sun:{value:new T.Vector3()}},
    vertexShader:`uniform mat4 textureMatrix;varying vec4 reflection;varying vec3 p;
      void main(){reflection=textureMatrix*vec4(position,1.);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform float clock,mode,intensity,wind;uniform vec3 sun;varying vec4 reflection;varying vec3 p;
      ${noiseGLSL}
      void main(){vec2 uv=reflection.xy/reflection.w;
        float wave=fb(p.xz*vec2(.53,2.7)+clock*vec2(-.09,.25))-.5;
        float nearField=1.-smoothstep(19.,165.,length(p-cameraPosition));
        float ripple=wave*nearField*(1.+.28*wind);
        vec3 reflected=texture2D(tDiffuse,uv+vec2(ripple*.0015,ripple*.0033)).rgb;
        reflected*=1.+ripple*.09;
        float sheen=fb(p.xz*vec2(.55,4.1)+clock*vec2(.12,.25));
        reflected+=vec3(.035,.039,.041)*smoothstep(.68,.81,sheen);
        vec3 V=normalize(cameraPosition-p);
        vec3 N=normalize(vec3(.015*wave,1.,.029*ripple));
        // The horizontal bearing of the reflected ray controls the broken
        // path of light. Its strength follows the same wind as the wet edge.
        vec2 ray=reflect(-V,N).xz;
        float alignment=max(0.,dot(ray,sun.xy)/max(.001,length(ray)));
        float glints=smoothstep(.49,.74,sheen+.27*ripple);
        reflected+=vec3(1.,.92,.79)*sun.z*pow(alignment,6.)*glints*nearField;
        float F=.023+.977*pow(1.-clamp(abs(dot(N,V)),0.,1.),5.);
        vec3 c=mix(vec3(.30,.416,.37),reflected,min(1.,F*intensity));
        if(mode==1.)c=vec3(.42); if(mode==2.)c=vec3(.11,.16,.19);
        if(mode==3.)c=vec3(.015,.28,.52); if(mode==4.)c=reflected*intensity;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }
  const water=new Reflector(geometry,{textureWidth:1024,textureHeight:576,multisample:0,clipBias:.00015,shader})
  water.rotation.x=-Math.PI/2;scene.add(water);retain(water,geometry)
  const reflect=water.onBeforeRender,skip=()=>{}
  return (p,tide)=>{
    const u=water.material.uniforms
    u.intensity.value=p.intensity
    u.clock.value=p.time
    u.wind.value=tide.pulse
    u.sun.value.set(tide.sunX,tide.sunZ,tide.radiance)
    u.mode.value=['final','clay','mesh','ids','effects'].indexOf(p.pass)
    water.onBeforeRender=p.intensity>0&&(p.pass==='final'||p.pass==='effects')?reflect:skip
  }
}
