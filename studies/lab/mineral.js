// See ../../tools/tide-mineral/LICENSE.txt for the NumPy distribution tables.
self.onmessage=async()=>{
 try{
  const response=await fetch('./grain.wasm?v=32')
  if(!response.ok)throw Error('Missing recipe')
  const {instance:{exports:wasm}}=await WebAssembly.instantiate(await response.arrayBuffer(),{math:Math})
  const start=wasm.bake()
  const tile=new Uint8Array(wasm.memory.buffer,start,768*768*4).slice()
  self.postMessage(tile,[tile.buffer])
 }catch{self.postMessage(null)}
}
