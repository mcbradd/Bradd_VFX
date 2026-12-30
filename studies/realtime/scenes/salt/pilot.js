import {loadStage,atmosphere,interpolate} from './base/stage.js?v=2'

import {pilotDesert} from './base/desert.js?v=3'

// Leave the UV split intact, but give both sides the same surface and tangent
// plane. The exported rear rings stop just short of the crown pole.
function closeShell(stage) {
  // The donor's lower lobes overlap the pressure coupling. Roll them up to
  // the raked neck plane, retaining a soft transition through the chin.
  const plane=(x,z)=>1.445+.238*(x-.09)+.085*(z+.90)
  for(const name of ['enamel-pressure-shell','interior-pressure-lining']){
    const pos=stage.groups.head.getObjectByName(name).geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      const lip=plane(x,z)
      const blend=stage.T.MathUtils.smoothstep(y,lip-.035,lip+.04)
      const taper=stage.T.MathUtils.smoothstep(y,1.475,1.565)
      pos.setXYZ(i,x+.006*(1-taper),lip+Math.max(0,y-lip)*blend,z)
    }
  }
  const {T,groups}=stage
  const seam=new T.Vector3(),other=new T.Vector3()
  function join(attr,start,count,normal=false) {
    seam.set(0,0,0)
    for(let i=0;i<count;i++)seam.add(other.fromBufferAttribute(attr,start+i))
    if(normal)seam.normalize()
    else seam.divideScalar(count)
    for(let i=0;i<count;i++)attr.setXYZ(start+i,seam.x,seam.y,seam.z)
  }
  for(const name of ['enamel-pressure-shell','interior-pressure-lining']){
    const geo=groups.head.getObjectByName(name).geometry
    const pos=geo.attributes.position
    for(const attr of [pos,geo.attributes.normal]){
      for(let i=0;i<pos.count-193;i+=193){
        seam.fromBufferAttribute(attr,i).lerp(other.fromBufferAttribute(attr,i+192),.5)
        if(attr!==pos)seam.normalize()
        for(const j of [i,i+192])attr.setXYZ(j,seam.x,seam.y,seam.z)
      }
      join(attr,pos.count-193,193,attr!==pos)
      if(attr===pos)geo.computeVertexNormals()
    }
  }
  const seal=groups.head.getObjectByName('woven-pressure-gasket').geometry
  const lining=groups.head.getObjectByName('interior-pressure-lining').geometry
  const ring=seal.attributes.position
  for(let j=0;j<193;j++)ring.copyAt(ring.count-193+j,lining.attributes.position,j)
  seal.computeVertexNormals()
  groups.head.getObjectByName('enamel-pressure-shell').material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=vMapUv;
      float blend=.5*(1.-smoothstep(0.,.024,min(uv.x,1.-uv.x)));
      vec3 paint=mix(texture2D(map,uv).rgb,texture2D(map,vec2(1.-uv.x,uv.y)).rgb,blend);
      // The rear edge of the photographed enamel ends inside the UV chart.
      // Feather the change in exposure into the continuation of the shell.
      float back=smoothstep(.055,.13,uv.x)*(1.-smoothstep(.43,.54,uv.x));
      float band=1.-smoothstep(.018,.15,abs(uv.y-.56));
      vec3 lit=texture2D(map,vec2(uv.x,.69+.17*(uv.y-.56))).rgb;
      vec3 shaded=texture2D(map,vec2(uv.x,.425+.12*(uv.y-.56))).rgb;
      paint=mix(paint,mix(shaded,lit,smoothstep(.42,.70,uv.y)),back*band);
      diffuseColor.rgb*=paint*vec3(.82,.64,.52);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float abrasion=smoothstep(.16,.36,paint.g-.53*paint.r);
      roughnessFactor=mix(roughnessFactor,.58,abrasion);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(metalnessFactor,.5,abrasion);
    `)
  }
  const metal=new T.MeshPhysicalMaterial({color:0x454643,metalness:.62,roughness:.29,envMapIntensity:.94})
  const gasket=new T.MeshStandardMaterial({color:0x161719,roughness:.78})
  const add=(name,geometry,material)=>{
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    return stage.register(mesh,material,'head')
  }
  // The neck retainer and rubber liner follow the same plane as the shell.
  const lip=[]
  for(let i=0;i<128;i++){
    const a=i*Math.PI/64
    const x=.247+.181*Math.cos(a)+.045*Math.sin(a)
    const z=-.954+.176*Math.sin(a)-.06*Math.cos(a)
    lip.push(new T.Vector3(x,plane(x,z),z))
  }
  const neck=new T.CatmullRomCurve3(lip,true)
  add('neck-retaining-ring',new T.TubeGeometry(neck,160,.0062,14,true),metal)
  const sealRing=add('neck-rubber',new T.TubeGeometry(neck,160,.006,14,true),gasket)
  sealRing.position.y=-.007
  // Close the underside of the helmet and leave a stepped opening for
  // the flexible neck seal. The recessed cap hides the clipped donor edges.
  const cap=new T.BufferGeometry(),vertices=[],indices=[]
  const seat=new T.Vector3(.25,1.445,-.975)
  for(let i=0;i<lip.length;i++){
    const outer=lip[i].clone().multiplyScalar(1.03).addScaledVector(seat,-.03)
    const inner=outer.clone().lerp(seat,.51)
    outer.y-=.009
    inner.y-=.009
    vertices.push(...outer.toArray(),...inner.toArray())
    const a=i*2,b=(a+2)%(lip.length*2)
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  cap.setIndex(indices)
  cap.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  cap.computeVertexNormals()
  const base=new T.MeshStandardMaterial({color:0x232526,metalness:.38,roughness:.52,side:T.DoubleSide})
  add('recessed-neck-plate',cap,base)
  const ribs=new T.MeshStandardMaterial({color:0x1c1b19,roughness:.8})
  const bellows=new T.CylinderGeometry(.104,.093,.116,64,16)
  const verticesOfBellows=bellows.attributes.position
  for(let i=0;i<verticesOfBellows.count;i++){
    const y=verticesOfBellows.getY(i),x=verticesOfBellows.getX(i),z=verticesOfBellows.getZ(i)
    const depth=1+.028*Math.cos(250*y)
    verticesOfBellows.setXYZ(i,x*depth,y+.21*x+.05*z,z*depth)
  }
  bellows.computeVertexNormals()
  add('pressure-neck-bellows',bellows,ribs).position.set(.255,1.418,-.992)
  const rimPath=[]
  for(let i=0;i<192;i++)rimPath.push(new T.Vector3().fromBufferAttribute(ring,i))
  const visor=new T.CatmullRomCurve3(rimPath,true)
  add('visor-retainer',new T.TubeGeometry(visor,192,.0041,12,true),metal)
  // A cylindrical inlet faces out through the chin plate. Each collar is
  // concentric with the valve bore, including the recessed filter cap.
  const axis=new T.Vector3(-.74,.11,.67).normalize()
  const origin=new T.Vector3(.087,1.464,-.87)
  const valve=(name,r,depth,offset,mat)=>{
    const m=add(name,new T.CylinderGeometry(r,r,depth,48),mat)
    m.position.copy(origin).addScaledVector(axis,offset)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis)
  }
  valve('inlet-mount',.030,.013,.002,gasket)
  valve('inlet-collar',.027,.019,.015,metal)
  valve('inlet-filter',.024,.007,.027,gasket)
  valve('inlet-cap',.018,.004,.031,metal)
  const brass=new T.MeshPhysicalMaterial({color:0xa68759,metalness:.64,roughness:.28,envMapIntensity:1.1})
  valve('inlet-lock',.028,.003,.011,brass)
  valve('inlet-screen',.014,.002,.034,gasket)
  const bit=new T.Vector3().crossVectors(axis,new T.Vector3(0,1,0)).normalize()
  const perpendicular=new T.Vector3().crossVectors(bit,axis)
  for(let i=0;i<6;i++){
    const stud=add('inlet-stud',new T.SphereGeometry(.0024,12,8),brass)
    stud.position.copy(origin).addScaledVector(axis,.034).addScaledVector(bit,.016*Math.sin(i*Math.PI/3)).addScaledVector(perpendicular,.016*Math.cos(i*Math.PI/3))
  }
  groups.head.getObjectByName('far-ear-service-cover').position.set(-.002,0,-.005)
}

function skin(stage) {
  const {T,groups}=stage
  const face=stage.groups.head.getObjectByName('pilot-head')
  // Run the padded seal along the actual outer face loop. The cloth backing
  // meets it behind the jaw and temples even when seen from under the chin.
  const loop=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,
    152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
  const path=loop.map(i=>new T.Vector3().fromBufferAttribute(face.geometry.attributes.position,i))
  const tube=new T.TubeGeometry(new T.CatmullRomCurve3(path,true),144,.016,16,true)
  const liner=groups.head.getObjectByName('pressure-coif')
  const trim=new T.Mesh(tube,liner.material)
  trim.name='coif-piping'
  stage.register(trim,trim.material,'head')
  face.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      // Extend adjacent skin into the atlas margins and soften light under
      // the coif. Leave the eye sockets, brows and mouth untouched.
      vec2 uv=vMapUv;
      float temple=abs(uv.x-.5);
      float brow=.213+.44*temple*temple;
      float top=1.-smoothstep(brow-.042,brow+.068,uv.y);
      float side=smoothstep(.286,.387,temple);
      float chin=smoothstep(.66,.759,uv.y);
      vec2 interior=vec2(clamp(uv.x,.207,.793),clamp(uv.y,brow+.012,.687));
      vec3 adjacent=textureLod(map,interior,5.).rgb;
      vec3 tone=mix(adjacent,vec3(.34,.19,.12),.49);
      float edge=max(top,max(side,chin));
      vec3 skinColor=mix(texture2D(map,uv).rgb,tone,edge);
      float distanceToLiner=length((uv-vec2(.5,.491))*vec2(1.87,2.4));
      float occlusion=1.-.82*smoothstep(.59,.94,distanceToLiner);
      diffuseColor.rgb*=skinColor*(1.-.25*edge*edge)*occlusion*vec3(.92,.90,.89);
    `)
  }
}

