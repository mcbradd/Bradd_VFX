// Undertow • M. Metric fields and CPU sampling for calibration. No look shader.
// Y up. Scene positions have had travel subtracted. +Z is toward the lens.
import * as T from '../realtime/vendor/three.module.js'
import { track,travel,dolly } from './track.js?v=4391753383564802'
const TAU=2*Math.PI, ceilingY=34
const windowX=track([[0,15.4],[32,16.7],[72,16.4],[105,15],[130,9.75],[194,0],[220,-8.35],[253,-11.6],[268,-10.95],[288,1.82],[313,12.6],[337,15.65],[360,15.4]])
const lean=track([[0,.365],[72,.33],[130,.18],[194,.057],[220,.02],[268,-.094],[313,.24],[337,.34],[360,.365]])
const sunDepth=120
const fract=t=>t-Math.floor(t)
const saturate=v=>Math.max(0,Math.min(1,v))
const mix=(a,b,t)=>a+(b-a)*t
function dataTexture(bytes,n,format,volume=false){
  const tex=volume?new T.Data3DTexture(bytes,n,n,n):new T.DataTexture(bytes,n,n,format)
  tex.format=format
  if(format===T.RGBFormat)tex.internalFormat="RGB8"
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true
  tex.unpackAlignment=1
  tex.needsUpdate=true
  return tex
}
// Match linear filtering with the first texel centred at 0.5/n.
function read2(a,n,bpp,c,u,v){
  const x=fract(u)*n-.5,y=fract(v)*n-.5,x0=Math.floor(x),y0=Math.floor(y)
  const l=(x0+n)%n*bpp+c,r=(x0+1)%n*bpp+c
  const t=(y0+n)%n*n*bpp,b=(y0+1)%n*n*bpp
  return mix(mix(a[t+l],a[t+r],x-x0),mix(a[b+l],a[b+r],x-x0),y-y0)/255
}
function read3(a,u,v,w){
  const n=48,x=fract(u)*n-.5,y=fract(v)*n-.5,z=fract(w)*n-.5
  const x0=Math.floor(x),y0=Math.floor(y),z0=Math.floor(z)
  const l=(x0+n)%n,r=(x0+1)%n,t=(y0+n)%n*n,b=(y0+1)%n*n
  const q=(z0+n)%n*n*n,s=(z0+1)%n*n*n
  return mix(
    mix(mix(a[t+q+l],a[t+q+r],x-x0),mix(a[b+q+l],a[b+q+r],x-x0),y-y0),
    mix(mix(a[t+s+l],a[t+s+r],x-x0),mix(a[b+s+l],a[b+s+r],x-x0),y-y0),z-z0)/255
}
function geometry(){
  const n=112,count=(n+1)**2
  const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const idx=[]
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const k=j*(n+1)+i
    // Regular parameter space, downward-facing, 448 m square around the camera.
    const x=(i-n/2)*4,z=(j-n/2)*4
    pos.setXYZ(k,x,ceilingY,z);uv.setXY(k,x/32,z/32)
    if(i<n&&j<n)idx.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',pos);g.setAttribute('normal',normal)
  g.setAttribute('uv',uv);g.setIndex(idx)
  g.boundingSphere=new T.Sphere(new T.Vector3(0,ceilingY,0),318)
  return g
}
// Positive sigma per metre. These are authoring coefficients for neutral tests.
export const waterSigma=new T.Vector3(.022,.013,.011)
export function waterPath(length,target){
  const d=-Math.max(0,length)
  return target.set(Math.exp(waterSigma.x*d),Math.exp(waterSigma.y*d),Math.exp(waterSigma.z*d))
}
export function waterFill(up,visibility,thin,backlight,target){
  // X = diffuse return, Y = transmitted fraction, Z = covered fraction.
  const visible=saturate(visibility),t=saturate(thin)
  return target.set((.08+.18*saturate(.5+.5*up))*visible*(1-.32*t),.68*t*saturate(backlight)*visible,1-visible)
}
export async function createWaterFields(){
  const result=await fetch(new URL('./water-flux.bin?v=4391753383564296',import.meta.url))
  if(!result.ok)throw new Error('Undertow field load failed '+result.status)
  const bytes=await result.arrayBuffer()
  if(bytes.byteLength!==1355776)throw new Error('Invalid water field size')
  const light=new Uint8Array(bytes,0,1048576),fine=new Uint8Array(bytes,1048576,196608),field=new Uint8Array(bytes,1245184)
  const flux=dataTexture(light,512,T.RGBAFormat),chop=dataTexture(fine,256,T.RGBFormat),flow=dataTexture(field,48,T.RedFormat,true)
  flux.name='W3.caustics • W1.ceiling'
  chop.name='W1.ceiling • short waves'
  flow.name='W2.shafts • 3D turbulence'
  const root=new T.Group(),g=geometry()
  root.name='Water fields'
  const clay=new T.MeshStandardMaterial({color:0xb7bcbd,roughness:.62,metalness:0,side:T.DoubleSide})
  const surface=new T.Mesh(g,clay)
  surface.name='W1.ceiling'
  root.add(surface)
  const sun=new T.Vector3(),opening=new T.Vector3(),state=new T.Vector4(),drift=new T.Vector4()
  const uniforms={
    uSeaFlux:{value:flux},uSeaChop:{value:chop},uSeaFlow:{value:flow},
    uSeaSun:{value:sun},uSeaAperture:{value:opening},uSeaState:{value:state},
    uSeaDrift:{value:drift},uSeaSigma:{value:waterSigma}
  }
  const p=g.attributes.position,normal=g.attributes.normal
  // The 4 m grid repeats after 16 steps in either dimension.
  const periodic=new Float32Array(16*16*4)
  let lastF,lastTravel,lastSteer
  function pose(frame,travelM=travel(frame),steer=0){
    const f=frame-360*Math.floor(frame/360),x=travelM-64*Math.floor(travelM/64)
    if(f===lastF&&x===lastTravel&&steer===lastSteer)return
    const t=TAU*f/360,c=Math.cos(steer),s=Math.sin(steer),u=windowX(f),a=lean(f)
    opening.set(c*u-s*sunDepth,ceilingY,-s*u-c*sunDepth)
    sun.set(c*a-s*.58,1,-s*a-c*.58).normalize()
    // XY is the XZ camera travel shared with all underwater receivers.
    state.set(x,dolly(f),Math.sin(t),f/360)
    // Integer windings ensure spatial closure. Fractional phase is used only on the torus.
    drift.set(.072*Math.sin(t),.075*Math.cos(2*t),f/360,.041*Math.cos(3*t))
    if(f!==lastF||x!==lastTravel){
      const k=TAU/64
      // Evaluate trigonometric terms only once per period. Upload the same
      // normals across shared boundaries, independent of camera travel.
      for(let z=0;z<16;z++)for(let j=0;j<16;j++){
        const X=((j-56)*4+x)*k,Z=((z-56)*4+state.y)*k
        const a=X+2*Z-t,b=3*X-Z-2*t,c=2*X-3*Z+3*t
        const da=.39*k*Math.cos(a),db=.18*k*Math.cos(b),dc=.096*k*Math.cos(c)
        const dx=da+3*db+2*dc,dz=2*da-db-3*dc,s=1/Math.sqrt(1+dx*dx+dz*dz)
        const at=(z*16+j)*4
        periodic[at]=ceilingY+.39*Math.sin(a)+.18*Math.sin(b)+.096*Math.sin(c)
        periodic[at+1]=dx*s;periodic[at+2]=-s;periodic[at+3]=dz*s
      }
      for(let z=0,i=0;z<113;z++)for(let j=0;j<113;j++,i++){
        const at=((z&15)*16+(j&15))*4
        p.setY(i,periodic[at])
        normal.setXYZ(i,periodic[at+1],periodic[at+2],periodic[at+3])
      }
      p.needsUpdate=normal.needsUpdate=true
    }
    lastF=f;lastTravel=x;lastSteer=steer
  }
  function density(x,y,z){
    return read3(field,(x+state.x)/64+drift.x,y/36+drift.w,(z+state.y)/32+drift.y)
  }
  function aperture(x,z){
    const dx=(x-opening.x)/10.4,dz=(z-opening.z)/24
    return Math.exp(-.5*(dx*dx+dz*dz))
  }
  function wave(x,z,out){
    const u=(x+state.x)/32+drift.x,v=(z+state.y)/32+drift.y
    const r=u+drift.z,s=v+drift.w
    return out.set((read2(light,512,4,0,u,v)-.5)*.76+(read2(fine,256,3,0,r,s)-.5)*.30,
                   (read2(light,512,4,1,u,v)-.5)*.76+(read2(fine,256,3,1,r,s)-.5)*.30,
                   read2(fine,256,3,2,u,v)-.5)
  }
  function caustic(x,y,z,visibility=1){
    const d=Math.max(0,ceilingY-y)
    const u=(x+state.x+d*sun.x/sun.y)/32+drift.x
    const v=(z+state.y+d*sun.z/sun.y)/32+drift.y
    // Curl across one tile via a periodic secondary wave. No motion in receiver UV.
    const r=u+.042*(read2(fine,256,3,2,2*v+drift.w,-u+drift.z)-.5)
    const s=v+.035*(read2(fine,256,3,2,u-drift.z,2*v+drift.w)-.5)
    const a=read2(light,512,4,2,r,s),b=read2(light,512,4,3,r,s)
    const h=saturate((d-18)/13)
    return 16*mix(a*a,b*b,h*h*(3-2*h))*saturate(visibility)
  }
  function shaft(x,y,z,visibility=1){
    const d=Math.max(0,ceilingY-y)
    const sx=x+d*sun.x/sun.y,sz=z+d*sun.z/sun.y
    const u=(sx-opening.x)/(1+.019*d),v=(sz-opening.z)/(1+.014*d)
    const warp=density(x,y,z)-.5
    const r=(u+opening.x+state.x)/32+drift.x+.014*warp,s=(v+opening.z+state.y)/128+drift.y
    const slope=read2(light,512,4,0,r,s)-.5
    const shadow=read2(light,512,4,1,r,s)-.5
    const pattern=Math.exp(-123*(slope+.29*shadow)**2)
    return (.08+.92*pattern)*Math.exp(-.5*((u/15)**2+(v/29)**2)-d/34)*(1+.45*warp)*saturate(visibility)
  }
  function dispose(){
    g.dispose();clay.dispose();flux.dispose();chop.dispose();flow.dispose()
  }
  pose(0)
  return {root,surface,uniforms,pose,dispose,density,aperture,wave,caustic,shaft}
}
