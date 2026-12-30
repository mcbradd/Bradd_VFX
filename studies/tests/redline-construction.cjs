// Engineering regressions on actual production draws. Reference matching
// and the judgment of the painted finish are separate review steps.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=new URL(process.env.SITE||'http://127.0.0.1:8241/')

async function run(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1600,height:704}})
    await page.goto(new URL('site.css',site).href)
    const report=await page.evaluate(async()=>{
      const html=await (await fetch('./')).text()
      const external=html.match(/site\.js\?v=\d+/)
      const app=external?await (await fetch(external[0])).text():html
      const {createStage}=await import('./'+app.match(/stage\.js\?v=\d+/)[0])
      const canvas=document.createElement('canvas')
      canvas.width=1600
      canvas.height=704
      const stage=createStage(canvas)
      if(!await stage.select(3))throw Error('Redline unavailable')
      const gl=canvas.getContext('webgl2')
      function read(pass,yaw=0,pitch=0,amount=.65,shot=0){
        stage.draw(shot,0,0,pass,.65,{shot,yaw,pitch,amount})
        const rgba=new Uint8Array(canvas.width*canvas.height*4)
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        if(gl.isContextLost()||gl.getError())throw Error('WebGL readback failed')
        return rgba
      }
      const parked=read(5),lit=read(0),dry=read(0,0,0,0)
      const body=Array(14).fill(0),wheels=Array(20).fill(0)
      let scarlet=0,glints=0,wetChange=0
      for(const ids of [parked,read(5,-.38,-.49),read(5,1.01,-.18),read(5,2.56,-.28)]){
        for(let i=0;i<ids.length;i+=4){
          if(!ids[i])continue
          const material=ids[i+1],part=ids[i+2]
          if(ids[i]!==1||part>21||material<1||material>(part<14?13:19))throw Error('Corrupt diagnostic ID')
          const counts=part<14?body:wheels
          counts[material]++
          if(ids!==parked||material!==1)continue
          if(lit[i]>85&&lit[i]>lit[i+1]*2)scarlet++
          if(lit[i+1]>140&&lit[i+2]>140)glints++
          if(Math.abs(lit[i+1]-dry[i+1])>=8)wetChange++
        }
      }
      // Match the actual paint to the component mask on both flanks.
      const yellow=[0,0,0,0]
      for(const yaw of [1.14,-1.8]){
        const ids=read(5,yaw),color=read(0,yaw)
        for(let i=0;i<ids.length;i+=4){
          if(ids[i+1]!==13||ids[i+2]<18)continue
          if(color[i]>175&&color[i+1]>150&&color[i+2]<105)yellow[ids[i+2]-18]++
        }
      }
      if(yellow.some(count=>count<250))throw Error('Caliper visibility '+yellow)
      // Isolate the world probe in a matched exposure, leaving service
      // lights, reflections, local emitters and material parameters intact.
      const ids=read(5,1.14),skyOn=read(0,1.14)
      gl.activeTexture(gl.TEXTURE5)
      const atlas=gl.getParameter(gl.TEXTURE_BINDING_2D)
      if(!atlas)throw Error('Night HDRI not bound')
      const black=gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D,black)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      const bind=gl.bindTexture.bind(gl)
      gl.bindTexture=(target,tex)=>bind(target,tex===atlas?black:tex)
      const skyOff=read(0,1.14)
      gl.bindTexture=bind
      // Remove the livery in isolation. Both sides should expose bright
      // satin graphics and warm gold over the underlying red body.
      gl.activeTexture(gl.TEXTURE6)
      const decals=gl.getParameter(gl.TEXTURE_BINDING_2D)
      if(!decals||decals===atlas)throw Error('Missing livery masks')
      const markings=[]
      for(const yaw of [1.14,-2.12]){
        const parts=read(5,yaw),marked=read(0,yaw)
        gl.bindTexture=(target,tex)=>bind(target,tex===decals?black:tex)
        const bare=read(0,yaw)
        gl.bindTexture=bind
        let ivory=0,gold=0
        for(let i=0;i<parts.length;i+=4){
          if(parts[i+1]!==1||parts[i+2]!==2||marked[i+1]-bare[i+1]<45)continue
          if(marked[i+2]>120)ivory++
          if(marked[i]-marked[i+2]>80&&marked[i+1]>105)gold++
        }
        if(ivory<500||gold<50)throw Error('Missing livery at '+yaw)
        markings.push({yaw,ivory,gold})
      }
      gl.deleteTexture(black)
      const materials={}
      for(const m of [1,4,10,13,14,15]){
        const levels=[]
        let changed=0
        for(let i=0;i<ids.length;i+=4){
          if(ids[i]!==1||ids[i+1]!==m)continue
          levels.push(skyOn[i+1])
          if([0,1,2].some(k=>skyOn[i+k]!==skyOff[i+k]))changed++
        }
        levels.sort((a,b)=>a-b)
        const [low,median,high]=[.1,.5,.95].map(q=>levels[Math.floor(q*levels.length)])
        if(changed<50)throw Error('No HDRI response for '+m)
        materials[m]={low,median,high,changed}
      }
      if(materials[14].median>55||materials[15].median>60)throw Error('Overlit wheel')
      if(materials[13].median<150||materials[13].high-materials[13].low<25)
        throw Error('Lost yellow paint shading')
      // The long nose masks the treads head-on. Orbit both sides at
      // two points in the turn and isolate rubber from the wheel covers.
      const sidewalls={}
      for(const frame of [132,324]){
        const counts=[0,0]
        for(const yaw of [-1.1,1.1]){
          const ids=read(5,yaw,-.15,.65,frame/24)
          for(let i=0;i<ids.length;i+=4){
            const wheel=ids[i+2]-14
            if(ids[i]===1&&ids[i+1]===10&&(wheel===0||wheel===1))counts[wheel]++
          }
        }
        sidewalls[frame]=counts
      }
      // Comparison passes must survive the depth prepass and restore
      // the original lighting, camera and sampler bindings.
      const clay=read(1),split=read(3),wire=read(4),effects=read(2)
      for(let y=0;y<canvas.height;y+=11)for(let x=0;x<canvas.width;x+=13){
        const i=(y*canvas.width+x)*4
        const expected=x<canvas.width/2?clay:lit
        for(let j=i;j<i+3;j++)if(Math.abs(split[j]-expected[j])>1)
          throw Error('Split drift at '+x+','+y)
      }
      if(!wire.some((v,i)=>i%4!==3&&v>80)||!effects.some((v,i)=>i%4!==3&&v>80))
        throw Error('Empty diagnostic pass')
      const reset=read(5)
      if(!reset.every((v,i)=>v===parked[i]))throw Error('Projection leaked into diagnostic view')
      // At the homepage opening pose the painted lower lip is continuous.
      // Sample material IDs so headlight glare cannot hide a protruding vane.
      canvas.width=1536
      canvas.height=768
      const nose=read(5,0,0,.65,1.5)
      let last,largestStep=0
      for(let x=860;x<=990;x++){
        let y=450
        const finish=y=>nose[((767-y)*1536+x)*4+1]
        while(y<560&&finish(y)!==1)y++
        if(y>=560)throw Error('Missing painted lip at '+x)
        if(last!==undefined)largestStep=Math.max(largestStep,Math.abs(y-last))
        for(let d=1;d<=8;d++)if(finish(y+d)!==1)throw Error('Grille intersects paint at '+x)
        last=y
      }
      return {body,wheels,yellow,markings,materials,scarlet,glints,wetChange,sidewalls,largestStep}
    })
    console.log(report)
    assert(report.largestStep<=3,'Stepped intake edge')
    for(const id of [1,2,3,4,5,7,8])assert(report.body[id]>0,'Missing body finish '+id)
    for(const id of [3,9,10,13,14,15,16,19])assert(report.wheels[id]>0,'Missing wheel finish '+id)
    assert(report.scarlet>1000&&report.glints>50,'Paint lost its pigment or neutral highlights')
    assert(report.wetChange>100,'Dry and wet paint appear identical')
    for(const [frame,counts] of Object.entries(report.sidewalls))
      assert(counts.every(n=>n>400),'Missing tire in orbit at frame '+frame)
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
