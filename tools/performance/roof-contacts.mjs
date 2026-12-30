import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Production wheels are below the roof, so an incorrect part filter can
// survive a golden-frame comparison. Put a wheel above a flat roof instead.
const url=new URL('../../studies/redline-car.js',import.meta.url)
const car=readFileSync(url,'utf8').split('import {redlineDynamics}')[0]
const source=car+'\nexport function fixture(data){geometry=data;rainHits=null}'
const {fixture,roofContacts}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
for(const part of [13,14,15]){
 const vertices=new Float32Array(6*7)
 const detail=new Uint8Array(vertices.buffer)
 for(let i=0;i<6;i++){
  const [x,z]=[[-8,-6],[8,-6],[0,12]][i%3]
  vertices.set([x,i<3?1:2,z,0,1,0],i*7)
  detail[i*28+24]=17
  detail[i*28+25]=i<3?0:part
 }
 fixture({vertices,indices:new Uint32Array([0,1,2,3,4,5])})
 const hits=roofContacts(512)
 assert.equal(hits.length,512)
 for(const hit of hits)assert(Math.abs(hit.position[1]-(part<14?2:1))<1e-6)
}
