// The mesh overlay derives one-hot barycentrics from vertex ID modulo 3.
// Preserve triangle order and the distinct basis vectors at the three corners.
export function pack(input,stride){
 const src=input instanceof ArrayBuffer?new Uint32Array(input):new Uint32Array(input.buffer,input.byteOffset,input.byteLength/4)
 const count=src.length/stride
 if(!Number.isInteger(count)||count%3||count<3)return null
 const capacity=Math.min(65535,Math.floor((src.length-count*.5-1)/stride))
 if(capacity<3)return null
 const records=new Uint32Array(capacity*stride)
 const elements=new Uint16Array(count)
 const table=new Uint16Array(1<<Math.ceil(Math.log2(capacity*2)))
 const mask=table.length-1
 const next=[0,1,2]
 const keys=[0,0,0]
 let size=0
 for(let i=0;i<count;i+=3){
   let used=0
   for(let j=0;j<3;j++){
     const offset=(i+j)*stride
     let h=0x811c9dc5
     for(let k=0;k<stride;k++)h=Math.imul(h^src[offset+k],16777619)
     h=(h^(h>>>16))&mask
     keys[j]=h
     search:for(;table[h];h=(h+1)&mask){
       const id=table[h]-1,lane=1<<(id%3)
       if(used&lane)continue
       for(let k=0;k<stride;k++)if(records[id*stride+k]!==src[offset+k])continue search
       used|=lane
       elements[i+j]=id
       keys[j]=-1
       break
     }
   }
   for(let j=0;j<3;j++){
     let h=keys[j]
     if(h<0)continue
     let lane=-1
     for(let k=0;k<3;k++)if(!(used&(1<<k))&&(lane<0||next[k]<next[lane]))lane=k
     const id=next[lane]
     if(id>=capacity)return null
     next[lane]+=3
     used|=1<<lane
     size=Math.max(size,id+1)
     while(table[h])h=(h+1)&mask
     table[h]=id+1
     elements[i+j]=id
     for(let k=0;k<stride;k++)records[id*stride+k]=src[(i+j)*stride+k]
   }
 }
 return {records:records.subarray(0,size*stride),elements}
}
