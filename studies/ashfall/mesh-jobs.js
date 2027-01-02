// Start the laboratory and ground meshes immediately. The existing hatch request
// supplies its bytes independently of the laboratory generator.
export function beginMeshes(gl,field){
 let worker,timer,hatchSent=false
 const pending=new Map()
 function stop(){
   clearTimeout(timer)
   gl.canvas.removeEventListener('webglcontextlost',stop)
   worker?.terminate()
   worker=null
   for(const resolve of pending.values())resolve(null)
   pending.clear()
 }
 function request(name,source){
   if(!worker)return Promise.resolve(null)
   if(name==='hatch')hatchSent=true
   return new Promise(resolve=>{
     pending.set(name,resolve)
     try{worker.postMessage({name,source})}catch{stop()}
   })
 }
 try{
   worker=new Worker(new URL('./mesh-worker.js?v=78543146486905',import.meta.url),{type:'module'})
   gl.canvas.addEventListener('webglcontextlost',stop)
   timer=setTimeout(stop,5000)
   worker.onmessage=({data})=>{
     const resolve=pending.get(data.name)
     if(!resolve)return stop()
     pending.delete(data.name)
     resolve(data.mesh)
     if(!pending.size&&hatchSent)stop()
   }
   worker.onerror=worker.onmessageerror=event=>{
     event.preventDefault()
     stop()
   }
 }catch{stop()}
 const habitat=request('habitat')
 const ground=request('ground')
 function upload(mesh,original,stride){
   if(gl.isContextLost()||!gl.isTexture(field))throw Error('Ashfall context changed')
   if(!mesh){
     const vertices=original()
     const count=vertices.byteLength/(stride*4)
     gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
     return (offset=0,size=count)=>gl.drawArrays(gl.TRIANGLES,offset,size)
   }
   const count=mesh.elements.length
   gl.bufferData(gl.ARRAY_BUFFER,mesh.records,gl.STATIC_DRAW)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.elements,gl.STATIC_DRAW)
   return (offset=0,size=count)=>gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_SHORT,2*offset)
 }
 return {habitat,ground,request,upload,stop}
}
