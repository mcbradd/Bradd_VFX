import {chromium} from 'playwright'
import express from 'express'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const [base,candidate]=process.argv.slice(2)
assert(base&&candidate,'Pass paths to reference and candidate Pages checkouts')
const app=express()
app.get('/',(req,res)=>res.send('<!doctype html><style>iframe{width:1920px;height:1200px;transform-origin:0 0;transform:scale(.3);position:absolute;top:0;border:0}</style>'+['old','repeat','candidate'].map((id,i)=>'<iframe style="left:'+i*600+'px" src="/'+id+'/studies/lab/?study=walker"></iframe>').join('')))
for(const id of ['old','repeat','candidate'])app.use('/'+id,express.static(id==='candidate'?candidate:base))
app.use('/Bradd_VFX',express.static(candidate))
const server=app.listen(0,'127.0.0.1')
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await p.addInitScript(()=>{
  if(window===top)return
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>raf(t=>{
   fn(t)
   if(fn.name!=='frame'||!window.send)return
   const gl=document.querySelector('canvas').getContext('webgl2')
   if(gl.drawingBufferWidth!==1920||gl.drawingBufferHeight!==1080)throw Error('size '+gl.drawingBufferWidth+'x'+gl.drawingBufferHeight)
   const a=new Uint8Array(1920*1080*4)
   gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,a)
   if(gl.getError())throw Error('readback')
   send(a);window.send=null
  })
 })
 await p.route('**/lab.js?*',async route=>{
  const res=await route.fetch()
  const source=await res.text()
  const body=source.replace(/(renderer\.(?:setPixelRatio\(|setDrawingBufferSize\(w,h,))capture\?.*\)/,(_,prefix)=>prefix+'1)')
  assert.notEqual(body,source)
  await route.fulfill({response:res,body})
 })
 await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'})
 assert.equal(p.frames().length,4)
 for(const f of p.frames().slice(1)){
  await f.waitForSelector('canvas.live',{timeout:75000})
  await f.addStyleTag({content:'#screen{width:1920px!important;height:1080px!important}'})
 }
 await p.waitForTimeout(300)
 const data=[]
 for(let i=0;i<=432;i++){
  const result=await p.evaluate(async i=>{
   const snaps=await Promise.all([...document.querySelectorAll('iframe')].map(f=>new Promise((resolve,reject)=>{
    const w=f.contentWindow,t=w.document.getElementById('time')
    const timeout=setTimeout(()=>reject(Error('no readback')),5000)
    w.send=a=>{clearTimeout(timeout);resolve(a)}
    if(i>360){
     const j=i-361,view=Math.floor(j/6),d=w.document
     d.querySelector('#reset').click()
     d.querySelectorAll('#passes button')[j%6].click()
     d.querySelectorAll('#variants button')[view%d.querySelectorAll('#variants button').length].click()
     const wipe=d.getElementById('wipe')
     wipe.value=[5,50,95][view%3];wipe.dispatchEvent(new w.Event('input'))
     const power=d.querySelector('#power input')
     if(power){power.value=view%2?power.max:power.min;power.dispatchEvent(new w.Event('input'))}
     if(view===0)d.getElementById('hydraulics').click()
     else if(view===1)d.getElementById('route').click()
     else{
      const c=d.querySelector('canvas')
      for(const [key,n] of [['ArrowRight',Math.round((view-2)*8.73)],[view%2?'ArrowDown':'ArrowUp',25],[view%4<2?'+':'-',10]])
       for(let k=0;k<n;k++)c.dispatchEvent(new w.KeyboardEvent('keydown',{key}))
     }
    }
    t.value=i<=360?100*(i%360)/20:((i*109)%1800);t.dispatchEvent(new w.Event('input'))
   })))
   function diff(a,b){
    let peak=0,count=0
    const x=new Uint32Array(a.buffer),y=new Uint32Array(b.buffer)
    for(let j=0;j<x.length;j++)if(x[j]!==y[j]){
     count++
     for(let k=4*j;k<4*j+4;k++)peak=Math.max(peak,Math.abs(a[k]-b[k]))
    }
    return {count,peak}
   }
   return {i,repeat:diff(snaps[0],snaps[1]),candidate:diff(snaps[0],snaps[2])}
  },i)
  data.push(result)
  if(i%60===0)console.log(result)
 }
 fs.writeFileSync(process.argv[4]||'surveyor-pixels.json',JSON.stringify(data))
 for(const k of ['repeat','candidate'])console.log(k,data.reduce((n,r)=>n+r[k].count,0),Math.max(...data.map(r=>r[k].peak)))
 // A single level of MSAA variance still needs comparison with the repeat.
 assert.deepEqual(errors,[])
 assert(data.every(r=>r.candidate.peak<=1),'Inspect changed pixels')
}finally{await b.close();server.close()}
