"""Check the actual staged meshes on two paths. Require overlapping heights."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as api:
    b=api.chromium.launch(channel='chrome')
    for w in [1280,390]:
        t=b.new_page(viewport=dict(width=w,height=855),reduced_motion='reduce',has_touch=w<500,is_mobile=w<500)
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' and 'favicon' not in m.text else None)
        t.goto(sys.argv[1].rstrip('/')+'/studies/lab/?study=water')
        t.locator('#launch').click()
        t.wait_for_selector('#status:text("orbit")')
        report=t.evaluate("""async ()=>{
          const {world,fx,T}=await import('./common.js')
          const lip=fx.getObjectByName('Overturning fronts')
          const spray=fx.getObjectByName('Breaking spray')
          const bed=world.getObjectByName('Entrained air and bedload')
          const clock=document.querySelector('#time')
          const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
          const result={double:0,spray:0,sand:0,air:0,maxGap:0}
          document.querySelectorAll('#variants button')[1].click()
          for(let n=0;n<36;n++){
            clock.value=n*50+13;clock.dispatchEvent(new Event('input'))
            await new Promise(requestAnimationFrame)
            const g=bed.geometry
            let air=0,sand=0
            for(let i=0;i<g.drawRange.count;i++){
              if(g.attributes.position.getY(i)>-.04)continue
              if(g.attributes.props.getY(i)>0)sand++
              else air++
            }
            result.sand+=+(sand>10);result.air+=+(air>10)
            result.spray+=+(spray.geometry.drawRange.count>0)
            if(!lip.visible)continue
            const a=lip.geometry.attributes.position
            lip.geometry.computeBoundingSphere()
            let gap=0
            for(let i=0;i<lip.geometry.drawRange.count;i+=73){
              ray.ray.origin.fromBufferAttribute(a,lip.geometry.index.getX(i))
              ray.ray.origin.y=2
              const hits=ray.intersectObject(lip,false)
              const faces=lip.geometry.index.count/30
              for(const hit of hits)for(const other of hits){
                if(Math.floor(hit.faceIndex/faces)!==Math.floor(other.faceIndex/faces))continue
                gap=Math.max(gap,other.distance-hit.distance)
              }
              if(gap>.04)break
            }
            result.double+=+(gap>.012)
            result.maxGap=Math.max(result.maxGap,gap)
          }
          return result
        }""")
        print(w,report,errors,flush=True)
        assert not errors and report['double']>=12 and report['maxGap']>.05
        assert report['air']==report['sand']==36 and report['spray']>20
        t.close()
