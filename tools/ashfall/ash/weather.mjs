// node tools/ashfall/ash/weather.mjs [--check]
// Lab metres, +Y down. Cell centres are half a spacing inside the bounds.
// This analytic far field supplies the valley wind outside the local solver.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {channelProfile} from '../../../studies/ashfall/ground.js'
import {flightPoint,ventPoint} from '../../../studies/ashfall/flight-world.js'

const output=new URL('../../../studies/ashfall/weather.bin',import.meta.url)
const nx=24,ny=13,nz=30,nt=91,h=.6
const lower=[-5.4,-7.8,-4.8], wind=[-.46,.02,-.19]
const {sin,cos,exp,hypot,max,min}=Math
const smooth=t=>(t=min(1,max(0,t)),t*t*(3-2*t))
const fps=24
// Two ghost cells let both curls (velocity and vorticity) use the same
// centred stencil up to the open boundary. Discrete div(curl A) cancels.
const dx=3,dy=dx*(nx+4),dz=dy*(ny+4)
const field=()=>new Float64Array(dz*(nz+4))
const index=(i,j,k)=>(i+2)*dx+(j+2)*dy+(k+2)*dz
const coord=(axis,i)=>lower[axis]+(i+.5)*h

function curl(source,out,halo,drift=[0,0,0]){
  const d=.5/h
  for(let k=-halo;k<nz+halo;k++)for(let j=-halo;j<ny+halo;j++)
    for(let i=-halo;i<nx+halo;i++){
      const p=index(i,j,k)
      out[p]=drift[0]+d*(source[p+dy+2]-source[p-dy+2]-source[p+dz+1]+source[p-dz+1])
      out[p+1]=drift[1]+d*(source[p+dz]-source[p-dz]-source[p+dx+2]+source[p-dx+2])
      out[p+2]=drift[2]+d*(source[p+dx+1]-source[p-dx+1]-source[p+dy]+source[p-dy])
    }
}

// A buoyant pulse travels up the cone, progressively broadening and
// bending into the wind. A falling annulus closes the circulation.
function eruption(age){
  return smooth(age/.28)*exp(-max(0,age-.42)*1.43)
}
function atmosphere(A,frame){
  const t=frame/fps
  for(let k=-2;k<nz+2;k++){
    const z=coord(2,k),w=z-wind[2]*t
    const [x1,r1,x2,r2]=channelProfile(z)
    const bed=-.135*z+.29+.23*smooth((z-6.6)/6.4)
    for(let j=-2;j<ny+2;j++){
      const y=coord(1,j),v=y-wind[1]*t
      const height=max(0,bed-y)
      const hot=smooth((z-.6)/1.33)*smooth((bed-y+.58)/.61)*exp(-.51*height)
      const rise=max(0,ventPoint[1]-y)
      const age=t-rise/4.3
      const jet=.5*smooth((ventPoint[1]-y+1.25)/1.2)*exp(-.18*rise)*
        (.68+5.1*eruption(age-111/fps)+4.7*eruption(age-331/fps))
      const spread=.85+.17*rise
      const rz=z-ventPoint[2]+.068*rise
      for(let i=-2;i<nx+2;i++){
        const x=coord(0,i),u=x-wind[0]*t,p=index(i,j,k)
        // Oblique eddies drift with the prevailing wind. The shorter
        // wavelengths turn over faster, independently of the camera.
        const a=.145*sin(1.03*v+.76*w+.57*t)*cos(.87*u-.18*t)
        const b=.175*cos(1.13*u-.54*w-.32*t)*sin(.92*v+.37*t)
        const c=.125*sin(.69*u+1.16*v-.41*t)*cos(.97*w+.23*t)
        const rx=x-ventPoint[0]+.16*rise
        const column=jet*exp(-.5*(rx*rx+rz*rz)/(spread*spread))
        // The channel cross-section spreads and cools as it rises.
        // A_z drives lift along the two hot beds and return flow at the banks.
        const q=x+.2*height-.11*sin(1.13*z+.76*t)
        const trunk=(q-x1)/(.55+r1+.16*height)
        const spill=(q-x2)/(.52+r2+.16*height)
        const lift=hot*(1+.16*sin(2.1*z+1.37*t))*
          (1.08*(q-x1)*exp(-.5*trunk*trunk)+.59*(q-x2)*exp(-.5*spill*spill))
        A[p]=a+.053*cos(1.97*u+2.13*w-1.1*t)-rz*column
        A[p+1]=b+.056*sin(1.8*w-2.23*v+.98*t)
        A[p+2]=c+.048*cos(2.2*v+1.64*u+1.13*t)+rx*column+lift
      }
    }
  }
}

