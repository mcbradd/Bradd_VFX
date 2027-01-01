"""Verify shared Salt Circuit geometry, wheel motion and trailing emissions in Chrome."""
import sys
from playwright.sync_api import sync_playwright

TEST = r"""async () => {
  const moduleURL = name => {
    const url = [...document.querySelectorAll('link[rel=modulepreload]')]
      .find(link=>link.href.includes('/scenes/salt/'+name+'.js?'))
    if (!url) throw Error('Missing preloaded shot '+name)
    return url.href
  }
  const THREE = await import('three')
  const renderer = new THREE.WebGLRenderer({antialias:true})
  const signal = new AbortController().signal
  const assetURL = name => new URL('../realtime/'+name, location.href)
  const context = {THREE, renderer, signal, assetURL}
  const [near,far] = await Promise.all(['rover','pursuit'].map(async name =>
     (await import(moduleURL(name))).createShot(context)))
  function require(value,reason){if(!value)throw Error(reason)}
  const root = scene=>scene.wheels[0].steer.parent
  function parts(shot) {
    const result = []
    root(shot).traverse(m=>{
      if(m.isMesh) result.push(m)
    })
    return result
  }
  const a=parts(near),b=parts(far)
  require(a.length===b.length && a.length>0,'Different vehicle parts')
  let triangles=0
  for(let i=0;i<a.length;i++){
    const g=a[i].geometry,h=b[i].geometry
    require(a[i].name===b[i].name,'Mismatched assembly')
    require(a[i].material.name===b[i].material.name,'Mismatched finish')
    require(a[i].scale.equals(b[i].scale),'Changed component scale')
    for(const type of ['position','normal','index']){
      const x=type==='index'?g.index:g.attributes[type]
      const y=type==='index'?h.index:h.attributes[type]
      if(!x&&!y)continue
      require(x && y && x.array.length===y.array.length,'Different buffers')
      for(let j=0;j<x.array.length;j++)
        require(Number.isFinite(x.array[j])&&x.array[j]===y.array[j],'Different '+type+' '+i)
    }
    triangles+=(g.index||g.attributes.position).count/3
  }
  require(near.wheels.length===4&&far.wheels.length===4,'Missing axles')
  const frame=i=>far.update({frame:339+i,localFrame:i,continuous:true,pass:'final',intensity:1})
  const vehicle=root(far),forward=new THREE.Vector3(0,0,1)
  const dust=far.scene.getObjectByName('Entrained oxide and salt volume')
  let distance=0,slip=0,minimumWake=1
  frame(0)
  for(let i=1;i<=107;i++){
    const start=vehicle.position.clone()
    const previous=far.wheels.map(w=>w.tire.rotation.x)
    frame(i)
    const heading=forward.clone().applyQuaternion(vehicle.quaternion)
    const delta=vehicle.position.clone().sub(start)
    const travel=delta.dot(heading)
    require(travel>.001&&travel/delta.length()>.9999,'Wrong direction at '+i)
    distance+=travel
    for(const [j,w] of far.wheels.entries()){
      const roll=(w.tire.rotation.x-previous[j])*w.radius
      slip=Math.max(slip,Math.abs(roll-travel))
      require(w.tire.scale.equals(near.wheels[j].tire.scale),'Different wheel scale')
    }
    if(i%8===1){
      const u=dust.material.uniforms
      const {data,width,height,depth}=u.smokeField.value.image
      let total=0,behind=0
      for(let z=0;z<depth;z++){
        const dz=u.volOrigin.value.z+(z+.5)*u.volSize.value.z/depth-vehicle.position.z
        for(let k=z*width*height;k<(z+1)*width*height;k++){
          total+=data[k*2]
          if(dz*heading.z<0)behind+=data[k*2]
        }
      }
      require(total>0&&behind/total>.98,'Wake ahead of vehicle')
      minimumWake=Math.min(minimumWake,behind/total)
    }
  }
  require(slip<1e-5,'Wheel slip '+slip)
  // Check between edit frames too. The measured reference ends at 440,
  // but the camera must keep advancing through the end of the shot.
  const driveSpeed=distance*24/107
  require(Math.abs(driveSpeed-7.2)<1e-5,"Unexpected ground speed")
  let minSpeed=Infinity,maxSpeed=0,previousSpeed,maxStep=0
  frame(0)
  for(let i=.5;i<108;i+=.5){
    const z=far.camera.position.z
    frame(i)
    const speed=(z-far.camera.position.z)*48
    require(speed>0&&speed<driveSpeed,'Camera reversed or overtook the rover at '+i)
    minSpeed=Math.min(minSpeed,speed)
    maxSpeed=Math.max(maxSpeed,speed)
    if(previousSpeed!==undefined)maxStep=Math.max(maxStep,Math.abs(speed-previousSpeed))
    previousSpeed=speed
  }
  require(maxStep<.05,'Pursuit speed discontinuity '+maxStep)
  // Integer seeks must show the same position as a continuous run.
  for(let i=0;i<108;i++){
    frame(i)
    const expected=vehicle.position.clone()
    far.update({frame:339+i,localFrame:i,continuous:false,pass:'final',intensity:0})
    require(vehicle.position.equals(expected),'Repeated source pose at '+i)
  }
  frame(107)
  const end=vehicle.position.clone()
  frame(13);frame(107)
  require(vehicle.position.equals(end),'Seek changed pursuit position')
  near.dispose();far.dispose()
  const station=await (await import(moduleURL('station'))).createShot(context)
  let locked
  for(let i=0;i<66;i+=.5){
    station.update({frame:i,time:i/24,continuous:true,pass:'final',intensity:1,light:0})
    station.camera.updateMatrixWorld()
    locked??=station.camera.matrixWorld.clone()
    require(locked.equals(station.camera.matrixWorld),'Opening camera jitter at '+i)
  }
  station.dispose();renderer.dispose()
  return {parts:a.length,triangles:Math.round(triangles),distance,slip,minimumWake,driveSpeed,minSpeed,maxSpeed,maxStep}
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11'])
    page = browser.new_page(reduced_motion='reduce')
    page.goto(sys.argv[1], timeout=90000)
    page.wait_for_function('window.atelierPlayer?.state.ready', timeout=90000)
    page.evaluate('atelierPlayer.release()')
    print(page.evaluate(TEST))
    browser.close()
