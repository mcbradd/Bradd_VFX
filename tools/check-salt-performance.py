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
  const stride=locks.count/31,tip=stride-2
  if(stride!==66)throw Error('Unexpected hair topology')
  const pose=frame=>{
    shot.update({frame,time:frame/24,intensity:1,light:0,pass:'final'})
    shot.scene.updateMatrixWorld(true)
  }
  pose(66)
  const relative=()=>shell.matrixWorld.clone().invert().multiply(head.matrixWorld)
  const bind=relative().toArray(), roots=locks.array.slice()
  let lockDelta=0, maxSlip=0
  const records=new Map()
  const suit=obj('Suit mount')
  const face=head.geometry.attributes.position,normals=head.geometry.attributes.normal
  const start=face.array.slice()
  function landmark(x,y,z){
    let index=-1,best=Infinity
    for(let i=0;i<face.count;i++){
      const d=(face.getX(i)-x)**2+(face.getY(i)-y)**2+(face.getZ(i)-z)**2
      if(d<best){best=d;index=i}
    }
    if(best>.00012)throw Error('Missing facial landmark')
    return index
  }
  const corner=landmark(.052,.057,.222),cheek=landmark(.066,.1,.21)
  const brow=landmark(.059,.167,.212)
  const socket=new T.Vector3(.009,-.087,.045), collar=new T.Vector3()
  const acting=new Map()
  let faceLift=0
  function measure(f){
    pose(f)
    if(!visor.matrixWorld.equals(shell.matrixWorld))throw Error('Visor lost its mount at '+f)
    const slip=Math.max(...relative().toArray().map((v,i)=>Math.abs(v-bind[i])))
    maxSlip=Math.max(slip,maxSlip)
    if(!(slip<1e-6))throw Error('Head slipped in the coif at '+f)
    for(let j=0;j<locks.count;j++){
      const d=Math.abs(locks.getX(j)-roots[j*3])
      if(!(d>=0)||!Number.isFinite(locks.getY(j)+locks.getZ(j)))throw Error('Invalid strand')
      if(j%stride<18&&Math.max(d,Math.abs(locks.getY(j)-roots[j*3+1]),
        Math.abs(locks.getZ(j)-roots[j*3+2]))>1e-6)throw Error('Root moved at '+f)
      lockDelta=Math.max(lockDelta,d)
    }
    const rim=pos('Clear pressure visor')
    const eyeMid=(pos('Left sclera').getX(32)+pos('Right sclera').getX(32))*.5
    const centre=new T.Vector3(eyeMid,0,0).applyMatrix4(relative())
    if(Math.abs(centre.x-rim.getX(0))>1e-6)throw Error('Off-centre eye rig at '+f)
    for(const name of ['Pilot pressure suit','Pack and pressure circuit','Brushed harness fittings','Scarf tail']){
      if(!obj(name).matrixWorld.equals(suit.matrixWorld))throw Error('Detached '+name+' at '+f)
    }
    // The neck bellows flex with the shoulders. Check alignment in
    // the shell frame while allowing the designed axial travel.
    collar.copy(socket).applyMatrix4(suit.matrixWorld).applyMatrix4(shell.matrixWorld.clone().invert())
    if(Math.hypot(collar.x-.009,collar.z-.045)>1e-6||collar.y<-.064||collar.y>-.057)
      throw Error('Shoulders outside the boot at '+f)
    for(let i=0;i<face.count;i++){
      const j=3*i,x=face.getX(i),y=face.getY(i),z=face.getZ(i)
      if(!Number.isFinite(x+y+z+normals.getX(i)+normals.getY(i)+normals.getZ(i)))
        throw Error('Non-finite face at '+f)
      if(start[j+1]>.130&&start[j+1]<.155&&
        (start[j]!==x||start[j+1]!==y||start[j+2]!==z))throw Error('Moving eye socket at '+f)
    }
    const landmarks=[face.getY(corner),face.getY(cheek),face.getY(brow),collar.y,normals.getZ(corner)]
    if(!acting.has(f))acting.set(f,landmarks)
    else if(landmarks.some((v,i)=>Math.abs(v-acting.get(f)[i])>1e-8))throw Error('Expression seek drift at '+f)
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
    return [...values,locks.getX(tip),locks.getZ(tip),...head.matrixWorld.toArray()]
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
  const travel=i=>{
    const range=Array.from(acting.values(),a=>a[i])
    return Math.max(...range)-Math.min(...range)
  }
  faceLift=acting.get(100)[0]-acting.get(66)[0]
  if(!(faceLift>.003&&travel(1)>.001&&travel(2)>.001&&travel(3)>.004))
    throw Error('Insufficient smile, cheek, brow or breath travel '+[faceLift,travel(1),travel(2),travel(3)])
  // Replicate the player's orbit after the shot has updated its framing.
  // Check the actual projected vertices, including the protruding fittings.
  const camera=shot.camera, point=new T.Vector3(), mvp=new T.Matrix4()
  let views=0,maxExtent=0,worstView
  function checkView(frame,yaw,pitch){
    shot.update({frame,time:frame/24,intensity:1,light:0,pass:'final',yaw,pitch})
    const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion)
    const right=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion)
    const orbit=new T.Quaternion().setFromAxisAngle(up,yaw)
      .multiply(new T.Quaternion().setFromAxisAngle(right,pitch))
    camera.position.sub(shot.orbitTarget).applyQuaternion(orbit).add(shot.orbitTarget)
    camera.quaternion.premultiply(orbit)
    camera.updateMatrixWorld()
    shot.scene.updateMatrixWorld(true)
    const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    for(const part of [shell,visor])part.traverse(mesh=>{
      if(!mesh.isMesh)return
      const a=mesh.geometry.attributes.position
      mvp.multiplyMatrices(view,mesh.matrixWorld)
      for(let i=0;i<a.count;i++){
        point.fromBufferAttribute(a,i).applyMatrix4(mvp)
        const edge=Math.max(Math.abs(point.x),Math.abs(point.y))
        if(!(Math.abs(point.z)<=1&&Number.isFinite(edge)))throw Error('Invalid projection')
        if(edge>maxExtent){maxExtent=edge;worstView=[frame,yaw,pitch,mesh.name]}
      }
    })
    views++
  }
  for(let frame=66;frame<=137;frame++)checkView(frame,0,0)
  for(const f of [66,100,137])for(let i=0;i<24;i++)for(const d of [-60,-35,0,35,60]){
    checkView(f,i*Math.PI/12,d*Math.PI/180)
  }
  if(maxExtent>=1)throw Error('Clipped helmet '+maxExtent+' at '+worstView)
  shot.dispose()
  renderer.dispose()
  return {poses:records.size,reverse:records.size,lockDelta,maxSlip,faceLift,cheek:travel(1),brow:travel(2),breathing:travel(3),views,maxExtent,worstView}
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
