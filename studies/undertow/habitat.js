import * as T from '../realtime/vendor/compact/three.core.js'
import { travel as cameraX, track, drift } from './track.js?v=4391753383564802'

const TAU = Math.PI * 2
const { sin, cos, pow } = Math
const clamp = t => Math.max(0, Math.min(1, t))
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))

// A packet passes ahead of the shoulder and leaves a weaker return flow.
// Time is periodic; propagation is measured in the rooted corridor.
function wave(f, center, width) {
  // Most phases need only one subtraction. Keep remainder semantics at
  // negative phases and beyond the neighbouring periods.
  const phase = f - center + 540
  const wrapped = phase < 0 || phase >= 1080 ? phase % 360 :
    phase >= 720 ? phase - 720 : phase >= 360 ? phase - 360 : phase
  const d = (wrapped - 180) / width
  return Math.exp(-d * d)
}
function pressure(f, delay) {
  const t = f - delay
  return -.33 * wave(t, 49, 18) + .85 * wave(t, 82, 21)
    - .28 * wave(t, 118, 26) + .66 * wave(t, 182, 22)
    - .39 * wave(t, 216, 18) + 1.05 * wave(t, 256, 24)
    - .44 * wave(t, 295, 22) + .21 * wave(t, 329, 20)
}

function group(parent, name) {
  const child = new T.Group()
  child.name = name
  parent.add(child)
  return child
}

