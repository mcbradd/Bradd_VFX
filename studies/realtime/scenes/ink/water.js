import {lakeKey,lipReturn,markCount,marks} from '../../../principles/still-water.mjs?v=42655044620201'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {Carving, at, clamp, lakeDepth, paper, random} from './carving.js?v=79309111824797'

export function lake(T) {
  const water=new Reflector(new T.PlaneGeometry(6100,5400),{textureWidth:960,textureHeight:544,multisample:0,
    color:0xffffff,shader:{name:'Carved water',uniforms:{
      stamps:{value:Array.from({length:markCount},()=>new T.Vector4())},
      grains:{value:new Float32Array(markCount)},key:{value:new T.Vector2()},
      lip:{value:new T.Vector2(lipReturn(1,0),lipReturn(1,1)-lipReturn(1,0))},
      tDiffuse:{value:null},color:{value:null},textureMatrix:{value:null},phase:{value:0},
      shot:{value:0},pass:{value:0},light:{value:0},intensity:{value:1}},
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 reflected; varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        reflected=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D tDiffuse; uniform float phase,shot,pass,light,intensity;
      varying vec4 reflected; varying vec3 world;
      uniform vec4 stamps[${markCount}];
      uniform float grains[${markCount}];
      uniform vec2 key,lip;
      float rnd(vec2 p){return fract(sin(dot(p,vec2(128.3,47.1)))*43758.54);}
      float smoothNoise(vec2 p){ vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+1.),f.x),f.y);}
      // Thin, broken cuts in the print follow the toe's last contact point.
      // Sample the same ridge for reflection displacement and the paper lip.
      vec3 disturbance(vec2 p){
        vec3 response=vec3(0.);
        for(int i=0;i<${markCount};i++){
          vec4 stamp=stamps[i];
          if(stamp.w<=0.)continue;
          vec2 d=p-stamp.xy;
          float r=length(d);
          if(abs(r-stamp.z)>21.)continue;
          vec2 outward=d/max(.01,r);
          float grain=grains[i];
          float tooth=smoothNoise(outward*7.+grain*17.);
          float distance=r-stamp.z+(tooth-.5)*4.;
          float cuts=smoothstep(.17,.49,tooth);
          float width=2.4+1.7*tooth;
          float ridge=1.-smoothstep(.6,width,abs(distance));
          float gouge=1.-smoothstep(.6,width+1.5,abs(distance+4.2));
          // A fainter outer cut trails the first exposed lip.
          float outer=1.-smoothstep(.6,width+1.,abs(distance-9.));
          ridge+=.5*outer;
          gouge+=.5*(1.-smoothstep(.6,width+1.,abs(distance-6.)));
          float glint=lip.x+lip.y*max(0.,dot(outward,key));
          float energy=stamp.w*cuts;
          float pressure=1.-smoothstep(0.,19.,abs(distance));
          response+=vec3(pressure*(.5+tooth),glint*ridge,gouge)*energy;
        }
        return response;
      }
      void main(){
        vec2 pt=vec2(world.x+480.,272.+.2279775*world.z);
        float x=pt.x,y=pt.y,range=max(0.,y-352.);
        float band=(range+.62*sin(x*.018+phase*.4)+.29*sin(x*.045-phase*.58))/(2.45+.0025*range);
        float noise=smoothNoise(vec2(x*.014+phase*.16,band*.67));
        float wave=sin(band*3.14159+noise*2.1);
        float edge=smoothNoise(vec2(x*.006+phase*.10,band*.76));
        float spine=578.-range*1.86+21.*sin(range*.025+1.)+130.*smoothstep(139.,165.,range);
        spine+=(shot==1.?89.:15.)*smoothstep(22.,104.,range);
        float shore=max((spine-x)/100.,(x-(707.+range*1.62))/90.);
        vec3 white=vec3(.955,.928,.862),black=vec3(.053,.046,.039);
        float swirl=.8*sin(range*.63)+.4*sin(range*1.14);
        float bankEdge=shore+(edge-.58)*1.13+swirl*.27;
        float dark=smoothstep(-.04,.04,bankEdge);
        // Individual wavelets are long, very flat lenses. The nearest bank
        // supplies the reflected ink, with light opening between moving crests.
        float cell=floor(band*.52);
        float row=fract(band*.52)-.50;
        float lengthPx=70.+145.*rnd(vec2(cell,22.));
        float seed=rnd(vec2(cell,17.));
        float lane=x/lengthPx+seed*2.+phase*(.026+.022*seed);
        float lx=fract(lane)-.5;
        float width=.11+.36*rnd(vec2(floor(lane),cell));
        float prof=sqrt(max(0.,1.-lx*lx/(width*width)));
        float gouge=1.-smoothstep(.035,.13,abs(row)-(.10+.13*seed)*prof);
        gouge*=smoothstep(.012,.08,prof);
        float other=fract(band*.52+.54)-.50;
        float shortX=fract(x/(lengthPx*.56)+seed*7.+phase*.043)-.5;
        float sp=sqrt(max(0.,1.-shortX*shortX/(.075+.02*seed)));
        float fine=(1.-smoothstep(.012,.078,abs(other)-.072*sp))*smoothstep(.04,.13,sp);
        float breakwater=clamp(gouge+.68*fine,0.,1.);
        float inkInPaper=(1.-smoothstep(.0,1.25,-bankEdge))*.9+.023;
        float segmentMask=step(.32,rnd(vec2(floor(lane),cell+93.)));
        float isolated=inkInPaper*segmentMask*breakwater;
        float measuredZone=smoothstep(10.,58.,x)*(1.-smoothstep(927.,961.,x))*(1.-smoothstep(495.,555.,y));
        float line=mix(isolated,1.-breakwater*(1.-.50*measuredZone),dark);
        float grayBand=shot==1.?1.-smoothstep(88.,155.,abs(x-(633.-range*.33))):1.;
        vec3 bright=mix(white,vec3(.57,.55,.51),shot==1.?(1.-grayBand)*.90:0.);
        vec3 c=mix(bright,black,line);
        vec3 wake=vec3(0.);
        if(shot<1.5 && pt.x>195. && pt.x<575. && pt.y>433. && pt.y<512.)
          wake=disturbance(world.xz);
        vec2 uv=reflected.xy/reflected.w;
        float shift=(smoothNoise(vec2(x*.009,band))-0.5)*.015;
        vec3 mirror=texture2D(tDiffuse,uv+vec2(shift,.0016*wave+.0031*wake.x)).rgb;
        float value=dot(mirror,vec3(.21,.72,.07));
        float hero=smoothstep(408.,438.,y)*(1.-smoothstep(.065,.22,value));
        c=mix(c,black,hero*(1.-breakwater)*.94);
        if(shot<1.5) {
          vec2 center=shot<.5?vec2(430.,475.):vec2(362.+15.*sin(phase*.73),475.);
          vec2 d=pt-center; float r=length(d/vec2(1.,.19));
          // A passing pressure ridge pushes the existing woodcut contours apart.
          float ripple=sin(r*(shot<.5?.168:.207)-phase*2.8+.7*sin(atan(d.y,d.x)*5.)
            -1.25*min(1.,wake.x));
          float clipped=r+(1.4*sin(d.x*.05)+sin(d.y*.6))*2.8;
          float mask=(1.-smoothstep(shot<.5?69.:100.,shot<.5?105.:174.,clipped));
          if(shot==1.) {
            float fade=mask*(.74+.23*sin(d.x*.035)+.10*sin(atan(d.y,d.x)*7.));
            float crest=smoothstep(.04,.26,ripple-.38-.16*sin(r*.061));
            c=mix(c,mix(black,white,crest),smoothstep(.17,.66,fade));
          }
          else c=mix(c,black,mask*smoothstep(.64,.88,ripple)*.82);
        }
        c=mix(c,black,min(.94,.95*wake.z));
        c=mix(c,white,min(.86,wake.y));
        // Orthographic sight line in world space. Resolve the specular
        // return into the same carved lanes as the reflected silhouettes.
        vec3 view=normalize(vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z));
        vec3 slope=normalize(vec3(.038*wave,1.,.068*sin(band+phase)));
        float facing=clamp(abs(dot(slope,view)),0.,1.);
        float fresnel=.0204+.9796*pow(1.-facing,5.);
        float glint=smoothstep(.48,.87,wave+.14*sin(light))*(1.-hero);
        c=mix(c,white,glint*fresnel*.49);
        c*=.958+.042*fresnel+.049*sin(light)*(wave*.5+.5);
        if(pass==1.) c=vec3(.55,.59,.57);
        if(pass==2.) c=mix(vec3(.30),vec3(.7),step(.95,fract(x/20.))+step(.95,fract(world.z/20.)));
        if(pass==3.) c=vec3(.06,.36,.77);
        if(pass==4.) c=mix(vec3(.10),c,max(max(hero,line),min(1.,wake.y+wake.z)));
        if(pass==0. || pass==4.) {
          vec3 base=pass==4.?vec3(.10):vec3(.55,.59,.57)*(1.+.03*sin(light));
          c=clamp(mix(base,c,intensity),0.,1.);
        }
        gl_FragColor=vec4(c,1.);
      }`}})
  // Reflector clones the input uniforms. Update the material's live copies.
  const {stamps:{value:stamps},grains:{value:grains},key:{value:key}}=water.material.uniforms
  water.updateMarks=(frame,shot,light)=>{
    const active=marks(frame,shot)
    key.set(...lakeKey(light))
    for(let i=0;i<stamps.length;i++){
      const mark=active[i]
      if(!mark){stamps[i].w=0;continue}
      stamps[i].set(mark.x,mark.z,mark.radius,mark.energy)
      grains[i]=mark.grain
    }
  }
  water.rotation.x=-Math.PI/2
  water.position.z=3023
  // The reflection needs the original surfaces even when their visible ink
  // is suppressed in Effects. Avoid an offscreen pass on a still lake.
  const reflect=water.onBeforeRender
  water.onBeforeRender=function(renderer,scene,camera,...args){
    const {pass,intensity}=water.material.uniforms
    if(intensity.value===0 || (pass.value!==0 && pass.value!==4)) return
    const surfaces=new Set()
    if(pass.value===4)scene.traverseVisible(object=>{
      const uniform=object.material?.uniforms?.pass
      if(uniform && object!==water) {
        surfaces.add(uniform)
        uniform.value=0
      }
    })
    try {
      reflect.call(this,renderer,scene,camera,...args)
    } finally {
      for(const uniform of surfaces) uniform.value=4
    }
  }
  return water
}
export function mist(T) {
  const rng=random(60713), b=new Carving()
  const boundary=[[0,200],[280,214],[402,218],[500,238],[560,240],[640,230],[690,241],[759,216],[824,199],[945,214],[1270,186]]
  for(let i=0;i<815;i++) {
    const x=-180+rng()*1460, top=at(boundary,x)[0]
    const q=rng()**.70, y=top+q*(345-top)+8*Math.sin(.017*x)+rng()*8
    const size=(5+rng()**1.4*22)*(.68+.48*q)
    const shade=clamp(.62+q*.76+(rng()-.5)*.51,.49,1.)
    const col=paper.map(v=>v*shade)
    b.lens(x,y,155+q*88+rng()*27,size*1.65,size,size*1.15,col,5,7)
  }
  const m=new T.ShaderMaterial({vertexColors:true,side:T.FrontSide,depthWrite:true,
    uniforms:{clock:{value:0},light:{value:0},pass:{value:0},intensity:{value:1}},
    vertexShader:`varying vec3 pos,base,N;
      uniform float clock;
      void main(){pos=position;pos.x+=sin(clock*.36+position.z*.045)*2.2; base=color; N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}`,
    fragmentShader:`varying vec3 pos,base,N;uniform float clock,light,pass,intensity;
      float hash(vec3 x){return fract(sin(dot(x,vec3(57.3,127.7,73.5)))*43758.5);}
      void main(){float rim=smoothstep(.02,.81,abs(normalize(N).z));float grain=hash(floor(pos*.54));float alpha=rim*(.29+.49*grain);
        vec3 col=base*(.97+.05*grain+.045*sin(light));if(pass==1.)col=vec3(.65);if(pass==3.)col=vec3(.58,.13,.86);
        if(hash(floor(pos*1.31)+vec3(17.,39.,3.))>alpha*intensity)discard; gl_FragColor=vec4(col,1.);}`})
  return new T.Mesh(b.geometry(T),m)
}

export function margin(T) {
  const scene=new T.Scene(),camera=new T.Camera()
  const material=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{shot:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=vec2(uv.x,1.-uv.y)*vec2(960.,544.);gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 p;uniform float shot;
      float h(vec2 x){return fract(sin(dot(x,vec2(54.1,92.7)))*43758.54);}
      void main(){
        vec4 bounds=shot<.5?vec4(32.5,927.8,27.4,518.7):vec4(17.,949.,18.,527.5);
        float d=min(min(p.x-bounds.x,bounds.y-p.x),min(p.y-bounds.z,bounds.w-p.y));
        float noise=h(floor(p))-.5;d+=noise*.9+sin(p.x*.023+p.y*.019)*.65;
        vec3 base=vec3(.953,.928,.868)+noise*.024;
        vec3 col=mix(base,vec3(.041,.036,.032)+noise*.04,smoothstep(-.72,.65,d));
        gl_FragColor=vec4(col,1.-smoothstep(7.,8.4,d));}`})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false;scene.add(mesh)
  return {scene,camera,material}
}

