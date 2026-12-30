import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import express from 'express'
import {chromium} from 'playwright'

const [base,candidate,profile='quick']=process.argv.slice(2)
assert(base&&candidate&&['quick','long'].includes(profile),'node tide-orbit.mjs <reference> <candidate> [quick|long] [--uncached-reference] [--pixels-only]')
const long=profile==='long', frames=long?100:20, pairs=process.argv.includes('--pixels-only')?0:(long?5:2)
const app=express()
const pages=['old','repeat','candidate']
app.get('/',(_,res)=>res.send('<!doctype html><style>iframe{width:1920px;height:1200px;transform-origin:0 0;transform:scale(.3);position:absolute;top:0;border:0}</style>'+pages.map((name,i)=>'<iframe style="left:'+i*600+'px" src="/'+name+'/studies/lab/?study=water"></iframe>').join('')))
for(const name of pages)app.use('/'+name,express.static(name==='candidate'?candidate:base))
app.use('/Bradd_VFX',express.static(base))
const server=app.listen(0,'127.0.0.1')
const requests=Object.fromEntries(pages.map(name=>[name,[]]))
const report={profile,frames,pairs,requests,blocks:[],pixels:[]}
function checkTransport(){
 for(const name of pages){
  const expected=name==='candidate'||process.argv.includes('--packed-reference')
   ?['reef-fields-a4e91d5150f5.gz','drift-fields-c0c3666e15df.gz']
   :['reef-delta.gz','drift-delta.gz']
  assert.deepEqual(requests[name].slice().sort(),expected.sort(),'Unexpected field transport for '+name)
 }
}
const save=()=>writeFileSync('tide-orbit-'+profile+(pairs?'':'-pixels')+'.json',JSON.stringify(report,null,2))
const errors=[]
let browser

