import {T, mat} from './common.js'

const step = 1/8
const width = 16
const span = 4
const center = width/2
const textureScale = 3.2
const rows = span/step
const cols = width/step
// Expand the sample spacing only across the route. Every row, including
// both distant flanks, belongs to one fixed world Z for its entire life.
const flank=30
const columns=cols+2*flank
const stripCount=20
const gridX=Array.from({length:columns+1},(_,i)=>{
  const k=i-flank
  const extra=Math.max(0,-k,k-cols)
  return k*step-center+Math.sign(k-cols/2)*72*(extra/flank)**2.4
})
const lerp = (a,b,t) => a+(b-a)*t
function smooth(edge, end, x) {
  const t = Math.max(0, Math.min(1,(x-edge)/(end-edge)))
  return t*t*(3-2*t)
}
function hash(x,z,seed) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801) ^ seed
  n = Math.imul(n ^ n>>>16, 2246822519)
  return ((n ^ n>>>13)>>>0)/4294967296
}
function noise(x,z,seed) {
  const i = Math.floor(x), j = Math.floor(z)
  const a = smooth(0,1,x-i), b = smooth(0,1,z-j)
  return lerp(lerp(hash(i,j,seed),hash(i+1,j,seed),a),
              lerp(hash(i,j+1,seed),hash(i+1,j+1,seed),a),b)*2-1
}

// Plan in world space. Each sector has room for a full turn on either
// side of its largest block. Smaller rocks stay in the foothold solver.
const sector=24
function landmark(z,settings){
  const id=Math.floor(z/sector)
  const {seed,rocks,elevation=1}=settings
  const sample=n=>hash(id,n,seed+1381)
  const side=(id+(seed%2))%2===0?-1:1
  const x=side*(1.12+.64*sample(2))
  const radius=1.04+.43*sample(3)
  const height=sample(0)<rocks*1.65 ? (1.85+.65*sample(1))*elevation : 0
  return {x,z:id*sector+sector/2+2.2*(sample(5)-.5),radius,height,side}
}

function route(z,settings){
  const rock=landmark(z,settings)
  const dz=z-rock.z
  // Inflate by the entire leg sweep, tread and turn allowance. Take the
  // shorter of the two clear lanes. Low obstacles can be stepped over.
  const buffer=rock.radius+3.34
  const left=rock.x-buffer,right=rock.x+buffer
  const bypass=rock.height>.72 ? (Math.abs(left)<Math.abs(right)?left:right) : 0
  const angle=Math.max(-Math.PI,Math.min(Math.PI,dz*Math.PI/9))
  const x=bypass*(1+Math.cos(angle))*.5
  const yaw=Math.atan(-bypass*Math.PI/18*Math.sin(angle))
  return {x,z,yaw,c:Math.cos(yaw),s:Math.sin(yaw),rock}
}

function landforms(x,z,settings){
  const {seed,elevation=1,frequency=1,rocks}=settings
  const rock=landmark(z,settings)
  const u=(x-rock.x)/rock.radius,v=(z-rock.z)/rock.radius
  const edge=Math.max(Math.abs(u),Math.abs(v),Math.abs(.74*u+.69*v),Math.abs(.6*u-.83*v))
  const fracture=edge<1 ? .09*noise(3*u,3*v,seed+31)+.045*noise(7*u,7*v,seed+47) : 0
  const block=rock.height*Math.max(0,Math.min(.87+.19*u-.2*v+fracture,(2.5+3*fracture)*(1-edge)))
  // Broken bedrock steps in the approach and exit lanes.
  const dz=z-rock.z
  const along=Math.abs(z-(Math.floor(z/sector)+.5)*sector)-4.2
  const across=x+rock.side*(dz<0 ? .55:2.75)
  const shelf=smooth(0,.55,rocks)*(.46+.1*noise(x,z,seed+8))*
    (1-smooth(.48,1.32,Math.abs(along+.16*across)))*(1-smooth(.75,1.75,Math.abs(across)))
  // Broad climbs and descents stay continuous across sector boundaries.
  const wave=z*Math.PI*2/sector
  const hill=(1-Math.cos(wave))**2.35*(.25+.065*noise(x*.11,z*.08*frequency,seed+14))
  return block+Math.min(1.15,elevation)*(hill+shelf)
}