// Closed elliptical strips. Caps share their perimeter vertices, and adjacent
// surfaces meet at a buried junction. Keep lengthwise UVs through deformation.
function strips(parent, name, material, count, rows, sides) {
  const stride = sides + 1
  const size = count * (rows + 1) * stride
  const position = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(size * 2), 2)
  const index = []
  for (let k = 0; k < count; k++) {
    const start = k * (rows + 1) * stride
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= sides; j++) {
        const a = start + i * stride + j
        uv.setXY(a, i / rows, j / sides)
        if (i < rows && j < sides) {
          index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
        }
      }
    }
    const end = start + rows * stride
    for (let j = 1; j < sides - 1; j++) {
      index.push(start, start + j + 1, start + j, end, end + j, end + j + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(index)
  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', uv)
  const mesh = new T.Mesh(geometry, material)
  mesh.name = name
  parent.add(mesh)
  const normal = new T.BufferAttribute(new Float32Array(size * 3), 3)
  geometry.setAttribute('normal', normal)
  const triangles = geometry.index.array
  const points = position.array
  const normals = normal.array
  function finish() {
    position.needsUpdate = true
    normal.needsUpdate = true
    normals.fill(0)
    // Visit each quad as (a,b,c), (b,d,c) in index order. Round the
    // shared corners between faces just as two Float32 writes would.
    const pitch = stride * 3
    const faceIndices = rows * sides * 6
    const stripIndices = faceIndices + (sides - 2) * 6
    for (let k=0; k<count; k++) {
      const end = (k+1)*stripIndices
      for (let row=0; row<rows; row++) {
        const start = (k*(rows+1)+row)*pitch
        for (let a=start; a<start+pitch-3; a+=3) {
          const b=a+3, c=a+pitch, d=c+3
          const bx=points[b], by=points[b+1], bz=points[b+2]
          const cx=points[c], cy=points[c+1], cz=points[c+2]
          const ux=bx-points[a], uy=by-points[a+1], uz=bz-points[a+2]
          const vx=cx-points[a], vy=cy-points[a+1], vz=cz-points[a+2]
          const x1=uy*vz-uz*vy, y1=uz*vx-ux*vz, z1=ux*vy-uy*vx
          const dx=points[d]-bx, dy=points[d+1]-by, dz=points[d+2]-bz
          const ex=cx-bx, ey=cy-by, ez=cz-bz
          const x2=dy*ez-dz*ey, y2=dz*ex-dx*ez, z2=dx*ey-dy*ex
          normals[a]+=x1; normals[a+1]+=y1; normals[a+2]+=z1
          normals[b]=Math.fround(normals[b]+x1)+x2
          normals[b+1]=Math.fround(normals[b+1]+y1)+y2
          normals[b+2]=Math.fround(normals[b+2]+z1)+z2
          normals[c]=Math.fround(normals[c]+x1)+x2
          normals[c+1]=Math.fround(normals[c+1]+y1)+y2
          normals[c+2]=Math.fround(normals[c+2]+z1)+z2
          normals[d]+=x2; normals[d+1]+=y2; normals[d+2]+=z2
        }
      }
      for (let i=k*stripIndices+faceIndices; i<end; i+=3) {
        const a=triangles[i]*3, b=triangles[i+1]*3, c=triangles[i+2]*3
        const ux=points[b]-points[a], uy=points[b+1]-points[a+1], uz=points[b+2]-points[a+2]
        const vx=points[c]-points[a], vy=points[c+1]-points[a+1], vz=points[c+2]-points[a+2]
        const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx
        normals[a]+=x; normals[a+1]+=y; normals[a+2]+=z
        normals[b]+=x; normals[b+1]+=y; normals[b+2]+=z
        normals[c]+=x; normals[c+1]+=y; normals[c+2]+=z
      }
    }
    for (let i=0;i<normals.length;i+=3) {
      const x=normals[i], y=normals[i+1], z=normals[i+2]
      const inverse=1 / (Math.sqrt(x*x+y*y+z*z) || 1)
      normals[i]=x*inverse; normals[i+1]=y*inverse; normals[i+2]=z*inverse
    }
    for (let i=0;i<size;i+=stride) {
      const j=i+sides
      const x=normal.getX(i)+normal.getX(j)
      const y=normal.getY(i)+normal.getY(j)
      const z=normal.getZ(i)+normal.getZ(j)
      const inverse=1 / (Math.sqrt(x*x+y*y+z*z) || 1)
      normal.setXYZ(i,x*inverse,y*inverse,z*inverse)
      normal.setXYZ(j,x*inverse,y*inverse,z*inverse)
    }
    // The maximum excursion is bounded by the bending and roll envelopes.
    if (!geometry.boundingSphere) {
      geometry.computeBoundingSphere()
      geometry.boundingSphere.radius += .75
    }
    if (geometry.boundingBox) geometry.computeBoundingBox()
  }
  return { position, uv, finish }
}

function plant(root, material, name, x, depth, height, seed, full) {
  const base = group(root, name)
  // End the near crown below the swimmer's return sightline.
  // Keep blade spacing and the buried endpoint of the shaft.
  base.position.set(x, name === 'H1.A.near' ? -4.15 : height, -depth)
  const reach = full ? .553 : depth < 20 ? .56 : depth < 60 ? .94 : 1.15
  const length = Math.max(2, height + depth * .32 + 1)
  const radius = full ? .099 : depth < 20 ? .095 : .18
  const rows = full ? 76 : 10
  const sides = full ? 12 : 5
  const stem = strips(base, 'H1.stipe', material, 1, rows + 3, sides)
  const leaves = []
  const close = depth < 20
  let distance = .055
  let cluster = 0
  while (distance < length - .15) {
    const rootPhase = seed + cluster * 2.36
    const upper = full && distance < 3.8
    const count = full ? 5 + (cluster + seed) % 3 : close ? 4 + cluster % 2 : 3
    for (let j = 0; j < count; j++) {
      const phase = rootPhase + j * 2.63
      const age = smooth(distance / (close ? 1.9 : 4.8))
      const kind = distance < .48 ? 0 : (j + 2 * cluster) % 3
      const baseAngle = seed + leaves.length * 2.41 + .29 * sin(phase * 3.37)
      const size = reach * (.48 + .52 * age) * (.81 + .15 * cos(phase * 1.3))
      leaves.push({distance, baseAngle, size, phase, kind, upper})
      distance += (full ? .032 : close ? .052 : .22) * (1 + .23 * sin(phase))
    }
    distance += (full ? .04 : close ? .13 : 1.05) * (1 + .46 * cos(rootPhase * 3))
    cluster++
  }
  const denied = {
    'H1.A.near': [2,5,8,10,13,16,20,22,28,30,32,36,38,39,41,43,49,50,52,53,55,56,59,65,67,68,70,71,74,76,77,79,83,85,88,91,92,94,95,101,102,104,108,110,111,112,113,119,120,121,128,129,130,131,139,140,142,146,148,149,151,155,157,161,163,164,165,167,175,182,184,185,186,187,193,194,195,200,201,203,210,212],
    'H1.A.first': [1,8,9,13,16,17,19,25,27,28,29,31,32,34,35,38,41,43,47,48,49,50,52,53,61,64,65,66,67,71,74,75,76,77,83,84,85,86,92,93,95,96,97,103,104,106,107,110,113,119,121,122,124,125,133,136,137,141,143,145,146,147,149,151,155,156,157,161,164,165,166,167,173,174,175,176,178,181,187,190,191,194],
    'H1.B.17': [2,8,14,22,30,31,37,38,49,50,52,68,75,82,88,99],
    'H1.B.18': [10,11,22,23,31,38,41,48,55,56,74,77,79,95,102]
  }
  for (const i of (denied[name] || []).slice().reverse()) leaves.splice(i,1)
  const steps = full ? 14 : close ? 10 : 6
  const ribs = full ? 8 : close ? 8 : 6
  const blade = strips(base, 'H1.blades', material, leaves.length, steps, ribs)
  const center = new T.Vector3()
  const tip = new T.Vector3()
  const ringC = Float64Array.from({length:ribs+1},(_,i)=>cos(TAU*i/ribs))
  const ringS = Float64Array.from({length:ribs+1},(_,i)=>sin(TAU*i/ribs))
  // The stem follows the flow after the thin blade edges. Lag increases
  // toward the anchored base, and the next rank feels a later, weaker crest.
  const delay = x * 1.05 + (depth - 13.8) * .26
  const exposure = 1 / (1 + .018 * (depth - 13.8))
  const swell = .078 * x + .028 * depth
  function station(s) {
    const u = s / length
    const bend = (1 - u) * (.13 * sin(seed + 5 * u) + .065 * cos(13 * u + seed))
    return { s, u, bend, scale: (1 - u) ** 2 * exposure, lag: delay + 11 + 13 * u,
      z: (1 - u) * .12 * cos(7 * u + seed), r: .009 + radius * pow(smooth(u * 1.2), .45) }
  }
  const shaft = Array.from({length:rows+1}, (_,i) => station(length * i / rows))
  const offsets = new Float64Array((rows+1)*(sides+1)*2)
  for (let i=0, k=0; i<=rows; i++) {
    for (let j=0; j<=sides; j++) {
      const theta = TAU * j / sides
      const roll = theta + .16 * sin(i * .28 + seed)
      const w = shaft[i].r * (1 + .065 * cos(3 * roll))
      offsets[k++] = w * cos(theta)
      offsets[k++] = w * sin(theta)
    }
  }
  function spine({s,u,bend,scale,lag,z}, time, f) {
    const push = pressure(f, lag)
    const tide = sin(time * 3 - swell - 1.9 * u)
    const drift = scale * (.185 * push + .085 * tide)
    const lift = scale * (.064 * sin(time * 2 - swell - u * 1.4)
      + .072 * pressure(f, lag - 7))
    center.set(bend + drift, -s - .6 * (drift * drift + lift * lift) / length,z + lift)
  }
  // A few closely packed pairs shelter one another on the lee side.
  // Give those attachments the original shorter response to cross-flow.
  const shelter = {
    1: [15,21,43,44,65,68,111,113,96,98,59,61,29,36,18,20],
    4: [98,105], 27: [14,16,80,84,77,79], 28: [32,34]
  }
  const opening = {1:{15:.11,29:-.08,65:-.08},27:{14:.11}}
  const lateral = new Float64Array(blade.position.count)
  const cup = new Float64Array(blade.position.count)
  // Read the stationary section profiles in the same order as the
  // output vertices, without retaining a separate object for every row.
  // Each row stores u, flick phase, roll, height, radius, slope, dx, side.
  const profiles = new Float64Array(leaves.length * (steps+1) * 8)
  let k = 0, next = 0
  for (let n=0;n<leaves.length;n++) {
    const leaf=leaves[n]
    const {size,kind,phase}=leaf
    leaf.station = station(leaf.distance)
    leaf.baseAngle += opening[seed]?.[n] || 0
    leaf.yield = shelter[seed]?.includes(n) ? 0 : 1
    const lift = kind === 0 ? 1.26 : kind === 1 ? 1.09 : 1.06
    const curl = kind === 0 ? .18 : kind === 1 ? .86 : 1.81
    const extent = kind === 0 ? .51 : kind === 1 ? .96 : .97
    const twist = (kind === 0 ? .71 : 1.55) * sin(phase) * (close ? .85 : .25)
    for(let i=0;i<=steps;i++) {
      const u=i/steps
      const taper=pow(Math.max(0,sin(Math.PI*u)),.7)
      const width=size*(.016*(1-u)+(close?.225:.108)*taper*(.66+.46*u)+.003)
      const cupDepth=(close?.21:.04)+.055*sin(phase+u*4.1)
      for (let j=0;j<=ribs;j++,k++) {
        const c=ringC[j]
        lateral[k]=width*c
        cup[k]=width*(-(close?.235:.42)*ringS[j]+cupDepth*c*c)
      }
      profiles[next++] = u
      profiles[next++] = seed*.33+phase*.19-u*.45
      profiles[next++] = .19+u*twist+.24*sin(phase+u*3.3)
      profiles[next++] = size*(lift*u-curl*u*u)
      profiles[next++] = leaf.station.r*.3+size*(extent*u+.12*u*(1-u))
      profiles[next++] = lift-2*curl*u
      profiles[next++] = extent+.12*(1-2*u)
      profiles[next++] = size*(.11*sin(phase)*u*u+.023*sin(4*u+phase)*u)
    }
  }
  const rootRows = [0,.08,.36,1]
  // Continue from the exact last section down to a fixed unseen root.
  for (let k=1;k<=3;k++) {
    const u=rootRows[k]
    const y=-length+u*(length-base.position.y-245)
    for (let j=0;j<=sides;j++) {
      const theta=TAU*j/sides
      const w=(radius+.009)*(1+.065*cos(3*(theta+.16*sin(rows*.28+seed))))*(1-.38*u)
      stem.position.setXYZ((rows+k)*(sides+1)+j,w*cos(theta),y,w*sin(theta))
    }
  }
  function pose(time) {
    const f = time * 360 / TAU
    let index = 0
    for (let i = 0; i <= rows; i++) {
      spine(shaft[i], time, f)
      if (!i) tip.copy(center)
      for (let j = 0; j <= sides; j++,index++) {
        // Ring orientation matches the downward axis.
        stem.position.setXYZ(index, center.x + offsets[2*index], center.y, center.z + offsets[2*index+1])
      }
    }
    stem.finish()
    index = 0
    const wind = sin(2 * time + 3.2)
    const forcing = .09 * exposure * pressure(f, delay + 5)
    const sway = .02 * sin(3 * time - swell)
    const vertices = blade.position.array
    let p = 0, section = 0
    for (const leaf of leaves) {
      const { distance, baseAngle, size, phase, upper } = leaf
      spine(leaf.station, time, f)
      // Tight upper meristems turn toward the lens on the second pass.
      const lag = delay + distance * 1.65
      const current = pressure(f, lag)
      const angle = baseAngle + (upper && seed === 1 ? .39 * wind : .16 * wind) + forcing + sway
      const turn = upper && seed === 1 ? .28 * smooth(wind) * (1-smooth((distance-2.4)/1.6)) : 0
      const ca = cos(angle), sa = sin(angle)
      for (let i=0;i<=steps;i++) {
        const u = profiles[section++]
        const slip = sin(time * 5 - swell - distance * .44 - 1.2 * u + .25 * phase)
        const flick = sin(time * 2 + profiles[section++]) + leaf.yield * (.11 * slip + .21 * current)
        const roll = profiles[section++] + u * (.27 * flick + .032 * slip * leaf.yield)
        const height = profiles[section++] + size * .06 * flick * u * u
        const radial = profiles[section++]
        const slope = profiles[section++] + .12 * flick * u
        const dx = profiles[section++], side = profiles[section++]
        const norm = 1/Math.sqrt(dx*dx+slope*slope)
        const rollC = cos(roll), rollS = sin(roll)
        for (let j=0;j<=ribs;j++,index++) {
          const across = lateral[index]*rollC-cup[index]*rollS
          const up = lateral[index]*rollS+cup[index]*rollC
          const along=radial-slope*norm*up
          const offset=side+across
          vertices[p++]=center.x+(ca*along-sa*offset)*(1-turn*u)
          vertices[p++]=center.y+height+up*norm*dx
          vertices[p++]=center.z+sa*along+ca*offset
        }
      }
    }
    blade.finish()
  }
  return { base, tip, pose }
}

export const rise = track([
  [0,6.4],[78,35],[128,7],[154,3.1],[194,2.36],[205,2.96],[208,3.1],[211,2.93],[220,1.62],[252,.23],[268,0],[312,0],[320,.32],[326,.8],
  [337,1.9],[346,3.2],[354,5.1],[360,6.4]
])

// Fish are constructed nose-forward, in units of length. The internal
// longitudinal profile uses x before rotating into the neutral +Z frame.
const carcass = [
  [.104,-.027,.001,.001],[.113,-.027,.026,.004],[.126,-.027,.032,.012],[.137,-.028,.029,.019],[.165,-.027,.028,.019],[.19,-.024,.032,.023],
  [.23,-.019,.044,.029],[.29,-.011,.071,.041],[.37,-.004,.107,.056],
  [.47,.002,.139,.069],[.57,.006,.159,.075],[.65,.006,.165,.075],
  [.72,.006,.157,.07],[.8,.004,.135,.059],[.865,.001,.106,.047],
  [.922,-.003,.074,.036],[.966,-.004,.041,.024],[.991,-.005,.018,.012],
  [1,-.005,.001,.002]
]
function section(t, column) {
  let k = 0
  while (k < carcass.length - 2 && t > carcass[k + 1][0]) k++
  const a = carcass[k], b = carcass[k + 1]
  const h = b[0] - a[0], u = (t - a[0]) / h
  const prev = carcass[Math.max(0,k-1)], next = carcass[Math.min(carcass.length-1,k+2)]
  const da = (b[column] - prev[column]) / (b[0] - prev[0])
  const db = (next[column] - a[column]) / (next[0] - a[0])
  return a[column] + (b[column] - a[column]) * smooth(u)
    + h * u * (1 - u) * ((1 - u) * da - u * db)
}

function fish(root, materials, name, length, phase, warm, route) {
  const base = group(root, name)
  const body = group(base, warm ? 'H2.B' : 'H2.A')
  body.rotation.y = -Math.PI / 2
  body.scale.setScalar(length)
  const sides = length > 2 ? 32 : 12
  const rings = length > 2 ? 64 : 22
  const hull = strips(body, 'H2.fish', materials.clay, 1, rings, sides)
  const slim = warm ? .87 : 1
  for (let i = 0; i <= rings; i++) {
    const t = .104 + .896 * i / rings
    const mid = section(t,1), height = section(t,2) * slim, width = section(t,3)
    for (let j = 0; j <= sides; j++) {
      const angle = TAU * j / sides
      const h = cos(angle)
      const seam = smooth((t - .927) / .05) * Math.exp(-((h * 6) ** 2))
      const cheek = Math.exp(-(((t-.82) * 33) ** 2)) * pow(sin(angle), 2)
      hull.position.setXYZ(i * (sides + 1) + j, t - .5 - .004 * seam,
        mid + h * height, width * sin(angle) * (1 - .11 * seam - .06 * cheek))
    }
  }
  hull.finish()
  const eyeShape = new T.SphereGeometry(1, length > 2 ? 20 : 10, length > 2 ? 12 : 6)
  for (const side of [-1,1]) {
    const eye = new T.Mesh(eyeShape, materials.eye)
    eye.name = side > 0 ? 'H2.eye.L' : 'H2.eye.R'
    eye.position.set(.365,.027,side * .041)
    eye.rotation.y = side * .24
    eye.scale.set(.029,.028,.012)
    body.add(eye)
  }
  // Fin webs swept out of a recessed root. Lengthwise sections form
  // a lenticular crescent, narrowing along the trailing edge.
  const fins = []
  function fin(name, sign, paired) {
    const steps = length > 2 ? 16 : 7
    const sides = length > 2 ? 10 : 6
    const web = strips(body, name, materials.clay, 1, steps, sides)
    const x = paired ? .187 : sign > 0 ? .133 : .096
    const y = paired ? -.021 : sign * slim * .137
    const z = paired ? sign * .051 : 0
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const span = .0015 + .022 * pow(sin(t * Math.PI), .8)
      const sweep = (paired ? .159 : .181) * t
      const rise = sign * (paired ? .037 : .052) * smooth(t)
      for (let j = 0; j <= sides; j++) {
        const a = j * TAU / sides
        const edge = span * cos(a)
        const thickness = .19 * span * sin(a)
        web.position.setXYZ(i * (sides + 1) + j, x - sweep + edge * .67,
          y + (paired ? -.019 * t + edge * .81 : rise + edge * .84),
          z + (paired ? rise : 0) - thickness)
      }
    }
    web.finish()
    if (paired) fins.push({web, sign, rest:web.position.array.slice(), stride:sides+1})
  }
  fin('H2.fins.dorsal',1,false)
  fin('H2.fins.anal',-1,false)
  fin('H2.fins.pectoral.L',1,true)
  fin('H2.fins.pectoral.R',-1,true)
  const tailRows = length > 2 ? 24 : 10
  const tailSides = length > 2 ? 12 : 6
  const fork = strips(body, 'H2.tail', materials.clay, 2, tailRows, tailSides)
  for (const sign of [-1,1]) {
    for (let i=0;i<=tailRows;i++) {
      const u=i/tailRows
      const width=.001+.016*(1-u)+.014*sin(Math.PI*u)
      const y=-.027+sign*(.004+.134*u**1.34)
      const x=.158-.158*u+.013*sin(Math.PI*u)
      for(let j=0;j<=tailSides;j++) {
        const a=j*TAU/tailSides
        const edge=width*cos(a)
        const t=x+sign*.59*edge
        const index=((sign>0?tailRows+1:0)+i)*(tailSides+1)+j
        fork.position.setXYZ(index,t-.5,y+edge,-(.001+.24*width)*sin(a))
      }
    }
  }
  const bodyRest = hull.position.array.slice()
  const tailRest = fork.position.array.slice()
  // All moving hull rows have a common longitudinal coordinate around
  // the ring. The cheek seam starts well into the rigid head. The swept
  // tail, by contrast, needs its own coordinate at every vertex.
  function bendProfile(rest, stride) {
    const field = []
    for (let i=0;i<rest.length;i+=stride*3) {
      const t = rest[i]+.5
      if (t>=.55) break
      const amplitude = .055 * smooth((.55 - t) / .43) + .073 * clamp((.137 - t) / .137) ** 1.6
      field.push(amplitude, 4.9 * (.29 - t), 2.2 * Math.max(0,.137 - t))
    }
    return new Float64Array(field)
  }
  const bodyField = bendProfile(bodyRest, sides+1)
  const tailField = bendProfile(tailRest, 1)
  function bend(web, rest, field, stride, beat, effort) {
    const positions = web.position.array
    for (let i=0, p=2;i<field.length;i+=3) {
      const wavePhase = beat - field[i+1] - field[i+2]
      const displacement = field[i] * (effort * sin(wavePhase) + .14 * sin(2 * wavePhase - .55))
      for (let j=0;j<stride;j++,p+=3) positions[p] = rest[p] + displacement
    }
    web.finish()
  }
  const cycles = 20 + (phase * 7) % 13
  const before = new T.Object3D(), after = new T.Object3D()
  const forward = new T.Vector3(), next = new T.Vector3()
  const lean = new T.Quaternion(), balance = new T.Euler()
  function pose(f, time) {
    route(f, base)
    // Sample the route on both sides of the exposure. The head turns into
    // the next stroke, while the tail and fins trail its change of course.
    route((f + 356) % 360, before)
    route((f + 4) % 360, after)
    if (f < 4) before.position.x -= 64
    if (f >= 356) after.position.x += 64
    forward.subVectors(after.position,before.position)
    const current = drift(f + 4) - drift(f - 4)
    forward.x -= Math.min(current, forward.length() * .8)
    const speed = forward.length() / 8
    forward.normalize()
    next.subVectors(after.position,base.position)
    next.x -= Math.min(drift(f + 4) - drift(f), next.length() * .8)
    next.normalize()
    const u = base.position.x
    const depth = -base.position.z
    const flow = pressure(f, u * .6 + depth * .32)
    const warning = wave(f, name === 'H2.leader' ? 294 : 258 + phase * 2, 16)
    const effort = .36 + .46 * smooth(speed / .32) + .32 * warning
    const beat = time * cycles + phase * 1.88 + .95 * sin(time * 3 - phase)
      + .68 * sin(time * 5 + phase * .9) + .34 * sin(time * 7 - phase * .2)
    // Small schools a little farther out bank earlier. The lower pair
    // slips down and away as the diver approaches the stipe.
    const avoidance = name === 'H2.leader' ? wave(f, 309, 19)
      : name === 'H2.companion' ? wave(f, 289, 21) : 0
    const sideways = name === 'H2.leader' ? 1.12 : .58
    base.position.x += avoidance * sideways
    base.position.y += .09 * sin(2 * time + phase * .8) + .11 * flow - .19 * avoidance
    base.position.z -= .08 * flow + .31 * avoidance
    const yaw = Math.atan2(forward.x,forward.z)
    const pitch = -Math.atan2(forward.y,Math.hypot(forward.x,forward.z))
    const bank = clamp(.5 + (forward.x * next.z - forward.z * next.x) * .34) - .5
    balance.set(pitch, yaw, bank + .09 * sin(beat - .71) * effort, 'YXZ')
    lean.setFromEuler(balance)
    base.quaternion.copy(lean)
    base.rotateY(.041 * effort * sin(beat + .64))
    base.rotateZ(.045 * sin(time * 3 - phase) + .08 * flow)
    for (const fin of fins) {
      const attr = fin.web.position
      const uv = fin.web.uv
      const trim = .2 * sin(beat - 1.34 + fin.sign * .31) + .15 * flow
      for (let i=0;i<attr.count;i+=fin.stride) {
        const t = uv.getX(i)
        const amount = t * t * trim
        for (let j=i*3;j<(i+fin.stride)*3;j+=3) {
          attr.array[j+1] = fin.rest[j+1] - .09 * amount
          attr.array[j+2] = fin.rest[j+2] + .08 * fin.sign * amount
        }
      }
      fin.web.finish()
    }
    // A common bending field keeps the body, web and lobe roots together.
    bend(hull, bodyRest, bodyField, sides+1, beat, effort)
    bend(fork, tailRest, tailField, 1, beat, effort)
  }
  return { base, pose }
}

