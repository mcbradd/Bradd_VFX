"""Inspect every fitted pilot pose using the real shot entry point and mesh attributes."""
from pathlib import Path
import runpy
import sys

import cv2
from playwright.sync_api import sync_playwright

CHECK = r"""async () => {
  const T=await import('three')
  const url=document.querySelector('link[rel=modulepreload][href*="/salt/pilot.js?"]').href
  const {createShot}=await import(url)
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setSize(1280,720,false)
  const assetURL=path=>new URL('../realtime/'+path,location.href)
  const shot=await createShot({THREE:T,renderer,assetURL,signal:new AbortController().signal})
  const obj=name=>{
    const item=shot.scene.getObjectByName(name)
    if(!item)throw Error('Missing '+name)
    return item
  }
  const pos=name=>obj(name).geometry.attributes.position
  const visor=obj('Independent clear visor')
  const shell=obj('Independent pressure helmet')
  const head=obj('Pilot anatomical head and neck')
  const locks=pos('Loose locks under pressure seal')
  const pose=frame=>{
    shot.update({frame,time:frame/24,intensity:1,light:0,pass:'final'})
    shot.scene.updateMatrixWorld(true)
  }
  pose(66)
  const relative=()=>shell.matrixWorld.clone().invert().multiply(head.matrixWorld)
  const bind=relative().toArray(), roots=locks.array.slice()
  let lockDelta=0, maxSlip=0
  const records=new Map()
  function measure(f){
    pose(f)
    if(!visor.matrixWorld.equals(shell.matrixWorld))throw Error('Visor lost its mount at '+f)
    const slip=Math.max(...relative().toArray().map((v,i)=>Math.abs(v-bind[i])))
    maxSlip=Math.max(slip,maxSlip)
    if(!(slip<1e-6))throw Error('Head slipped in the coif at '+f)
    for(let j=0;j<locks.count;j++){
      const d=Math.abs(locks.getX(j)-roots[j*3])
      if(!(d>=0)||!Number.isFinite(locks.getY(j)+locks.getZ(j)))throw Error('Invalid strand')
      if(j%50<2&&d>1e-6)throw Error('Root moved at '+f)
      lockDelta=Math.max(lockDelta,d)
    }
    const values=[]
    for(const side of ['Right ','Left ']){
      const white=pos(side+'sclera'), iris=pos(side+'iris and recessed pupil')
      const tear=pos(side+'tear meniscus'), lash=pos(side+'lash root')
      const top=pos(side+'upper lid'), bottom=pos(side+'lower lid')
      const height=(attr,idx)=>attr.getY(attr.count-65+idx)-attr.getY(idx)
      for(let i=0;i<65;i++){
        if(!(height(white,i)>=0&&height(iris,i)>=0))throw Error('Inverted eye aperture at '+f)
        const upper=top.getY(i), lower=bottom.getY(bottom.count-65+i)
        // Both strips span 0..1 across their width. The actual attachment
        // seam is at 0.48, not at the first vertex on the near edge.
        const seam=strip=>T.MathUtils.lerp(strip.getY(i),strip.getY(strip.count-65+i),.48)
        if(!(Math.abs(seam(lash)-upper)<1e-6&&Math.abs(seam(tear)-lower)<1e-6))
          throw Error('Detached lid edge at '+f)
      }
      values.push(height(white,32),iris.getX(32),iris.getY(32))
    }
    return [...values,locks.getX(48),locks.getZ(48),...head.matrixWorld.toArray()]
  }
  for(let f=66;f<=137;f++)records.set(f,measure(f))
  for(let f=137;f>=66;f--){
    const v=measure(f)
    if(!records.get(f).every((k,i)=>Math.abs(v[i]-k)<1e-8))
      throw Error('Reverse seek drift at '+f)
  }
  for(const i of [0,3]){
    if(!(records.get(125)[i]<records.get(80)[i]*.06&&records.get(137)[i]>records.get(80)[i]*.4))
      throw Error('Blink envelope')
  }
  if(!(lockDelta>.01&&Math.abs(records.get(117)[0]-records.get(117)[3])>.0001))
    throw Error('Missing strand sweep or paired asymmetric blink')
  shot.dispose()
  renderer.dispose()
  return {poses:records.size,reverse:records.size,lockDelta,maxSlip}
}"""

def check_glass(page):
    # At a grazing angle, two parts of the clear sheet can cover a pixel.
    # Cycle through other passes to invalidate the paused comparison cache.
    capture = runpy.run_path(str(Path(__file__).with_name('check-salt.py')))['capture']
    peak = 0
    for run in range(8):
        page.evaluate('atelierPlayer.reset()')
        final = capture(page, 100)
        page.evaluate('atelierPlayer.orbit(.42,.12)')
        capture(page, 100)
        page.evaluate('atelierPlayer.reset()')
        for name in ('mesh', 'effects', 'clay', 'split'):
            page.evaluate('name=>atelierPlayer.setPass(name)', name)
            image = capture(page, 100)
            if name == 'clay':
                clay = image
        page.evaluate('atelierPlayer.reset()')
        reset = capture(page, 100)
        peak = max(peak, cv2.absdiff(image[:, :638], clay[:, :638]).max(),
                   cv2.absdiff(image[:, 642:], final[:, 642:]).max(),
                   cv2.absdiff(reset, final).max())
        if peak > 1:
            raise RuntimeError(f'Pilot blend or reset changed by {peak} at cycle {run+1}')
    print('Pilot split/reset cycles', run+1, 'maximum channel difference', peak)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11'])
        page=browser.new_page(reduced_motion='reduce')
        page.goto(sys.argv[1],timeout=90000)
        page.wait_for_function('window.atelierPlayer?.state.ready',timeout=90000)
        check_glass(page)
        page.evaluate('atelierPlayer.release()')
        print(page.evaluate(CHECK))
        browser.close()
