import {noiseVolume} from './turbulence.js?v=27010161'
import {pack} from './corners.js?v=2901'
import {fabrication} from './habitat.js?v=2701011417'
import {groundData} from './ground.js?v=3276101225989'

export function buildMesh(name,source){
 const input=name==='habitat'?fabrication():source
 const stride=name==='habitat'?6:2
 return pack(input,stride)
}

if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=({data})=>{
   const {name,source}=data
   try{
     if(name==='turbulence'){
       const mesh=noiseVolume()
       self.postMessage({name,mesh},[mesh.buffer])
       return
     }
     if(name==='ground'){
       const mesh=groundData()
       const buffers=[mesh.geology.buffer]
       for(const {positions,indices,instances,seats} of mesh.meshes){
         buffers.push(positions.buffer,indices.buffer)
         if(instances)buffers.push(instances.buffer)
         if(seats)buffers.push(seats.buffer)
       }
       self.postMessage({name,mesh},buffers)
       return
     }
     const mesh=buildMesh(name,source)
     if(mesh)self.postMessage({name,mesh},[mesh.records.buffer,mesh.elements.buffer])
     else self.postMessage({name,mesh:null})
   }catch{self.postMessage({name,mesh:null})}
 }
}
