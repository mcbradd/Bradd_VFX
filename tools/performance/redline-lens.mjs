import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const [reference,candidate,label='review']=process.argv.slice(2)
assert(reference&&candidate&&['desktop','touch','software','review'].includes(label),'Pass reference and candidate site roots, then desktop, touch or software')
for(const site of [reference,candidate])assert(['127.0.0.1','localhost','[::1]'].includes(new URL(site).hostname))
const software=label==='software',mobile=label==='touch'
const tests=software?[[399,223,0],[399,223,280],[225,311,291,3]]:[
 ...[0,121,122,171,244,247,277,280,322,331,0].map(f=>[1920,1080,f]),
 [1920,1080,313,3],[1920,1080,-1,3],[1920,1080,1],
 [1279,719,121],[1279,719,122],[1279,719,278],[1279,719,320],[1279,719,331],
 [421,733,300],[421,733,121],[421,733,123],[421,733,280,3],[421,733,360],
 [1599,1071,121],[1599,1071,277],[1599,1071,322],[1599,1071,0],
 [1920,1080,280,0,true],[1920,1080,1]]
let expected
for(const arm of (software||mobile?['old','new']:['old','new','fallback'])){
 const browser=await chromium.launch({channel:'chrome',args:software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--mute-audio']})
 try{
  const page=await browser.newPage({viewport:{width:1920,height:1080},hasTouch:mobile})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const url=(arm==='old'?reference:candidate).replace(/\/$/,'')+'/studies/'
  await page.goto(url+'site.css')
  const record=await page.evaluate(async({tests,arm})=>{
   const html=await(await fetch('./')).text()
   const {createStage}=await import('./'+html.match(/stage\.js\?v=\d+/)[0])
   const canvas=document.createElement('canvas')
   let stage=createStage(canvas),gl=canvas.getContext('webgl2')
   const info=gl.getExtension('WEBGL_debug_renderer_info')
   const gpu=gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
   const alloc=gl.texImage2D.bind(gl),mipmap=gl.generateMipmap.bind(gl),copy=gl.copyTexSubImage2D.bind(gl),complete=gl.checkFramebufferStatus.bind(gl)
   const sizes=new Map(),frames=[]
   let active=[],copies=0,forced=0,fb=gl.createFramebuffer()
   gl.texImage2D=function(t,l,fmt,w,h){
    if(arguments.length===9&&t===gl.TEXTURE_2D&&l===0&&(fmt===gl.RGB8||fmt===gl.RGBA8)&&w===canvas.width&&h===canvas.height){
     const tex=gl.getParameter(gl.TEXTURE_BINDING_2D)
     sizes.set(tex,{w,h,bpp:fmt===gl.RGB8?3:4,levels:1})
    }
    return alloc(...arguments)
   }
   gl.generateMipmap=function(t){
    const tex=gl.getParameter(gl.TEXTURE_BINDING_2D)
    if(sizes.has(tex)){active.push(tex);sizes.get(tex).levels=6}
    return mipmap(t)
   }
   gl.copyTexSubImage2D=function(){if(sizes.has(gl.getParameter(gl.TEXTURE_BINDING_2D)))copies++;return copy(...arguments)}
   gl.checkFramebufferStatus=function(t){
    if(arm==='fallback'&&gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)&&gl.getParameter(gl.DRAW_BUFFER1)===gl.COLOR_ATTACHMENT1){
     const a=gl.getFramebufferAttachmentParameter(t,gl.COLOR_ATTACHMENT1,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
     if(sizes.get(a)?.bpp===3){forced++;return gl.FRAMEBUFFER_UNSUPPORTED}
    }
    return complete(t)
   }
   const hash=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw))).map(x=>x.toString(16).padStart(2,'0')).join('')
   await stage.select(3,{deferUpgrade:true})
   for(const [w,h,f,pass=0,recover] of tests){
    if(recover){
     const ext=gl.getExtension('WEBGL_lose_context')
     await new Promise(resolve=>{
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>ext.restoreContext(),90)},{once:true})
      canvas.addEventListener('webglcontextrestored',resolve,{once:true})
      ext.loseContext()
     })
     sizes.clear();fb=gl.createFramebuffer()
     stage=createStage(canvas);await stage.select(3,{deferUpgrade:true})
    }
    if(canvas.width!==w)canvas.width=w
    if(canvas.height!==h)canvas.height=h
    active=[];copies=0
    stage.draw(f<0?5:f/24,0,0,pass,.65,{shot:f<0?-1:f/24,yaw:pass?2.7:0,pitch:pass?-.24:0,split:.38,quality:{width:w,height:h}})
    function read(x,y){
     const raw=new Uint8Array(x*y*4);gl.readPixels(0,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,raw)
     if(gl.isContextLost()||gl.getError())throw Error('invalid GL read')
     return raw
    }
    const pixels=read(w,h)
    if(!pixels.some((x,i)=>i%4!==3&&x))throw Error('blank')
    const image=await hash(pixels)
    if(active.length!==3||new Set(active).size!==3)throw Error('invalid mip set '+active.length)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
    const levels=[]
    for(const tex of active)for(let k=0;k<=5;k++){
     gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,k)
     if(complete(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('incomplete mip '+k)
     levels.push(await hash(read(w>>k,h>>k)))
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    frames.push({w,h,f,pass,image,levels,copies,allocations:[...sizes.values()]})
   }
   return {gpu,forced,frames}
  },{tests,arm})
  assert.deepEqual(errors,[])
  if(arm==='fallback')assert(record.forced>0)
  if(arm==='new')assert(record.frames.every(f=>f.allocations.length===3))
  if(arm==='old'&&record.frames.some(f=>f.copies>1))assert(record.frames.some(f=>f.allocations.length===4))
  fs.writeFileSync(label+'-'+arm+'.json',JSON.stringify(record))
  console.log(arm,record.gpu,record.frames.length,record.forced,record.frames.map(x=>x.copies))
  const parity=record.frames.map(({allocations,...r})=>r)
  expected??=parity
  for(const [i,item] of parity.entries())assert.deepEqual(item,expected[i],'render or mip mismatch '+i)
 }finally{await browser.close()}
}