// Anchor paths are solved once in corridor coordinates. Outside the
// aperture, the school returns below the gate rather than fading in place.
function path(keys) {
  const points = keys.map(([f, x, y, depth, pitch, yaw]) => [
    f, cameraX(f) + (x - 640) * depth / 1180, (360 - y) * depth / 1180,
    -depth, pitch, yaw
  ])
  const curves = [1,2,3,4,5].map(column => track(
    points.map(pt => [pt[0], pt[column]]), 360, column === 1 ? 64 : 0
  ))
  return (f, obj) => {
    obj.position.set(curves[0](f), curves[1](f), curves[2](f))
    obj.rotation.set(-curves[3](f), Math.PI / 2 + curves[4](f), 0, 'YXZ')
  }
}

const leader = path([
  [0,1540,1100,13,.09,-.08],[112,-470,1130,19,.05,.12],
  [235,-130,1050,19,.07,-.05],[268,120,820,18,.15,-.08],
  [288,505,685,17.8,.16,-.12],[295,559,646,17.6,.18,-.12],
  [301,605,632,17.4,.13,-.12],[306,664,621,17.1,.08,-.12],
  [313,757,604,16.5,.055,-.12],[320,859,594,14.9,.04,-.17],
  [326,1005,602,13.5,.03,-.22],[332,1175,618,11.8,.02,-.25],
  [341,1470,655,10,.02,-.24],[360,1540,1100,13,.09,-.08]
])
const companion = path([
  [0,1570,1000,20,.08,.05],[175,-320,920,21,.08,-.11],
  [237,-20,878,21,.04,-.17],[252,150,828,21,.04,-.12],
  [268,475,785,21,.04,-.10],[288,860,642,20,.04,.07],
  [297,985,675,20,-.15,.08],[313,1210,594,19,.03,.08],
  [321,1440,555,19,.12,.09],[360,1570,1000,20,.08,.05]
])

