// The directed camera uses integer exposures. Only the creature and habitat
// are independent of real-time input. Leave the lamp, diver and FX on the
// current camera clock, and render arbitrary inspection times synchronously.
export function poseBuffer(actor,kind){
  const arrays=new Set(),eyes=[]
  actor.root.traverse(o=>{
    if(!o.matrixAutoUpdate)eyes.push(o.matrix)
    if(!o.geometry)return
    for(const key of ['position','normal']){
      const a=o.geometry.attributes[key]
      // Both factories finish the initial pose before returning. Untouched
      // attributes (e.g. the static eyeball spheres) stay in their GPU buffers.
      if(a?.version)arrays.add(a)
    }
  })
  const vectors=Object.values(actor.anchors).filter(p=>p.isVector3), rotations=[]
  if(kind==='habitat'){
    const [bed,school]=actor.root.children
    vectors.push(actor.root.position,bed.position)
    for(const fish of school.children){
      vectors.push(fish.position)
      rotations.push(fish.quaternion)
    }
  }
  const header=3*vectors.length+4*rotations.length+16*eyes.length
  let bytes=8*header
  const records=Array.from(arrays,a=>{
    const record={a,local:a.array,offset:bytes}
    bytes+=a.array.byteLength
    return record
  })
  function save(state){
    let i=0
    for(const v of vectors){v.toArray(state,i);i+=3}
    for(const q of rotations){q.toArray(state,i);i+=4}
    for(const m of eyes){m.toArray(state,i);i+=16}
  }
  function read(state){
    let i=0
    for(const v of vectors){v.fromArray(state,i);i+=3}
    for(const q of rotations){q.fromArray(state,i);i+=4}
    for(const m of eyes){m.fromArray(state,i);i+=16}
  }
  const saved=new Float64Array(header)
  let current
  return {
    bytes,
    write(buffer=new ArrayBuffer(bytes)){
      if(buffer.byteLength!==bytes)throw Error('Unexpected pose layout')
      save(new Float64Array(buffer,0,header))
      const packed=new Float32Array(buffer)
      for(const {local,offset} of records)packed.set(local,offset/4)
      return buffer
    },
    // Swap the backing views, keeping the attributes, VAOs, and the local
    // pose generator's cached arrays intact. Return the old buffer for reuse.
    swap(buffer){
      const previous=current
      if(!previous&&!buffer)return
      if(!previous)save(saved)
      read(buffer?new Float64Array(buffer,0,header):saved)
      for(const {a,local,offset} of records){
        a.array=buffer?new Float32Array(buffer,offset,local.length):local
        a.needsUpdate=true
      }
      current=buffer
      return previous
    }
  }
}

const ahead=6
const distance=(f,now)=>(360+f-now)%360
function stream(actor,kind){
  const local=actor.pose,pose=poseBuffer(actor,kind)
  const ready=new Map(),pending=new Set(),free=[]
  let worker,warm=false,failed=false,now,timer
  let exact=false,resolve
  function finish(){
    resolve?.()
    resolve=undefined
  }
  function stop(){
    finish()
    worker?.terminate()
    worker=null
    clearTimeout(timer)
    warm=false
    pending.clear()
    ready.clear()
    free.length=0
  }
  function fail(){failed=true;stop()}
  function send(frame){
    const buffer=free.pop()
    pending.add(frame)
    try{worker.postMessage({kind,frame,buffer},buffer?[buffer]:[])}
    catch{fail()}
  }
  function request(){
    if(!worker||exact)return
    // Starting the rig imports code asynchronously. Once initialized, feed
    // a bounded batch so the worker can continue through a long main-thread
    // draw, even if its response event has not been dispatched yet.
    const limit=warm?ahead:1
    for(let i=1;i<=ahead&&pending.size+ready.size<limit;i++){
      const frame=(now+i)%360
      if(ready.has(frame)||pending.has(frame))continue
      send(frame)
      if(!worker)return
    }
  }
  function open(){
    try{
      worker=new Worker(new URL('./pose-worker.js?v=4391753383564911',import.meta.url),{type:'module'})
      worker.onerror=e=>{e.preventDefault();fail()}
      worker.onmessageerror=fail
      worker.onmessage=({data:{frame,buffer}})=>{
        if(buffer?.byteLength!==pose.bytes||!pending.delete(frame))return fail()
        warm=true
        if(exact?frame===now:Number.isInteger(frame)&&distance(frame,now)<=ahead&&frame!==now)ready.set(frame,buffer)
        else free.push(buffer)
        if(exact&&frame===now)finish()
        else if(exact&&resolve&&!pending.has(now))send(now)
        request()
      }
    }catch{fail()}
  }
  // The free camera needs an exact fractional pose. Start both actors
  // together, without extrapolating the user's animation clock.
  function prepare(frame){
    if(failed)return
    finish()
    exact=true
    now=frame
    if(!worker)open()
    if(!worker)return
    clearTimeout(timer)
    timer=setTimeout(stop,2500)
    for(const [key,buffer] of ready)if(key!==frame){
      ready.delete(key)
      free.push(buffer)
    }
    if(ready.has(frame))return
    const done=new Promise(ok=>{resolve=ok})
    if(!pending.has(frame)&&pending.size<ahead)send(frame)
    return done
  }
  function apply(frame,run,...args){
    let next
    if(run&&!failed){
      finish()
      exact=run==='free'
      now=frame
      if(!worker)open()
      clearTimeout(timer)
      timer=setTimeout(stop,2500)
      next=ready.get(frame)
      ready.delete(frame)
      for(const [key,buffer] of ready)if(exact||!Number.isInteger(key)||distance(key,frame)>ahead){
        ready.delete(key)
        free.push(buffer)
      }
    }
    const previous=pose.swap(next)
    if(run&&!failed){
      if(previous)free.push(previous)
      request()
    }
    if(!next)local(frame,...args)
  }
  return Object.assign(apply,{prepare})
}

export function prefetchPoses(cast){
  if(typeof Worker==='undefined'||(navigator.hardwareConcurrency||0)<4||
      (navigator.deviceMemory??4)<4||navigator.connection?.saveData)return
  const creature=stream(cast.creature,'creature'),habitat=stream(cast.habitat,'habitat')
  let active=false
  cast.creature.pose=f=>creature(f,active)
  cast.habitat.pose=(f,travel)=>habitat(f,active,travel)
  const select=run=>{active=run}
  select.prepare=frame=>{
    const a=creature.prepare(frame),b=habitat.prepare(frame)
    if(a||b)return Promise.all([a,b])
  }
  return select
}
