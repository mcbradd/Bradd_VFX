import {pitch,ribPhase} from './tread.js'

// Heavy fragments separate from the suspended powder at the outer tread.
export function sprayCrust(T,scene,u,data,emission){
  const wheel=.677,spacing=wheel*pitch
  const W=data.base[7]-.164,L=data.base[6]
  const period=spacing/emission.speed
  const phase=(Math.PI-ribPhase(.19))/pitch
  const points=[],colors=[],info=[]
  const random=n=>{const x=Math.sin(n*71.239+5.483)*32651.931;return x-Math.floor(x)}
  function triangle(a,b,c,color,opacity,side,slot,kind,rate){
    for(const q of [a,b,c]){
      points.push(...q)
      colors.push(...color,opacity)
      info.push(side,slot,kind,rate)
    }
  }
  function prism(base,tip,width,color,alpha,side,slot,kind,rate){
    const corners=[
      [base[0]-width,base[1],base[2]-.45*width],
      [base[0]+width,base[1],base[2]-.45*width],
      [base[0],base[1]+.012,base[2]+width]
    ]
    for(let i=0;i<3;i++){
      const shade=[.65,1,.78][i]
      triangle(corners[i],corners[(i+1)%3],tip,color.map(q=>q*shade),alpha,side,slot,kind,rate)
    }
  }
  for(const side of [-1,1])for(let slot=0;slot<105;slot++){
    const seed=slot*217+side*513
    const power=random(seed+2)
    const height=.12+.45*power
    const width=.088+.065*random(seed+3)
    const dark=[.32,.115,.041]
    for(let i=0;i<7;i++){
      const n=seed+i*7+17
      const q=random(n)
      const t=height*(.43+.57*q)
      const x=(random(n+1)-.5)*.29
      const z=(random(n+2)-.5)*.26
      const u0=.06+.25*random(n+3)
      const tip=[x+u0,t,z+.16*random(n+4)]
      const rgb=side<0?[.66+.23*q,.32+.21*q,.13+.16*q]:[.28+.39*q,.13+.19*q,.063+.12*q]
      prism([x,-.015,z],tip,width*(.24+.43*random(n+5)),rgb,.43,side,slot,1,random(n+6))
    }
    for(let j=0;j<13;j++){
      const n=seed+j*13+185
      const x=.065+random(n)*.30,z=.19*(random(n+1)-.5)
      const y=.04+.39*random(n+2)
      const r=.006+.011*random(n+3)
      const col=j%3===0?[.82,.66,.48]:dark
      prism([x,y,z],[x+.025,y+r*1.7,z+.007],r,col,.54,side,slot,2,random(n+4))
    }
    for(let j=0;j<5;j++){
      const n=seed+700+j*14
      const x=.09+random(n)*.36,z=.22*(random(n+1)-.5)
      const r=.028+.050*random(n+3)
      const col=[.66+.2*random(n+4),.55,.47]
      prism([x,0,z],[x+r*.26,r*.46,z+r*.5],r,col,.65,side,slot,3,random(n+5))
    }
    const radius=.19+.13*random(seed+1)
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5,b=(j+1)*Math.PI/5
      const start=[Math.cos(a)*radius,.0,Math.sin(a)*.34]
      const end=[Math.cos(b)*radius,.0,Math.sin(b)*.34]
      triangle([0,0,0],start,end,[.13,.10,.082],.63,side,slot,0,0)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('albedo',new T.Float32BufferAttribute(colors,4))
  geo.setAttribute('event',new T.Float32BufferAttribute(info,4))
  const clock={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{clock,period:{value:period},phaseOffset:{value:phase},spacing:{value:spacing},
      width:{value:W},axle:{value:L},intensity:u.intensity,mode:u.mode,lightAngle:u.lightAngle},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 albedo,event;
      uniform float clock,period,phaseOffset,spacing,width,axle,intensity,lightAngle;
      varying vec4 tint;
      varying float shade;
      varying vec3 plume;
      void main(){
        float slot=event.y;
        float branch=event.x;
        float cycle=floor((clock/period-phaseOffset-slot)/105.);
        float tooth=slot+cycle*105.;
        float birth=(tooth+phaseOffset)*period;
        float age=clock-birth;
        float kind=event.z;
        float z=axle-(tooth+phaseOffset)*spacing;
        float x=branch*(width+.14);
        float force=.5+.5*sin(tooth*.82+branch*1.73+sin(tooth*.43)*.92);
        float beats=.55+.45*sin(tooth*.31+branch*2.17);
        float wave=.015+.985*pow(force,2.3)*(.58+.42*beats);
        float release=smoothstep(.0,.075,age);
        // The sheets leave with the tread, break up and fall back. Only
        // the crushed berm and its contact shadow persist on the playa.
        float flight=clamp(age/(.37+.32*event.w),0.,1.);
        float arc=4.*flight*(1.-flight);
        float settled=1.-smoothstep(3.30,4.95,age);
        float growth=arc;
        float gain=release*(1.-smoothstep(.64,1.,flight))*(.24+.76*wave)*(branch>0.?1.:.78);
        float outward=(.13+.38*wave)*flight;
        vec3 p=position;
        shade=0.;
        if(kind<.5){
          shade=length(p.xz);
          p.y=.016;
          p.x+=.033;
          p.z+=.075*cos(lightAngle);
          gain=release*settled*(.35+.65*wave)*(branch>0.?1.:.20);
        }else if(kind<1.5){
          p.y*=growth*(.65+.32*wave);
          p.x+=outward*.35*(branch>0.?1.:.42);
          p.z+=(.18+.44*event.w)*flight;
        }else if(kind<2.5){
          p.y*=growth*(.55+.55*wave)*(1.-.18*smoothstep(2.5,4.5,age));
          p.x+=outward*.78;
          p.z+=(.21+.57*event.w)*flight;
          gain*=.67;
        }else{
          p.x+=outward;
          p.y+=.011;
          gain=release*settled*(.12+.42*wave)*(branch>0.?1.:.27);
        }
        p.x=x+branch*p.x;
        p.z+=z;
        plume=vec3(p.x+1.8*p.z,p.y,kind);
        tint=vec4(albedo.rgb,albedo.a*gain*intensity);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying float shade;
      varying vec3 plume;
      uniform int mode;
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 v=vec4(dot(i,vec2(27.3,43.7)))+vec4(0.,27.3,43.7,71.);
        vec4 q=fract(sin(v)*34257.68);
        return mix(mix(q.x,q.y,f.x),mix(q.z,q.w,f.x),f.y);
      }
      void main(){
        float alpha=tint.a*(1.-smoothstep(.01,.31,shade));
        if(plume.z>.5&&plume.z<1.5){
          float erosion=noise(plume.xy*37.);
          float finer=noise(plume.xy*92.);
          float density=.15+.57*erosion+.28*finer;
          float breakup=smoothstep(.19,.69,density);
          float feather=1.-smoothstep(.065,.41,plume.y);
          alpha*=mix(.45,1.,feather)*breakup;
        }
        if(alpha<.003)discard;
        gl_FragColor=vec4(mode==4?vec3(.7,.3,.08):tint.rgb,alpha);
      }`
  })
  material.forceSinglePass=true
  const sprays=new T.Mesh(geo,material)
  sprays.name='Broken salt plates and iron spray'
  sprays.frustumCulled=false
  sprays.renderOrder=18
  scene.add(sprays)
  return {update(t,{pass}){
    clock.value=t
    sprays.visible=pass==='final'||pass==='effects'
  }}
}
