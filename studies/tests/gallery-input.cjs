const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {readFileSync}=require('node:fs'),path=require('node:path')
const base=process.env.SITE||'http://127.0.0.1:8241/'
;(async()=>{const b=await chromium.launch({channel:'chrome'})
try{
const scenes=['flux','redline','ashfall','undertow','monolith','eclipse','bloom','orrery']
for(const name of scenes){
const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/stage.js*',async r=>{
const response=await r.fetch()
const body=(await response.text()).replace('if(shot<0)return','if(shot<0)return;window.draws.push({time:t,energy,yaw:controls.yaw,pitch:controls.pitch,pass,width:canvas.width})')
await r.fulfill({response,body})
})
await p.addInitScript(()=>{window.draws=[]})
await p.goto(base+'#'+name)
await p.waitForSelector('#studio.ready')
// Cold entry should fetch each selected module once, with no unrelated scenes.
const {hints,loaded}=await p.evaluate(()=>({
 hints:[...document.querySelectorAll('link[rel=modulepreload]')].map(link=>link.href),
 loaded:performance.getEntriesByType('resource').map(r=>r.name)
   .filter(url=>![...document.querySelectorAll('script[src]:not([type=module])')].some(s=>s.src===url))
  .filter(url=>(url.includes('.js?')||/\/realtime\/vendor\/(?:compact\/)?three\.(?:module|core)\.js$/.test(url))&&!url.includes('/stage.js?')&&!url.includes('/warm.js?'))
}))
// The breakdown launcher is a separate module. Validate its exact URL
// and request count before comparing the selected scene with its hints.
const launcher=new URL('breakdown/launch.js',base)
const script=await p.locator('script[type=module][src*="breakdown/launch.js"]').evaluate(s=>s.src)
assert.equal(script.split('?')[0],launcher.href)
assert.deepEqual(loaded.filter(url=>url.split('?')[0]===launcher.href),[script])
loaded.splice(loaded.indexOf(script),1)
if(name==='ashfall'){
 // The laboratory worker has its own module cache. It shares the
 // fabrication module with the main thread and imports its indexer.
 // Follow the version in the actual worker imports. The worker and
 // the indexer have independent cache keys.
 for(const [module,source] of [['mesh-worker','mesh-jobs'],['ground','mesh-worker'],['turbulence','mesh-worker'],['corners','mesh-worker'],['habitat','mesh-worker']]){
   const code=readFileSync(path.join(__dirname,'../ashfall',source+'.js'),'utf8')
   const target=code.split("'").find(name=>name.startsWith('./'+module+'.js?v='))
   assert.ok(target,'Missing worker import '+module)
   const url=new URL(target,new URL('ashfall/',base)).href
   const i=loaded.indexOf(url)
   assert.ok(i>=0,'Missing mesh worker module '+module)
   if(module==='ground'||module==='turbulence'||module==='habitat')
     assert(hints.includes(url),'Worker and gallery must use the same '+module+' source')
   loaded.splice(i,1)
 }
 // Normal startup must use the packed suit and animation directly.
 // Catch duplicate fetches, fallback GLBs, and any stray media.
 const assets=await p.evaluate(()=>performance.getEntriesByType('resource')
   .map(r=>new URL(r.name).pathname)
   .filter(file=>file.includes('/ashfall/')&&!file.endsWith('.js'))
   .map(file=>file.split('/').pop()).sort())
 assert.deepEqual(assets,['ash.wind','bezel-pbr.webp','bezel.bin','bezel.webp','erosion.vol','hatch.bin','module-pbr.webp','module.bin','module.webp','operator.geo','operator.maps','pose.json','surface-detail.webp','take.atk','weather.wind'])
}
assert.deepEqual(loaded.sort(),hints.sort())
assert.equal(new Set(loaded).size,loaded.length)
assert.deepEqual(scenes.filter(scene=>loaded.some(url=>url.includes('/'+scene+'.js?'))),[name])
const stats=await p.evaluate(async()=>{
 const settle=async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)}
 await settle()
 const results={}
 const record=async name=>{await settle();results[name]=[draws.length,draws.at(-1)];draws.length=0}
 await record('start')
 document.querySelector('#explore').click()
 await record('explore')
 const range=document.querySelector('#intensity')
 for(let n=30;n<=80;n+=5){range.value=n;range.dispatchEvent(new Event('input'))}
 await record('slider')
 // Supply the release coordinate without an intervening pointermove.
 const studio=document.querySelector('#studio')
 studio.setPointerCapture=()=>{}
 for(const [type,x] of [['pointerdown',200],['pointermove',210],['pointermove',220],['pointerup',300]])studio.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,clientX:x,clientY:250,bubbles:true}))
 await record('orbit')
 document.querySelector('#back').click()
 await record('back')
 if(!document.querySelector('#sequence').hidden){
 document.querySelector('#sequence').click()
 document.querySelector('#roll').click()
 await record('pause')
 const seek=document.querySelector('#seek')
 for(let n=1;n<=12;n++){seek.value=n;seek.dispatchEvent(new Event('input'))}
 await record('seek')
 document.querySelector('#exit').click()
 await record('exit')
 }
 await record('idle')
 return results
})
console.log(name,JSON.stringify(Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v[0]]))),stats.orbit[1]?.yaw,stats.slider[1]?.energy,stats.seek?.[1]?.time,errors)
{
assert.deepEqual(errors,[])
assert.equal(stats.slider[1].energy,.8)
assert(Math.abs(stats.orbit[1].yaw-2*Math.PI*100/1366)<.001)
if(stats.seek)assert.equal(stats.seek[1].time,.5)
for(const [k,v] of Object.entries(stats))assert.equal(v[0],k==='idle'?0:1,k)
}
await p.close()
}
}finally{await b.close()}})()
