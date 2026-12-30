// Run with SITE set to the served studies/ directory. Measure the rendered
// geometry in the low orbit, where surface shading alone can look convincing.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=new URL(process.env.SITE||'http://127.0.0.1:8241/')

async function run(){
 const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
 try{
   const page=await browser.newPage()
   await page.goto(new URL('site.css',site).href)
   const report=await page.evaluate(async()=>{
     const html=await (await fetch('./')).text()
     const module=name=>import('./'+html.match(new RegExp(name+'\\.js\\?v=\\d+'))[0])
     const {createStage}=await module('stage')
     const canvas=document.createElement('canvas')
     const w=canvas.width=1600,h=canvas.height=704
     const stage=createStage(canvas),gl=canvas.getContext('webgl2')
     if(!await stage.select(3))throw Error('Redline unavailable')
     const read=()=>{
       const rgba=new Uint8Array(w*h*4)
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
       if(gl.getError()||gl.isContextLost())throw Error('Invalid WebGL draw')
       return rgba
     }
     const low={shot:0,yaw:.36,pitch:.15}
     function render(pass,controls=low){
       stage.draw(controls.shot,0,0,pass,.65,controls)
       return read()
     }
     const clay=render(1),wire=render(4),lit=render(0),split=render(3)
     let solid=0,lines=0
     // The bottom fifth of this frame is clear of the car.
     for(let i=0;i<4*w*Math.floor(h/5);i+=4){
       if(clay[i]>56)solid++
       if(wire[i+1]>65&&wire[i+1]>wire[i]+15)lines++
       const side=(i/4)%w<w/2?clay:lit
       for(let k=i;k<i+3;k++)if(Math.abs(split[k]-side[k])>1)throw Error('Split mismatch')
     }
     render(0,{shot:7.5,yaw:-.8,pitch:-.3})
     if(!render(1).every((v,i)=>v===clay[i]))throw Error('Changed geometry on return')

     // Use the actual field, vertices, indices, camera and depth test. Swap
     // only the material for height in mm and screen lift in pixels.
     gl.activeTexture(gl.TEXTURE1)
     const field=gl.getParameter(gl.TEXTURE_BINDING_3D)
     const {mudLayer}=await module('redline-mud')
     const {motionGLSL,installMotion,redlinePlayback}=await module('redline-motion')
     const {createSpace,createProgramBatch}=await module('space')
     const mud=mudLayer(gl,motionGLSL,'')
     mud.prepare()
     const pose=redlinePlayback(0)
     const batch=createProgramBatch(gl)
     const inspect=createSpace(gl,field,[{
       vertex:mud.vertex,
       fragment:motionGLSL+`
         uniform bool shadow;
         in vec3 world;
         out vec4 pixel;
         void main(){
           if(shadow)discard;
           vec4 base=project(vec3(world.x,0.,world.z));
           float rise=gl_FragCoord.y-(.5+.5*base.y/base.w)*resolution.y;
           pixel=vec4(world.y*1000.,rise,255.,255.)/255.;
         }`,
       draw(gl,small,pass,u){
         installMotion(gl,u,pose)
         mud.draw(gl,small,pass,u)
       }
     }],batch)
     await batch.finish()
     gl.clearColor(0,0,0,1)
     gl.clear(gl.COLOR_BUFFER_BIT)
     inspect(0,0,0,1,.65,low)
     const pixels=read()
     let raised=0,peakMM=0,liftPX=0
     for(let i=0;i<pixels.length;i+=4){
       if(!pixels[i+2])continue
       if(pixels[i]>=10&&pixels[i+1]>=6)raised++
       peakMM=Math.max(peakMM,pixels[i])
       liftPX=Math.max(liftPX,pixels[i+1])
     }
     return {solid,lines,raised,peakMM,liftPX}
   })
   console.log(report)
   assert(report.solid>5000&&report.lines>1000,'Missing mud in Clay or Mesh')
   assert(report.raised>1500&&report.liftPX>10,'Mud collapsed to the road')
   assert(report.peakMM>=20&&report.peakMM<=55,'Clods out of scale')
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
