import {T, mat} from './common.js'

const step = 1/8
const width = 16
const span = 4
const center = width/2
const textureScale = 3.2
const rows = span/step
const cols = width/step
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

function surfaceGrid(columns,lines) {
  const geometry = new T.BufferGeometry()
  const count = (columns+1)*(lines+1)
  for (const [name,size] of [['position',3],['normal',3],['uv',2],['color',3]]) {
    geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(count*size),size))
  }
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
  const albedo=value*(1.045-.21*smooth(7.5,15,Math.max(Math.abs(x),Math.abs(localZ))))
  attr.color.setXYZ(index,albedo,albedo,albedo)
}
function finishGrid(geometry) {
  geometry.computeVertexNormals()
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

function scatter(tile,origin,settings) {
  const {seed,rocks} = settings
  const pivot = new T.Object3D()
  const color = new T.Color()
  for (const batch of tile.stones) batch.count = 0
  for (let i=0;i<750;i++) {
    const sample = j => hash(i*11+j,origin,seed)
    const x = (sample(1)-.5)*width, z = sample(2)*span
    const scale = sample(3)
    const size = i<420 ? .014+.39*Math.pow(scale,8) : .007+.042*scale*scale
    const corridor = Math.abs(x-route(origin+z,settings).x)<3.35
    const patch = noise(x*.88,(origin+z)*.86,seed+31)
    if (sample(4)>rocks*(1.15+patch*.54) || (corridor && size>.042)) continue
    const batch = tile.stones[i%3 + (size>.096 ? 3 : 0)]
    if (batch.count>=batch.instanceMatrix.count) continue
    const radius = size*(.75+sample(5)*.45)
    const burial = .14+.22*sample(8)
    pivot.position.set(x,groundHeight(x,origin+z,settings)-radius*burial,z)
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
      const index = j*(cols+1)+k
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

export async function buildGround(parent,settings) {
  const loader = new T.TextureLoader()
  const [map,normalMap] = await Promise.all(['diff','normal'].map(async name=>{
    const tex = await loader.loadAsync(new URL('./assets/surveyor-'+name+'.webp',import.meta.url).href)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 8
    return tex
  }))
  map.colorSpace = T.SRGBColorSpace
  const sand = mat(0xffffff,0,.93,{map,normalMap,vertexColors:true})
  const rock = mat(0xd8d4cc,0,.89,{map,normalMap,vertexColors:true})
  rock.normalScale.setScalar(1.27)
  const shapes = [12,37,51,12,37,51].map((seed,i)=>makeRock(seed,i<3?1:3))
  const tiles = Array.from({length:6},()=>{
    const group = new T.Group()
    const ground = new T.Mesh(surfaceGrid(cols,rows),sand)
    ground.castShadow = ground.receiveShadow = true
    group.add(ground)
    const stones = shapes.map((geometry,i)=>{
      const batch = new T.InstancedMesh(geometry,rock,i<3?250:48)
      batch.castShadow = batch.receiveShadow = true
      group.add(batch)
      return batch
    })
    parent.add(group)
    return {group,ground,stones,origin:NaN}
  })

  // Surround the active strips with an expanding square grid. The inner edge
  // follows the same samples as the floor, and the outer edge forms the skyline.
  const rings = 54, sides = 4*cols
  const horizon = new T.Mesh(surfaceGrid(sides,rings),sand)
  horizon.receiveShadow = true
  parent.add(horizon)
  const next = surfaceGrid(sides,rings)
  const outcrops = new T.InstancedMesh(shapes[2],rock,1225)
  outcrops.receiveShadow = true
  parent.add(outcrops)
  const placements = []
  const pivot = new T.Object3D()
  const tone = new T.Color()

  // World-space groups remain attached to the same patch of ground on a seek.
  function scatterDistant(base) {
    placements.length = 0
    for (let i=-7;i<=7;i++) for (let j=-7;j<=7;j++) {
      const worldZ = base/span+j
      const sample = n => hash(i*31+n,worldZ,settings.seed+19)
      const x = (i+sample(0)-.5)*span
      const z = (worldZ+sample(1)-.5)*span
      if (sample(2)>settings.rocks*.76) continue
      for (let k=0;k<7;k++) {
        const spread = 1.8*sample(3+k*3)
        const angle = sample(4+k*3)*Math.PI*2
        const size = (.08+.58*sample(5+k*3)**2)*(k ? .45 : 1.1)
        const px = x+Math.cos(angle)*spread, pz = z+Math.sin(angle)*spread
        if (Math.abs(px)<3.4 && size>.11) continue
        placements.push({x:px,z:pz,size,angle,shade:.48+sample(6+k*3)*.53})
      }
    }
  }

  // Sample the expanding grid's current triangles for the boulder bases.
  function distantHeight(x,z,radius) {
    const row = rings*Math.sqrt((radius-7.75)/76)
    const j = Math.floor(row)
    const r0 = 7.75+76*(j/rings)**2, r1 = 7.75+76*((j+1)/rings)**2
    const v = (radius-r0)/(r1-r0)
    const q = z===radius ? x : x===radius ? -z : z===-radius ? -x : z
    const side = z===radius ? 0 : x===radius ? 1 : z===-radius ? 2 : 3
    const column = (side+.5+.5*q/radius)*cols
    const i = Math.min(sides-1,Math.floor(column)), u = column-i
    const pos = horizon.geometry.attributes.position
    const a = j*(sides+1)+i, b = a+sides+1
    return (1-Math.max(u,v))*pos.getY(a)+Math.min(u,v)*pos.getY(b+1)
      +Math.abs(u-v)*pos.getY(u>v?a+1:b)
  }
  function moveDistant(travel) {
    outcrops.count = 0
    for (const {x,z,size,angle,shade} of placements) {
      const offset = z-travel
      const radius = Math.max(Math.abs(x),Math.abs(offset))
      if (radius<8.2 || radius>29) continue
      const scale = size*1.18*smooth(8.2,10,radius)*(1-smooth(25,29,radius))
      pivot.position.set(x,distantHeight(x,offset,radius)-.24*scale,offset)
      pivot.rotation.set(.24,angle,.13)
      pivot.scale.set(scale*1.21,scale*.82,scale)
      pivot.updateMatrix()
      outcrops.setMatrixAt(outcrops.count,pivot.matrix)
      outcrops.setColorAt(outcrops.count++,tone.setRGB(shade,shade,shade))
    }
    outcrops.instanceMatrix.needsUpdate = true
    if (outcrops.instanceColor) outcrops.instanceColor.needsUpdate = true
    outcrops.computeBoundingSphere()
  }
  function backdrop(geometry,base) {
    const uvOrigin = Math.floor(base/textureScale)
    for (let j=0;j<=rings;j++) {
      const t = j/rings, radius = 7.75+76*t*t
      for (let i=0;i<=sides;i++) {
        const side = Math.floor(i/cols)%4, p = (i%cols)/cols*2-1
        const x = [p,1,-p,-1][side]*radius
        const z = [1,-p,-1,p][side]*radius
        const worldZ = z+base
        const far = smooth(12,46,radius)
        const ridge = noise(x*.062,worldZ*.062,settings.seed+56)
        const crags = noise(x*.17,worldZ*.17,settings.seed+1)+.54*noise(x*.38,worldZ*.38,settings.seed+32)
        const skirt = .12*(1-smooth(7.75,8.4,radius))
        const erosion = noise(x*.75,worldZ*.75,settings.seed+13)
        const rise = smooth(8,18,radius)*(1-far)*(.23*crags+.095*erosion)
        const y = field(x,worldZ,settings)*(1-far) + rise + far*(.68+settings.relief*2.7)*(1.05+ridge+.61*crags+.17*erosion) - skirt
        const index = j*(sides+1)+i
        writeVertex(geometry,index,x,worldZ,z,y,settings,uvOrigin)
        const exposure = noise(x*.26,worldZ*.25,settings.seed+23)
        const shade = Math.max(.052,.62+.82*crags+.45*erosion+.36*ridge+.45*exposure)
        const color = geometry.attributes.color
        const value = color.getX(index)*lerp(1,shade,smooth(8,16,radius))
        const distance = smooth(8,16,radius)
        color.setXYZ(index,value,value*(1+.07*distance),value*(1+.16*distance))
      }
    }
    finishGrid(geometry)
  }
  // Interpolate the two cached ridge states. Each end of one interval is
  // the start of the next, even after a seek or a change in walking speed.
  const first = surfaceGrid(sides,rings)
  let oldBase = NaN, oldSettings = '', lastTravel = NaN
  function update(travel) {
    const base = Math.floor(travel/span)*span
    const key = [settings.seed,settings.relief,settings.roughness,settings.rocks,settings.craters,settings.frequency,settings.elevation].join(',')
    const changed = key!==oldSettings
    if (changed || base!==oldBase) {
      if (!changed && base===oldBase+span) {
        for (const name of ['position','normal','color','uv']) {
          first.attributes[name].array.set(next.attributes[name].array)
        }
      } else backdrop(first,base)
      backdrop(next,base+span)
      scatterDistant(base)
      sand.normalScale.setScalar(.92+settings.roughness*1.15)
      oldBase = base
      oldSettings = key
    }
    if (changed || travel!==lastTravel) {
      const phase = (travel-base)/span
      for (const name of ['position','normal','color','uv']) {
        const dst = horizon.geometry.attributes[name]
        const a = first.attributes[name].array, b = next.attributes[name].array
        // UV offsets differ by a whole texture repeat at a strip boundary.
        const repeat = name==='uv' ? Math.floor((base+span)/textureScale)-Math.floor(base/textureScale) : 0
        for (let i=0;i<a.length;i++) {
          const offset = repeat && i%2 ? repeat : 0
          dst.array[i] = a[i]+(b[i]-a[i]-offset)*phase
        }
        dst.needsUpdate = true
      }
      moveDistant(travel)
      lastTravel = travel
    }
    for (let i=-3;i<3;i++) {
      const origin = base+i*span
      const tile = tiles[((origin/span)%6+6)%6]
      tile.group.position.z = origin-travel
      if (tile.origin===origin && !changed) continue
      const geometry = tile.ground.geometry
      const uvOrigin = Math.floor(origin/textureScale)
      for (let j=0;j<=rows;j++) for (let k=0;k<=cols;k++) {
        const x = k*step-center, z = j*step, worldZ = z+origin
        writeVertex(geometry,j*(cols+1)+k,x,worldZ,z,field(x,worldZ,settings),settings,uvOrigin)
      }
      finishGrid(geometry)
      // Centered differences keep adjacent strips lit identically at the join.
      const normal = new T.Vector3()
      for (const j of [0,rows]) for (let k=0;k<=cols;k++) {
        const x = k*step-center, z = origin+j*step
        normal.set(field(x-step,z,settings)-field(x+step,z,settings),2*step,
          field(x,z-step,settings)-field(x,z+step,settings)).normalize()
        geometry.attributes.normal.setXYZ(j*(cols+1)+k,normal.x,normal.y,normal.z)
      }
      scatter(tile,origin,settings)
      tile.origin = origin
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
  return {height,update}
}
