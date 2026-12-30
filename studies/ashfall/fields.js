// One startup worker reconstructs all three maps. Each buffer changes owner once.
async function decodeMap(blob,[width,height,mode,hash]){
 const reader=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
 const header=[65,70,82,71,width&255,width>>>8,height&255,height>>>8,mode,1]
 const pixels=new Uint8Array(width*height*2)
 // Advection scans rows. Relief and hatch scan columns. Relief alone
 // predicts from the pixel to the left, the others from the row above.
 const line=mode?height:width,advance=mode?2*width:2
 const stride=mode?2:2*width
 const prediction=mode===1?2:2*width
 let prefix=0,plane=0,row=0,column=0,dst=0
 try{
   while(true){
     const {done,value}=await reader.read()
     if(done)break
     let offset=0
     while(offset<value.length&&prefix<header.length){
       if(value[offset++]!==header[prefix++])throw Error('Invalid field header')
     }
     while(offset<value.length){
       if(plane>=2)throw Error('Too much field data')
       const end=Math.min(value.length,offset+line-column)
       const first=mode===2?column===0:row===0
       if(first){
         if(mode===2){
           pixels[dst]=value[offset++]
           dst+=advance
           column++
         }else{
           for(;offset<end;offset++,dst+=advance,column++)pixels[dst]=value[offset]
         }
       }
       for(;offset<end;offset++,dst+=advance,column++){
         pixels[dst]=pixels[dst-prediction]+value[offset]
       }
       if(column===line){
         column=0
         if(++row===(mode?width:height)){
           plane++
           row=0
         }
         dst=plane+row*stride
       }
     }
   }
   if(plane!==2)throw Error('Incomplete field')
   const digest=await crypto.subtle.digest('SHA-256',pixels)
   const actual=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
   if(actual!==hash)throw Error('Incorrect field digest')
   return pixels
 }catch(error){
   await reader.cancel().catch(()=>{})
   throw error
 }
}

self.onmessage=async ({data:{id,blob,map}})=>{
 try{
   const pixels=await decodeMap(blob,map)
   self.postMessage({id,pixels},[pixels.buffer])
 }catch{
   self.postMessage({id})
 }
}
