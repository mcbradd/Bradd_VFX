import {chromium} from 'playwright'
import {routes,profiles,root} from './matrix.mjs'
import fs from 'node:fs'
const [dir,...filter]=process.argv.slice(2)
const windowMs=Number(process.env.SAMPLE_MS||20000)
fs.mkdirSync(dir,{recursive:true})
const run={base:process.env.BASE||root,network:process.env.SHAPE?'shaped':'host',windowMs,revision:process.env.REVISION||'unspecified',profiles,routes}
if(!Number.isInteger(windowMs)||windowMs<1000)throw Error('SAMPLE_MS must be an integer >=1000')
const meta=dir+'/run.txt', settings=JSON.stringify(run)
if(fs.existsSync(meta)?fs.readFileSync(meta,'utf8')!==settings:fs.readdirSync(dir).some(p=>p.endsWith('.json')))throw Error('Use a fresh output directory for this configuration')
fs.writeFileSync(meta,settings)
const matches=new Set()
function measure(kind){
 const evidence=window.audit={frames:[],sizes:[],video:[],preview:[],stalls:[],kind}
 const key={lab:'#screen canvas',film:'[data-film] canvas',gallery:'#film',plate:'#scene'}[kind]
 let submitted,gl,canvas,video,offscreen=false
 const track=(prototype,fn)=>{
   const method=prototype[fn]
   if(!method)return
   prototype[fn]=function(...args){
     const result=method.apply(this,args)
     if(this.canvas===canvas){
       if(fn==='bindFramebuffer'){
         if(args[0]!==this.READ_FRAMEBUFFER)offscreen=!!args[1]
       }else if(!offscreen)submitted=true
     }
     return result
   }
 }
 if(kind==='plate')for(const fn of ['drawImage','putImageData'])track(CanvasRenderingContext2D.prototype,fn)
 else for(const fn of ['bindFramebuffer','drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced','blitFramebuffer'])track(WebGL2RenderingContext.prototype,fn)
 const ctx=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(...args){
   const obj=ctx.apply(this,args)
   if(this.matches(key)&&obj){canvas=this;if(args[0]==='webgl2')gl=obj}
   return obj
 }
 const watch=new WeakSet()
 function hook(v){
   if(watch.has(v)||!v.requestVideoFrameCallback)return
   watch.add(v)
   function frame(now,meta){
     const camera=v.id==='cameraFilm'&&document.querySelector('.ready.video-take')
     const a=camera?evidence.video:evidence.preview
     a.push([meta.expectedDisplayTime,meta.mediaTime,meta.presentedFrames])
     if(camera&&v.checkVisibility({opacityProperty:true,visibilityProperty:true})){
       video=v
       evidence.first??=meta.expectedDisplayTime
       evidence.opaque??=meta.expectedDisplayTime
       evidence.frames.push(meta.expectedDisplayTime)
     }
     v.requestVideoFrameCallback(frame)
   }
   v.requestVideoFrameCallback(frame)
 }
 document.addEventListener('loadstart',e=>{if(e.target instanceof HTMLVideoElement)hook(e.target)},true)
 document.addEventListener('playing',e=>{if(e.target instanceof HTMLVideoElement)hook(e.target)},true)
 document.addEventListener('webglcontextlost',()=>{evidence.lost=true},true)
 if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(list=>{
   for(const t of list.getEntries())evidence.stalls.push([t.startTime,t.duration])
 }).observe({type:'longtask',buffered:true})
 const usable=()=>kind==='lab'?canvas.classList.contains('live'):kind==='film'?document.querySelector('[data-film] .loading')?.hidden:kind==='plate'?!document.querySelector('#play')?.disabled:document.querySelector('#studio.ready:not(.video-take)')
 let size='',rate=''
 function sample(t){
   if(submitted&&canvas?.isConnected&&!canvas.hidden&&usable()){
     evidence.submission??=performance.now()
     if(!evidence.opaque){
       const visible=canvas.checkVisibility({opacityProperty:true,visibilityProperty:true})
       // Film openings are authored black. Require motion beyond frame zero.
       const started=kind!=='film'||(window.atelierPlayer?.state.presentationFrame??0)>0
       // An opaque canvas underneath a fully opaque lab preview is still hidden.
       const cover=kind==='lab'&&canvas.style.zIndex==='-1'&&document.querySelector('#preview:not([hidden])')
       const opacity=Number(getComputedStyle(canvas).opacity)*(cover?1-Number(getComputedStyle(cover).opacity):1)
       if(visible&&started&&opacity>0){
         evidence.first??=performance.now()
         if(opacity>=.999)evidence.opaque=performance.now()
       }
     }
     if(evidence.first)evidence.frames.push(t)
     if(kind==='plate'){
       const label=document.querySelector('#rate').textContent
       if(label!==rate){(evidence.rates??=[]).push([t,label]);rate=label}
     }
     const s=canvas.width+'x'+canvas.height
     if(size!==s){evidence.sizes.push([t,s]);size=s}
   }
   submitted=false
   requestAnimationFrame(sample)
 }
 requestAnimationFrame(sample)
 window.collect=()=>{
   const nav=performance.getEntriesByType('navigation')[0]
   const ext=gl?.getExtension('WEBGL_debug_renderer_info')
   return {...evidence,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
     videoQuality:video?.getVideoPlaybackQuality().droppedVideoFrames,now:performance.now(),url:location.href,title:document.title,
     active:document.querySelector('#studio')?.className||document.querySelector('#status,[data-status]')?.textContent,
     ttfb:nav.responseStart,dcl:nav.domContentLoadedEventEnd,load:nav.loadEventEnd,
     resources:performance.getEntriesByType('resource').map(r=>[r.name,r.startTime,r.responseEnd,r.transferSize])}
 }
}
function summarize(r){
 if(!r.first)return {error:'No usable frame'}
 const start=r.first+250, end=start+windowMs
 const frames=r.frames.filter(f=>f>=start&&f<end)
 const gaps=frames.slice(1).map((v,i)=>v-frames[i]).sort((a,b)=>a-b)
 const quant=q=>gaps[Math.ceil(gaps.length*q)-1]
 const windows=Array.from({length:Math.floor(windowMs/1000)},(_,i)=>frames.filter(f=>f>=start+1000*i&&f<start+1000*(i+1)).length)
 const initial=frames.filter(f=>f<start+Math.min(windowMs,6000))
 const fps6=initial.length*1000/Math.min(6000,windowMs)
 const maxGap=Math.max(quant(1)||0,(frames[0]??end)-start,end-(frames.at(-1)??start))
 return {windowMs,fps6,firstMotion:r.frames[1],fps:frames.length*1000/windowMs,windows,p50:quant(.5),p95:quant(.95),maxGap,
   stalls100:gaps.filter(g=>g>100).length,mode:r.video.length?'native':r.kind==='plate'?'plate':'webgl2'}
}
for(const [name,path] of Object.entries(routes))for(const [device,p] of Object.entries(profiles)){
 const id=name+'-'+device,file=dir+'/'+id
 if(filter.length&&!filter.includes(id)&&!filter.includes(name)&&!filter.includes(device))continue
 for(const pick of filter)if([id,name,device].includes(pick))matches.add(pick)
 if(fs.existsSync(file+'.json')){
   const r=JSON.parse(fs.readFileSync(file+'.json'))
   if(r.id!==id||r.url!==run.base+path||r.windowMs!==windowMs||r.errors.length||r.bad.length||r.lost||!r.fps)process.exitCode=1
   continue
 }
 if(fs.existsSync(dir+'/stop'))process.exit(2)
 const {width,height,deviceScaleFactor,mobile}=p.screenEmulation
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--mute-audio','--no-first-run']})
 const errors=[],bad=[]
 try{
 const page=await b.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor,userAgent:p.emulatedUserAgent,reducedMotion:'no-preference'})
 const session=await page.context().newCDPSession(page)
 await session.send('Emulation.setCPUThrottlingRate',{rate:p.throttling.cpuSlowdownMultiplier})
 if(process.env.SHAPE){
  await session.send('Network.enable')
  await session.send('Network.emulateNetworkConditions',{offline:false,latency:p.throttling.rttMs,downloadThroughput:p.throttling.throughputKbps*125,uploadThroughput:p.throttling.throughputKbps*62.5})
 }
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/WebGL|Shader Error|INVALID_/.test(m.text()))errors.push(m.text().slice(0,300))})
 page.on('response',r=>{if(r.status()>=400)bad.push([r.status(),r.url()])})
 const kind=path.includes('lab/')?'lab':name==='pilot'?'plate':path.endsWith('/')?'film':'gallery'
 await page.addInitScript(measure,kind)
 await page.goto((process.env.BASE||root)+path,{waitUntil:'commit',timeout:30000})
 await page.waitForFunction(ms=>window.audit?.first&&performance.now()>window.audit.first+ms+300,windowMs,{polling:100,timeout:(process.env.SHAPE?180000:60000)+windowMs}).catch(e=>errors.push(e.message))
 const row={id,name,device,revision:run.revision,at:new Date().toISOString(),chrome:b.version(),errors,bad,network:process.env.SHAPE?'shaped':'host',...await page.evaluate(()=>window.collect())}
 Object.assign(row,summarize(row))
 await page.screenshot({path:file+'.jpg',quality:86,timeout:7000,scale:'css'}).catch(e=>errors.push(e.message))
 if(!row.fps||row.url!==run.base+path||row.lost||errors.length||bad.length)process.exitCode=1
 fs.writeFileSync(file+'.json',JSON.stringify(row))
 console.log(new Date().toISOString(),id,row.mode,Math.round(row.first),row.fps?.toFixed(2),Math.round(row.p95),row.renderer?.slice(0,54),errors,bad)
 }catch(e){console.error(id,e);process.exitCode=1}finally{await b.close()}
}

if(filter.some(pick=>!matches.has(pick)))throw Error('Unknown filter')
