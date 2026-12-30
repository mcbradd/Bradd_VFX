"""Check the served Surveyor renderer, world anchors and elapsed travel in Chrome."""
import sys,io
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    page=browser.new_page(viewport=dict(width=1440,height=960),reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.goto(sys.argv[1].rstrip('/')+'/studies/lab/?study=walker')
    page.wait_for_selector('canvas.live')
    # Reference summary only. Keep the supplied source image private.
    page.set_viewport_size(dict(width=2087,height=1200))
    page.wait_for_function("document.querySelector('canvas').width===1440")
    frame=np.asarray(Image.open(io.BytesIO(page.locator('canvas').screenshot())).convert('RGB'))
    assert frame.shape[0]==697 and frame.shape[1] in (1440,1441)
    for name,(x,y,w,h),target in [
        ('gate',(0,0,1440,697),[92.2,87.6,81.6,53.3]),
        ('sky',(0,0,530,86),[15.2,22.1,28.9,7.2]),
        ('foreground',(0,560,680,137),[115.9,109.6,101,38.5]),
        ('chassis',(565,150,200,205),[86.9,86.9,86.4,56.3]),
        ('near leg',(780,170,180,450),[98.2,87.1,73,57.1]),
        ('hills',(0,150,330,110),[113.8,112.2,108.6,29.8])
    ]:
        region=frame[y:y+h,x:x+w]
        measurement=np.r_[region.mean(axis=(0,1)),region.std()]
        error=np.max(np.abs(measurement/target-1))
        print(name,measurement.round(2),f'{error:.2%}',flush=True)
        assert error<=.08,name
    page.set_viewport_size(dict(width=1440,height=960))
    result=page.evaluate("""async()=>{
      const {T}=await import('./common.js')
      const {buildGround}=await import('./surveyor-ground.js')
      const {buildLegs,speeds}=await import('./surveyor-legs.js')
      const root=new T.Group(),rig=new T.Group(),body=new T.Group()
      const settings={seed:17,relief:1,roughness:1,rocks:1}
      const g=await buildGround(root,settings),walk=buildLegs(rig,body)
      const feet=rig.children.filter(o=>o.name.endsWith(' foot'))
      // Verify the actual query within the walking lane, independently of
      // rendering, including the same cached points after a setting changes.
      function profile(rocks,craters,frequency,elevation){
        Object.assign(settings,{rocks,craters,frequency,elevation})
        const h=Array.from({length:401},(_,i)=>g.height(1.3,i/8))
        return {h,variation:h.slice(1).reduce((sum,v,i)=>sum+Math.abs(v-h[i]),0)}
      }
      const smooth=profile(0,0,.35,1),rough=profile(0,0,2,1),high=profile(0,0,2,1.8)
      const rocky=profile(1,0,2,1),bowls=profile(0,1,2,1)
      if(!(rough.variation>smooth.variation && high.variation>rough.variation &&
           rocky.h.some((v,i)=>v-rough.h[i]>.12) && bowls.h.some((v,i)=>rough.h[i]-v>.12) &&
           profile(0,0,2,1).h.every((v,i)=>v===rough.h[i])))throw Error('Terrain controls')
      Object.assign(settings,{rocks:1,craters:.62,frequency:1,elevation:1})
      let samples=0,drift=0,lengthError=0,contactError=0
      let pinError=0,exposure=Infinity,overlap=Infinity
      const ranges=Array.from({length:6},()=>[Infinity,0])
      if(walk.drives.length!==6)throw Error('Missing ram pair')
      for(const s of [0,42,9917]){
        settings.seed=s
        for(let mode=0;mode<4;mode++){
          const previous=[]
          for(let frame=0;frame<900;frame++){
            const t=frame/60,travel=100000+t*speeds[mode]
            walk(t,mode,g.height,travel,{grip:1.2})
            let supports=0
            feet.forEach(({position:{x,y,z}},i)=>{
              const [a,b,c]=walk.joints[i]
              lengthError=Math.max(lengthError,Math.abs(a.distanceTo(b)-1.04),Math.abs(b.distanceTo(c)-1.58))
              const d=walk.drives[i],range=ranges[i]
              range[0]=Math.min(range[0],d.stroke)
              range[1]=Math.max(range[1],d.stroke)
              exposure=Math.min(exposure,d.exposed)
              overlap=Math.min(overlap,d.overlap)
              const rootPin=a.clone().lerp(b,.32/1.04)
              const shinPin=b.clone().lerp(c,.82/1.58)
              for(const group of [d.barrel,d.sleeve,d.rod]){
                if(!group.scale.equals(new T.Vector3(1,1,1)))throw Error('Stretched hydraulic part')
              }
              pinError=Math.max(pinError,d.barrel.position.distanceTo(rootPin),
                d.rod.position.distanceTo(shinPin),Math.abs(d.stroke-rootPin.distanceTo(shinPin)))
              const gap=y-walk.state.poses[i].ground
              // Cross-check the transformed outer pads against the ground.
              contactError=Math.max(contactError,g.height(x,z,travel)-y)
              for(let pad=0;pad<3;pad++){
                const a=pad*2*Math.PI/3
                const toe=new T.Vector3(.31*Math.cos(a),0,.31*Math.sin(a)).applyQuaternion(feet[i].quaternion)
                contactError=Math.max(contactError,g.height(x+toe.x,z+toe.z,travel)-y-toe.y)
              }
              contactError=Math.max(contactError,-gap)
              if(Math.abs(gap)<1e-9){
                supports++
                const anchor=new T.Vector3(x,y,z+travel)
                if(previous[i] && !walk.state.poses[i].sliding)drift=Math.max(drift,anchor.distanceTo(previous[i]))
                previous[i]=anchor
              }else previous[i]=null
              samples++
            })
            if(supports<3)throw Error('Lost tripod support')
          }
        }
      }
      // Independent comparisons on a plane with known slope. Check that
      // the reaction resultant passes through the projected chassis mass.
      function trial(mass,bias,grip){
        walk(.14,0,x=>.35*x,0,{mass,bias,grip})
        const {poses,comX,comZ,sliding}=walk.state
        const total=poses.reduce((n,p)=>n+p.load,0)
        const moment=axis=>poses.reduce((n,p)=>n+p.load*p.foot[axis],0)/total
        if(Math.abs(total-mass*1.62)>1e-8 || Math.abs(moment('x')-comX)>1e-8 ||
           Math.abs(moment('z')-comZ)>1e-8 || poses.some(p=>p.load<0))throw Error('Unbalanced reactions')
        return {y:body.position.y,loads:poses.map(p=>p.load),sliding,x:poses[0].foot.x}
      }
      const light=trial(420,0,.6),heavy=trial(1680,0,.6),offset=trial(420,.45,.6),slick=trial(420,0,.1)
      if(light.sliding || slick.sliding!==3 || slick.x>=light.x || heavy.y>=light.y ||
         Math.abs(offset.loads[0]-light.loads[0])<10)throw Error('Missing slip, sag or load transfer')
      // Combine maximum relief and frequency, low grip and an off-centre load.
      Object.assign(settings,{frequency:2,elevation:1.8,craters:1,mass:1680,grip:0,bias:.5})
      for(const seed of [42,87,101]){
        settings.seed=seed
        for(let i=0;i<1000;i++){
          const mode=i%4,t=i/32
          walk(t,mode,g.height,t*speeds[mode],settings)
          walk.joints.forEach(([a,b,c],j)=>{
            const d=walk.drives[j]
            if(!(Math.abs(a.distanceTo(b)-1.04)<1e-6 && Math.abs(b.distanceTo(c)-1.58)<1e-6 &&
                 d.exposed>0 && d.overlap>0))throw Error('Reach or stroke exceeded')
          })
        }
      }
      const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
      let surfaceError=0
      for(const d of [0,3.999,4,4.001,99999.9,100000]){
        g.update(d);root.updateMatrixWorld()
        for(let i=0;i<100;i++){
          const x=2.9*Math.sin(i*1.49),z=2.81*Math.cos(i*.78)
          ray.set(new T.Vector3(x,3,z),down)
          const hit=ray.intersectObject(root,true).find(h=>!h.object.isInstancedMesh)
          surfaceError=Math.max(surfaceError,Math.abs(hit.point.y-g.height(x,z,d)))
        }
      }
      return {sag:light.y-heavy.y,skid:light.x-slick.x,samples,lengthError,drift,contactError,surfaceError,pinError,exposure,overlap,ranges}
    }""")
    print(result,flush=True)
    assert result['samples']==64800
    assert result['pinError']<1e-8 and min(result['exposure'],result['overlap'])>0
    assert all(hi-lo>.2 for lo,hi in result['ranges'])
    assert max(result[k] for k in ('lengthError','drift','contactError','surfaceError'))<1e-5
    canvas=page.locator('canvas')
    def snap():
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
        return canvas.screenshot()
    page.locator('#hydraulics').click()
    value=page.locator('#pinDistance')
    value.wait_for(state="visible")
    start=value.inner_text()
    page.locator('#time').fill('285')
    page.wait_for_function("v=>document.querySelector('#pinDistance').innerText!==v",arg=start)
    page.locator('#reset').click()
    assert not value.is_visible()
    for key in ('relief','rocks','roughness','craters','frequency','elevation','mass','bias','grip','gain'):
        el=page.locator('#'+key)
        el.press('Home')
        a=snap()
        el.press('End')
        assert snap()!=a,key
    a=snap()
    page.locator('.landscape button').click()
    assert snap()!=a
    page.locator('#time').fill('1792')
    page.locator('#play').click()
    page.wait_for_function("Number(document.querySelector('#time').value)<300")
    print(page.evaluate("""async()=>{
      const frames=[]
      for(let i=0;i<100;i++)frames.push(await new Promise(requestAnimationFrame))
      return {fps:99000/(frames.at(-1)-frames[0]),width:document.querySelector('canvas').width}
    }"""))
    assert not errors,errors
