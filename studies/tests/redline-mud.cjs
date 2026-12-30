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
     // Read the production sweep after ordinary draws. Every tire must
     // have cleared its own path, including sideways motion. A point
     // outside all four contact patches must still have its original mud.
     const {motionGLSL,installMotion,redlinePlayback,redlineRig,axleToWorld}=await module('redline-motion')
     const {halfTrack,rearHalfTrack,halfBase}=redlineRig
     const size=1024,scale=size/14
     const fbo=gl.createFramebuffer()
     function mask(){
       gl.activeTexture(gl.TEXTURE8)
       const map=gl.getParameter(gl.TEXTURE_BINDING_2D)
       if(!map)throw Error('Missing tire contact texture')
       gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
       gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0)
       const data=new Uint8Array(size*size*4)
       gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,data)
       gl.bindFramebuffer(gl.FRAMEBUFFER,null)
       gl.activeTexture(gl.TEXTURE0)
       if(gl.getError())throw Error('Cannot read tire pressure')
       const pressure=new Uint8Array(size*size)
       for(let i=0;i<pressure.length;i++)pressure[i]=data[4*i]
       return pressure
     }
     const opening=mask(),areas=[]
     let previous=opening,mid,next=0
     const nearby=new Uint8Array(size*size)
     for(const t of [0,4,7.5,9,12,15]){
       if(t)stage.draw(t,0,0,1,.65,{...low,shot:t})
       const swept=t?mask():opening
       if(t===7.5)mid=swept
       // Sample independently at 120 Hz. Allow half a sample of travel
       // beyond the patch diagonal plus one texel for the soft edge.
       for(let k=next;k<=t*120;k++){
         const pose=redlinePlayback(k/120)
         for(let j=0;j<4;j++){
           const x=(j%2?-1:1)*(j<2?halfTrack:rearHalfTrack)
           const [wx,,wz]=axleToWorld(pose,[x,0,j<2?halfBase:-halfBase])
           const u=(wx+7)*scale,v=(wz+5)*scale
           const angle=pose.yaw+(j<2?pose.wheelSteer[j]:0)
           for(const offset of [-.095,0,.095]){
             const col=Math.floor(u+Math.cos(angle)*offset*scale)
             const row=Math.floor(v-Math.sin(angle)*offset*scale)
             if(swept[row*size+col]<245)throw Error('Gap under wheel '+j+' at '+k/120)
           }
           const left=Math.floor(u-.26*scale),right=Math.ceil(u+.26*scale)
           for(let y=Math.floor(v-.26*scale);y<v+.26*scale;y++)
             nearby.fill(1,y*size+left,y*size+right)
         }
       }
       next=t*120+1
       let count=0
       for(let i=0;i<swept.length;i++){
         if(swept[i]<previous[i])throw Error('Mud returned before restart')
         if(swept[i]&&!nearby[i])throw Error('Cleared beyond or ahead of tires')
         if(swept[i]>127)count++
       }
       areas.push(+(count/scale**2).toFixed(2))
       previous=swept
     }
     const endClay=render(1,{...low,shot:15})
     let removed=0
     for(let i=0;i<4*w*Math.floor(h/5);i+=4)
       if(clay[i]>56&&endClay[i]<40)removed++
     render(3,{shot:7.5,yaw:-.8,pitch:-.3})
     if(!mask().every((v,i)=>v===mid[i]))throw Error('Backward seek changed tire paths')
     if(!render(1).every((v,i)=>v===clay[i])||!mask().every((v,i)=>v===opening[i]))
       throw Error('Track or relief changed on restart')
     gl.deleteFramebuffer(fbo)

     // Use the actual field, vertices, indices, camera and depth test. Swap
     // only the material for height in mm and screen lift in pixels.
     gl.activeTexture(gl.TEXTURE1)
     const field=gl.getParameter(gl.TEXTURE_BINDING_3D)
     const {mudLayer,sweepGLSL}=await module('redline-mud')
     const {createSpace,createProgramBatch}=await module('space')
     const mud=mudLayer(gl,motionGLSL,'')
     mud.prepare()
     const pose=redlinePlayback(0)
     const batch=createProgramBatch(gl)
     const inspect=createSpace(gl,field,[{
       vertex:mud.vertex,
       fragment:motionGLSL+sweepGLSL+`
         uniform bool shadow;
         in vec3 world;
         out vec4 pixel;
         void main(){
           if(shadow||cleared(world.xz)>.98)discard;
           vec4 base=project(vec3(world.x,0.,world.z));
           float rise=gl_FragCoord.y-(.5+.5*base.y/base.w)*resolution.y;
           pixel=vec4(world.y*1000.,rise,255.,255.)/255.;
         }`,
       draw(gl,small,pass,u){
         gl.uniform1i(u.tireSweep,8)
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
       if(pixels[i]>=2&&pixels[i+1]>=2)raised++
       peakMM=Math.max(peakMM,pixels[i])
       liftPX=Math.max(liftPX,pixels[i+1])
     }
     return {solid,lines,raised,peakMM,liftPX,removed,areas}
   })
   console.log(report)
   assert(report.solid>5000&&report.lines>1000,'Missing mud in Clay or Mesh')
   assert(report.raised>1500&&report.liftPX>=3,'Mud collapsed to the road')
   assert(report.peakMM>=4&&report.peakMM<=9,'Ridges out of scale')
   const fraction=report.removed/report.solid
   assert(fraction>.2&&fraction<.8,'Expected both wiped and untouched foreground mud')
   assert(report.areas.every((a,i)=>i===0||a>report.areas[i-1]),'Wipe did not advance')
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