// The upper fish leave through the ceiling of the gate. The warm pair
// travels against the current, with a separate return below the frame.
function schoolPath(depth, phase, points, exit = 'right') {
  const outside = [phase > 9 ? 1540 + phase * 32 : 1550,phase > 9 ? 1080 : 924,depth,.08,.02]
  const first = points[0][0]
  const last = points[points.length - 1][0]
  const entry = exit === 'left' ? [first-28,1500,910] : [first-36,-135,875]
  const leave = exit === 'up' ? [last+22,1410,-160]
    : exit === 'left' ? [last+14,-235,830] : [last+18,1530,800]
  const samples = [entry,...points,leave].map(([f,x,y]) => [
    f,x,y,depth,.1,.16 * sin(phase)
  ])
  const route = path([[0,...outside],...samples,[360,...outside]])
  const before = new T.Object3D(), after = new T.Object3D()
  return (f, obj) => {
    route(f,obj)
    route(f-.025,before)
    route(f+.025,after)
    const vx = after.position.x - before.position.x
    const vy = after.position.y - before.position.y
    // Heading comes from the actual corridor velocity, not screen travel.
    const heading = vx < 0 ? -Math.PI / 2 : Math.PI / 2
    obj.rotation.set(-Math.atan2(vy,Math.abs(vx)),heading + .16 * sin(phase + f * TAU / 180),0,'YXZ')
  }
}