// A feature belongs to a world cell. Its rim may cross any strip boundary.
// Use separate streams so density edits add features without moving old ones.
function reliefFeature(x,z,seed,size,density,crater) {
  let value=0
  const i=Math.floor(x/size), j=Math.floor(z/size)
  for(let a=i-1;a<=i+1;a++) for(let b=j-1;b<=j+1;b++){
    if(hash(a,b,seed)>=density)continue
    const dx=x-(a+hash(a,b,seed+1))*size
    const dz=z-(b+hash(a,b,seed+2))*size
    const r=size*(crater ? .22+.25*hash(a,b,seed+3):.15+.3*hash(a,b,seed+3)**2)
    if(Math.abs(dx)>1.4*r || Math.abs(dz)>1.4*r)continue
    if(crater){
      const d=Math.sqrt(dx*dx+dz*dz)/r
      const rim=1-smooth(0,.32,Math.abs(d-1))
      value+=r*(.1*rim-.33*(1-smooth(.14,1,d)))
    }else{
      // Asymmetric, clipped facets give exposed rock a load-bearing top.
      const u=dx/r, v=dz/r
      const edge=Math.max(Math.abs(u),Math.abs(v*1.16),Math.abs(u+.68*v),Math.abs(v-.55*u))
      value=Math.max(value,r*Math.max(0,Math.min(.45+.25*hash(a,b,seed+4)+.17*u-.1*v,1.65*(1-edge))))
    }
  }
  return value
}

function field(x,z,settings) {
  const {seed,relief,roughness,frequency=1,elevation=1,rocks,craters=.62}=settings
  const u=x*frequency,v=z*frequency
  const rolling=noise(u*.27,v*.24,seed)*.68+noise(u*.5,v*.5,seed+7)*.32
  const grit=noise(u*1.15,v*1.15,seed+1)*.61+noise(u*2.35,v*2.35,seed+2)*.39
  const hills=smooth(3.5,14,Math.abs(x))*(.3+relief)*noise(x*.17,z*.16,seed+4)
  const bowl=reliefFeature(x,z,seed+311,3.6,craters,true)
  const stone=reliefFeature(x,z,seed+557,1.45,rocks,false)
  const y=rolling*(.08+.34*relief)+grit*(.025+.085*roughness)+bowl+stone
  return .98*Math.tanh(elevation*y/.98)+hills+landforms(x,z,settings)
}

// The solver samples these same two triangles, including their diagonal.
function groundHeight(x,z,settings,sample=field) {
  const a = Math.floor(x/step)*step, b = Math.floor(z/step)*step
  const u = (x-a)/step, v = (z-b)/step
  const nw = sample(a,b,settings), se = sample(a+step,b+step,settings)
  if (u>v) return nw*(1-u)+se*v+sample(a+step,b,settings)*(u-v)
  return nw*(1-v)+se*u+sample(a,b+step,settings)*(v-u)
}

function surfaceGrid(columns,lines,shared) {
  const geometry = new T.BufferGeometry()
  const count = (columns+1)*(lines+1)
  for (const [name,size] of [['position',3],['normal',3],['uv',2],['color',3]]) {
    geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(count*size),size))
  }
  if(shared)return geometry.setIndex(shared)
  const triangles = []
  for (let j=0;j<lines;j++) for (let i=0;i<columns;i++) {
    const a = j*(columns+1)+i, b = a+columns+1
    triangles.push(a,b,b+1,a,b+1,a+1)
  }
  geometry.setIndex(triangles)
  return geometry
}

function writeVertex(geometry,index,x,z,localZ,y,settings,uvOrigin) {
  const attr = geometry.attributes
  attr.position.setXYZ(index,x,y,localZ)
  attr.uv.setXY(index,x/textureScale,uvOrigin-z/textureScale)
  const value = 1 + .26*noise(x*.58,z*.49,settings.seed+17) + .21*noise(x*1.82,z*1.77,settings.seed+3)
  const albedo=value*(1.045-.21*smooth(7.5,15,Math.abs(x)))
  attr.color.setXYZ(index,albedo,albedo,albedo)
}
// These grids always use indexed, packed Float32 triples. Match Three's
// triangle order and round each addition in the destination buffer.
function gridNormals(geometry) {
  const indices=geometry.index.array
  const position=geometry.attributes.position.array
  const normal=geometry.attributes.normal.array
  normal.fill(0)
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const cx=position[c]-position[b],cy=position[c+1]-position[b+1],cz=position[c+2]-position[b+2]
    const ax=position[a]-position[b],ay=position[a+1]-position[b+1],az=position[a+2]-position[b+2]
    const x=cy*az-cz*ay,y=cz*ax-cx*az,z=cx*ay-cy*ax
    for(let j=i;j<i+3;j++){
      const offset=indices[j]*3
      normal[offset]+=x
      normal[offset+1]+=y
      normal[offset+2]+=z
    }
  }
  for(let i=0;i<normal.length;i+=3){
    const x=normal[i],y=normal[i+1],z=normal[i+2]
    const scale=1/(Math.sqrt(x*x+y*y+z*z)||1)
    normal[i]=x*scale
    normal[i+1]=y*scale
    normal[i+2]=z*scale
  }
}
function finishGrid(geometry) {
  gridNormals(geometry)
  geometry.computeBoundingSphere()
  for (const attr of Object.values(geometry.attributes)) attr.needsUpdate = true
}

