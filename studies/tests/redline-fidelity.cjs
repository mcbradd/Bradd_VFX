// Render the production scene, varying only the input under test. Read the
// opaque draw before mist, rain streaks and post can mimic a wet surface.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=new URL(process.env.SITE||'http://127.0.0.1:8241/studies/')

async function run(){
 const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
 try{
  const errors=[]
  for(const touch of [false,true]){
   const page=await browser.newPage({hasTouch:touch})
   await page.goto(new URL('site.css',site).href)
   const result=await page.evaluate(async touch=>{
    const html=await (await fetch('./')).text()
    const {createStage}=await import('./'+html.match(/stage\.js\?v=\d+/)[0])
    const c=document.createElement('canvas')
    const stage=createStage(c),gl=c.getContext('webgl2')
    if(!await stage.select(3,{deferUpgrade:true}))throw Error('Redline unavailable')
    const black=gl.createTexture()
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D,black)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.activeTexture(gl.TEXTURE0)
    const pixels=()=>{
     const data=new Uint8Array(4*c.width*c.height)
     gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
     if(gl.getError()||gl.isContextLost())throw Error('Invalid framebuffer')
     return data
    }
    let mode,opaque,atlas
    const bind=gl.bindTexture.bind(gl)
    gl.bindTexture=(target,tex)=>bind(target,mode==='worldBlack'&&tex===atlas?black:tex)
    const elements=gl.drawElements.bind(gl)
    gl.drawElements=(...args)=>{
     if(gl.getParameter(gl.FRAMEBUFFER_BINDING)||opaque)return elements(...args)
     const pr=gl.getParameter(gl.CURRENT_PROGRAM)
     if(!gl.getUniformLocation(pr,'runoffA'))return elements(...args)
     if(typeof mode==='string'&&mode.startsWith('world'))opaque=pixels()
     // Switch just this draw to IDs so its subpixel offset is identical.
     if(mode==='ids'){
      gl.clearColor(0,0,0,1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1i(gl.getUniformLocation(pr,'pass'),5)
     }
     if(mode==='dry')gl.uniform1f(gl.getUniformLocation(pr,'amount'),0)
     if(mode==='black'){
      gl.activeTexture(gl.TEXTURE5)
      gl.bindTexture(gl.TEXTURE_2D,black)
      gl.activeTexture(gl.TEXTURE1)
     }
     elements(...args)
     opaque??=pixels()
    }
    const arrays=gl.drawArrays.bind(gl)
    gl.drawArrays=(...args)=>{
     if(typeof mode==='number'&&!gl.getParameter(gl.FRAMEBUFFER_BINDING)){
      const pr=gl.getParameter(gl.CURRENT_PROGRAM),loc=gl.getUniformLocation(pr,'optics')
      if(loc){
       const lens=gl.getUniform(pr,loc)
       lens[mode]=0
       gl.uniform3fv(loc,lens)
      }
     }
     arrays(...args)
    }
    function render(variant,yaw,pitch,shot=0){
     mode=variant
     opaque=null
     stage.draw(shot,0,0,0,.65,{shot,yaw,pitch,amount:mode==='worldDry'?0:1})
     if(!opaque)throw Error('Missing visible car draw')
     return mode==='final'||typeof mode==='number'?pixels():opaque
    }
    function delta(a,b,i){
     return Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    }
    const finishes={},lens={},world={},errors=[]
    c.width=touch?768:1600
    c.height=Math.round(c.width*.44)
    for(const [y,p] of [[0,0],[1.14,-.1],[2.56,-.28],[-2.04,-.29]]){
     const ids=render('ids',y,p),lit=render('wet',y,p)
     const dry=render('dry',y,p),black=render('black',y,p)
     for(let i=0;i<ids.length;i+=4){
      const m=ids[i+1],part=ids[i+2]
      if(!m)continue
      const key=(part===5?'fin':part>=14?'wheel':'body')+m
      const v=finishes[key]??=[0,0,0]
      v[0]++
      v[1]+=delta(lit,dry,i)>=2
      v[2]+=delta(lit,black,i)>=1
     }
    }
    for(const key of ['body1','body2','body3','body4','body5','body7','body8','fin7','wheel9','wheel10','wheel13','wheel14','wheel15','wheel16']){
     if(!finishes[key])errors.push(key+' missing')
    }
    for(const [key,[n,wet,sky]] of Object.entries(finishes)){
     if(n<20)continue
     if(wet<.03*n)errors.push(key+' dry')
     if(sky<.02*n)errors.push(key+' no HDRI')
    }
    // Read the road, mud and location before the car, spray or optics.
    const scenery=render('world',0,0)
    gl.activeTexture(gl.TEXTURE5)
    atlas=gl.getParameter(gl.TEXTURE_BINDING_2D)
    gl.activeTexture(gl.TEXTURE0)
    for(const variant of ['worldDry','worldBlack']){
     const other=render(variant,0,0)
     const bands=[0,0],rows=Math.floor(c.height*.21)
     for(let i=0;i<rows*c.width*4;i+=4){
      bands[0]+=delta(scenery,other,i)>=2
      bands[1]+=delta(scenery,other,scenery.length-i-4)>=2
     }
     if(bands.some(n=>n<rows*c.width*.02))errors.push(variant+' missing road or skyline response')
     world[variant]=bands
    }
    for(const [w,h] of touch?[[720,1350],[820,360]]:[[1440,636]]){
     c.width=w;c.height=h
     for(const [name,t,y,p] of [['open',1.5,0,0],['orbit',0,1.14,-.1],['rear',0,2.45,-.17],['drift',7.5,0,0]]){
      const full=render('final',y,p,t)
      const counts=['focus','bloom','streak'].map((kind,j)=>{
       const off=render(j,y,p,t)
       let n=0
       for(let i=0;i<full.length;i+=4)n+=delta(full,off,i)>=5
       if(n<w*h*(j===0?.02:.0007))errors.push(w+' '+name+' lost '+kind)
       return n
      })
      lens[w+' '+name]=counts
     }
    }
    return {touch,finishes,lens,world,errors}
   },touch)
   console.log(JSON.stringify(result))
   errors.push(...result.errors)
   await page.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