// Off-stage returns use corridor coordinates. Only the intervals for which
// the entire swimmer is clear of the original aperture are replaced.
// The two end tangents come from the original shot path.
function returnArc(route, first, last, lane) {
  const duration = 360 + first - last
  const start = new T.Object3D(), end = new T.Object3D()
  const before = new T.Object3D(), after = new T.Object3D()
  route(last,start)
  route(first,end)
  end.position.x += 64
  route(last-.025,before)
  route(first+.025,after)
  const v0 = start.position.clone().sub(before.position).multiplyScalar(40)
  const v1 = after.position.clone().sub(end.position).multiplyScalar(40)
  v1.x += 2560
  const arc = new T.Vector3(), forward = new T.Vector3()
  const tangent = new T.Quaternion()
  const depth = 21 + 2.1 * (lane % 5)
  const floor = -48 - lane * 2.75
  const mid = new T.Vector3((start.position.x + end.position.x) * .5, floor, -depth)
  const shoulder = new T.Vector3()
  const exit = new T.Vector3()
  // Extend the upper school rightward before banking below the gate.
  const high = lane >= 2 && lane <= 4
  const left = lane === 5 || lane === 6 || lane >= 11
  const outer = high ? 58 : left ? -41 : 33
  shoulder.set(lane === 11 ? -3 : outer + lane * 1.4,high ? 15 : -32,-depth)
  exit.set(left ? 82 + lane * 2 : mid.x - 12,-39 - lane * 2.3,-depth - 2)
  const points = [start.position,shoulder,mid,exit,end.position]
  const rate = [0,.17,.46,.72,1]
  const velocities = [v0]
  for (let i=1;i<4;i++) {
    const velocity = points[i+1].clone().sub(points[i-1])
    velocities.push(velocity.multiplyScalar(1/(duration*(rate[i+1]-rate[i-1]))))
  }
  velocities.push(v1)
  return (f,obj) => {
    if (f>=first && f<=last) {
      route(f,obj)
      return
    }
    const u=(f<first ? f+360-last : f-last)/duration
    const k=u<rate[1]?0:u<rate[2]?1:u<rate[3]?2:3
    const dt=duration*(rate[k+1]-rate[k])
    const t=(u-rate[k])/(rate[k+1]-rate[k])
    const a=points[k],b=points[k+1],v=velocities[k],w=velocities[k+1]
    arc.copy(a).lerp(b,smooth(t))
    arc.addScaledVector(v,dt*t*(1-t)*(1-t)).addScaledVector(w,-dt*t*t*(1-t))
    forward.subVectors(b,a).multiplyScalar(6*t*(1-t)/dt)
    forward.addScaledVector(v,1-4*t+3*t*t).addScaledVector(w,3*t*t-2*t)
    obj.position.copy(arc)
    if(f<first)obj.position.x-=64
    const yaw=Math.atan2(forward.x,forward.z)
    const pitch=-Math.atan2(forward.y,Math.hypot(forward.x,forward.z))
    obj.rotation.set(pitch,yaw,0,'YXZ')
    if(u<.08 || u>.92) {
      tangent.copy(obj.quaternion)
      const blend=u<.08?smooth(u/.08):smooth((1-u)/.08)
      obj.quaternion.copy(u<.08?start.quaternion:end.quaternion).slerp(tangent,blend)
    }
  }
}

