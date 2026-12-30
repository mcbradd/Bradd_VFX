import {pack} from './corners.js?v=2901'
import {fabrication} from './habitat.js?v=64301'

export function buildMesh(name,source){
 const input=name==='habitat'?fabrication():source
 const stride=name==='habitat'?6:2
 return pack(input,stride)
}

if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=({data})=>{
   const {name,source}=data
   try{
     const mesh=buildMesh(name,source)
     if(mesh)self.postMessage({name,mesh},[mesh.records.buffer,mesh.elements.buffer])
     else self.postMessage({name,mesh:null})
   }catch{self.postMessage({name,mesh:null})}
 }
}