// A fractured stone is sculpted once, then placed with varying orientation,
// height, and burial. Each instance carries the mineral's color variation.
function makeRock(seed,detail) {
  const geo = new T.IcosahedronGeometry(1,detail)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count*3)
  for (let i=0;i<pos.count;i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const fracture = noise(x*1.7+y,z*2.3-y,seed)*.35+noise(x*5.3,z*5.1,seed+1)*.19
    geo.attributes.uv.setXY(i, .5+.67*x+.21*y, .5+.6*z-.35*y)
    const r = 1+fracture
    pos.setXYZ(i,x*r,Math.min(y*r,.74+.15*x-.09*z),z*r)
    const tone = (.9+.44*fracture)*(.45+.55*smooth(-.6,.65,y))
    colors.fill(tone,i*3,i*3+3)
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.computeVertexNormals()
  return geo
}

function scatter(tile,origin,settings,sampleGrid) {
  const {seed,rocks} = settings
  const pivot = new T.Object3D()
  const color = new T.Color()
  for (const batch of tile.stones) batch.count = 0
  for (let i=0;i<750;i++) {
    const sample = j => hash(i*11+j,origin,seed)
    const x = (sample(1)-.5)*width, z = sample(2)*span
    const scale = sample(3)
    const size = i<420 ? .014+.39*Math.pow(scale,8) : .007+.042*scale*scale
    const corridor = size>.042 && Math.abs(x-route(origin+z,settings).x)<3.35
    const patch = noise(x*.88,(origin+z)*.86,seed+31)
    if (sample(4)>rocks*(1.15+patch*.54) || (corridor && size>.042)) continue
    const batch = tile.stones[i%3 + (size>.096 ? 3 : 0)]
    if (batch.count>=batch.instanceMatrix.count) continue
    const radius = size*(.75+sample(5)*.45)
    const burial = .14+.22*sample(8)
    pivot.position.set(x,groundHeight(x,origin+z,settings,sampleGrid)-radius*burial,z)
    pivot.rotation.set(.25*sample(6),sample(7)*Math.PI*2,.35*sample(8))
    pivot.scale.set(radius*(.7+.5*sample(9)),radius*(.48+.64*sample(10)),radius)
    pivot.updateMatrix()
    batch.setMatrixAt(batch.count,pivot.matrix)
    const value = .66+.93*sample(0)
    batch.setColorAt(batch.count++,color.setRGB(value,value*.97,value*.93))
    // Tint the soil next to the embedded base, including under indirect light.
    const colors = tile.ground.geometry.attributes.color
    const extent = Math.max(step,radius*1.6)
    const startX = Math.max(0,Math.ceil((x+center-extent)/step))
    const endX = Math.min(cols,Math.floor((x+center+extent)/step))
    const startZ = Math.max(0,Math.ceil((z-extent)/step))
    const endZ = Math.min(rows,Math.floor((z+extent)/step))
    for (let j=startZ;j<=endZ;j++) for (let k=startX;k<=endX;k++) {
      const index = j*(columns+1)+k+flank
      const distance = Math.hypot(k*step-center-x,j*step-z)
      const shade = colors.getX(index)*(.62+.38*smooth(.5*radius,extent,distance))
      colors.setXYZ(index,shade,shade,shade)
    }
  }
  for (const batch of tile.stones) {
    batch.instanceMatrix.needsUpdate = true
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    batch.computeBoundingSphere()
  }
}

