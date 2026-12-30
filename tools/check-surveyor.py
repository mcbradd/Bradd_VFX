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
        ('chassis',(565,150,200,205),[79.8,85.1,89.1,55.5]),
        ('near leg',(780,170,180,450),[107.6,100,89.6,61.8]),
        ('hills',(0,150,330,110),[120.6,113.1,105,32.2])
    ]:
        region=frame[y:y+h,x:x+w]
        measurement=np.r_[region.mean(axis=(0,1)),region.std()]
        error=np.max(np.abs(measurement/target-1))
        print(name,measurement.round(2),f'{error:.2%}',flush=True)
        assert error<=.08,name
    page.set_viewport_size(dict(width=1440,height=960))
    # Inspect the displayed assemblies through a seek, including a return
    # from beyond the particle lifetime to force reconstruction.
    page.evaluate("""async()=>{
      const {world}=await import('./common.js')
      const rotor=world.getObjectByName('Surveyor / radar'),lamps=[]
      let dust
      world.traverse(o=>{
        if(o.isSprite)lamps.push(o)
        if(o.geometry?.attributes.mist)dust=o
      })
      const [stones]=dust.parent.children
      async function sample(t){
        const slider=document.querySelector('#time')
        slider.value=t
        slider.dispatchEvent(new Event('input'))
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        if(!dust.count||!stones.count||stones.count%30)throw Error('Missing tripod debris')
        return [rotor.rotation.y,lamps.map(l=>l.material.opacity),
          ...[stones,dust].map(m=>Array.from(m.instanceMatrix.array.slice(0,m.count*16)))]
      }
      const a=await sample(240),b=await sample(282)
      if(lamps.length!==4||a[0]>=b[0]||a[1].join()===b[1].join())throw Error('Instrument animation')
      await sample(811)
      const replay=await sample(240)
      for(const i of [2,3]){
        if(a[i].length!==replay[i].length||a[i].some((v,j)=>!(Math.abs(v-replay[i][j])<1e-5)))
          throw Error('Debris changed on replay')
      }
    }""")
    result=page.evaluate("""async()=>{
      const {T}=await import('./common.js')
      const {buildGround}=await import('./surveyor-ground.js')
      const {buildLegs,speeds,gaitClock}=await import('./surveyor-legs.js')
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
              const {here}=walk.state
              const wx=here.x+here.c*x+here.s*z,wz=here.c*z-here.s*x
              const gap=y-walk.state.poses[i].ground
              // Cross-check the transformed outer pads against the ground.
              contactError=Math.max(contactError,g.height(wx,wz,travel)-y)
              for(let pad=0;pad<3;pad++){
                const a=pad*2*Math.PI/3
                const toe=new T.Vector3(.31*Math.cos(a),0,.31*Math.sin(a)).applyQuaternion(feet[i].quaternion)
                contactError=Math.max(contactError,g.height(wx+here.c*toe.x+here.s*toe.z,wz+here.c*toe.z-here.s*toe.x,travel)-y-toe.y)
              }
              contactError=Math.max(contactError,-gap)
              if(Math.abs(gap)<1e-9){
                supports++
                const anchor=new T.Vector3(wx,y,wz+travel)
                if(previous[i] && !walk.state.poses[i].sliding)drift=Math.max(drift,anchor.distanceTo(previous[i]))
                previous[i]=anchor
              }else previous[i]=null
              samples++
            })
            if(supports<3)throw Error('Lost tripod support')
          }
        }
      }
      // Interrupt transitions as well as letting them settle. Check the
      // actual hose vertices against the full width of the objective.
      const clock=gaitClock(),hoses=rig.children.filter(o=>/ (1|6) hoses$/.test(o.name))
      if(hoses.length!==2)throw Error('Missing front hose pairs')
      const {manifold}=await import('./surveyor-mounts.js')
      const point=new T.Vector3(),center=new T.Vector3()
      function checkFront(index,sign,hose){
        const barrel=walk.drives[index].barrel
        const arm=rig.getObjectByName('Surveyor '+(index+1)+' femur')
        // Sample the moving surfaces against the lens and the complete
        // envelope of the fixed supply block, including its couplings.
        for(const group of [arm,barrel]){
          group.updateMatrixWorld()
          group.traverse(part=>{
            if(!part.isMesh)return
            const vertices=part.geometry.attributes.position
            for(let k=0;k<vertices.count;k+=11){
              point.fromBufferAttribute(vertices,k).applyMatrix4(part.matrixWorld).sub(body.position)
              const {x,y,z}=point
              if(z>.67&&z<1.12&&Math.hypot(x,y+.055)<.335)throw Error('Joint in lens')
              if(Math.abs(sign*x-manifold.x)<.083&&Math.abs(y-manifold.y)<.05&&
                 z>manifold.z-manifold.depth&&z<manifold.z+.129)throw Error('Joint in manifold')
            }
          })
        }
        const pts=hose.geometry.attributes.position
        for(const s of [-1,1]){
          const start=s<0?0:pts.count/2
          // The terminal ring must follow the inner ram in every pose.
          center.setScalar(0)
          for(let k=0;k<8;k++)center.add(point.fromBufferAttribute(pts,start+pts.count/2-8+k))
          point.set(s>0?.54:.37,-.131,sign*walk.drives[index].track).applyMatrix4(barrel.matrixWorld)
          if(center.divideScalar(8).distanceTo(point)>1e-5)throw Error('Detached hydraulic line')
        }
      }
      const commands=[0,1,3,2,0,3,1,2]
      let mode=0
      const planted=[]
      for(let i=0;i<720;i++){
        const time=i/60
        if(i%83===0||i===96)mode=i===96?2:commands[(i/83)%commands.length]
        const gait=clock(time,mode)
        walk(time,mode,g.height,gait.travel,{grip:1.2},gait)
        const {base,here,poses}=walk.state
        const y=base+gait.clearance+.065-840*1.62/20700
        if(Math.abs(body.position.y-y)>1e-8||body.quaternion.w!==1)throw Error('Gait moved deck')
        if(i%6===0){
          checkFront(0,1,hoses[0])
          checkFront(5,-1,hoses[1])
        }
        for(const hose of hoses){
          const points=hose.geometry.attributes.position
          for(let j=0;j<points.count;j++){
            if(!(Math.abs(points.getX(j)-body.position.x)>.35))throw Error('Hose in objective')
          }
        }
        poses.forEach((p,j)=>{
          const {x,z}=p.foot
          const foot=new T.Vector3(here.x+here.c*x+here.s*z,p.foot.y,gait.travel+here.c*z-here.s*x)
          if(p.load&&planted[j]&&!p.sliding&&foot.distanceTo(planted[j])>1e-6)throw Error('Gait shifted stance')
          planted[j]=p.load?foot:null
        })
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
      // Replay two full sectors. Check clearance from the actual rock
      // footprint, load on elevated shelves and motion in both directions.
      Object.assign(settings,{seed:42,relief:.45,roughness:.5,rocks:.68,craters:.62,
        frequency:1,elevation:1,mass:840,grip:.65,bias:0})
      let margin=Infinity,crest=-Infinity,valley=Infinity,shelf=0,turn=0
      for(let i=0;i<=960;i++){
        const z=i/20
        walk(z/speeds[1],1,g.height,z,settings)
        const {here,poses}=walk.state
        const rock=here.rock
        crest=Math.max(crest,body.position.y)
        valley=Math.min(valley,body.position.y)
        turn=Math.max(turn,Math.abs(here.yaw))
        for(const p of poses){
          const x=here.x+here.c*p.foot.x+here.s*p.foot.z
          const d=z+here.c*p.foot.z-here.s*p.foot.x-rock.z
          margin=Math.min(margin,Math.max(Math.abs(x-rock.x),Math.abs(d))-rock.radius-.33)
          const shelfZ=d+rock.z-(Math.floor(z/24)+.5)*24
          if(p.load>0 && Math.abs(Math.abs(shelfZ)-4.2)<.5 &&
             Math.abs(x+rock.side*(d<0 ? .55:2.75))<.75)shelf++
        }
      }
      if(!(margin>0 && crest-valley>1 && turn>.3 && shelf>0 &&
           g.height.route(12).x*g.height.route(36).x<0))throw Error('Missing detour or climb')
      settings.rocks=0
      if(g.height.route(12).x!==0)throw Error('Detour without obstacle')
      Object.assign(settings,{seed:101,rocks:1,frequency:2,elevation:1.8,craters:1,relief:1,roughness:1})
      const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
      let surfaceError=0
      for(const d of [0,3.999,4,4.001,99999.9,100000]){
        g.update(d);root.updateMatrixWorld()
        for(let i=0;i<100;i++){
          const x=2.9*Math.sin(i*1.49),z=2.81*Math.cos(i*.78)
          ray.set(new T.Vector3(x,12,z),down)
          const hit=ray.intersectObject(root,true).find(h=>!h.object.isInstancedMesh)
          surfaceError=Math.max(surfaceError,Math.abs(hit.point.y-g.height(x,z,d)))
        }
      }
      // Hold probes at world coordinates as the camera crosses a strip.
      // Height, UV phase and lighting must agree even after a seek.
      const fixed=[[1.37,-14.27],[-4.57,18.63],[10.33,1.88],[-17.11,-5.07],[23.49,12.71]]
      let crawl=0
      for(const origin of [0,100000]){
        let reference
        for(const offset of [0,1.25,3.999,4.001,6.5,-.1]){
          const d=origin+offset
          g.update(d);root.updateMatrixWorld()
          const samples=fixed.map(([x,z])=>{
            ray.set(new T.Vector3(x,12,z-offset),down)
            const hit=ray.intersectObject(root,true).find(h=>!h.object.isInstancedMesh)
            const {point,normal,uv,face,object}=hit
            const color=object.geometry.attributes.color
            return [point.y,...normal,uv.x,uv.y,color.getX(face.a),color.getY(face.b),color.getZ(face.c)]
          })
          reference??=samples
          samples.forEach((sample,i)=>sample.forEach((value,k)=>{
            const delta=value-reference[i][k]
            crawl=Math.max(crawl,Math.abs(k===4||k===5?delta-Math.round(delta):delta))
          }))
        }
      }
      return {crawl,margin,crest,valley,shelf,turn,sag:light.y-heavy.y,skid:light.x-slick.x,samples,lengthError,drift,contactError,surfaceError,pinError,exposure,overlap,ranges}
    }""")
    print(result,flush=True)
    assert result['samples']==64800
    assert result['crawl']<1e-5
    assert result['pinError']<1e-8 and min(result['exposure'],result['overlap'])>0
    assert all(hi-lo>.2 for lo,hi in result['ranges'])
    assert max(result[k] for k in ('lengthError','drift','contactError','surfaceError'))<1e-5
    canvas=page.locator('canvas')
    def snap():
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
        return canvas.screenshot()
    original=snap()
    page.locator('#route').click()
    assert snap()!=original
    page.locator('#reset').click()
    assert page.locator('#route').get_attribute('aria-pressed')=='false'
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
    page.get_by_role('button',name='New terrain').click()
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
