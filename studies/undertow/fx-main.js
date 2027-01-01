import * as T from '../realtime/vendor/three.module.js'
import {travel} from './track.js?v=4391753383564291'
import {V,field,grain,seed,tau,wrap,torch,ease} from './fx-form.js?v=4391753383564291'
import {air} from './fx-air.js?v=4391753383564291'
import {surge} from './fx-surge.js?v=4391753383564291'

function snow(root,fields){
  const rnd=seed(46501)
  const grains=Array.from({length:770},()=>{
    const d=2.8+44*rnd()**1.35
    return {d,x:rnd()*64,y:(rnd()-.5)*.83*d,w:tau*rnd(),
      r:.004+.015*rnd()**2,v:1+Math.floor(4*rnd())}
  })
  const flecks=fields.snow=field(root,'F5.snow.ambient',grain(),grains.length)
  const p=new V()
  return (f,cam)=>{
    for(let i=0;i<grains.length;i++){
      const g=grains[i],a=tau*f/360*g.v+g.w
      const x=g.x+.39*Math.sin(a)-cam
      p.set(x-64*Math.floor(x/64+.5),g.y+.28*Math.cos(a),-g.d+.11*Math.sin(a+g.w))
      const r=g.r*ease(32,27,Math.abs(p.x))
      flecks.set(i,p,r*1.24,r*.58,r*.48,a,g.w,a*.5+g.w+Math.PI*(g.v%2)*f/360)
    }
  }
  // x repeats outside the film frustum even for the farthest grain.
}

const names=['mouth','lipR','lipL','nose','chin','regulator','head','torch','aim','mask','crest']
function vectors(){return Object.fromEntries(names.map(k=>[k,new V()]))}
// The shot's fixed camera-relative birth transforms at integer frames.
// A live driver still supplies the exact lens, aim and head at fractional poses.
export async function loadEffectsHistory(){
  const res=await fetch(new URL('./fx-history.bin?v=4391753383564291',import.meta.url))
  if(!res.ok)throw Error('Cannot load effects anchor history '+res.status)
  const data=new Float32Array(await res.arrayBuffer())
  if(data.length!==360*names.length*3||!data.every(Number.isFinite))throw Error('Invalid effects anchor history')
  let at=0
  return Array.from({length:360},()=>{
    const q=vectors()
    for(const k of names){q[k].fromArray(data,at);at+=3}
    return q
  })
}
export function createEffects(){
  const root=new T.Group()
  root.name='F1–F5 optical fields'
  const fields={}
  const lamp=torch(root),breath=air(root,fields),blast=surge(root,fields)
  const ambient=snow(root,fields),all=Object.values(fields)
  const history=Array.from({length:360},vectors),h=vectors()
  let previous=null,last=NaN,version
  function sample(t){
    const f=wrap(t),i=Math.floor(f),j=(i+1)%360
    for(const k of names)h[k].lerpVectors(history[i][k],history[j][k],f-i)
    return h
  }
  function bake(driver){
    for(let i=0;i<360;i++){
      const q=driver.history?.[i]||driver.sample(i)
      for(const k of names)history[i][k].copy(q[k]||(k==='head'?q.regulator:k==='mask'?q.head:k==='crest'?q.nose:null))
    }
    breath.bake(sample);blast.bake(sample)
    previous=driver;version=driver.version;last=NaN
  }
  const stats={frame:-1,instances:0,batches:0}
  function pose(frame,driver){
    const f=wrap(frame)
    if(driver!==previous||version!==driver.version)bake(driver)
    if(last===f)return
    const live=driver.sample(f),cam=travel(f)
    lamp.pose(live,driver)
    for(const x of all)x.reset()
    breath.pose(f,live);blast.pose(f,cam,live);ambient(f,cam)
    stats.instances=0;stats.batches=0
    for(const x of all){
      x.commit()
      stats.instances+=x.mesh.count
      stats.batches+=+(x.mesh.count>0)
    }
    stats.frame=f;last=f
  }
  return {root,pose,bake,fields,stats,lamp,breath,blast}
}
