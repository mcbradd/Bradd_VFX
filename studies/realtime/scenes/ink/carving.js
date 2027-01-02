import {lakeTilt} from '../../../principles/still-water.mjs?v=42655044620201'
export const pitch = lakeTilt
export const lakeDepth = y => (y - 272) / Math.tan(pitch)
export const ink = [12, 11, 10], paper = [242, 235, 218], grey = [107, 103, 96]
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (a, low = 0, high = 1) => Math.max(low, Math.min(high, a))
export function at(keys, frame) {
  let i = 0
  while (i + 1 < keys.length && keys[i + 1][0] < frame) i++
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)]
  const t = clamp((frame - a[0]) / (b[0] - a[0] || 1))
  return a.slice(1).map((v, j) => lerp(v, b[j + 1], t))
}
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function spline(points, subdivisions = 3) {
  const result = []
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0,i-1)], b = points[i], c = points[i+1], d = points[Math.min(points.length-1,i+2)]
    for (let j = 0; j < subdivisions; j++) {
      const t = j / subdivisions
      result.push(b.map((v,k) => .5 * ((2*v)+(-a[k]+c[k])*t+
        (2*a[k]-5*v+4*c[k]-d[k])*t*t+(-a[k]+3*v-3*c[k]+d[k])*t*t*t)))
    }
  }
  result.push(points[points.length-1])
  return result
}

// Cross-sections are elliptical rings. Index 3 is the profile radius and index
// 4 the thickness towards the plate camera. Join both end caps at their poles.
const circles=new Map()
function circle(sides) {
  if(!circles.has(sides)) {
    const table=new Float64Array(2*sides)
    for(let j=0;j<sides;j++){
      const angle=Math.PI*2*j/sides
      table[2*j]=Math.cos(angle)
      table[2*j+1]=Math.sin(angle)
    }
    circles.set(sides,table)
  }
  return circles.get(sides)
}

export class Carving {
  constructor() {
    this.resetBuffers()
  }
  resetBuffers() {
    this.xyz=[]; this.rgb=[]; this.kinds=[]; this.rims=[]; this.indices=[]
  }
  // A fixed-topology pose writes only XYZ in the same order as the
  // original carving, including the hull vertices and both cap poles.
  rewrite(position) { this.target=position.array; this.cursor=0 }
  point(p, color, kind, rim = 1) {
    if(this.target) {
      const i=this.cursor
      this.target[i]=p[0]-480;this.target[i+1]=272-p[1];this.target[i+2]=p[2]
      this.cursor+=3
      return i/3
    }
    this.xyz.push(p[0]-480,272-p[1],p[2])
    this.rgb.push(color[0]/255,color[1]/255,color[2]/255)
    this.rims.push(rim);this.kinds.push(kind)
    return this.kinds.length-1
  }
  get count() { return this.kinds.length }
  triangle(a,b,c) { this.indices.push(a,b,c) }
  quad(a,b,c,d) { if(!this.target)this.indices.push(a,b,d,b,c,d) }
  tube(points, color = ink, kind = 0, sides = 8, smooth = 1) {
    if (smooth>1) points = spline(points,smooth)
    const arc=circle(sides)
    let previous
    for (let i=0;i<points.length;i++) {
      const p=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(i+1,points.length-1)]
      const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy)||1
      const r=Math.max(.035,p[3]), thickness=Math.max(.035,p[4]??r)
      const across=dy/length*r, rise=dx/length*r
      if(this.target) {
        for(let j=0;j<sides;j++){
          this.target[this.cursor++]=p[0]-across*arc[2*j]-480
          this.target[this.cursor++]=272-(p[1]+rise*arc[2*j])
          this.target[this.cursor++]=p[2]+thickness*arc[2*j+1]
        }
        if(i===0 || i===points.length-1)this.point(p,color,kind)
        continue
      }
      const begin=this.count
      for(let j=0;j<sides;j++) {
        const x=arc[2*j],y=arc[2*j+1]
        this.point([p[0]-across*x,p[1]+rise*x,p[2]+thickness*y],color,kind,Math.abs(y))
      }
      if(i) for(let j=0;j<sides;j++) this.quad(previous+j,previous+(j+1)%sides,begin+(j+1)%sides,begin+j)
      if(i===0 || i===points.length-1) {
        const pole=this.point(p,color,kind)
        for (let j=0;j<sides;j++) this.triangle(pole,begin+j,begin+(j+1)%sides)
      }
      previous=begin
    }
  }
  lens(x,y,d,rx,ry,rz,color,kind=0,sides=18) {
    const row=[]
    const rings=kind===6?72:rx<4&&ry<4?3:kind===5?6:10
    for(let i=0;i<=rings;i++) {
      const t=Math.PI*i/rings
      row.push([x-rx*Math.cos(t),y,d,ry*Math.sin(t),rz*Math.sin(t)])
    }
    this.tube(row,color,kind,sides)
  }
  geometry(T) {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setAttribute('rim',new T.Float32BufferAttribute(this.rims,1))
    g.setAttribute('kind',new T.Float32BufferAttribute(this.kinds,1))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}
