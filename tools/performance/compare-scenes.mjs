// Playwright, pngjs, Chrome. Supply two served Pages roots, output dir and optional scene IDs.
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {strict as assert} from 'node:assert'
import fs from 'node:fs'
import {routes} from './matrix.mjs'
const [base,next,dir,...selection]=process.argv.slice(2)
assert(base&&next&&dir)
fs.mkdirSync(dir,{recursive:true})
const gallery=['ashfall','undertow','flux','redline','monolith','eclipse','bloom','orrery']
const cases=Object.keys(routes).filter(n=>!n.endsWith('Free')&&n!=='orreryFilm'&&(!selection.length||selection.includes(n)))
assert(cases.length&&selection.every(id=>cases.includes(id)),'Use scene ids, without alternate camera suffixes')
const poses=[[0,0,0],[1,1,1],[2,2,2],[3,3,3],[4,4,0],[5,0,0],[6,0,0]]
const width=Number(process.env.PARITY_WIDTH||1280),height=Math.round(width*9/16)
async function setup(p,root,name){
 const path=routes[name]
 await p.addInitScript(()=>{
  // Preserve completed buffers for synchronous readback on both sides.
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,opts){
    return get.call(this,type,type==='webgl2'?{...opts,preserveDrawingBuffer:true}:opts)
  }
 })
 if(gallery.includes(name)){
  const res=await p.request.get(root+'studies/')
  const html=await res.text()
  const version=html.match(/stage\.js\?v=\d+/)[0]
  const map=html.match(/<script type="importmap">.+?<\/script>/)?.[0]||''
  await p.route(root+'studies/fixture.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'+map+'<canvas></canvas>'}))
  await p.goto(root+'studies/fixture.html')
  await p.evaluate(async({version,id,width,height})=>{
    const canvas=document.querySelector('canvas')
    canvas.width=width
    canvas.height=height
    const {createStage}=await import('./'+version)
    const stage=createStage(canvas)
    if(!await stage.select(id,{deferUpgrade:false}))throw Error('Scene not selected')
    window.pose=([i,pass])=>{
      const t=[0,2.5,6.75,9.25,12.5,14.958333333333334,7][i]
      const yaw=[0,.25,-.85,1.2,-1.7,0,.35][i],pitch=[0,.09,-.18,.31,-.21,0,-.13][i]
      const shot=[0,1,3,7].includes(id)&&i!==6?t:-1
      stage.draw(t,.14,.22,pass,.65,{upgrade:true,quality:{width,height},yaw,pitch,shot,amount:.65,steering:.5,split:.5})
      return canvas.toDataURL()
    }
  },{version,id:gallery.indexOf(name),width,height})
 }else{
  await p.goto(root+path,{waitUntil:'domcontentloaded'})
  if(name==='pilot'){
   await p.waitForSelector('#seek[max="31"]:enabled')
   await p.evaluate(()=>{
     window.pose=([i,mode])=>{
       document.querySelectorAll('[data-mode]')[mode].click()
       const el=document.getElementById('seek')
       el.value=[0,1,7,8,11,31,16][i]
       el.dispatchEvent(new Event('input'))
       return document.getElementById('scene').toDataURL()
     }
   })
  }else if(path.includes('lab/')){
   await p.waitForSelector('canvas.live',{timeout:45000})
   await p.evaluate(()=>{
    window.pose=async([i,pass,variant])=>{
      document.querySelector('#variants').children[variant].click()
      document.querySelector('#passes').children[pass].click()
      const seek=document.getElementById('time')
      seek.value=[0,330,572,948,1350,1495,721][i]
      seek.dispatchEvent(new Event('input'))
      await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
      return document.querySelector('canvas.live').toDataURL()
    }
   })
  }else{
   await p.waitForFunction(()=>window.atelierPlayer?.state.ready,null,{timeout:60000})
   await p.evaluate(()=>{
    window.pose=([i,pass])=>{
      const max=Number(document.querySelector('[data-control=frame]').max)
      window.atelierPlayer.setPass(['final','clay','mesh','effects','split'][pass])
      return window.atelierPlayer.capture([8,Math.round(.21*max),Math.round(.4*max),Math.round(.65*max),Math.round(.8*max),max-14,Math.round(.5*max)][i])
    }
   })
  }
 }
}
async function take(site,name,side){
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
 const errors=[]
 try{
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text().slice(0,400))})
  await setup(p,site,name)
  for(const pose of poses){
    const data=await p.evaluate(v=>window.pose(v),pose)
    const buf=Buffer.from(data.split(',')[1],'base64')
    const frame=PNG.sync.read(buf)
    assert(frame.width>200&&frame.height>100,'Missing frame')
    let lo=255,hi=0
    for(let j=0;j<frame.data.length;j+=16){lo=Math.min(lo,frame.data[j]);hi=Math.max(hi,frame.data[j])}
    assert(hi-lo>2,'Flat capture '+name+' '+pose)
    fs.writeFileSync(dir+'/'+name+'-'+pose[0]+'-'+side+'.png',buf)
  }
  assert.deepEqual(errors,[])
 }catch(e){throw Error(e.message+' '+JSON.stringify(errors))}finally{await browser.close()}
}
function compare(name,a,b){
 return poses.map(([i])=>{
  const read=s=>PNG.sync.read(fs.readFileSync(dir+'/'+name+'-'+i+'-'+s+'.png'))
  const x=read(a),y=read(b)
  assert.equal(x.width,y.width);assert.equal(x.height,y.height)
  let max=0,total=0,changed=0,over=0
  for(let j=0;j<x.data.length;j+=4){
    const d=Math.max(Math.abs(x.data[j]-y.data[j]),Math.abs(x.data[j+1]-y.data[j+1]),Math.abs(x.data[j+2]-y.data[j+2]))
    if(d)changed++
    if(d>3)over++
    if(d>max)max=d
    total+=d
  }
  return {i,max,mean:total/(x.width*x.height),changed,over}
 })
}
for(const name of cases){
 try{
  await take(base,name,'before')
  await take(next,name,'after')
  const delta=compare(name,'before','after')
  let repeat
  if(delta.some(r=>r.max)){
    await take(base,name,'repeat')
    repeat=compare(name,'before','repeat')
  }
  const result={name,width,height,delta,repeat}
  fs.writeFileSync(dir+'/'+name+'.json',JSON.stringify(result))
  console.log(name,'changed pixels',delta.map(r=>r.changed).join(','),'repeat',repeat?.map(r=>r.changed).join(',')||'exact')
  if(delta.some(r=>r.max))process.exitCode=1
 }catch(e){console.error(name,e);process.exitCode=1}
}
