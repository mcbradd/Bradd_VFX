"""Inspect station suit passes and rig lifetime in a local Pages checkout."""
import sys
from playwright.sync_api import sync_playwright

TEST = r"""async () => {
  const THREE=await import('three')
  const renderer=new THREE.WebGLRenderer({antialias:true})
  renderer.setSize(1280,720)
  const assetURL=name=>new URL('../realtime/'+name,location.href)
  const {createShot}=await import(document.querySelector('link[rel=modulepreload][href*="/salt/station.js?"]').href)
  const shot=await createShot({THREE,renderer,assetURL})
  const figure=shot.scene.getObjectByName('surveyor-suit')
  if(!figure?.isSkinnedMesh)throw Error('No skin')
  const skeleton=figure.skeleton,geo=figure.geometry
  const {skinIndex,skinWeight}=geo.attributes
  for(let i=0;i<skinWeight.count;i++){
    let sum=0
    for(let j=0;j<4;j++){
      if(skinIndex.array[4*i+j]>=skeleton.bones.length)throw Error('Bad joint index')
      sum+=skinWeight.array[4*i+j]
    }
    if(sum!==255)throw Error('Bad influence sum')
  }
  const render=(frame,pass)=>{
    const pose={frame,localFrame:frame,pass,light:0,time:frame/24,intensity:1}
    shot.update(pose)
    shot.render(pose)
    return renderer.domElement.toDataURL()
  }
  const reference=render(16,'final')
  const passes=['clay','mesh','ids','effects','final']
  const materials=[]
  for(const pass of passes){
    render(32,pass)
    materials.push(figure.material)
  }
  if(new Set(materials).size!==5)throw Error('Missing pass material')
  if(reference!==render(16,'final'))throw Error('Seek changed the pose')
  let released=0
  for(const part of [geo,figure.material,figure.material.map,figure.material.roughnessMap]){
    part.addEventListener('dispose',()=>released++)
  }
  shot.dispose()
  if(released!==4||skeleton.boneTexture!==null)throw Error('Undisposed skin')
  renderer.dispose()
  return {vertices:skinWeight.count,triangles:geo.index.count/3,bones:skeleton.bones.length,passes}
}"""

if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11'])
        page = browser.new_page(viewport={'width': 1650, 'height': 1050}, reduced_motion='reduce')
        page.goto(sys.argv[1].rstrip('/') + '/studies/salt-circuit/')
        page.wait_for_function('window.atelierPlayer?.state.ready', timeout=90000)
        print(page.evaluate(TEST))
        browser.close()