export async function buildGround(parent,settings,prepare=false) {
  const loader = new T.TextureLoader()
  const maps=Promise.all(['diff','normal'].map(async name=>{
    const tex = await loader.loadAsync(new URL('./assets/surveyor-'+name+'.webp',import.meta.url).href)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 8
    return tex
  }))
  maps.catch(()=>{})
  // Preserve the synchronous rig's construction order.
  await Promise.resolve()
  const sand = mat(0xffffff,0,.93,{vertexColors:true})
  const rock = mat(0xd8d4cc,0,.89,{vertexColors:true})
  rock.normalScale.setScalar(1.27)
  const shapes = [12,37,51,12,37,51].map((seed,i)=>makeRock(seed,i<3?1:3))
  // All strips share one immutable index buffer. Vertex data stays independent.
  let topology
  const tiles = Array.from({length:stripCount},()=>{
    const group = new T.Group()
    const ground = new T.Mesh(surfaceGrid(columns,rows,topology),sand)
    topology=ground.geometry.index
    ground.castShadow = ground.receiveShadow = true
    group.add(ground)
    const stones = shapes.map((geometry,i)=>{
      const batch = new T.InstancedMesh(geometry,rock,i<3?250:48)
      batch.castShadow = batch.receiveShadow = true
      group.add(batch)
      return batch
    })
    parent.add(group)
    const outcrops=new T.InstancedMesh(shapes[2],rock,54)
    outcrops.receiveShadow=true
    group.add(outcrops)
    return {group,ground,stones,outcrops,origin:NaN}
  })

  // Treat the remote skyline like the stars. Its angular silhouette stays
  // fixed, while all traversable terrain retains full world-space parallax.
  const segments=384,bands=20
  const skyline=new T.Mesh(surfaceGrid(segments,bands),sand)
  parent.add(skyline)
  function buildSkyline(){
    const geometry=skyline.geometry
    for(let j=0;j<=bands;j++)for(let i=0;i<=segments;i++){
      const t=j/bands,a=i/segments*Math.PI*2,r=55+45*t
      const x=r*Math.sin(a),z=r*Math.cos(a)
      const ridge=noise(x*.054,z*.054,settings.seed+56)
      const crags=noise(x*.17,z*.17,settings.seed+1)+.4*noise(x*.38,z*.38,settings.seed+32)
      const y=lerp(-6,(.68+settings.relief*2.7)*(1.53+ridge+.54*crags),smooth(0,.8,t))
      const index=j*(segments+1)+i
      writeVertex(geometry,index,x,z,z,y,settings,0)
      const color=geometry.attributes.color
      const value=color.getX(index)*Math.max(.045,.49+1.28*crags+.41*ridge)
      color.setXYZ(index,value,value*1.13,value*1.42)
    }
    finishGrid(geometry)
  }

  function terrainY(x,z) {
    const distance=Math.abs(x)
    if(distance<=center)return field(x,z,settings)
    const far=smooth(12,46,distance)
    const ridge=noise(x*.062,z*.062,settings.seed+56)
    const crags=noise(x*.17,z*.17,settings.seed+1)+.54*noise(x*.38,z*.38,settings.seed+32)
    const erosion=noise(x*.75,z*.75,settings.seed+13)
    const rise=smooth(8,18,distance)*(.23*crags+.095*erosion)
    const hills=(.68+settings.relief*2.7)*(1.05+ridge+.61*crags+.17*erosion)
    return far===1?hills:lerp(field(x,z,settings)+rise,hills,far)
  }

  // Scatter onto actual flank vertices, once per strip. Never rescale or
  // reposition stones according to their distance from the moving camera.
  const pivot=new T.Object3D()
  const tint=new T.Color()
  function flankRocks({outcrops,ground},origin){
    const position=ground.geometry.attributes.position
    outcrops.count=0
    for(let i=0;i<54;i++){
      const sample=n=>hash(i*7+n,origin,settings.seed+19)
      if(sample(0)>settings.rocks*.74)continue
      const edge=1+Math.floor(sample(1)*15)
      const k=i%2 ? flank-edge : flank+cols+edge
      const j=Math.floor(sample(2)*rows)
      const scale=.075+.39*sample(3)**2
      pivot.position.fromBufferAttribute(position,j*(columns+1)+k)
      pivot.position.y-=.28*scale
      pivot.rotation.set(.24,sample(4)*Math.PI*2,.13)
      pivot.scale.set(scale*1.21,scale*.82,scale)
      pivot.updateMatrix()
      outcrops.setMatrixAt(outcrops.count,pivot.matrix)
      outcrops.setColorAt(outcrops.count++,tint.setScalar(.48+sample(5)*.53))
    }
    outcrops.instanceMatrix.needsUpdate=true
    if(outcrops.instanceColor)outcrops.instanceColor.needsUpdate=true
    outcrops.computeBoundingSphere()
  }

  // Reuse the full-precision center lattice for stone placement.
  const lattice=new Float64Array((cols+1)*(rows+1))
  function buildStrip(tile,origin,previous) {
    function sampleGrid(x,z){
      const k=(x+center)/step,j=(z-origin)/step
      if(k<0||k>cols||j<0||j>rows)return field(x,z,settings)
      return lattice[j*(cols+1)+k]
    }
    const geometry=tile.ground.geometry
    const {color,normal}=geometry.attributes
    const uvOrigin=Math.floor(origin/textureScale)
    for(let j=0;j<=rows;j++)for(let k=0;k<=columns;k++){
      const x=gridX[k],z=j*step,worldZ=origin+z
      const index=j*(columns+1)+k
      const height=terrainY(x,worldZ)
      if(k>=flank&&k<=flank+cols)lattice[j*(cols+1)+k-flank]=height
      writeVertex(geometry,index,x,worldZ,z,height,settings,uvOrigin)
      if(Math.abs(x)<=center)continue
      const distance=smooth(8,16,Math.abs(x))
      const shade=Math.max(.045,.49+1.28*noise(x*.17,worldZ*.17,settings.seed+1)
        +.72*noise(x*.75,worldZ*.75,settings.seed+13)+.68*noise(x*.26,worldZ*.25,settings.seed+23))
      const value=color.getX(index)*lerp(1,shade,distance)
      color.setXYZ(index,value,value*(1+.13*distance),value*(1+.42*distance))
    }
    finishGrid(geometry)
    // Use the same world-space derivative on both sides of each join.
    const sharedEdge=previous && previous.origin+span===origin
    if(sharedEdge){
      const edge=previous.ground.geometry.attributes.normal.array
      normal.array.set(edge.subarray(rows*(columns+1)*3))
    }
    const n=new T.Vector3()
    for(const j of sharedEdge?[rows]:[0,rows])for(let k=0;k<=columns;k++){
      const x=gridX[k],z=origin+j*step
      n.set(terrainY(x-step,z)-terrainY(x+step,z),2*step,
        terrainY(x,z-step)-terrainY(x,z+step)).normalize()
      normal.setXYZ(j*(columns+1)+k,n.x,n.y,n.z)
    }
    scatter(tile,origin,settings,sampleGrid)
    flankRocks(tile,origin)
    tile.origin=origin
  }

  let oldSettings=''
  const terrainRevision=()=>[settings.seed,settings.relief,settings.roughness,settings.rocks,settings.craters,settings.frequency,settings.elevation].join(',')
  function update(travel) {
    const base=Math.floor(travel/span)
    const key=terrainRevision()
    const changed=key!==oldSettings
    if(changed){
      sand.normalScale.setScalar(.92+settings.roughness*1.15)
      buildSkyline()
    }
    oldSettings=key
    let previous
    for(let i=base-stripCount/2;i<base+stripCount/2;i++){
      const origin=i*span
      const tile=tiles[(i%stripCount+stripCount)%stripCount]
      tile.group.position.z=origin-travel
      if(changed||tile.origin!==origin)buildStrip(tile,origin,previous)
      previous=tile
      // The directional shadow frustum covers only the near strips.
      const near=Math.abs(origin+span/2-travel)<14
      tile.ground.castShadow=near
      for(const batch of tile.stones)batch.castShadow=near
    }
  }
  // Cache lattice heights near the rig for repeated sole and swing probes.
  const cache=new Map()
  let last={}
  function height(x,z,travel=0){
    if(cache.size>8192 || last.seed!==settings.seed || last.relief!==settings.relief ||
       last.rocks!==settings.rocks || last.craters!==settings.craters ||
       last.roughness!==settings.roughness || last.elevation!==settings.elevation ||
       last.frequency!==settings.frequency){
      cache.clear()
      last={...settings}
    }
    return groundHeight(x,z+travel,settings,cached)
  }
  function cached(x,z){
    if(Math.abs(x)>=width)return field(x,z,settings)
    const index=z/step*256+x/step
    if(!cache.has(index))cache.set(index,field(x,z,settings))
    return cache.get(index)
  }
  height.route=z=>route(z,settings)
  // The solver can run before update, including on a seek after an edit.
  // Read live values instead of the last rendered strip's settings.
  height.footholdRevision=terrainRevision
  if(prepare)update(0)
  const [map,normalMap]=await maps
  map.colorSpace=T.SRGBColorSpace
  for(const material of [sand,rock])Object.assign(material,{map,normalMap})
  return {height,update,sand}
}