// Shallow lens-shaped wave groups cross the print's lake in world space.
// Their measured crest profiles, thicknesses and translations carry across
// picture samples. The mirror still supplies the hull, toes and bank returns.
export function crests(T,groups,shot) {
  const mesh=new T.Group()
  const rubber=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
    uniforms:{light:{value:0},mode:{value:0},intensity:{value:1}},vertexShader:`
      varying vec3 colorOut,N;
      void main(){colorOut=color;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,fragmentShader:`varying vec3 colorOut,N;uniform float light,mode,intensity;
      void main(){vec3 color=colorOut*(1.+.11*sin(light)*abs(normalize(N).y));
        if(mode==1.) color=vec3(.57,.57,.55);
        if(mode==3.) color=vec3(.13,.54,.73);
        if(mode==0. || mode==4.) {
          vec3 base=mode==4.?vec3(.10):vec3(.55,.59,.57)*(1.+.03*sin(light));
          color=clamp(mix(base,color,intensity),0.,1.);
        }
        gl_FragColor=vec4(color,1.);}`})
  // One draw call per shot. Per-crest displacement is updated in this
  // buffer only when the sample changes.
  const b=new Carving(),samples=[]
  const z0=shot===0?.96235:shot===1?1.002:1, tx=[15.16,-1.07,0][shot], ty=[11.07,-.43,0][shot]
  const ring=Array.from({length:8},(_,k)=>{
    const a=k*Math.PI/4
    return [Math.cos(a),Math.sin(a)]
  })
  const slope=Math.tan(.23)
  for(const group of groups){
    const start=b.xyz.length/3
    const section=group.cross.map(([x,y,width])=>{
      const cx=(x-tx)/z0,cy=(y-ty)/z0
      return [cx,cy,lakeDepth(cy)+1.6,width/z0]
    })
    const c=group.tone?(shot===1?[186,181,169]:[241,235,220]):[13,12,10]
    let prev
    for(const [x,y,d,r] of section){
      const row=[]
      for(const [cos,sin] of ring){
        const yy=y+r*cos
        row.push(b.point([x,yy,lakeDepth(yy)+1.9+1.05*sin],c,5))
      }
      if(prev)for(let j=0;j<8;j++)b.quad(prev[j],row[j],row[(j+1)%8],prev[(j+1)%8])
      prev=row
    }
    samples.push({start,end:b.xyz.length/3,keys:group.motion})
  }
  const g=b.geometry(T),vertices=g.attributes.position,baseline=new Float32Array(vertices.array)
  const solid=new T.Mesh(g,rubber);solid.frustumCulled=false;mesh.add(solid)
  vertices.setUsage(T.DynamicDrawUsage)
  let previous
  return {mesh,update(frame,light,mode,intensity){
    rubber.uniforms.intensity.value=intensity
    rubber.uniforms.light.value=light;rubber.uniforms.mode.value=mode
    rubber.wireframe=mode===2
    if(previous===frame)return
    previous=frame
    let changed=false
    for(const sample of samples) {
      const {start,end,keys}=sample
      if(!keys.length) continue
      const [dx,dy]=at(keys,frame)
      if(dx===sample.dx&&dy===sample.dy)continue
      sample.dx=dx;sample.dy=dy;changed=true
      const x=dx/z0,y=dy/z0,z=y/slope
      for(let i=start;i<end;i++) {
        vertices.setXYZ(i,baseline[3*i]+x,baseline[3*i+1]-y,baseline[3*i+2]+z)
      }
    }
    if(changed)vertices.needsUpdate=true
  },dispose(){g.dispose();rubber.dispose()}}
}
