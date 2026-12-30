// node tools/performance/surveyor-finishes.mjs BEFORE AFTER [chrome|firefox|webkit]
import {chromium,firefox,webkit} from 'playwright'
import express from 'express'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const [base,candidate,engine='chrome']=process.argv.slice(2)
const app=express()
for(const [i,dir] of [base,candidate].entries()){
 const name='/'+i+'/studies/lab/'
 app.get(name+'probe.mjs',(_,res)=>{
  const source=fs.readFileSync(dir+'/studies/lab/surveyor-body.js','utf8')
  assert.equal(source.split('function finishes(){').length,2)
  res.type('js').send(source+'\nexport {finishes}')
 })
 app.use('/'+i,express.static(dir))
}
app.get('/',(_,res)=>res.type('html').send('<!doctype html><link rel="icon" href="data:,">'))
const server=app.listen(0,'127.0.0.1')
await once(server,'listening')
let b
try{
 b=await ({chrome:chromium,firefox,webkit}[engine]).launch(engine==='chrome'?{channel:'chrome'}:{})
 const p=await b.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url())})
 await p.goto('http://127.0.0.1:'+server.address().port+'/')
 const result=await p.evaluate(async()=>{
  const sources=await Promise.all([0,1].map(i=>import('/'+i+'/studies/lab/probe.mjs')))
  const times=[[],[]],rows=[]
  for(let k=0;k<10;k++){
   for(const i of k%2?[1,0]:[0,1]){
    const t=performance.now()
    const {yellow,iron}=sources[i].finishes()
    times[i].push(performance.now()-t)
    if(yellow.normalMap!==iron.normalMap||yellow.roughnessMap!==iron.roughnessMap||
      yellow.metalnessMap!==yellow.roughnessMap||yellow.map===iron.map)throw Error('Changed texture sharing')
    const hashes=[]
    for(const tex of [yellow.map,iron.map,yellow.roughnessMap,yellow.normalMap]){
     const {data,width,height}=tex.image
     if(width!==512||height!==512||data.length!==1048576)throw Error('Wrong texture')
     const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')
     hashes.push([digest,tex.colorSpace,tex.anisotropy,tex.minFilter,tex.magFilter,tex.wrapS,tex.wrapT,tex.generateMipmaps,tex.type,tex.format,tex.flipY,tex.unpackAlignment,tex.premultiplyAlpha,tex.version])
    }
    rows.push(hashes)
   }
  }
  return {rows,times}
 })
 for(const row of result.rows)assert.deepEqual(row,result.rows[0])
 assert.deepEqual(errors,[])
 console.log(engine,JSON.stringify(result.rows[0]),JSON.stringify(result.times))
}finally{await b?.close();server.close()}
