import {chromium,firefox,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const [root,engine='chrome']=process.argv.slice(2)
const url=new URL('studies/ashfall/',root)
assert.equal(url.hostname,'127.0.0.1')
const browser=await ({chrome:chromium,webkit,firefox})[engine].launch(engine==='chrome'?{channel:'chrome'}:{})
try{
 const p=await browser.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route(url+'fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Mesh verification</title>'}))
 await p.route(url+'operator-buffer.js',async r=>{
  const res=await r.fetch(),src=await res.text()
  assert.equal(src,readFileSync(new URL('../../studies/ashfall/operator-buffer.js',import.meta.url),'utf8'))
  await r.fulfill({contentType:'text/javascript',body:src+'\nexport {master,packed,expandSkin}'})
 })
 await p.goto(url+'fixture.html')
 const report=await p.evaluate(async()=>{
  const {names,master,packed,expandSkin}=await import('./operator-buffer.js')
  const original=await master(names,new AbortController(),()=>{})
  const streams=m=>[...m.vertex,m.indices].map(a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength))
  const expected=streams(original), rows=[]
  for(const compact of [false,true]){
   const model=await packed(names,new AbortController(),()=>{},compact)
   if(compact&&!model.tables)throw Error('No compact data')
   if(model.tables)expandSkin(model)
   const data=streams(model)
   if(data.length!==expected.length)throw Error('Stream count mismatch')
   for(const [k,ref] of expected.entries()){
    if(data[k].length!==ref.length)throw Error('Wrong size for '+k)
    for(let i=0;i<ref.length;i++)if(data[k][i]!==ref[i])throw Error('Stream '+k+' differs at byte '+i)
   }
   rows.push({compact,bytes:data.reduce((s,x)=>s+x.byteLength,0),indices:model.indices.length})
  }
  return rows
 })
 assert.deepEqual(errors,[])
 console.log(engine,JSON.stringify(report))
}finally{await browser.close()}
