import {noiseGLSL} from './rally/desert.js?v=4'

// Extend the truncated pressure suit inside the existing chest and sleeve
// cuffs. All coordinates use the portrait's rest-space units.
export function extendSuit(stage,bust){
  const {T}=stage
  const attach=(name,geometry,material)=>{
    const piece=new T.Mesh(geometry,material)
    piece.name=name
    piece.position.copy(bust.position)
    piece.scale.copy(bust.scale)
    stage.register(piece,material)
    return piece
  }
  const canvas=new T.MeshStandardMaterial({color:0x937958,roughness:.92,side:T.DoubleSide})
  canvas.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cloth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloth=position;')
    shader.fragmentShader='varying vec3 cloth;\n'+noiseGLSL+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 st=vec2(cloth.x+cloth.z,cloth.y);
      float wrinkles=fb(st*24.);
      float weave=sin(st.x*1850.)*sin(st.y*1650.);
      diffuseColor.rgb*=.80+.32*wrinkles+.035*weave;
    `)
  }
  const webbing=new T.MeshStandardMaterial({color:0x28292c,roughness:.87,side:T.DoubleSide})
  const edge=new T.MeshStandardMaterial({color:0x766452,roughness:.93})
  const metal=new T.MeshStandardMaterial({color:0x786c59,metalness:.46,roughness:.4})
  function panel(name,columns,rows,material,surface){
    const geo=new T.PlaneGeometry(1,1,columns,rows)
    const uv=geo.attributes.uv,position=geo.attributes.position
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=1-uv.getY(i)
      position.setXYZ(i,...surface(u,v))
    }
    geo.computeVertexNormals()
    attach(name,geo,material)
  }
  function torso(u,v){
    const angle=u*Math.PI*2
    const x=Math.sin(angle),z=Math.cos(angle)
    const fold=.005*Math.sin(angle*19+v*6)+.004*Math.cos(angle*11-v*11)
    const join=T.MathUtils.smoothstep(v,0,.065)
    const shoulder=.006*Math.sin(angle*14+v*55)*Math.exp(-v*14)
    const taper=T.MathUtils.smoothstep(v,.04,.55)
    const radius=.195-.019*taper+fold+shoulder
    return [x*(.239-.031*taper+fold),-.34-.91*v,.035+z*radius+.009*(1-join)]
  }
  panel('Pressure jacket',128,68,canvas,torso)
  for(const side of [-1,1]){
    const sleeve=(u,v)=>{
      const angle=u*Math.PI*2
      const fold=.006*Math.cos(13*angle+v*3)+.004*Math.sin(7*angle-v*9)
      const r=.109-.014*v+fold
      return [side*(.314-.025*v)+r*Math.sin(angle),-.350-.74*v,.071+r*Math.cos(angle)]
    }
    panel('Padded sleeve',80,50,canvas,sleeve)
    // A double stitched, slightly gathered cuff hides the sleeve join.
    const cuff=(u,v)=>{
      const angle=2*Math.PI*u
      const width=.114+.005*Math.cos(13*angle+v*2)+.009*Math.sin(Math.PI*v)
      const y=-.34-.072*v+.009*Math.sin(4*angle)+.004*Math.cos(11*angle)
      return [side*.313+width*Math.sin(angle),y,.071+width*Math.cos(angle)]
    }
    panel('Gathered cuff',96,18,canvas,cuff)
    const seam=new T.CatmullRomCurve3(Array.from({length:65},(_,i)=>new T.Vector3(...cuff(i/64,.85))),true)
    attach('Sleeve welt',new T.TubeGeometry(seam,64,.003,8,true),edge)
    panel('Harness continuation',12,38,webbing,(u,v)=>{
      const start=side<0?.107:.153
      const x=side*(start-.021*T.MathUtils.smoothstep(v,0,.24))+(u-.5)*.058
      const y=-.314-.52*v
      const z=.242-.046*T.MathUtils.smoothstep(v,.04,.23)+.006*Math.sin(v*11)
      const lift=side<0?.006:.001
      return [x,y,z+lift-.010*(u-.5)*side]
    })
  }
  // The yoke sits under the chest grille and above the main jacket seam.
  const yoke=(u,v)=>{
    const angle=(u-.5)*Math.PI*1.06
    const s=Math.sin(angle),c=Math.cos(angle)
    const gather=.004*Math.sin(20*angle+2*v)+.002*Math.sin(39*angle-v*7)
    const y=-.324-.083*v+.009*Math.sin(angle*3)
    const width=.233+.008*Math.sin(Math.PI*v)+gather
    return [width*s,y,.04+(.197+.007*Math.sin(Math.PI*v)+gather)*c]
  }
  panel('Lower chest yoke',96,22,canvas,yoke)
  const stitch=new T.CatmullRomCurve3(Array.from({length:65},(_,i)=>new T.Vector3(...yoke(i/64,.82))))
  attach('Jacket seam',new T.TubeGeometry(stitch,80,.002,8,false),edge)
  const seam=new T.CatmullRomCurve3(Array.from({length:40},(_,i)=>{
    const v=i/39
    return new T.Vector3(.01,-.329-v*.60,.252-.036*T.MathUtils.smoothstep(v,0,.24))
  }))
  attach('Front zipper',new T.TubeGeometry(seam,48,.004,8,false),metal)
  const waistband=new T.TorusGeometry(1,.04,12,96)
  waistband.rotateX(Math.PI/2)
  waistband.scale(.215,.57,.19)
  waistband.translate(0,-.83,.038)
  attach('Waist restraint',waistband,webbing)
}