// One line element per flight interval. It starts on the true throw and
// continues drifting, rising and widening after the rock hits the glass.
const path=Array.from({length:71},(_,n)=>flightPoint([0,0,0],111+n))
function slipstream(A,frame){
  for(let n=0;n<70;n++){
    const age=(frame-111-n-.5)/fps
    if(age<0 || age>4)continue
    const a=path[n],b=path[n+1]
    const length=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const [tx,ty,tz]=b.map((v,i)=>(v-a[i])/length)
    const centre=a.map((v,i)=>(v+b[i])*.5+wind[i]*age)
    centre[1]-=.24*age
    const sigma=.49+.21*age, axial=.65+.22*age
    const scale=exp(-1.83*age)*length/(2.50663*axial)
    const lateral=hypot(tx,tz),nxSide=-tz/lateral,nzSide=tx/lateral
    const reach=4*axial
    const lo=centre.map((v,i)=>max(-2,Math.floor((v-reach-lower[i])/h)))
    const hi=centre.map((v,i)=>min([nx,ny,nz][i]+2,Math.ceil((v+reach-lower[i])/h)))
    const roll=.44+.16*sin(n*.39-3.4*age)
    for(let k=lo[2];k<hi[2];k++)for(let j=lo[1];j<hi[1];j++)
      for(let i=lo[0];i<hi[0];i++){
        const x=coord(0,i)-centre[0],y=coord(1,j)-centre[1],z=coord(2,k)-centre[2]
        const s=x*tx+y*ty+z*tz,side=x*nxSide+z*nzSide
        const r2=x*x+y*y+z*z-s*s
        const weight=scale*exp(-.5*s*s/(axial*axial))
        // Curl of tangent cross radius entrains air down the slipstream.
        // Opposed axial potentials add the two counter-rotating tubes.
        const flow=.33*fps*length*weight*exp(-.5*r2/(sigma*sigma))
        const plus=r2+sigma*sigma-2*sigma*side
        const minus=r2+sigma*sigma+2*sigma*side
        const spin=roll*weight*(exp(-plus/(sigma*sigma))-exp(-minus/(sigma*sigma)))
        const p=index(i,j,k)
        A[p]+=flow*(ty*z-tz*y)+spin*tx
        A[p+1]+=flow*(tz*x-tx*z)+spin*ty
        A[p+2]+=flow*(tx*y-ty*x)+spin*tz
      }
  }
}

const data=Buffer.alloc(32+nx*ny*nz*nt*4)
;[nx,ny,nz,nt].forEach((n,i)=>data.writeUInt32LE(n,4*i))
;[...lower,h].forEach((x,i)=>data.writeFloatLE(x,16+4*i))
const potential=field(),velocity=field(),vorticity=field()
let offset=32,maxDivergence=0,maxSpeed=0,maxSpin=0
for(let t=0;t<nt;t++){
  atmosphere(potential,4*t)
  slipstream(potential,4*t)
  curl(potential,velocity,1,wind)
  curl(velocity,vorticity,0)
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const p=index(i,j,k)
    const div=(velocity[p+dx]-velocity[p-dx]+velocity[p+dy+1]-velocity[p-dy+1]+
      velocity[p+dz+2]-velocity[p-dz+2])/(2*h)
    maxDivergence=max(maxDivergence,Math.abs(div))
    maxSpeed=max(maxSpeed,hypot(velocity[p],velocity[p+1],velocity[p+2]))
    for(let c=0;c<3;c++){
      const v=velocity[p+c]
      data[offset++]=Math.round(max(1,min(255,128+127*Math.sign(v)*Math.sqrt(Math.abs(v)/6))))
    }
    const spin=hypot(vorticity[p],vorticity[p+1],vorticity[p+2])
    maxSpin=max(maxSpin,spin)
    data[offset++]=Math.round(min(255,255*spin/12))
  }
}
assert.equal(offset,data.length)
assert(maxDivergence<1e-10 && maxSpeed<6 && maxSpin<12,'Invalid field or encoding overflow')
if(process.argv.includes('--check'))assert(data.equals(readFileSync(output)),'Regenerate weather.bin')
else writeFileSync(output,data)
console.log({bytes:data.length,maxDivergence,maxSpeed,maxSpin})
