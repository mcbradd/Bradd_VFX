import {chromium} from 'playwright'
import express from 'express'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const [base,candidate,output='startup.json']=process.argv.slice(2)
assert(base&&candidate,'Pass paths to reference and candidate Pages checkouts')
const app=express()
app.use('/Bradd_VFX',express.static(candidate))
app.use('/old',express.static(base))
app.use('/new',express.static(candidate))
const server=app.listen(0,'127.0.0.1')
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const results={}
try{
for(const mode of ['old','new','samples','compile','fade','noKHR','noFloat','noMSAA','throw','mobile','rig']){
 const p=await b.newPage({viewport:mode==='mobile'?{width:390,height:844}:{width:1920,height:1080},hasTouch:mode==='mobile',reducedMotion:mode==='fade'||mode==='throw'?'no-preference':'reduce'})
 const errors=[],loaded=[]
 p.on('request',r=>{const u=new URL(r.url());if(/\/surveyor[^/]*\.js$/.test(u.pathname))loaded.push(u.pathname.split('/').pop()+u.search)})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 await p.addInitScript(mode=>{
  const probe=window.probe={draws:0,shadow:0,shadowPasses:[],links:[],bad:0}
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>raf(t=>{
   if(fn.name==='frame'&&probe.restored){
    if(probe.last===t)probe.duplicate=true
    probe.last=t
   }
   fn(t)
  })
  const gl=WebGL2RenderingContext.prototype,ext=gl.getExtension
  const used=new Set()
  function lose(g){
   if(probe.hit)return
   probe.hit=true
   const x=g.getExtension('WEBGL_lose_context')
   g.canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    setTimeout(()=>{
     probe.early=!!document.querySelector('canvas.live')||document.querySelector('video').hidden
     probe.draws=probe.shadow=0
     x.restoreContext()
    },350)
   },{once:true})
   g.canvas.addEventListener('webglcontextrestored',()=>probe.restored=true,{once:true})
   x.loseContext()
  }
  const native=Element.prototype.animate
  Element.prototype.animate=function(...a){
   const result=native.apply(this,a)
   if(mode==='fade'&&this.tagName==='CANVAS')lose(this.getContext('webgl2'))
   return result
  }
  gl.getExtension=function(k){
   if(k===({noKHR:'KHR_parallel_shader_compile',noFloat:'EXT_color_buffer_float'})[mode]){probe.blocked=true;return null}
   return ext.call(this,k)
  }
  const sample=gl.getInternalformatParameter
  gl.getInternalformatParameter=function(...a){
   if(a[1]===this.RGBA16F){
    if(mode==='samples'&&!probe.hit){lose(this);return null}
    if(mode==='noMSAA'){probe.blocked=true;return new Int32Array()}
   }
   return sample.apply(this,a)
  }
  const link=gl.linkProgram
  gl.linkProgram=function(program){
   if(this.isContextLost())return link.call(this,program)
   const src=this.getAttachedShaders(program).map(x=>this.getShaderSource(x)).join(' ')
   probe.links.push([src.length,src.split('').reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,0)])
   const result=link.call(this,program)
   if(mode==='compile'&&!probe.hit)lose(this)
   return result
  }
  const use=gl.useProgram
  gl.useProgram=function(program){
   if(program&&!this.isContextLost()&&!used.has(program)){
    used.add(program)
    if(!this.getProgramParameter(program,this.LINK_STATUS))probe.bad++
   }
   return use.call(this,program)
  }
  for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const fn=gl[method]
   gl[method]=function(...a){
    if(!this.isContextLost()){
     const v=this.getParameter(this.VIEWPORT)
     if(v&&v[2]===v[3]&&v[2]===(mode==="mobile"?1536:3072))probe.shadow++
     if(!this.getParameter(this.FRAMEBUFFER_BINDING)){
      probe.draws++
      probe.shadowPasses.push(probe.shadow)
     }
    }
    return fn.apply(this,a)
   }
  }
 },mode)
 if(mode==='throw')await p.route('**/surveyor.js?*',async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('for(const root of roots)r.compile(root,cam,scene)',"roots[0].traverse(o=>{if(o.material)o.material.onBeforeCompile=()=>{window.probe.hit=true;throw Error('injected compile failure')}});for(const root of roots)r.compile(root,cam,scene)")
  await route.fulfill({response,body})
 })
 await p.goto('http://127.0.0.1:'+server.address().port+'/'+(mode==='old'?'old':'new')+'/studies/lab/?study=walker'+(mode==='rig'?'&view=rig':''))
 await p.waitForFunction(()=>document.querySelector('video').hidden||document.querySelector('#status').textContent.includes('unavailable'),null,{timeout:18000}).catch(()=>errors.push('timeout'))
 if(mode==='fade')await p.waitForTimeout(300)
 const r=await p.evaluate(()=>({...probe,live:!!document.querySelector('canvas.live'),preview:!document.querySelector('video').hidden}))
 if(mode!=='old'){
  assert.equal(loaded.length,10)
  assert.equal(new Set(loaded).size,10)
  for(const file of ['surveyor.js','surveyor-body.js'])assert(loaded.includes(file+'?v=finish45'))
 }
 results[mode]={...r,errors,loaded}
 console.log(mode,{...r,links:r.links.length},errors)
 fs.writeFileSync(output,JSON.stringify(results))
 const ok=mode==='throw'?r.hit&&r.preview&&!r.live&&errors.some(e=>e.includes('injected compile failure')):
 r.live&&r.draws&&!r.bad&&!r.duplicate&&!errors.length&&(!['samples','compile','fade'].includes(mode)||r.restored&&!r.early)&&(!mode.startsWith('no')||r.blocked)
 if(!ok)process.exitCode=1
 await p.close()
}
const unique=r=>[...new Set(r.links.map(x=>JSON.stringify(x)))].sort()
assert.deepEqual(unique(results.old),unique(results.new))
assert(results.new.shadow>0)
// First draw must still build the same shadow. Repeated paused draws
// must not submit a second identical sun pass.
assert.equal(results.old.shadowPasses[0],results.new.shadowPasses[0])
assert.equal(results.new.shadow,results.new.shadowPasses[0])
assert(results.new.shadowPasses.length>=2)
assert(results.old.shadow>=results.new.shadow)
}finally{await b.close();server.close()}