function fitGarment(stage) {
  const {T,groups}=stage
  const part=name=>groups.suit.getObjectByName(name)
  // Give the shoulder yoke a full cross section and turn its top inward
  // under the collar. Extend the existing canvas weave across the back.
  const suit=part('canvas-pressure-suit')
  const canvas=suit.geometry.attributes.position
  for(let i=0;i<canvas.count;i++){
    const t=Math.floor(i/118)/120, a=(i%118)*2*Math.PI/117
    const tuck=T.MathUtils.smoothstep(t,0,.065)
    const z=canvas.getZ(i)-.011*Math.cos(a)*T.MathUtils.smoothstep(t,.01,.24)
    canvas.setXYZ(i,T.MathUtils.lerp(.276,canvas.getX(i),tuck),canvas.getY(i)+.014*(1-tuck),
      T.MathUtils.lerp(-1,z,tuck))
  }
  suit.geometry.computeVertexNormals()
  suit.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=vMapUv;
      vec3 cloth=texture2D(map,vec2(.139+.124*sin(uv.x*12.566),.52+.41*uv.y)).rgb;
      float yoke=smoothstep(.012,.075,uv.y)*(1.-smoothstep(.38,.62,uv.y));
      float strap=smoothstep(.20,.24,uv.x)*(1.-smoothstep(.71,.78,uv.x));
      vec2 local=vec2(uv.x,min(uv.y,.39));
      vec3 fabric=mix(cloth,texture2D(map,local).rgb,yoke*strap);
      float weave=sin(uv.x*1650.)*sin(uv.y*1950.);
      weave*=1.-smoothstep(.25,1.,max(fwidth(uv.x)*1650.,fwidth(uv.y)*1950.));
      diffuseColor.rgb*=fabric*(.95+.054*weave);
    `)
  }
  // The neckerchief runs continuously around the collar. The pleats descend
  // toward the front knot, where the two layers gather against the chest.
  const wrap=part('knotted-neck-wrap').geometry
  for(let i=0;i<wrap.attributes.position.count;i++){
    const u=(i%118)/117,t=Math.floor(i/118)/74,a=2*Math.PI*(u-.5)
    const s=Math.sin(a),c=Math.cos(a)
    const knot=Math.exp(-5*(1-c))
    const fold=Math.sin(20*t+2*s+1.5*Math.cos(3*a))*.006+Math.sin(39*t-4*s)*.002
    const radius=.122+.032*Math.sin(t*Math.PI)+fold+.05*t*knot
    const x=.268-.88*radius*c+.033*s
    const y=1.475-.127*t-.14*knot*t+.035*s*Math.sin(Math.PI*t)+.004*Math.sin(4*a)
    const z=-1.014+.062*c+(.137+fold)*s
    const rim=T.MathUtils.smoothstep(t,0,.072)
    wrap.attributes.position.setXYZ(i,T.MathUtils.lerp(.245,x,rim),y,T.MathUtils.lerp(-.99,z,rim))
    wrap.attributes.uv.setXY(i,u,t)
  }
  wrap.computeVertexNormals()
  const tail=part('scarf-tail')
  tail.position.set(-.061,-.006,.042)
  const neck=part('knotted-neck-wrap')
  neck.material.color.setRGB(.73,.67,.63)
  const knot=new T.Mesh(new T.SphereGeometry(1,30,20),neck.material)
  knot.name='scarf-knot'
  knot.position.set(.144,1.352,-.885)
  knot.scale.set(.021,.023,.019)
  stage.register(knot,knot.material,'suit')
  // The folded end hangs from the knot and follows the moving yoke.
  const fold=new T.CatmullRomCurve3([
    new T.Vector3(.147,1.361,-.889),new T.Vector3(.131,1.335,-.891),
    new T.Vector3(.119,1.284,-.875),new T.Vector3(.111,1.228,-.883)])
  const strip=new T.TubeGeometry(fold,32,.012,20)
  const border=strip.attributes.position
  const center=new T.Vector3()
  for(let i=0;i<border.count;i++){
    const t=strip.attributes.uv.getX(i)
    const rel=border.getX(i)-fold.getPointAt(t,center).x
    border.setX(i,border.getX(i)+rel*(.32+1.48*t))
  }
  strip.computeVertexNormals()
  const scarf=new T.Mesh(strip,neck.material)
  scarf.name='hanging-neckerchief'
  stage.register(scarf,scarf.material,'suit')
  // Both hoses follow the harness over the shoulder and end inside the
  // canvas, with crimped metal ferrules along each run.
  const routes=[
    ['air-return-hose',[[.315,1.146,-.90],[.297,1.221,-.871],[.303,1.30,-.843],[.324,1.35,-.829],[.378,1.39,-.83],[.427,1.408,-.846],[.494,1.399,-.873],[.603,1.348,-.96],[.514,1.245,-1.08],[.36,1.18,-1.063]]],
    ['air-supply-hose',[[.065,1.13,-1.024],[.019,1.202,-1.03],[.040,1.256,-1.01],[.077,1.318,-1.0],[.119,1.37,-.99],[.159,1.397,-.99],[.231,1.399,-1.029],[.274,1.352,-1.076],[.28,1.229,-1.058]]]
  ]
  for(const [name,path] of routes){
    const hose=part(name)
    hose.material.color.setScalar(.83)
    hose.material.roughness=.61
    hose.material.metalness=.11
    hose.material.specularIntensity=.24
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
    const tube=new T.TubeGeometry(curve,480,name==='air-supply-hose'?.011:.009,16)
    const {position,normal,uv}=tube.attributes
    const v=new T.Vector3(),n=new T.Vector3()
    for(let i=0;i<position.count;i++){
      const t=uv.getX(i),rib=Math.cos(t*264*Math.PI)
      v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i),.0011*rib)
      position.setXYZ(i,v.x,v.y,v.z)
      uv.setXY(i,.25+.13*uv.getY(i),.08+.69*t)
    }
    tube.computeVertexNormals()
    hose.geometry=tube;stage.retain(tube)
    for(const t of [.12,.88]){
      const metal=new T.MeshStandardMaterial({color:0x655d4f,metalness:.54,roughness:.36})
      const ferrule=new T.Mesh(new T.CylinderGeometry(.012,.012,.021,24),metal)
      ferrule.name=name+'-crimp'
      ferrule.position.copy(curve.getPointAt(t))
      ferrule.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),curve.getTangentAt(t))
      stage.register(ferrule,metal,'suit')
    }
  }
}

function pressureGlass(stage,optics) {
  const {T,groups,retain}=stage
  const geometry=new T.BufferGeometry()
  // Form a convex lens in the rim's local frame. Blend the residual depth
  // of the asymmetric gasket into the outer rings, meeting it point for point.
  const rim=groups.head.getObjectByName('woven-pressure-gasket').geometry.attributes.position
  const center=new T.Vector3(.11247,1.63371,-.8736)
  const front=new T.Vector3(-.92,.0125,.39145).normalize()
  const across=new T.Vector3(.3914,-.00775,.92).normalize()
  const up=front.clone().cross(across).normalize()
  const v=new T.Vector3(),position=new T.Float32BufferAttribute(optics.glass,3)
  const rings=position.count/193-1
  for(let i=0;i<position.count;i++){
    const r=Math.floor(i/193)/rings
    v.fromBufferAttribute(rim,i%193).sub(center)
    const x=v.dot(across),y=v.dot(up)
    const curvature=5.55*x*x+5*y*y+.25*x*y
    const depth=v.dot(front)
    const slope=-.10*x+.009*y
    const sag=.094+slope*r-curvature*r*r+(depth-.094-slope+curvature)*r**3
    v.multiplyScalar(r).addScaledVector(front,sag-r*depth).add(center)
    position.setXYZ(i,v.x,v.y,v.z)
  }
  geometry.setAttribute('position',position)
  geometry.setIndex(optics.tri);geometry.computeVertexNormals()
  const normals=geometry.attributes.normal
  v.copy(front).addScaledVector(across,.185).addScaledVector(up,-.009).normalize().negate()
  for(let i=0;i<193;i++)normals.setXYZ(i,v.x,v.y,v.z)
  for(let i=193;i<position.count;i+=193){
    v.fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,i+192)).normalize()
    for(const j of [i,i+192])normals.setXYZ(j,v.x,v.y,v.z)
  }
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{
    intensity:{value:1},lightDir:{value:new T.Vector3()},mode:{value:0}
  },vertexShader:`varying vec3 p;varying vec3 n;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform float intensity;varying vec3 p;varying vec3 n;uniform vec3 lightDir;uniform float mode;
    void main(){
      vec3 v=normalize(cameraPosition-p),N=normalize(n);if(dot(N,v)<0.)N=-N;
      vec3 reflected=reflect(-v,N);
      float f=.041+.42*pow(1.-abs(dot(v,N)),4.);
      vec3 env=mix(vec3(.23,.162,.115),vec3(.15,.36,.45),smoothstep(-.17,.17,reflected.y));
      env+=vec3(.22,.28,.31)*pow(1.-abs(dot(v,N)),8.);
      float glint=pow(max(0.,dot(reflected,lightDir)),240.);
      float broad=pow(max(0.,dot(reflected,lightDir)),35.);
      vec3 c=env*.72+glint*1.24+vec3(.82,.72,.48)*broad*.36;
      if(mode==3.)c=vec3(.02,.45,.73);
      float alpha=clamp(f+glint*.66+broad*.18,.018,.68);
      gl_FragColor=vec4(c,alpha*intensity);
      #include <colorspace_fragment>
    }`})
  const glass=new T.Mesh(geometry,material);glass.name='curved-pressure-visor';glass.renderOrder=10;groups.head.add(glass);retain(material,geometry)
  return pose=>{
    const u=material.uniforms;glass.visible=pose.pass!=='mesh'&&pose.intensity>0;u.intensity.value=pose.intensity;u.mode.value=['final','clay','mesh','ids','effects'].indexOf(pose.pass)
    u.lightDir.value.set(-.62,.59,.51).normalize().applyAxisAngle(new T.Vector3(0,1,0),pose.light)
  }
}

async function loadOptics({json,texture}){
  const optics=await json('optics.json')
  const lids=await Promise.all(optics.eyes.map(({name})=>Promise.all([
    texture(name+'-upper-lid.webp'),texture(name+'-lower-lid.webp')
  ])))
  return {optics,lids}
}

// Each cornea is a complete sphere set behind the eyelid opening. The margin
// sweeps over that sphere from two fixed canthi as the levator relaxes.
function eyes(stage,optics) {
  const {T}=stage, controls=[]
  for(const [index,data] of optics.eyes.entries()){
    const vec=k=>new T.Vector3(...data[k])
    const L=vec('left'),R=vec('right'),U=vec('top'),D=vec('lower')
    const x=R.clone().sub(L).normalize(),y=U.clone().sub(D).normalize()
    const z=x.clone().cross(y).normalize();if(z.z<0)z.negate()
    y.crossVectors(z,x).normalize()
    const width=R.distanceTo(L)*.5,hei=U.distanceTo(D)*.5,opening=U.clone().lerp(D,.5)
    const ctr=opening.clone().addScaledVector(z,-width*.925)
    const group=new T.Group();group.position.copy(ctr)
    group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
    stage.groups.head.add(group)
    const ball=new T.Mesh(new T.SphereGeometry(width,48,36),new T.MeshPhysicalMaterial({
      roughness:.22,specularIntensity:.26}))
    ball.name=data.name+'-cornea'
    // The two eyelid openings lie on different planes across the face.
    ball.rotation.y=data.name==='near'?-.112:.14
    // Pigment lies underneath a stable corneal highlight and follows the eye.
    const color=ball.material
    color.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 ocularNormal;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nocularNormal=normalize(position);')
      shader.fragmentShader='varying vec3 ocularNormal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 eye=normalize(ocularNormal);
        float r=distance(eye,normalize(vec3(-.034,.028,1.)));
        float a=atan(eye.y,eye.x+.16);
        float fiber=.5+.5*sin(47.*a+8.*sin(13.*a)+18.*r);
        vec3 iris=mix(vec3(.054,.034,.018),vec3(.21,.149,.068),fiber);
        iris=mix(vec3(.015,.011,.009),iris,1.-smoothstep(.238,.321,r));
        iris=mix(vec3(.006,.005,.004),iris,smoothstep(.117,.147,r));
        float shade=1.-.67*smoothstep(-.04,.26,eye.y);
        diffuseColor.rgb=mix(iris,vec3(.37,.29,.238),smoothstep(.305,.355,r))*shade;
        float gleam=distance(eye,normalize(vec3(-.11,.091,1.)));
        diffuseColor.rgb+=vec3(1.2,1.14,1.02)*(1.-smoothstep(.021,.086,gleam));
      `)
    }
    stage.register(ball,color,'head');group.add(ball)
    const span=45,rows=8
    function lid(upper){
      const pts=new Float32Array(span*rows*3),uv=new Float32Array(span*rows*2),indices=[]
      const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(pts,3)
      for(let j=0;j<rows-1;j++)for(let i=0;i<span-1;i++){
        const k=j*span+i;indices.push(k,k+span,k+1,k+1,k+span,k+span+1)
      }
      for(let j=0;j<rows;j++)for(let i=0;i<span;i++)uv.set([i/(span-1),j/(rows-1)],(j*span+i)*2)
      geo.setIndex(indices);geo.setAttribute('position',attr);geo.setAttribute('uv',new T.BufferAttribute(uv,2))
      const map=stage.extras.lids[index][upper?0:1]
      const m=new T.MeshStandardMaterial({map,roughness:.87,side:T.DoubleSide,envMapIntensity:.02})
      m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float margin=smoothstep(.02,.14,vMapUv.y);
          diffuseColor.rgb=mix(vec3(.029,.014,.009),diffuseColor.rgb*vec3(1.34,.93,.78),margin);
        `)
      }
      const mesh=new T.Mesh(geo,m);mesh.name=data.name+(upper?'-upper-lid':'-lower-lid')
      stage.register(mesh,m,'head');group.add(mesh)
      return amount=>{
        for(let i=0;i<span;i++){
          const t=i/(span-1)*2-1,arc=Math.sqrt(Math.max(0,1-t*t))
          const margin=(upper?hei*(.72-1.64*amount):-hei*.82)*arc
          for(let j=0;j<rows;j++){
            const s=j/(rows-1),px=t*width*.971
            const py=margin*(1-s)+(upper?1:-1)*width*.91*arc*s
            const pz=Math.sqrt(Math.max(.0000006,width*width-px*px-py*py))+.00042
            attr.setXYZ(j*span+i,px,py,pz)
          }
        }
        attr.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()
      }
    }
    controls.push(lid(true),lid(false))
  }
  const keys=[[66,0],[107,.04],[119,.66],[121,.91],[125,.95],[127,.88],[131,.77],[137,.63]]
  let previous
  return frame=>{
    const closure=interpolate(keys,frame)[1]
    if(closure===previous)return
    for(const move of controls)move(closure)
    previous=closure
  }
}
export async function createShot(context){
  const stage=await loadStage(context,'pilot',loadOptics)
  let glass,lids
  try{
    const {optics}=stage.extras
    closeShell(stage);skin(stage);fitGarment(stage)
    glass=pressureGlass(stage,optics);lids=eyes(stage,optics)
  }
  catch(error){stage.dispose();throw error}
  const sky=atmosphere(stage,true),desert=pilotDesert(stage)
  const {scene,camera,orbitTarget}=stage
  return {scene,camera,orbitTarget,update(pose){
    stage.update(pose)
    const body=interpolate(stage.motion.garment,pose.frame)
    stage.groups.suit.position.fromArray(body,1);stage.groups.suit.quaternion.fromArray(body,4).normalize()
    sky(pose);desert(pose);glass(pose);lids(pose.frame)
  },dispose:stage.dispose}
}
