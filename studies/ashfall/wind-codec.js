// Temporal differences, separated by channel. Each cell can be
// restored exactly. The browser runs this once, before the first draw.
export function decodeWind(bytes){
 const raw=new Uint8Array(bytes.length)
 raw.set(bytes.subarray(0,32))
 const [x,y,z,frames]=new Uint32Array(raw.buffer,0,4)
 const cells=x*y*z
 if(!cells||!frames||bytes.length!==32+cells*frames*4)throw Error('Incomplete Ashfall field')
 const stride=4*cells
 let pos=32
 for(let c=0;c<4;c++){
   for(let i=32+c;i<32+stride;i+=4)raw[i]=bytes[pos++]
   for(let i=32+stride+c;i<raw.length;i+=4)raw[i]=raw[i-stride]+bytes[pos++]
 }
 return raw.buffer
}