function replace(src,anchor,value){
 assert.equal(src.split(anchor).length,2,'Unexpected source for '+anchor)
 return src.replace(anchor,value)
}
function instrument(src,isLab){
 if(!isLab){
  const anchor='const caustics=sunlight(mobile,waves,m.uniforms)'
  return replace(src,anchor,anchor+`
   const metrics=window.__orbit12={flow:0,light:0,history:0}
   for(const [target,name,key] of [[flow,'update','flow'],[caustics,'draw','light'],[wet,'update','history']]){
    const original=target[name]
    target[name]=function(...args){
     metrics[key]++
     const v=original.apply(this,args);if(key==='light')metrics.target=renderer.getRenderTarget();return v
    }
   }`)
 }
 const resize=src.match(/renderer\.(?:setPixelRatio\(|setDrawingBufferSize\(w,h,)capture\?[^\r\n]+/)?.[0]
 assert.ok(resize)
 src=replace(src,resize,src.includes('renderer.setDrawingBufferSize(w,h,')?'renderer.setDrawingBufferSize(w,h,1)':'renderer.setPixelRatio(1)')
 const anchor="get('reset').disabled=false"
 return replace(src,anchor,anchor+`
  const h=window.__orbit12
  const gl=renderer.getContext()
  const originalUpdate=demo.update
  demo.update=function(...args){
   const start=performance.now()
   originalUpdate.apply(this,args)
   h.updateMs=performance.now()-start
  }
  h.draw=({elapsed,mode,level,yaw:azimuth,pitch:elevation,zoom:distance,view=0,wipe=50},read=false)=>{
   if(active||pending||document.hidden||id!=='water')throw Error('Expected paused Tide')
   if(gl.isContextLost()||gl.drawingBufferWidth!==1920||gl.drawingBufferHeight!==1080||
    canvas.clientWidth!==1920||canvas.clientHeight!==1080)throw Error('Unexpected screen size')
   time=elapsed%duration; laps=Math.floor(elapsed/duration)
   gain=level;variant=mode;pass=view
   yaw=azimuth;pitch=elevation;zoom=distance
   get('wipe').value=wipe
   const {flow,light,history}=h
   h.updateMs=undefined
   dirty=true
   const start=performance.now()
   frame(start)
   const cpuMs=performance.now()-start
   if(h.updateMs===undefined)throw Error('Missing update')
   if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
   const result={cpuMs,updateMs:h.updateMs,flow:h.flow-flow,light:h.light-light,
    history:h.history-history,sky:!!demo.sky}
   if(read){
    if(view!==1&&view!==2){
     result.map=new Uint8Array(h.target.width*h.target.height*4)
     renderer.readRenderTargetPixels(h.target,0,0,h.target.width,h.target.height,result.map)
     if(gl.getError()!==0)throw Error('Light read')
    }
    result.pixels=new Uint8Array(1920*1080*4)
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,result.pixels)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed')
   }
   return result
  }`)
}

const samples=(mode,level,sequence,count)=>Array.from({length:count},(_,i)=>({
 mode,level,elapsed:sequence==='paused'?4.6:17.875+i/24,
 yaw:.13+2*Math.PI*i/count,pitch:.48+.86*(i%10)/9,zoom:.64+1.06*(i%7)/6
}))
const stats=rows=>{
 const out={}
 for(const key of ['cpuMs','updateMs']){
  const ordered=rows.map(r=>r[key]).sort((a,b)=>a-b)
  out[key]={p50:ordered[Math.floor(ordered.length/2)],p95:ordered[Math.ceil(ordered.length*.95)-1]}
 }
 for(const key of ['flow','history','light'])out[key]=rows.reduce((n,r)=>n+r[key],0)
 return out
}

try{
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 const p=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
 p.on('request',request=>{
  const match=new URL(request.url()).pathname.match(/^\/(old|repeat|candidate)\/studies\/lab\/((?:reef|drift)-[^/]+\.gz)$/)
  if(match)requests[match[1]].push(match[2])
 })
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await p.route(/\/studies\/lab\/(lab|water)\.js\?/,async route=>{
  const res=await route.fetch()
  await route.fulfill({response:res,body:instrument(await res.text(),route.request().url().includes('/lab.js?'))})
 })
 await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'})
 assert.equal(p.frames().length,4)
 for(const f of p.frames().slice(1)){
  await f.waitForSelector('canvas.live',{timeout:75000})
  await f.addStyleTag({content:'#screen,#screen canvas{width:1920px!important;height:1080px!important;max-width:none!important;max-height:none!important}'})
 }
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 checkTransport()
 const cases=[]
 for(const mode of [0,1,2,3])for(const level of long?[.3,1,1.7]:[.3,1.7]){
  for(const sequence of ['paused','advancing'])cases.push({mode,level,sequence})
 }
 for(let pair=0;pair<pairs;pair++)for(const spec of cases){
  const poses=samples(spec.mode,spec.level,spec.sequence,frames)
  const blocks={}
  for(const side of pair%2?['candidate','old']:['old','candidate']){
   const rows=await p.evaluate(async({side,poses})=>{
    const h=document.querySelector('iframe[src^="/'+side+'/"]').contentWindow.__orbit12
    const rows=[]
    for(let i=-6;i<poses.length;i++){
     await new Promise(requestAnimationFrame)
     const sample=h.draw(i<0&&poses[0].elapsed!==poses[1].elapsed?{...poses[0],elapsed:poses[0].elapsed+i/24}:poses[Math.max(i,0)])
     if(i>=0)rows.push(sample)
    }
    return rows
   },{side,poses})
   assert.ok(rows.every(r=>!r.sky),'Unexpected horizon transition')
   blocks[side]={stats:stats(rows),rows}
   // Both current builds reuse the paused simulation. Older checkouts
   // predating that optimization require --uncached-reference.
   const cached=side==='candidate'||!process.argv.includes('--uncached-reference')
   const expected=cached&&spec.sequence==='paused'?0:frames
   for(const key of ['flow','history','light'])assert.equal(blocks[side].stats[key],expected,side+' '+key)
  }
  report.blocks.push({pair,spec,...blocks})
  save()
  assert.deepEqual(errors,[])
  console.log(pair,spec,blocks.old.stats,blocks.candidate.stats)
 }
 const poses=[]
 for(const {mode,level,sequence} of cases){
  poses.push(...samples(mode,level,sequence,long?24:8))
  if(sequence==='paused'){
   const common={mode,level,elapsed:12.63,yaw:.13,pitch:.46,zoom:1}
   for(const view of [1,2,3,4,4,0])poses.push({...common,view,wipe:poses.length%2?5:95})
   for(const elapsed of [0,17.99,18,36,0,2.4,2.4+Number.EPSILON*2])poses.push({...common,elapsed})
  }
 }
 for(const [i,pose] of poses.entries()){
  const row=await p.evaluate(async pose=>{
   await new Promise(requestAnimationFrame)
   const results=Array.from(document.querySelectorAll('iframe'),f=>f.contentWindow.__orbit12.draw(pose,true))
   if(results.some(r=>r.sky!==results[0].sky))throw Error('Unequal horizon')
   const [a,b,c]=results.map(result=>result.pixels)
   function diff(x,y){
    const u=new Uint32Array(x.buffer),v=new Uint32Array(y.buffer)
    let count=0,peak=0
    const examples=[]
    for(let j=0;j<u.length;j++)if(u[j]!==v[j]){
     count++
     if(examples.length<24)examples.push([j%1920,Math.floor(j/1920),u[j],v[j]])
     for(let k=j*4;k<j*4+4;k++)peak=Math.max(peak,Math.abs(x[k]-y[k]))
    }
    return {count,peak,examples}
   }
   if(results[0].map)for(const {map} of results.slice(1))if(!map||diff(results[0].map,map).count)throw Error('Light map differs at '+JSON.stringify(pose))
   return {map:!!results[0].map,repeat:diff(a,b),candidate:diff(a,c),flow:results[2].flow,light:results[2].light}
  },pose)
  report.pixels.push({i,pose,...row})
  if(i%16===0||row.candidate.count)save()
  assert.ok(row.candidate.peak<=1,'Inspect pixel changes at '+i)
 }
 save()
 assert.deepEqual(errors,[])
 checkTransport()
 for(const side of ['repeat','candidate'])console.log(side,report.pixels.reduce((sum,row)=>sum+row[side].count,0),'pixels')
}finally{
 await browser?.close()
 server.close()
}
