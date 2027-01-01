// node tools/performance/ashfall-recovery.mjs <Pages root>
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const [root]=process.argv.slice(2)
assert(root)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--mute-audio']})
try{
 for(const mode of ['lose','switch','worker']){
   const page=await browser.newPage({viewport:{width:980,height:660},reducedMotion:'reduce'})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(/INVALID_|Shader Error/.test(m.text()))errors.push(m.text().slice(0,150))})
   page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
   await page.addInitScript(mode=>{
     const trace=window.trace={warm:0,layouts:[],lost:0,restored:0,uploads:0,denied:0}
     const warmed=new WeakSet()
     const Native=Worker
     window.Worker=class extends Native{
       constructor(url,opts){
         if(mode==='worker'&&String(url).includes('/mesh-worker.js')){
           trace.denied++
           throw Error('Test without worker')
         }
         super(url,opts)
       }
     }
     const proto=WebGL2RenderingContext.prototype
     const draw=proto.drawArrays,upload=proto.texImage3D
     proto.texImage3D=function(...args){
       if(this.canvas.id==='film'&&args[2]===this.RGBA8&&args.at(-1)?.length===1048576)trace.uploads++
       return upload.apply(this,args)
     }
     proto.drawArrays=function(...args){
       draw.apply(this,args)
       if(this.canvas.id!=='film'||args[0]!==this.TRIANGLES||args[2]!==3||
          this.getParameter(this.VIEWPORT).join(',')!=='1,1,1,1')return
       trace.warm++
       if(!this.getParameter(this.DRAW_FRAMEBUFFER_BINDING))throw Error('Visible warmup')
       const program=this.getParameter(this.CURRENT_PROGRAM)
       if(!program||warmed.has(program))throw Error('Invalid or repeated warmup')
       warmed.add(program)
       const pane=this.getAttachedShaders(program).map(s=>this.getShaderSource(s))
         .join('\n').match(/const bool panePass=(true|false);/)
       const volume=this.getParameter(this.DRAW_BUFFER1)===this.COLOR_ATTACHMENT1
       trace.layouts.push(volume?'air':pane?pane[1]==='true'?'pane':'casing':'fittings')
       if(trace.warm!==1)return
       if(mode==='switch')location.hash='flux'
       if(mode==='lose'){
         const ext=this.getExtension('WEBGL_lose_context')
         this.canvas.addEventListener('webglcontextlost',()=>{
           trace.lost++
           setTimeout(()=>ext.restoreContext(),150)
         },{once:true})
         this.canvas.addEventListener('webglcontextrestored',()=>trace.restored++,{once:true})
         queueMicrotask(()=>ext.loseContext())
       }
     }
   },mode)
   await page.goto(new URL('studies/#ashfall',root).href,{waitUntil:'commit'})
   const ready=async shot=>page.waitForSelector('#studio.ready[data-scene='+shot+']:not(.inactive)',{timeout:50000})
   if(mode==='lose')await page.waitForFunction(()=>window.trace.restored===1,null,{timeout:45000})
   if(mode==='switch'){
     await ready('flux')
     await page.evaluate(()=>{location.hash='ashfall'})
   }
   await ready('ashfall')
   const trace=await page.evaluate(()=>window.trace)
   console.log(mode,trace)
   assert.equal(trace.denied,mode==='worker'?1:0)
   assert.equal(trace.lost,mode==='lose'?1:0)
   // Context loss interrupts the first warmup. The rebuilt stage must
   // prepare the full set again, even when the mesh worker is blocked.
   assert.equal(trace.restored,trace.lost)
   assert.equal(trace.warm,4+trace.lost)
   assert.deepEqual(trace.layouts.slice(trace.lost).sort(),['air','casing','fittings','pane'])
   assert.equal(trace.uploads,mode==='lose'?2:1)
   assert.deepEqual(errors,[])
   await page.close()
 }
}finally{await browser.close()}
