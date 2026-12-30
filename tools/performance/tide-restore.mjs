import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import express from 'express'
import {chromium} from 'playwright'

const [base,candidate]=process.argv.slice(2)
assert(base&&candidate,'node tide-restore.mjs <reference> <candidate>')
const app=express()
const names=['old','repeat','candidate']
app.get('/',(_,res)=>res.send('<!doctype html><style>iframe{width:1920px;height:1200px;transform-origin:0 0;transform:scale(.3);position:absolute;top:0;border:0}</style>'+names.map((name,i)=>'<iframe style="left:'+i*600+'px" src="/'+name+'/studies/lab/?study=water"></iframe>').join('')))
for(const name of names)app.use('/'+name,express.static(name==='candidate'?candidate:base))
app.use('/Bradd_VFX',express.static(base))
const server=app.listen(0,'127.0.0.1')
const rows=[],errors=[]
const requests=Object.fromEntries(names.map(name=>[name,[]]))
function checkTransport(){
 for(const name of names){
  const expected=name==='candidate'||process.argv.includes('--packed-reference')
   ?['reef-fields-a4e91d5150f5.gz','drift-fields-c0c3666e15df.gz']
   :['reef-delta.gz','drift-delta.gz']
  assert.deepEqual(requests[name].slice().sort(),expected.sort(),'Unexpected field transport for '+name)
 }
}
let browser

