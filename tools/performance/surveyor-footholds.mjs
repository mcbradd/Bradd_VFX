import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {performance} from 'node:perf_hooks'
// Run with Node 24, passing the 743f962 checkout, this checkout,
// and --verify, --count or --bench. A final output path is optional.
const [, ,prior,current,mode,output]=process.argv
assert(prior&&current&&mode,'Expected reference and candidate checkout roots and test mode')
const root=base=>pathToFileURL(path.resolve(base,'studies/lab')+path.sep)
const source=root(prior),local=root(current)
const {T}=await import(new URL('common.js',source))
const {buildGround:referenceGround}=await import(new URL('surveyor-ground.js',source))
const {lunarSurface}=await import(new URL('surveyor-dust.js',source))
const {steady}=await import(new URL('surveyor-gait.js',source))
const read=(base,name)=>readFileSync(new URL(name,base),'utf8')
const checkedReplace=(s,a,b)=>{
 assert.equal(s.split(a).length,2,a)
 return s.replace(a,b)
}
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
const resolve=s=>s.replace(/from '(\.\/[^']+)'/g,(_,name)=>"from '"+new URL(name,source).href+"'")
// Both versions use one Three runtime so the same image-loader stub applies.
const {buildGround:candidateGround}=await import(data(resolve(read(local,'surveyor-ground.js').replaceAll('import.meta.url',JSON.stringify(new URL('surveyor-ground.js',local).href)))))
const hash=s=>createHash('sha256').update(s).digest('hex')
const files=['surveyor-support.js','surveyor-ground.js','surveyor-legs.js','surveyor-gait.js','surveyor-dust.js','surveyor-drive.js','surveyor-mounts.js']
const sourceHashes=Object.fromEntries(files.map(name=>[name,hash(read(source,name))]))
const test=process.argv.includes('--verify')
const benchmark=process.argv.includes('--bench')
const count=process.argv.includes('--count')
assert(test||benchmark||count,'Pass --verify, --count or --bench')
const labels=['reference','candidate']
const defaults={relief:.45,rocks:.68,roughness:.5,craters:.62,elevation:1,frequency:1,mass:840,grip:.65,bias:0,seed:42}
const stats={reference:{},candidate:{}}
globalThis.footholdCounters=stats
function clear(counters){
 for(const key of ['plant','patch','height','contact','frame'])counters[key]=0
}
async function loadSolver(name){
 const base=name==='reference'?source:local
 let support=read(base,'surveyor-support.js')
 if(count){
  for(const [fn,key] of [['plant(height,x,z,hips,grip)','plant'],['patch(height,x,z)','patch']]){
   const start='function '+fn+'{'
   support=checkedReplace(support,start,start+"globalThis.footholdCounters."+name+"."+key+"++")
  }
 }
 const spec=data(resolve(support))
 const legs=checkedReplace(read(source,'surveyor-legs.js'),"from './surveyor-support.js?v=rig1'","from '"+spec+"'")
 return import(data(resolve(legs)))
}
const modules=await Promise.all(labels.map(loadSolver))
async function make(name){
 const settings={...defaults}
 const rig=new T.Group(),body=new T.Group(),floor=new T.Group()
 rig.add(body)
 const {buildLegs,gaitClock}=modules[labels.indexOf(name)]
 const ground=await (name==='reference'?referenceGround:candidateGround)(floor,settings)
 const walk=buildLegs(rig,body)
 const actual=ground.height,counters=stats[name]
 clear(counters)
 const height=count?Object.assign((...args)=>{
  counters.height++
  return actual(...args)
 },{route:actual.route,footholdRevision:actual.footholdRevision}):actual
 const debris=lunarSurface(rig,floor,height,walk,settings)
 if(count){
  const contact=walk.contact
  walk.contact=(...args)=>{counters.contact++;return contact(...args)}
 }
 const hose=[]
 rig.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position.count===304)hose.push(o.geometry)})
 assert.equal(hose.length,6)
 let clock=gaitClock()
 function reset(){
  clock=gaitClock()
  Object.assign(settings,defaults)
  clear(counters)
 }
 function frame(t,mode,opts={}){
  const gait=opts.steady?steady(t,mode,opts.travel):clock(t,mode)
  const sample=opts.terrain??height
  walk(t,mode,sample,gait.travel,settings,gait)
  if(opts.debris!==false){
   rig.rotation.y=walk.state.here.yaw
   debris.update(gait,walk.state.here)
  }
  if(count)counters.frame++
  return gait
 }
 function state(){
  const values=[]
  const vector=v=>values.push(...v.toArray())
  const s=walk.state
  values.push(s.peak,s.sliding,s.comX,s.comZ,s.base,...Object.values(s.here).filter(v=>typeof v==='number'))
  vector(body.position)
  for(const p of s.poses){
   vector(p.foot);vector(p.normal);vector(p.pole);vector(p.orientation)
   values.push(p.load,p.swing,p.ground,p.slip,p.sliding,...Object.values(p.target))
  }
  for(const leg of walk.joints)for(const v of leg)vector(v)
  for(const d of walk.drives){
   values.push(d.stroke,d.exposed,d.overlap)
   vector(d.start);vector(d.end)
   for(const o of [d.barrel,d.rod,d.sleeve]){vector(o.position);vector(o.quaternion)}
  }
  return values
 }
 function contact(gait,cycle){
  const snapshot=walk.contact(cycle,gait,height,settings)
  return snapshot.poses.map(p=>[...p.foot.toArray(),...p.normal.toArray(),p.load,p.slip,p.sliding,p.ground,p.swing,...Object.values(p.target)])
 }
 return {settings,reset,frame,state,contact,walk,debris,hose,height,ground,counters}
}
const load=T.TextureLoader.prototype.loadAsync
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture()
let models
try{models=await Promise.all(labels.map(make))}
finally{T.TextureLoader.prototype.loadAsync=load}
const [ref,candidate]=models
assert.equal(ref.height.footholdRevision,undefined)
assert.equal(typeof candidate.height.footholdRevision,'function')
const report={sourceHashes,candidateHashes:Object.fromEntries(['surveyor-support.js','surveyor-ground.js'].map(n=>[n,hash(read(local,n))]))}
const sameBytes=(a,b,label)=>{
 assert.equal(a.byteLength,b.byteLength,label)
 const x=Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 const y=Buffer.from(b.buffer,b.byteOffset,b.byteLength)
 assert.ok(x.equals(y),label)
}
let comparisons=0,contacts=0
function pair(t,mode,opts={}){
 const a=ref.frame(t,mode,opts)
 const b=candidate.frame(t,mode,opts)
 const label='time '+t+' mode '+mode+' check '+comparisons
 assert.deepStrictEqual(candidate.state(),ref.state(),label)
 for(let i=0;i<6;i++)for(const k of ['position','normal']){
  sameBytes(ref.hose[i].attributes[k].array,candidate.hose[i].attributes[k].array,label+' hose '+i+' '+k)
 }
 for(let i=0;i<2;i++){
  const x=ref.debris.children[i],y=candidate.debris.children[i]
  assert.equal(x.count,y.count,label+' debris count')
  sameBytes(x.instanceMatrix.array,y.instanceMatrix.array,label+' debris matrix')
  if(i===1)sameBytes(x.geometry.attributes.mist.array,y.geometry.attributes.mist.array,label+' mist')
 }
 if(opts.contact){
  const cycle=Math.floor(a.cycle*2)/2
  assert.deepStrictEqual(ref.contact(a,cycle),candidate.contact(b,cycle),label+' historical contact')
  contacts++
 }
 comparisons++
}
if(test){
 for(let mode=0;mode<4;mode++){
  for(const m of models)m.reset()
  for(let i=0;i<=360;i++)pair(i/20,mode,{contact:i%11===0})
 }
 for(const m of models)m.reset()
 const times=[0,.14,.3,.31,.32,1.25,1.3,1.32,2.7,2.71,3.1,6.5,6.49,4.1,8.2,17.99,18,18.05,19,25,17.9,.1,0]
 for(const [i,t] of times.entries())pair(t,[0,1,2,3,0,2,1,0][i%8],{contact:true})
 for(const m of models)m.reset()
 for(const name of ['seed','relief','roughness','rocks','craters','frequency','elevation','grip','mass','bias']){
  const values={seed:[0,9917,42],relief:[0,1.8,.45],roughness:[0,1.8,.5],rocks:[0,1,.68],craters:[0,1,.62],frequency:[.35,2,1],elevation:[0,1.8,1],grip:[.1,1.2,.65],mass:[420,1680,840],bias:[-.45,.45,0]}
  for(const value of values[name]){
   for(const m of models)m.settings[name]=value
   pair(4.29,0,{contact:true})
   pair(4.31,0,{contact:true})
  }
 }
 for(const t of [4.29,4.31,4.47,4.31,4.29,101.1,99.2,3.2]){
  pair(t,0,{contact:true})
 }
 // Unversioned scene and test callbacks can change their results in place.
 let slope=.3
 const terrain=(x,z)=>slope*x+Math.sin(z)*.05
 for(const value of [.3,.8,.1,.3]){
  slope=value
  pair(3.4,0,{terrain,debris:false})
  pair(3.41,0,{terrain,debris:false})
 }
 for(const t of [0,.05,.1,2.4,17.95]){
  for(let mode=0;mode<4;mode++)pair(t,mode,{steady:true,travel:100000+t*.64,debris:false})
 }
 report.verification={comparisons,contacts,exact:true}
 console.log('Exact solver, hydraulic, hose and debris checks',report.verification)
}
if(count){
 report.calls=[]
 for(let mode=0;mode<4;mode++)for(const m of models){
  m.reset()
  for(let i=0;i<360;i++)m.frame(i/20,mode)
  report.calls.push({mode,name:labels[models.indexOf(m)],...m.counters})
 }
 console.table(report.calls)
}
if(benchmark){
 const pairs=Number(process.env.FOOTHOLD_PAIRS||7)
 const batch=(model,mode,includeDebris)=>{
  model.reset()
  const cpu=process.cpuUsage(),start=performance.now()
  for(let i=0;i<360;i++)model.frame(i/20,mode,{debris:includeDebris})
  const elapsed=performance.now()-start
  const diff=process.cpuUsage(cpu)
  return {elapsed,cpu:(diff.user+diff.system)/1000}
 }
 const median=a=>{const sorted=a.slice().sort((a,b)=>a-b);return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2}
 report.timing=[]
 for(const includeDebris of [false,true]){
  for(const model of models)batch(model,0,includeDebris)
  const rows=[]
  for(let i=0;i<pairs;i++){
   const row={i,includeDebris}
   for(const index of i%2?[1,0]:[0,1])row[labels[index]]=batch(models[index],0,includeDebris)
   rows.push(row)
  }
  const results={includeDebris,frames:360,pairs,rows}
  for(const metric of ['elapsed','cpu']){
   const base=median(rows.map(r=>r.reference[metric]))
   const candidate=median(rows.map(r=>r.candidate[metric]))
   results[metric]={base,candidate,reduction:1-candidate/base,pairWins:rows.filter(r=>r.candidate[metric]<r.reference[metric]).length}
  }
  console.log('Uninstrumented batch',includeDebris,results.elapsed,results.cpu)
  report.timing.push(results)
 }
}
if(output)writeFileSync(output,JSON.stringify(report,null,2))
