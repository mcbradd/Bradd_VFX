"""Inspect and relight the independent crew head without booting the film."""
from pathlib import Path
import sys, base64
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
TEST="""async () => {
  const T=await import('three')
  const {makeHead}=await import('../realtime/scenes/salt/head.js')
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(850,900)
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(29,850/900,.002,15)
  const groups={head:new T.Group()}
  scene.add(groups.head)
  const mats=[],owned=new Set()
  const stage={T,scene,camera,renderer,groups,
    retain(...o){for(const a of o)owned.add(a)},
    register(mesh,material){
      groups.head.add(mesh)
      mats.push([mesh,material])
      owned.add(material);owned.add(mesh.geometry)
    }}
  const assetURL=path=>new URL('../realtime/'+path,location.href).href
  const head=await makeHead(stage,assetURL,new AbortController().signal)
  scene.background=new T.Color(0x434d55)
  const sun=new T.DirectionalLight(0xfff3e1,Math.PI*.657)
  scene.add(sun,new T.HemisphereLight(0xd8e8ff,0xffe2c1,Math.PI*.414))
  const clay=new T.MeshStandardMaterial({color:0xaaa6a1,roughness:.64,side:T.DoubleSide})
  const center=new T.Vector3(.01,.13,.098)
  window.shot=([yaw,pitch,turn,blink,mode])=>{
    sun.position.set(-.64,.72,.32).applyAxisAngle(new T.Vector3(0,1,0),turn)
    head.update({frame:100,pass:'final',light:turn,time:4},blink)
    for(const [obj,m] of mats){
      obj.material=mode==='clay'?clay:m
      obj.visible=mode!=='clay'||!obj.name.includes('corneal')
    }
    for(const channel of ['relief','sebum','diffusion'])head.skin.userData[channel].value=mode===channel?0:1
    const tight=['close','relief','sebum','diffusion'].includes(mode)
    const r=tight?.448:.945
    const pivot=tight?new T.Vector3(.01,.122,.23):center
    camera.position.setFromSphericalCoords(r,Math.PI/2-pitch,yaw).add(pivot)
    camera.lookAt(pivot)
    renderer.render(scene,camera)
    return renderer.domElement.toDataURL()
  }
  window.release=()=>{for(const r of owned)r.dispose?.();clay.dispose();renderer.dispose()}
  return mats.map(([o])=>[o.name,(o.geometry.index?.count||o.geometry.attributes.position.count)/3])
}"""
if __name__=='__main__':
    out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
    url=sys.argv[1].rstrip('/')+'/studies/salt-circuit/isolated'
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11'])
        p=b.new_page()
        errors=[]
        p.on('console',lambda m:errors.append(m.text[:1400]) if m.type=='error' else None)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route(url,lambda route:route.fulfill(content_type='text/html',body='<script type="importmap">{"imports":{"three":"../realtime/vendor/three.module.js"}}</script>'))
        p.goto(url)
        print(p.evaluate(TEST))
        grid=Image.new('RGB',(4*306,4*324))
        for i,view in enumerate([(0,0,0,0,''),(.83,0,0,0,''),(1.57,0,0,0,''),(-.88,.17,0,0,''),
                                 (0,0,1.6,0,'close'),(.79,.07,.8,0,'close'),(0,0,0,1,'close'),(0,0,0,0,'close'),
                                 (0,0,0,0,'clay'),(.99,0,.8,0,'clay'),(3.14,.18,2.7,0,''),(.42,-.59,1.,0,''),
                                 (0,0,.65,0,'close'),(0,0,.65,0,'relief'),(0,0,.65,0,'sebum'),(0,0,.65,0,'diffusion')]):
            png=p.evaluate('a=>shot(a)',view)
            im=Image.open(BytesIO(base64.b64decode(png.split(',')[1])))
            im.save(out/f'{i}.png')
            grid.paste(im.resize((306,324),Image.Resampling.LANCZOS),(i%4*306,i//4*324))
            if errors:raise RuntimeError(errors)
        for i in (13,14,15):
            from PIL import ImageChops
            if not ImageChops.difference(Image.open(out/'12.png').convert('RGB'), Image.open(out/f'{i}.png').convert('RGB')).getbbox():
                raise ValueError(f'Inactive skin channel at {i}')
        grid.save(out/'grid.jpg',quality=94)
        p.evaluate('release()')
        b.close()
