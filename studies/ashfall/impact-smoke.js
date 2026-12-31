import {flightPoint,panePoint} from './flight-world.js?v=64508'

// The same cell-centred interpolation and signed square decode as air.js.
// Interpolate encoded bytes in space, decoded velocities in time.
function sampler({data,x,y,z,n,corner}){
 const bytes=new Uint8Array(data,32)
 const cell=(p,i,count)=>Math.max(0,Math.min(count-1.00001,(p-corner[i])/corner[3]-.5))
 const mix=(a,b,t)=>a+(b-a)*t
 return (p,f)=>{
   const u=cell(p[0],0,x),v=cell(p[1],1,y),w=cell(p[2],2,z)
   const i=Math.floor(u),j=Math.floor(v),k=Math.floor(w)
   const at=4*(i+x*(j+y*k)),dy=4*x,dz=dy*y
   const line=a=>mix(bytes[a],bytes[a+4],u-i)
   const plane=a=>mix(line(a),line(a+dy),v-j)
   function sample(key,c){
     const a=at+dz*z*Math.min(n-1,key)+c
     const d=(mix(plane(a),plane(a+dz),w-k)-128)/127
     return 6*d*Math.abs(d)
   }
   const t=f*.5,key=Math.floor(t)
   return [0,1,2].map(c=>mix(sample(key,c),sample(key+1,c),t-key))
 }
}

// Each stream stores one XYZ centre per exposure and parcel age. Discard
// the velocity bytes after baking. Seeking never advances simulation state.
export function smokeTracks(volume){
 const wind=sampler(volume)
 const sets=[]
 for(const [kind,start,stop,life,rise] of [[1,181,203,26,.85],[2,181,236,28,1.03],[3,203,294,28,.89]]){
   const stride=3*(life+1)
   const xyz=new Float32Array(stride*(stop-start+life+1))
   for(let born=start;born<=stop;born++){
     const p=kind===1?flightPoint([0,0,0],born):
       kind===2?[panePoint[0]+.113,panePoint[1]+.21,panePoint[2]-.083]:
       flightPoint([0,0,0],born)
     if(kind===1)p[1]-=.055
     for(let a=0;a<=life;a++){
       xyz.set(p,(born+a-start)*stride+3*a)
       if(a===life)break
       const u=wind(p,born+a+.5)
       const drag=1-Math.exp(-.21*(a+1))
       const swirl=.21*drag
       const phase=.38*born+.19*a+kind
       p[0]+=(drag*u[0]+swirl*Math.cos(phase))/24
       p[1]+=(drag*u[1]-rise*(1-.012*a)+swirl*Math.sin(.71*phase))/24
       p[2]+=(drag*u[2]+swirl*Math.sin(phase))/24
       // Keep the rising gas outside the pressure wall and above ground.
       const gap=.951*(p[0]+1.28)-.31*(p[2]+.94)
       if(gap<.085){p[0]+=.951*(.085-gap);p[2]-=.31*(.085-gap)}
       p[1]=Math.min(-.055,p[1])
     }
   }
   sets[kind]={start,stop,life,stride,xyz}
 }
 return sets
}

export function smokeRings(tracks,kind,frame){
 const {start,stop,life,stride,xyz}=tracks[kind]
 const rings=[]
 for(let age=Math.max(0,frame-stop);age<=Math.min(life,frame-start);age++){
   const offset=(frame-start)*stride+3*age
   const size=kind===1?.073+.0074*age:.112+.007*age
   const r=size*(1+.125*Math.sin(.53*age-.13*frame+kind))
   rings.push([[xyz[offset],xyz[offset+1],xyz[offset+2]],r,age])
 }
 return rings
}