function inject(src,anchor,code){
 assert.equal(src.split(anchor).length,2,'Unexpected source at '+anchor)
 return src.replace(anchor,anchor+'\n'+code)
}
function instrument(src,lab){
 if(!lab)return inject(src,'const caustics=sunlight(mobile,waves,m.uniforms)',`
  const h=window.__restore12={flow:0,history:0,light:0,wet,caustics}
  for(const [object,key,counter] of [[flow,'update','flow'],[wet,'update','history'],[caustics,'draw','light']]){
   const original=object[key]
   object[key]=function(...args){
    original.apply(this,args)
    if(counter==='light')h.target=renderer.getRenderTarget()
    h[counter]++
   }
  }`)
 const ratio=src.match(/renderer\.(?:setPixelRatio\(|setDrawingBufferSize\(w,h,)capture\?[^\r\n]+/)?.[0]
 assert.ok(ratio)
 src=src.replace(ratio,src.includes('renderer.setDrawingBufferSize(w,h,')?'renderer.setDrawingBufferSize(w,h,1)':'renderer.setPixelRatio(1)')
 return inject(src,"get('reset').disabled=false",`
  const h=window.__restore12,gl=renderer.getContext()
  h.counts=()=>({flow:h.flow,history:h.history,light:h.light,sky:!!demo.sky})
  const raf=()=>new Promise(requestAnimationFrame)
  h.settle=async()=>{
   for(let i=0;i<30;i++){
    await raf()
    if(!pending&&!dirty)return
   }
   throw Error('Tide still dirty')
  }
  h.sample=pose=>{
   if(active||pending||document.hidden||gl.isContextLost())throw Error('Not paused and ready')
   if(pose){
    const {elapsed,level,mode,view}=pose
    time=elapsed%duration;laps=Math.floor(elapsed/duration)
    gain=level;variant=mode;pass=view
    yaw=pose.yaw;pitch=pose.pitch;zoom=pose.zoom
    dirty=true;frame(performance.now())
   }
   const err=gl.getError();if(gl.drawingBufferWidth!==1920||gl.drawingBufferHeight!==1080||err)throw Error('Resolution or GL error '+[gl.drawingBufferWidth,gl.drawingBufferHeight,err])
   const pixels=new Uint8Array(1920*1080*4)
   gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(gl.getError())throw Error('Screen read error')
   let light=null
   if(pass!==1&&pass!==2){
    if(!h.target||h.target.texture!==h.caustics.map)throw Error('Missing light target')
    light=new Uint8Array(h.target.width*h.target.height*4)
    renderer.readRenderTargetPixels(h.target,0,0,h.target.width,h.target.height,light)
    if(gl.getError())throw Error('Light read error')
   }
   return {pixels,light,counts:h.counts(),layers:h.wet.uniforms.historyMap.value.layerUpdates.size}
  }
  h.restore=async()=>{
   const ext=gl.getExtension('WEBGL_lose_context')
   if(!ext)throw Error('WEBGL_lose_context unavailable')
   const event=name=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Timeout '+name)),15000)
    canvas.addEventListener(name,()=>{clearTimeout(timer);resolve()},{once:true})
   })
   const lost=event('webglcontextlost'),ready=event('webglcontextrestored')
   ext.loseContext()
   await lost
   if(!gl.isContextLost())throw Error('Context did not disappear')
   await new Promise(resolve=>setTimeout(resolve,350))
   ext.restoreContext()
   await ready
   await h.settle()
   if(gl.isContextLost()||gl.getError())throw Error('Context did not recover')
  }`)
}

try{
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
 page.on('request',request=>{
  const match=new URL(request.url()).pathname.match(/^\/(old|repeat|candidate)\/studies\/lab\/((?:reef|drift)-[^/]+\.gz)$/)
  if(match)requests[match[1]].push(match[2])
 })
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await page.route(/\/studies\/lab\/(lab|water)\.js\?/,async route=>{
  const res=await route.fetch()
  await route.fulfill({response:res,body:instrument(await res.text(),route.request().url().includes('/lab.js?'))})
 })
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'})
 for(const f of page.frames().slice(1)){
  await f.waitForSelector('canvas.live',{timeout:75000})
  await f.addStyleTag({content:'#screen,#screen canvas{width:1920px!important;height:1080px!important;max-width:none!important;max-height:none!important}'})
 }
 assert.equal(page.frames().length,4)
 checkTransport()
 console.log('Field requests',requests)
 for(const f of page.frames().slice(1))await f.waitForFunction(()=>{
  const gl=document.querySelector('canvas').getContext('webgl2')
  return gl.drawingBufferWidth===1920&&gl.drawingBufferHeight===1080
 })
 const pose={elapsed:4.5,level:1,mode:0,view:0,yaw:.13,pitch:.46,zoom:1}
 async function step(label,changes,flow,light,action='draw'){
  Object.assign(pose,changes)
  const row=await page.evaluate(async({pose,action})=>{
   const h=Array.from(document.querySelectorAll('iframe'),f=>f.contentWindow.__restore12)
   await Promise.all(h.map(x=>x.settle()))
   const before=h.map(x=>x.counts())
   if(action==='restore')await Promise.all(h.map(x=>x.restore()))
   if(action==='horizon'){
    const until=performance.now()+30000
    while(h.some(x=>!x.counts().sky)){
     if(performance.now()>until)throw Error('Horizon did not load')
     await new Promise(done=>setTimeout(done,50))
    }
    await Promise.all(h.map(x=>x.settle()))
   }
   const data=h.map(x=>x.sample(pose))
   function diff(a,b){
    if(!a&&!b)return null
    if(!a||!b||a.length!==b.length)throw Error('Buffer mismatch')
    let count=0,peak=0
    const x=new Uint32Array(a.buffer),y=new Uint32Array(b.buffer)
    for(let i=0;i<x.length;i++)if(x[i]!==y[i]){
     count++
     for(let j=i*4;j<i*4+4;j++)peak=Math.max(peak,Math.abs(a[j]-b[j]))
    }
    return {count,peak}
   }
   const compare=i=>({screen:diff(data[0].pixels,data[i].pixels),light:diff(data[0].light,data[i].light)})
   return {repeat:compare(1),candidate:compare(2),counts:data.map(({counts,layers},i)=>({
    flow:counts.flow-before[i].flow,history:counts.history-before[i].history,
    light:counts.light-before[i].light,sky:counts.sky,layers
   }))}
  },{pose,action})
  rows.push({label,pose:{...pose},...row})
  writeFileSync('tide-restore.json',JSON.stringify(rows,null,2))
  const c=row.counts[2]
  console.log(label,c,row.repeat,row.candidate)
  assert.equal(c.flow,flow,label+' flow')
  assert.equal(c.history,flow,label+' history')
  assert.equal(c.light,light,label+' light')
  assert.ok(row.counts.every(r=>r.sky===c.sky),label+' unequal skies')
  assert.ok(row.candidate.screen.peak<=1,label+' inspect screen')
  assert.equal(row.candidate.light?.count??0,0,label+' inspect light')
  assert.deepEqual(errors,[])
  return c
 }
 await step('initial',{},1,1)
 await step('same pose',{},0,0)
 await step('gain only',{level:1.7},1,1)
 await step('mode only',{mode:2},1,1)
 await step('clay',{view:1},0,0)
 const pending=await step('mesh seek',{view:2,elapsed:4.75},1,0)
 assert.ok(pending.layers>0&&pending.layers<31,'Expected partial history updates')
 await step('restore in mesh',{},1,0,'restore')
 await step('beauty after mesh',{view:0},0,1)
 await step('restore in beauty',{},1,1,'restore')
 await step('same after restore',{},0,0)
 await step('split',{view:4},0,0)
 await step('effects',{view:3},0,0)
 await step('impact',{view:0,mode:3},1,1)
 await step('wrap',{elapsed:22.75},1,1)
 await step('later lap',{elapsed:40.75},1,1)
 await step('reverse seek',{elapsed:4.75},1,1)
 await step('open horizon',{pitch:.035},0,0)
 await step('loaded horizon',{},0,0,'horizon')
 await step('orbit on horizon',{yaw:2.3,zoom:.64},0,0)
 await step('leave horizon',{pitch:1.34,zoom:1.7},0,0)
 checkTransport()
}finally{
 await browser?.close()
 server.close()
}