// Indexed, tightly packed float buffers. Keep triangle accumulation order
// and Float32 rounding identical to computeVertexNormals.
export function vertexNormals(p,n,idx) {
  n.fill(0)
  for(let j=0;j<idx.length;j+=3){
    const a=3*idx[j],b=3*idx[j+1],c=3*idx[j+2]
    const ux=p[c]-p[b],uy=p[c+1]-p[b+1],uz=p[c+2]-p[b+2]
    const vx=p[a]-p[b],vy=p[a+1]-p[b+1],vz=p[a+2]-p[b+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
    n[a]+=x;n[a+1]+=y;n[a+2]+=z
    n[b]+=x;n[b+1]+=y;n[b+2]+=z
    n[c]+=x;n[c+1]+=y;n[c+2]+=z
  }
  for(let j=0;j<n.length;j+=3){
    const x=n[j],y=n[j+1],z=n[j+2]
    const scale=1/(Math.sqrt(x*x+y*y+z*z)||1)
    n[j]=x*scale;n[j+1]=y*scale;n[j+2]=z*scale
  }
}

export function finish(T) {
  return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{light:{value:0},pass:{value:0},clock:{value:0}},
    vertexShader:`
      attribute float kind,rim;
      varying vec3 tone, pos, n,wn;
      varying float role,edgeTone;
      void main() {
        pos=position; n=normalMatrix*normal; wn=mat3(modelMatrix)*normal; tone=color; role=kind;edgeTone=rim;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float light,pass,clock;
      varying vec3 tone,pos,n,wn; varying float role,edgeTone;
      float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,73.7)))*43758.545);}
      void main() {
        vec3 N=normalize(n); if(!gl_FrontFacing) N=-N;
        vec3 W=normalize(wn);if(!gl_FrontFacing) W=-W;
        vec3 K=normalize(vec3(.4*cos(light)+.72*sin(light),.7,.72*cos(light)-.4*sin(light)));
        float key=dot(W,K),home=dot(W,normalize(vec3(.4,.7,.72)));
        vec3 col=tone;
        if(role>.5 && role<1.5) {
          float edge=smoothstep(.42,.53,edgeTone)*smoothstep(.22,.45,abs(N.z));
          col=mix(vec3(.055,.045,.039),col,edge);
        }
        if(role>6.5 && role<7.5) col=mix(vec3(.94,.91,.85),col,smoothstep(.36,.51,edgeTone));
        // A narrow uninked edge follows the shanks and toes on either flank.
        if(role==8.) col=mix(vec3(.94,.91,.85),col,smoothstep(.39,.60,edgeTone));
        float grit=hash(floor(pos*1.35));
        col+=(grit-.5)*.021;
        // Print the form as coverage of warm paper by dark pigment.
        // The broad key modulates the feather cuts and leaves solid blacks.
        float incidence=max(0.,key);
        float tooth=smoothstep(.31,.78,grit+.18*incidence);
        float lightStep=.82+.18*incidence+.12*(key-home);
        float paperMask=smoothstep(.08,.89,col.g);
        float fiber=(tooth-.5)*.039*(1.-incidence);
        col=mix(col,col*(lightStep+fiber),paperMask*.71);
        col+=vec3(.044,.041,.037)*max(0.,key-home)*paperMask;
        if(pass==1.) col=vec3(.64,.60,.55)*(.52+.48*abs(key));
        if(pass==2.) col=vec3(.66,.61,.54);
        if(pass==3.) col=.18+.72*fract(sin(vec3(11.7,27.8,39.3)*(role+dot(tone,vec3(3.,5.,8.))))*123.4);
        // Hide ordinary ink but keep its depth, including in the mirror.
        if(pass==4.) col=vec3(.10);
        gl_FragColor=vec4(col,1.);
      }`})
}
