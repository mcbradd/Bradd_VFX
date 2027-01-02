// The shore survey is in world coordinates. Sample the rebuilt surface so
// rocks and salt deposits stay seated when the camera turns around.
export function deposits(stage,contacts){
  const {T,groups,retain,scene}=stage
  const bank=groups.set.getObjectByName('tidal-bar')
  const dune=groups.set.getObjectByName('wind-cut-dunes')
  // Two asymmetric dune crests. Long windward slopes feed a much shorter
  // slip face. Keep the break in slope visible in the reflected view too.
  function crest(name,x,y,z,width,back,front){
    const triangles=[],colors=[]
    const peak=[x,y,z],bend=[x-2.85,y*.81,z+front*.24]
    const l=[x-width,-.5,z+back*.11],r=[x+width,-.5,z-back*.1]
    const tail=[x-width*.35,-.5,z-back],toe=[x+width*.38,-.5,z+front]
    const skirt=[x-width*.67,-.5,z+front*.81]
    function facet(a,b,c,tint){
      triangles.push(...a,...b,...c)
      const color=new T.Color(tint)
      for(let i=0;i<3;i++)colors.push(...color.toArray())
    }
    facet(peak,l,tail,0xf2c481);facet(peak,tail,r,0xe0af78)
    facet(peak,r,bend,0xbf946d);facet(bend,r,toe,0xc7996e)
    facet(peak,bend,l,0xf4c680);facet(l,bend,skirt,0xf0bd77)
    facet(bend,toe,skirt,0xf0be80)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(triangles,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1})
    const ridge=new T.Mesh(geo,m);ridge.name=name;stage.register(ridge,m)
  }
  crest('Western slip face',-62,5.65,-110,30,25,22)
  crest('Inland slip face',-39,4.55,-117,28,33,21)
  const surface=bank.geometry.attributes.position
  const dunePosition=dune.geometry.attributes.position
  // Retain the primary ridgeline and break up the regular low folds on its flanks.
  for(let i=0;i<dunePosition.count;i++){
    const x=dunePosition.getX(i),z=dunePosition.getZ(i)
    const y=dunePosition.getY(i)
    const far=T.MathUtils.smoothstep(-z,83,122)
    const flank=1-T.MathUtils.smoothstep(x,-45,-13)
    const shape=Math.sin(x*.13+.12*z)+.53*Math.sin(x*.33-z*.063)
    dunePosition.setY(i,y*(1-.74*far*flank)+far*flank*shape*.47*T.MathUtils.smoothstep(y,-.06,2))
  }
  dune.geometry.computeVertexNormals()
  dune.geometry.computeBoundingSphere()
  const rng=i=>{const x=Math.sin(57.8*i+19)*34847.23;return x-Math.floor(x)}
  // Shadow and mineral deposits are evaluated on the receiving geometry,
  // including the sloping pedestals and the narrow wet fringe.
  const turn={value:0},shoreOffset={value:0}
  for(const mesh of [bank,dune]){
    const m=mesh.material,old=m.onBeforeCompile
    m.onBeforeCompile=shader=>{
      old(shader)
      shader.uniforms.turn=turn
      if(mesh===bank){
        shader.uniforms.shoreOffset=shoreOffset
        shader.uniforms.boots={value:contacts}
      }
      shader.fragmentShader='uniform float turn;\n'+(mesh===bank?'uniform float shoreOffset; uniform vec3 boots[2];\n':'')+shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',`
        vec2 point=bankPoint.xz;
        vec2 light=vec2(cos(turn),-sin(turn));
        float occlusion=0.;
        for(int i=0;i<2;i++){
          vec2 origin=i==0?vec2(-31.9,-70.0):vec2(-3.4,-56.55);
          vec2 delta=point-origin;
          float along=dot(delta,light),side=dot(delta,vec2(-light.y,light.x));
          float extent=i==0?11.8:7.2;
          float span=1.64+max(0.,along)*.58;
          float edge=1.-smoothstep(span-.25,span+.25,abs(side+.13*along));
          occlusion=max(occlusion,edge*smoothstep(-.8,.4,along)*(1.-smoothstep(extent-1.,extent+1.,along)));
        }

        ${mesh===bank?`
          // Sand is smoother and warmer beyond the high-water line.
          float dry=smoothstep(5.,17.,edgeDistance);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.489,.26),.72*dry);
          float crustLine=edgeDistance-shoreOffset+.23*(fb(point*4.)-.5);
          // Only the damp margin reacts to the wind pulse. The dry
          // mineral islands and clasts remain anchored to the survey.
          float wetEdge=1.-smoothstep(.02,.31,abs(crustLine));
          float wash=smoothstep(.3,2.3,edgeDistance)*(1.-smoothstep(4.,9.,edgeDistance));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.325,.197),wash*.78);
          float saltFoam=1.-smoothstep(.14,.40,crustLine);
          float shelf=fb(point*vec2(.64,1.5)+fb(point*2.)*1.2);
          float islands=smoothstep(.49,.58,shelf)*(1.-smoothstep(1.,6.,edgeDistance));
          float chips=1.-smoothstep(.01,.15,abs(crustLine-.48));
          float saltMix=max(saltFoam,max(islands*.93,chips*.53));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.80,.65),saltMix);
          diffuseColor.rgb*=1.-.13*wetEdge;
          for(int k=0;k<2;k++){
            vec2 local=(point-boots[k].xy)/vec2(.12,.19);
            float contact=exp(-1.7*dot(local,local));
            diffuseColor.rgb*=1.-boots[k].z*contact;
          }
          diffuseColor.rgb*=1.-.19*clamp(1.-edgeDistance/2.,0.,1.)*(1.-saltMix);
        `:`
          float west=(1.-smoothstep(-16.,-1.,point.x))*smoothstep(41.,66.,-point.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.53,.245),west*.83);

          float flankRidge=smoothstep(2.,7.,bankPoint.y)*smoothstep(82.,119.,-point.y);
          float slope=clamp(dot(normalize(cross(dFdx(bankPoint),dFdy(bankPoint))),vec3(.85,.35,.39)),0.,1.);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.57,.59)+vec3(.66,.63,.55)*slope,flankRidge*.82);
        `}
        diffuseColor.rgb*=mix(vec3(1.),vec3(.089,.125,.205),occlusion*.94);
        #include <roughnessmap_fragment>
        ${mesh===bank?'roughnessFactor=mix(roughnessFactor,.52,.65*wetEdge);':''}`)
    }
    m.customProgramCacheKey=()=>mesh.name+'-salt-deposit'
  }
  const clasts=new T.IcosahedronGeometry(1,0)
  const material=new T.MeshStandardMaterial({roughness:.93,flatShading:true})
  const batch=new T.InstancedMesh(clasts,material,845)
  const dummy=new T.Object3D()
  let count=0
  function stone(x,y,z,r,c){
    dummy.position.set(x,y,z)
    dummy.scale.set(r*(.92+rng(count)*.46),r*(.55+rng(count+2)*.53),r*.92)
    dummy.rotation.set(rng(count+4),rng(count+7)*6.28,rng(count+5))
    dummy.updateMatrix()
    batch.setMatrixAt(count,dummy.matrix)
    batch.setColorAt(count++,new T.Color(c))
  }
  for(let i=0;i<615;i++){
    const k=Math.floor(135+rng(i)*126)
    const pos=k*87
    const x=surface.getX(pos),z=surface.getZ(pos)
    const size=(.009+.046*rng(i+71)**3)*Math.max(.45,-z/21)
    stone(x,.019,z-.10-rng(i+220)*.32,size,rng(i+3)>.76?0x3a5d61:0xece6c8)
  }
  for(const [x,z,r] of [[3.78,-14.9,.18],[1.1,-17.8,.07],[1.52,-17.65,.086],[-2,-20.8,.09],[7.2,-11.5,.12],[8,-10.9,.087]]){
    stone(x,.045,z,r,0x365963)
    stone(x-r*.51,.065,z-.05,r*.82,0xe4dfc7)
  }
  const samples=[]
  for(const [x,z,r] of [[19,-48,.32],[22,-46,.41],[24,-47,.31],[25,-46,.16],[17,-49,.19],[-10,-58,.18],[-9,-58,.14],[-8,-58,.13],[-31,-69,.18]]){
    for(let i=0;i<10;i++){
      const X=x+2*(rng(i+x)-.5),Z=z+1.5*(rng(i+z)-.5)
      samples.push({x:X,z:Z,r:r*(i===0?1:rng(i+z)*.38),color:i%3===2?0xd7bd9d:0x553729})
    }
  }
  for(let i=0;i<80;i++){
    const x=-34+6*rng(i+124),z=-70+1.6*rng(i+71)
    samples.push({x,z,r:i%8===0?.192:.065,color:i%5?0x78472d:0xffdf9f})
  }
  sampleHeights(T,[bank,dune],samples)
  for(const {x,y,z,r,color} of samples)stone(x,y??0,z,r,color)
  batch.count=count
  scene.add(batch)
  retain(clasts,material,batch)
  return (pose,tide)=>{
    turn.value=pose.light
    shoreOffset.value=tide.shoreOffset*Math.min(1,pose.intensity)
    batch.visible=pose.pass==='final'
  }
}

// Both rebuilt meshes are double-sided indexed triangles in world space.
// Bin the rays, not the geometry. One pass over each surface gives every
// vertical ray its nearest hit, even where the dune overlaps the bank.
function sampleHeights(T,meshes,samples){
  const bins=new Map()
  let low=Infinity,high=-Infinity
  for(const point of samples){
    const key=Math.floor(point.x)
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(point)
    low=Math.min(low,key)
    high=Math.max(high,key)
  }
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3()
  for(const {geometry} of meshes){
    const ids=geometry.index.array,p=geometry.attributes.position.array
    for(let i=0;i<ids.length;i+=3){
      const u=3*ids[i],v=3*ids[i+1],w=3*ids[i+2]
      const left=Math.min(p[u],p[v],p[w]),right=Math.max(p[u],p[v],p[w])
      const end=Math.min(high,Math.floor(right))
      for(let key=Math.max(low,Math.floor(left));key<=end;key++){
        const bin=bins.get(key)
        if(!bin)continue
        const front=Math.min(p[u+2],p[v+2],p[w+2]),back=Math.max(p[u+2],p[v+2],p[w+2])
        for(const point of bin){
          const {x,z}=point
          if(x<left||x>right||z<front||z>back)continue
          ray.origin.set(x,35,z)
          if(ray.intersectTriangle(a.fromArray(p,u),b.fromArray(p,v),c.fromArray(p,w),false,hit))
            point.y=Math.max(point.y??-Infinity,hit.y)
        }
      }
    }
  }
}
