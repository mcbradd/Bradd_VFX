// Tailoring in the garment's bind space. The head group supplies all
// tracking and orbit transforms, including the original suit scale.
export function dress(stage,bust){
  const {T,groups}=stage
  const {sin,cos,PI}=Math
  const smooth=T.MathUtils.smoothstep
  const mount=(name,geo,mat)=>{
    const piece=new T.Mesh(geo,mat)
    piece.name=name
    piece.position.copy(bust.position)
    piece.scale.copy(bust.scale)
    stage.register(piece,mat)
    return piece
  }
  const finish=(color,metalness=0,roughness=.88)=>new T.MeshStandardMaterial({
    color,metalness,roughness,side:T.DoubleSide
  })
  const brass=finish(0xb09a77,.58,.46)
  const steel=finish(0x645f53,.63,.43)
  const rubber=finish(0x574e40,.32,.35)
  rubber.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 conduit;\n'+s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      conduit=uv;
    `)
    s.fragmentShader='varying vec2 conduit;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float rib=cos(conduit.x*565.48668);
      outgoingLight*=.84+.34*rib;
      #include <opaque_fragment>
    `)
  }
  const braid=finish(0x655e4e,.24,.65)
  const canvas=finish(0xb49c77)
  const weave=canvas.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 fabricUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfabricUV=uv;')
    shader.fragmentShader='varying vec2 fabricUV;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 xy=fabricUV*vec2(255.,520.);
      float twill=sin(xy.x+xy.y)*sin(xy.y-xy.x);
      float grain=sin(3.17*xy.x+sin(xy.y*.07))*sin(xy.y*2.21);
      float wear=sin(xy.y*.15+sin(xy.x*.08))+sin(xy.x*.11+sin(xy.y*.15));
      float fade=smoothstep(.1,4.,max(fwidth(xy.x),fwidth(xy.y)));
      diffuseColor.rgb*=.92+.045*wear+(.14*twill+.074*grain)*(1.-fade);
      diffuseColor.rgb*=1.-.16*exp(-pow(abs(fabricUV.x-.9)*22.,2.));
    `)
  }
  const seam=finish(0x867052)
  const sleeveCanvas=finish(0xc1a981)
  sleeveCanvas.onBeforeCompile=shader=>{
    weave(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uvCloth=fabricUV;
      float seamFold=smoothstep(.31,.72,1.-uvCloth.y+.07*uvCloth.x);
      float shadow=1.-.69*seamFold;
      float ridge=sin(uvCloth.y*23.+uvCloth.x*.8)*sin(uvCloth.y*46.+uvCloth.x*4.);
      outgoingLight*=shadow*(.95+.115*ridge);
      #include <opaque_fragment>
    `)
  }
  const wrap=groups.head.getObjectByName('Woven neck wrap')
  const scarf=wrap.material
  scarf.color.set(0x511b12)

  // Lower the upper pack without opening a seam at the shoulder blades.
  const vertices=bust.geometry.attributes.position
  for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i),z=vertices.getZ(i)
    const back=smooth(-z,.048,.120)
    const x=vertices.getX(i)
    const sleeve=smooth(Math.abs(x),.10,.26)
    vertices.setY(i,y-.237*back*smooth(y,-.335,-.015)-.044*sleeve-.012*(1-sleeve)-.047*smooth(-z,-.045,.08))
    vertices.setZ(i,z+.018-.028*sleeve)
    vertices.setX(i,x*1.035)
  }
  vertices.needsUpdate=true
  bust.geometry.computeVertexNormals()
  bust.material.color.set(0xf7f3e5)
  const shade=bust.material.onBeforeCompile
  bust.material.onBeforeCompile=shader=>{
    shade(shader)
    shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb*=1.-.16*smoothstep(.05,.22,localPos.x)*fabric;',`
      float sleeve=smoothstep(.17,.265,localPos.x);
      float seam=smoothstep(-.035,.036,localPos.z);
      float creases=sin(85.*localPos.z+18.*localPos.y)*sin(31.*localPos.y);
      diffuseColor.rgb*=mix(vec3(.65),vec3(2.06,1.96,1.84),sleeve*seam);
      diffuseColor.rgb*=1.+.09*creases;
      diffuseColor.rgb*=1.-.56*smoothstep(.005,.069,-localPos.z);
      diffuseColor.rgb*=1.-.23*smoothstep(.095,.19,localPos.y+.32)*smoothstep(.03,.14,localPos.z);
    `)
  }
  bust.geometry.computeBoundingBox()
  bust.geometry.computeBoundingSphere()

  for(const band of [wrap,groups.head.getObjectByName('Folded scarf')]){
    const p=band.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      p.setXYZ(i,x*.78,p.getY(i)+.011-.02*z,.043+(z-.035)*.834)
    }
    p.needsUpdate=true
    band.geometry.computeVertexNormals()
  }
  const cowl=new T.TorusGeometry(.135,.029,24,96)
  cowl.rotateX(PI/2)
  cowl.translate(.005,-.095,.032)
  mount('Neck gasket',cowl,finish(0x101011))
  const neck=new T.CylinderGeometry(.14,.162,.154,64)
  neck.translate(.007,-.137,.032)
  mount('Under collar',neck,finish(0x191617))
  const hanging=groups.head.getObjectByName('Scarf tail')
  hanging.position.x-=.054
  hanging.position.y-=.059
  hanging.position.z+=.012

  function panel(name,mat,columns,rows,point){
    const geo=new T.PlaneGeometry(1,1,columns,rows)
    const p=geo.attributes.position,uv=geo.attributes.uv
    for(let i=0;i<p.count;i++)p.setXYZ(i,...point(uv.getX(i),1-uv.getY(i)))
    geo.computeVertexNormals()
    mount(name,geo,mat)
  }
  function cord(name,mat,points,radius,steps=48){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    return mount(name,new T.TubeGeometry(path,steps,radius,14),mat)
  }
  const sample=(fn,n=32)=>Array.from({length:n+1},(_,i)=>fn(i/n))
  const knot=new T.SphereGeometry(1,36,24)
  const folds=knot.attributes.position
  for(let i=0;i<folds.count;i++){
    const x=folds.getX(i),y=folds.getY(i),z=folds.getZ(i)
    const r=1+.086*sin(7*x+3*y)+.035*cos(13*x-4*y)
    folds.setXYZ(i,.022+.033*x*r,-.176+.025*y*r-.008*x,.213+.028*z*r)
  }
  knot.computeVertexNormals()
  mount('Gathered scarf knot',knot,scarf)
  panel('Knot return',scarf,24,36,(u,v)=>{
    const x=u-.5
    return [.047-.014*v+x*(.063+.038*v),-.172-.192*v+.018*x,.248+.03*v+.011*sin(12*x+4*v)]
  })
  panel('Folded silk',scarf,32,40,(u,v)=>{
    const x=u-.5
    return [.028+.013*v+x*(.044+.068*v),-.176-.134*v+.025*x,.241+.048*v+.012*sin(8*x+2*v)]
  })
  const flutter=(u,v)=>{
    const span=.09+.064*v
    const edge=v*(.013*sin(37*u)+.005*sin(108*u))
    return [.023+(u-.5)*span+.015*sin(4*v),-.103-.016*v+.013*sin(5*v+u)+.012*sin(11*u+5*v)+(u-.5)*.085,-.078-.162*v+edge]
  }
  const rear=finish(0x260e0d)
  panel('Frayed nape scarf',rear,60,40,flutter)
  for(let i=0;i<17;i++){
    const edge=flutter(i/16,1)
    const end=[edge[0]+.009*sin(i*3),edge[1]+.009*cos(i*2),edge[2]-.018-.013*sin(5*i)]
    cord('Loose yarn',rear,[edge,[(edge[0]+end[0])*.5,edge[1]+.004,(edge[2]+end[2])*.5],end],.00085,6)
  }

  const strapping=finish(0x14232a)
  const trim=finish(0x0a0c0e)
  const black=finish(0x0d1013)
  const line=points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const drape=(name,mat,a,b,bulge=0)=>{
    const edge=line(a),inner=line(b)
    const sheet=(u,v)=>{
      const q=edge.getPoint(v).lerp(inner.getPoint(v),u)
      q.x+=bulge*sin(PI*u)+.0015*sin(16*u+7*v)
      return q.toArray()
    }
    panel(name,mat,32,60,sheet)
    return sheet
  }
  const hood=finish(0x1b0c0c)
  drape('Dark scarf fold',hood,
    [[-.028,-.093,.195],[-.024,-.134,.228],[.002,-.173,.23],[.019,-.222,.224]],
    [[.01,-.09,.196],[.02,-.135,.228],[.045,-.16,.216],[.041,-.202,.226]],.004)
  drape('Collar shadow',black,
    [[.028,-.095,.184],[.056,-.143,.189],[.067,-.193,.218],[.085,-.276,.246]],
    [[.146,-.09,.105],[.148,-.14,.179],[.133,-.182,.203],[.151,-.281,.216]],.005)
  drape('Tabard',black,
    [[.015,-.138,.157],[.025,-.172,.204],[.016,-.258,.234],[.011,-.37,.245]],
    [[.154,-.125,.13],[.172,-.172,.16],[.177,-.235,.155],[.178,-.38,.16]],.01)
  drape('Cuff shadow',black,
    [[.146,-.12,.126],[.199,-.106,.08],[.237,-.1,.016],[.254,-.118,-.056]],
    [[.197,-.144,.126],[.248,-.123,.072],[.28,-.115,.018],[.292,-.14,-.06]],.004)
  const strap=drape('Harness webbing',strapping,
    [[.128,-.15,.177],[.166,-.175,.189],[.155,-.22,.208],[.148,-.31,.222]],
    [[.186,-.16,.17],[.202,-.172,.17],[.211,-.214,.188],[.202,-.31,.2]],.003)
  for(const u of [0,1])cord('Harness bound edge',trim,sample(v=>strap(u,v)),.003)
  const flap=drape('Shoulder saddle',canvas,
    [[.134,-.139,.181],[.174,-.117,.152],[.197,-.101,.12],[.211,-.09,.077],[.223,-.095,.022]],
    [[.212,-.177,.154],[.226,-.15,.137],[.238,-.123,.106],[.246,-.107,.065],[.257,-.111,.01]],.007)
  for(const u of [0,.09,.91,1])cord('Saddle piping',seam,sample(v=>flap(u,v)),u===0||u===1?.003:.001)
  cord('Saddle edge',seam,sample(u=>flap(u,0)),.003)
  drape('Webbing under hose',trim,
    [[.21,-.26,.171],[.219,-.195,.161],[.232,-.15,.113],[.239,-.109,.05],[.245,-.109,-.015],[.234,-.134,-.08]],
    [[.233,-.268,.152],[.249,-.211,.146],[.261,-.165,.108],[.266,-.128,.046],[.265,-.126,-.022],[.258,-.151,-.08]],.003)
  drape('Sleeve seam lining',trim,
    [[.233,-.218,.151],[.261,-.167,.107],[.273,-.13,.08],[.283,-.12,.032],[.287,-.135,-.046],[.261,-.179,-.072]],
    [[.242,-.258,.141],[.26,-.19,.125],[.279,-.145,.081],[.288,-.126,.046],[.293,-.13,.013],[.291,-.149,-.042]],.01)
  const sleeve=drape('Canvas shoulder crown',sleeveCanvas,
    [[.245,-.246,.155],[.27,-.19,.14],[.295,-.147,.104],[.306,-.122,.066],[.31,-.126,.022],[.3,-.147,-.045]],
    [[.285,-.306,.139],[.326,-.257,.12],[.346,-.228,.095],[.369,-.2,.06],[.37,-.195,.018],[.351,-.205,-.035]],.018)
  for(const u of [.16,.19])cord('Sleeve welt',seam,sample(v=>sleeve(u,v)),.0013)
  const lapel=drape('Canvas bib turn',canvas,
    [[.038,-.201,.232],[.076,-.195,.221],[.113,-.176,.208],[.137,-.151,.18]],
    [[.048,-.308,.262],[.071,-.254,.24],[.104,-.203,.216],[.133,-.17,.184]],.004)
  cord('Bib piping',seam,sample(v=>lapel(0,v)),.003)
  drape('Distant canvas facing',canvas,
    [[-.018,-.18,.224],[-.036,-.202,.228],[-.049,-.265,.255],[-.068,-.355,.27]],
    [[-.06,-.2,.21],[-.08,-.231,.208],[-.09,-.279,.225],[-.088,-.349,.237]],.01)
  const buckle=mount('Harness adjuster',new T.BoxGeometry(.056,.009,.012),steel)
  buckle.position.addScaledVector(new T.Vector3(.195,-.184,.16),bust.scale.x)
  buckle.rotation.y=.53
  const pressed=mount('Brass stud',new T.CylinderGeometry(.011,.012,.005,24),brass)
  pressed.position.addScaledVector(new T.Vector3(...flap(.45,.32)),bust.scale.x)
  pressed.rotation.z=-.95
  drape('Folded scarf upper',scarf,
    [[.045,-.159,.209],[.072,-.124,.205],[.099,-.088,.175],[.129,-.072,.124],[.136,-.068,-.092]],
    [[.04,-.179,.21],[.084,-.144,.203],[.129,-.113,.166],[.155,-.096,.12],[.147,-.091,-.097]],.006)
  const collar=drape('Asymmetric scarf fold',scarf,
    [[.032,-.171,.207],[.082,-.133,.2],[.115,-.108,.17],[.124,-.086,.105],[.117,-.084,-.069]],
    [[.032,-.186,.214],[.083,-.156,.209],[.12,-.13,.175],[.137,-.11,.108],[.14,-.106,-.069]],.006)
  cord('Scarf edge',scarf,sample(v=>collar(1,v)),.005)
  for(const side of [-1,1]){
    const hose=side>0?[
      [.212,-.38,.192],[.226,-.248,.178],[.23,-.211,.166],
      [.24,-.164,.13],[.249,-.127,.092],[.254,-.109,.052],
      [.258,-.102,.004],[.262,-.122,-.054],[.251,-.179,-.106],[.213,-.27,-.191]
    ]:[
      [-.16,-.408,.333],[-.155,-.306,.31],[-.146,-.265,.277],
      [-.132,-.226,.252],[-.13,-.196,.21],[-.137,-.168,.173],
      [-.15,-.14,.112],[-.161,-.122,.046],[-.172,-.128,-.05],[-.176,-.18,-.129]
    ]
    // Bend the returns into the back panel, with threaded sockets at each end.
    const socket=side>0?[.072,-.296,-.088]:[-.065,-.246,-.068]
    const feed=side>0?[.155,-.406,.163]:[-.119,-.444,.189]
    const join=(end,target,from)=>{
      const delta=new T.Vector3(...end).sub(new T.Vector3(...from)).normalize()
      const throat=new T.Vector3(...end).addScaledVector(delta,.018)
      const path=[end,throat.toArray(),target]
      cord('Return elbow',trim,path,.013,24)
      for(const [r,depth,z,material] of [[.018,.025,.013,trim],[.019,.004,.003,braid],[.0185,.003,.019,steel]]){
        const socket=mount('Hose socket',new T.CylinderGeometry(r,r,depth,24),material)
        socket.position.addScaledVector(new T.Vector3(...end).addScaledVector(delta,z),bust.scale.x)
        socket.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta)
      }
    }
    const port=mount('Backplate inlet',new T.BoxGeometry(.064,.066,.094),trim)
    port.position.addScaledVector(new T.Vector3(...socket),bust.scale.x)
    join(hose.at(-1),socket,hose.at(-2))
    join(hose[0],feed,hose[1])
    const tube=cord('Breathing hose',rubber,hose,.011,720)
    const pos=tube.geometry.attributes.position
    const normals=tube.geometry.attributes.normal
    for(let i=0;i<pos.count;i++){
      const rib=.0033*(.5+.5*cos(2*PI*Math.floor(i/15)/8))
      pos.setXYZ(i,pos.getX(i)+rib*normals.getX(i),pos.getY(i)+rib*normals.getY(i),pos.getZ(i)+rib*normals.getZ(i))
    }
    tube.geometry.computeVertexNormals()
    if(side>0)continue
    const coupling=mount('Hose ferrule',new T.CylinderGeometry(.020,.020,.032,24),trim)
    coupling.position.addScaledVector(new T.Vector3(...hose[1]),bust.scale.x)
    coupling.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...hose[2]).sub(new T.Vector3(...hose[0])).normalize())
    const lip=mount('Ferrule lip',new T.CylinderGeometry(.021,.021,.006,24),braid)
    lip.position.copy(coupling.position).addScaledVector(new T.Vector3(0,1,0).applyQuaternion(coupling.quaternion),.015)
    lip.quaternion.copy(coupling.quaternion)
  }
}