export function createHabitat() {
  const root = new T.Group()
  root.name = 'Habitat'
  const bed = group(root, 'H1.forest')
  const school = group(root, 'H2.school')
  const clay = new T.MeshStandardMaterial({color:0xb7bcbd, roughness:.62, metalness:0})
  const eye = new T.MeshStandardMaterial({color:0x41494c, roughness:.62, metalness:0})
  const material = { clay, eye }
  const stems = [
    plant(bed,clay,'H1.A.near',0,13.8,3,1,true),
    plant(bed,clay,'H1.A.first',-9.23,13.8,2.38,4,true),
    plant(bed,clay,'H1.B.far',-4.45,40,-1.15,7,false)
  ]
  const stand = [
    [-18,39,-8.5],[-13,38,-7.1],[-10,39,-9.5],[-7.5,38,-7.6],
    [1.6,35,-4.1],[5.2,37,-6.8],[9.6,36,-4.3],[13,31,-4.9],
    [-31,133,-20],[-24,137,-24],[-16,135,-22],
    [-8,139,-27],[.8,135,-22],[7,131,-22],[14,139,-21],
    [22,140,-24],[30,134,-26],
    [-13.9,17.2,2.2],[-10.54,16,2.49]
  ]
  stand.forEach(([x,d,h],i) => stems.push(plant(bed,clay,'H1.B.'+i,x,d,h,i+10,false)))
  // Far stands extend into adjacent cells. Their geometry buffers and
  // deformation are shared across the repeated corridor.
  for (const stem of stems) {
    const cells = 5
    for (let i=1;i<=cells;i++) {
      for (const direction of [-1,1]) {
        const repeat = stem.base.clone()
        repeat.name += direction < 0 ? '.previous' : '.next'
        if (i!==1) repeat.name += '.' + i
        repeat.position.x += direction * i * 64
        bed.add(repeat)
      }
    }
  }
  const fishList = [
    fish(school,material,'H2.leader',2.1,4,false,returnArc(leader,268,341,0)),
    fish(school,material,'H2.companion',2.25,8,false,returnArc(companion,264,321,1))
  ]
  const groups = [
    [28,1.27,[[190,58,264],[220,1180,56],[226,1360,5]],'up'],
    [35,1.15,[[193,32,170],[220,854,76],[252,915,52],[261,1020,-15]],'up'],
    [31,.93,[[196,28,232],[220,902,140],[252,1062,2],[260,1200,-54]],'up'],
    [24,1.58,[[230,830,553],[235,720,555],[242,615,583],[252,446,594],[260,231,605],[268,-27,646]],'left'],
    [26,1.59,[[230,924,616],[235,808,625],[242,680,642],[252,483,650],[260,208,653],[268,-75,648]],'left'],
    [30,1.98,[[221,920,784],[235,1010,451],[242,1042,420],[252,1066,409],[268,1280,367]]],
    [34,1.15,[[225,744,788],[235,792,622],[242,818,545],[252,830,472],[268,1150,435]]],
    [23,2.03,[[267,-58,638],[288,854,409],[298,966,421],[313,1031,336],[326,1360,250]]],
    [25,1.46,[[266,-16,810],[288,870,555],[298,1002,532],[313,1103,445],[324,1350,480]]],
    [28,1.85,[[225,1550,625],[252,1310,628],[268,1044,633],[281,941,790]],'left'],
    [27,1.12,[[225,1580,660],[252,1485,674],[268,1225,694],[282,1020,815]],'left']
  ]
  const windows = [[168,235],[174,269],[177,264],[210,274],[211,274],
    [217,278],[221,281],[258,332],[265,330],[246,280],[260,282]]
  groups.forEach(([depth,length,points,exit],i) => {
    const route = schoolPath(depth,i + 1,points,exit)
    fishList.push(fish(school,material,'H2.shoal.' + i,length,1+i,i%3!==0,returnArc(route,...windows[i],i+2)))
  })
  const anchors = {
    near: new T.Vector3(), far: new T.Vector3(), leader: new T.Vector3(), companion: new T.Vector3()
  }
  let lastFrame = NaN
  function pose(f, travel = cameraX(f)) {
    const offset = -travel + 64 * Math.floor(f / 360)
    root.position.x = Math.round(offset * 1e10) / 1e10
    bed.position.y = -rise(f)
    if (f !== lastFrame) {
      const time = (f % 360) * TAU / 360
      for (const stem of stems) stem.pose(time)
      for (const swimmer of fishList) swimmer.pose(f % 360, time)
      lastFrame = f
    }
    anchors.near.copy(stems[0].tip).add(stems[0].base.position).add(bed.position).add(root.position)
    anchors.far.copy(stems[2].tip).add(stems[2].base.position).add(bed.position).add(root.position)
    anchors.leader.copy(fishList[0].base.position).add(root.position)
    anchors.companion.copy(fishList[1].base.position).add(root.position)
  }
  const frustum = new T.Frustum()
  const projection = new T.Matrix4()
  const worldBounds = new T.Box3()
  const translation = new T.Vector3()
  const translationMatrix = new T.Matrix4()
  const forest = bed.children
  for (const stem of forest) {
    const radius = stem.position.z > -20 ? 1.28 : 2.1
    stem.userData.bounds = new T.Box3(
      new T.Vector3(stem.position.x-radius,-245.1,stem.position.z-radius),
      new T.Vector3(stem.position.x+radius,stem.position.y+1.3,stem.position.z+radius)
    )
  }
  // A single tight box for the shaft and crown avoids overly broad sphere
  // tests on the long roots. Reset before independent scene inspections.
  function cull(camera) {
    if (!camera) {
      for (const stem of forest) stem.visible = true
      return
    }
    bed.updateWorldMatrix(true,false)
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
    // The corridor normally only translates. Retain the full transform
    // for scene inspections that rotate or scale an ancestor.
    translation.setFromMatrixPosition(bed.matrixWorld)
    const translateOnly = translationMatrix.makeTranslation(translation).equals(bed.matrixWorld)
    for (const stem of forest) {
      worldBounds.copy(stem.userData.bounds)
      if (translateOnly) worldBounds.translate(translation)
      else worldBounds.applyMatrix4(bed.matrixWorld)
      stem.visible = frustum.intersectsBox(worldBounds) &&
        (!camera.isPerspectiveCamera || worldBounds.distanceToPoint(camera.position) <= 150)
    }
  }
  pose(0)
  return { root, pose, anchors, cull }
}
